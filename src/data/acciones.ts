import { moneda, nombreCompleto } from '../utils/formato'
import { puede } from './permisos'
import { condicionDeContrato, contratosElegiblesConCategoria, enAlcance, enviadaSinRespuesta, lineasAprobadas, lineasPendientesRespuesta, lineasPorAprobar } from './procesos'
import { sugerirMecanico } from './sugerencia'
import type { Archivo, BorradorOrden, ControlCalidad, Datos, DatosIngreso, EventoHistorial, Firma, IdEstado, ItemOferta, LineaOrden, Notificacion, OrdenTrabajo, Proceso, RegistroInventario, Salida, TipoEvento, Usuario } from './types'

// Acciones que cambian los datos. Funciones puras: reciben los datos y devuelven los datos nuevos.
export interface Contexto {
  usuarioId: string
  ahora: string
}

let secuencia = 0
export function nuevoId(prefijo: string): string {
  secuencia += 1
  return `${prefijo}-${Date.now().toString(36)}-${secuencia}`
}

export function actualizarProceso(datos: Datos, procesoId: string, cambio: (proceso: Proceso) => Proceso): Datos {
  return { ...datos, procesos: datos.procesos.map((p) => (p.id === procesoId ? cambio(p) : p)) }
}

export function procesoDe(datos: Datos, procesoId: string): Proceso {
  const proceso = datos.procesos.find((p) => p.id === procesoId)
  if (!proceso) throw new Error(`Proceso ${procesoId} no encontrado`)
  return proceso
}

export function agregarEvento(datos: Datos, ctx: Contexto, evento: Omit<EventoHistorial, 'id' | 'fecha' | 'usuarioId'> & { fecha?: string }): Datos {
  return { ...datos, historial: [...datos.historial, { id: nuevoId('h'), fecha: ctx.ahora, usuarioId: ctx.usuarioId, ...evento }] }
}

// EXP-02 y diccionario de datos: cada cambio de estado queda en el historial, inmodificable.
export function cambiarEstado(datos: Datos, ctx: Contexto, procesoId: string, nuevo: IdEstado, detalle: { observacion?: string; soporte?: Archivo[] } = {}): Datos {
  const proceso = procesoDe(datos, procesoId)
  const conEstado = actualizarProceso(datos, procesoId, (p) => ({ ...p, estado: nuevo, fechaEstado: ctx.ahora }))
  return agregarEvento(conEstado, ctx, { procesoId, tipo: 'estado' as TipoEvento, estadoAnterior: proceso.estado, estadoNuevo: nuevo, ...detalle })
}

// Regla de notificación (ACC-08): usuarios activos, con permiso sobre la
// funcionalidad y "Recibe notificaciones", y con alcance sobre el proceso (sede de atención o mecánico asignado).
export interface Aviso {
  procesoId: string
  evento: string
  funcionalidades: string[]
  correo?: boolean
}

export function notificar(datos: Datos, ctx: Contexto, aviso: Aviso): Datos {
  const proceso = procesoDe(datos, aviso.procesoId)
  const destinatarios = datos.usuarios.filter((u) => {
    if (!u.activo || u.id === ctx.usuarioId) return false
    const conPermiso = aviso.funcionalidades.some((f) => puede(u, f) && u.permisos[f]?.recibeNotificaciones)
    if (!conPermiso) return false
    if (u.tipo === 'supervisor') return false
    return u.alcanceGlobal || u.sedes.includes(proceso.sedeId)
  })
  const nuevas: Notificacion[] = destinatarios.map((u) => ({
    id: nuevoId('n'),
    usuarioId: u.id,
    fecha: ctx.ahora,
    evento: aviso.evento,
    procesoId: aviso.procesoId,
    leida: false,
    correo: Boolean(aviso.correo),
  }))
  return { ...datos, notificaciones: [...datos.notificaciones, ...nuevas] }
}

const COORDINACION = ['autorizar_diagnostico', 'estados_listo']
const JEFE_DE_TALLER = ['ingreso_jefe_consultar', 'calidad_crear']
const ASESOR = ['ingreso_firmas']

// EJE-03: el jefe de taller inicia la reparación cuando el mecánico le avisa; se notifica a la coordinación.
export function iniciarReparacion(datos: Datos, ctx: Contexto, procesoId: string, observacion?: string): Datos {
  const nuevos = cambiarEstado(datos, ctx, procesoId, 'en_reparacion', { observacion })
  return notificar(nuevos, ctx, { procesoId, evento: 'Inicio de la reparación', funcionalidades: COORDINACION })
}

// EJE-04: el jefe de taller registra la terminación ("Reparado") y se notifica a la coordinación.
export function terminarReparacion(datos: Datos, ctx: Contexto, procesoId: string, observacion?: string): Datos {
  const nuevos = cambiarEstado(datos, ctx, procesoId, 'reparado', { observacion })
  return notificar(nuevos, ctx, { procesoId, evento: 'Trabajos terminados', funcionalidades: COORDINACION })
}

// EJE-04: la coordinación valida por fuera del sistema y aprueba el inicio del control de calidad; se notifica al jefe de taller.
export function pasarAControlCalidad(datos: Datos, ctx: Contexto, procesoId: string, observacion?: string): Datos {
  const nuevos = cambiarEstado(datos, ctx, procesoId, 'en_control_calidad', { observacion })
  return notificar(nuevos, ctx, { procesoId, evento: 'Control de calidad aprobado para iniciar', funcionalidades: JEFE_DE_TALLER })
}

// EJE-03: la coordinación elige cuáles de las actividades autorizadas por la entidad van al taller; esas son las que aparecen en el cuadro
// de actividades del jefe de taller. No cambia el estado y se notifica al jefe de taller. Las que no elija quedan por aprobar.
export function aprobarActividades(datos: Datos, ctx: Contexto, procesoId: string, lineasElegidas: string[]): Datos {
  const proceso = procesoDe(datos, procesoId)
  const porAprobar = lineasPorAprobar(proceso)
  const lineasIds = porAprobar.filter((l) => lineasElegidas.includes(l.id)).map((l) => l.id)
  if (lineasIds.length === 0) return datos
  let nuevos = actualizarProceso(datos, procesoId, (p) => ({ ...p, actividadesAprobadas: [...p.actividadesAprobadas, { fecha: ctx.ahora, usuarioId: ctx.usuarioId, lineasIds }] }))
  nuevos = agregarEvento(nuevos, ctx, { procesoId, tipo: 'aprobacion', descripcion: `Actividades pasadas al taller (${lineasIds.length} de ${porAprobar.length})` })
  return notificar(nuevos, ctx, { procesoId, evento: 'Actividades para el taller', funcionalidades: [...JEFE_DE_TALLER, 'ot_autorizadas'] })
}

// EJE-06 y ENT-02: "Listo para entrega" y se notifica al asesor de servicio.
export function marcarListo(datos: Datos, ctx: Contexto, procesoId: string, motivo?: string): Datos {
  const nuevos = cambiarEstado(datos, ctx, procesoId, 'listo_entrega', { observacion: motivo })
  return notificar(nuevos, ctx, { procesoId, evento: 'Vehículo listo para entrega', funcionalidades: ASESOR })
}

// EJE-06: regreso a reparación; el jefe de taller avisa en persona al mecánico.
export function regresarAReparacion(datos: Datos, ctx: Contexto, procesoId: string, observacion?: string): Datos {
  const nuevos = cambiarEstado(datos, ctx, procesoId, 'en_reparacion', { observacion })
  return notificar(nuevos, ctx, { procesoId, evento: 'Regreso a reparación', funcionalidades: JEFE_DE_TALLER })
}

// REC-09: salida sin atención desde "Ingresado" o "Habilitado para diagnóstico".
export function salidaSinAtencion(datos: Datos, ctx: Contexto, procesoId: string, motivo: string): Datos {
  const nuevos = cambiarEstado(datos, ctx, procesoId, 'listo_entrega', { observacion: `Salida sin atención: ${motivo}` })
  return notificar(nuevos, ctx, { procesoId, evento: 'Vehículo listo para entrega', funcionalidades: ASESOR })
}

// REC-09: el ingreso anulado no se puede modificar ni reactivar.
export function anularIngreso(datos: Datos, ctx: Contexto, procesoId: string, motivo: string): Datos {
  const nuevos = cambiarEstado(datos, ctx, procesoId, 'anulado', { observacion: motivo })
  return { ...nuevos, kilometrajes: nuevos.kilometrajes.filter((k) => k.procesoId !== procesoId) }
}

// REC-08 punto 3: la orden de servicio se puede adjuntar después del ingreso.
export function adjuntarOrdenServicio(datos: Datos, ctx: Contexto, procesoId: string, archivos: Archivo[]): Datos {
  const nuevos = actualizarProceso(datos, procesoId, (p) => ({ ...p, ingreso: { ...p.ingreso, ordenServicio: [...p.ingreso.ordenServicio, ...archivos], sinOrdenServicio: false } }))
  return agregarEvento(nuevos, ctx, { procesoId, tipo: 'orden', descripcion: 'Orden de servicio adjuntada', soporte: archivos })
}

// PAT-11: la coordinación registra el número, la fecha y los datos propios de la orden de servicio;
// cada cambio queda en el historial.
export function guardarOrdenServicio(datos: Datos, ctx: Contexto, procesoId: string, orden: Proceso['ordenServicio'], nombres: Record<string, string>): Datos {
  const anterior = procesoDe(datos, procesoId).ordenServicio
  let nuevos = actualizarProceso(datos, procesoId, (p) => ({ ...p, ordenServicio: orden }))
  const cambios: { campo: string; antes?: string; despues?: string }[] = []
  if ((anterior.numero ?? '') !== (orden.numero ?? '')) cambios.push({ campo: nombres.numero, antes: anterior.numero, despues: orden.numero })
  if ((anterior.fecha ?? '') !== (orden.fecha ?? '')) cambios.push({ campo: nombres.fecha, antes: anterior.fecha?.slice(0, 10), despues: orden.fecha?.slice(0, 10) })
  for (const [id, valor] of Object.entries(orden.datosPropios)) {
    if ((anterior.datosPropios[id] ?? '') !== valor) cambios.push({ campo: nombres[id] ?? id, antes: anterior.datosPropios[id], despues: valor })
  }
  for (const cambio of cambios) {
    nuevos = agregarEvento(nuevos, ctx, { procesoId, tipo: 'orden', descripcion: cambio.campo, anterior: cambio.antes || 'Vacío', nuevo: cambio.despues || 'Vacío' })
  }
  return nuevos
}

// Mecánico sugerido (HAB-02 y OT-02): servicio externo o, si falla, algoritmo interno. Siempre hay uno.
export function mecanicoSugerido(datos: Datos, proceso: Proceso): string | undefined {
  return sugerirMecanico(datos, proceso).mecanicoId || undefined
}

export type ModoAutorizacion = 'primero' | 'otro'

// HAB-02: "Autorizar diagnóstico" habilita la recepción y deja el diagnóstico por registrar de inmediato para la coordinación administrativa
// (se le notifica; el jefe de taller ya no interviene, 20/11/2026); "Autorizar otro diagnóstico" agrega otro sin cambiar el estado.
// También asigna el mecánico del diagnóstico: el sugerido o, si se elige otro, con justificación obligatoria.
export interface AsignacionDiagnostico {
  mecanicoId: string
  justificacion?: string
}

export function autorizarDiagnostico(datos: Datos, ctx: Contexto, procesoId: string, modo: ModoAutorizacion, asignacion: AsignacionDiagnostico): Datos {
  const sugerencia = sugerirMecanico(datos, procesoDe(datos, procesoId))
  const cambia = asignacion.mecanicoId !== sugerencia.mecanicoId
  const justificacion = cambia ? asignacion.justificacion?.trim() : undefined
  if (!datos.mecanicos.some((m) => m.id === asignacion.mecanicoId && m.activo)) return datos
  if (cambia && !justificacion) return datos
  const nombre = (id: string) => datos.mecanicos.find((m) => m.id === id)?.nombre ?? id

  let nuevos = datos
  if (modo === 'primero') nuevos = cambiarEstado(nuevos, ctx, procesoId, 'habilitado')
  const proceso = procesoDe(nuevos, procesoId)
  const numero = proceso.diagnosticos.length + 1
  nuevos = actualizarProceso(nuevos, procesoId, (p) => ({
    ...p,
    diagnosticos: [
      ...p.diagnosticos,
      {
        id: nuevoId('d'), numero, autorizadoPor: ctx.usuarioId, fechaAutorizacion: ctx.ahora, estado: 'por_registrar', fotos: [],
        mecanicoId: asignacion.mecanicoId, mecanicoSugeridoId: sugerencia.mecanicoId, origenSugerencia: sugerencia.origen, justificacion,
      },
    ],
  }))
  if (modo === 'otro') nuevos = agregarEvento(nuevos, ctx, { procesoId, tipo: 'asignacion', descripcion: `Diagnóstico ${numero} autorizado` })
  nuevos = agregarEvento(
    nuevos,
    ctx,
    cambia
      ? { procesoId, tipo: 'asignacion', descripcion: `Mecánico del diagnóstico ${numero}`, anterior: nombre(sugerencia.mecanicoId), nuevo: nombre(asignacion.mecanicoId), observacion: justificacion }
      : { procesoId, tipo: 'asignacion', descripcion: `Mecánico del diagnóstico ${numero}: ${nombre(asignacion.mecanicoId)} (sugerido)` },
  )
  return notificar(nuevos, ctx, { procesoId, evento: modo === 'primero' ? 'Diagnóstico autorizado' : 'Otro diagnóstico autorizado', funcionalidades: ['diagnostico_crear'] })
}

// HAB-02: no hay botón ni ventana para crear la orden de trabajo. En "Diagnosticado" la hoja abre vacía y la orden nace con la primera
// acción de la coordinación que la necesita: agregar un trabajo o repuesto.
export const ESTADOS_NACE_ORDEN: IdEstado[] = ['habilitado', 'diagnosticado']

// La orden tal como se ve en la hoja antes de existir: número 0 y sin trabajos. Con un solo contrato elegible se muestra asignado.
export function ordenEnBorrador(datos: Datos, proceso: Proceso): OrdenTrabajo {
  const borrador = proceso.ordenBorrador ?? {}
  const elegibles = contratosElegiblesConCategoria(datos, proceso)
  const contratoId = elegibles.find((c) => c.id === borrador.contratoId)?.id ?? (elegibles.length === 1 ? elegibles[0].id : '')
  const vinculacion = datos.vinculaciones.find((v) => v.vehiculoId === proceso.vehiculoId && v.contratoId === contratoId && v.activa)
  return {
    numero: 0,
    contratoId,
    dependenciaId: contratoId ? (borrador.dependenciaId ?? vinculacion?.dependenciaId ?? '') : '',
    tipoMantenimiento: borrador.tipoMantenimiento,
    situacionCobro: borrador.corte ? 'en_corte' : 'pendiente_corte',
    corte: borrador.corte,
    estadoCorte: borrador.corte ? 'abierto' : undefined,
    creadaEn: '',
    mecanicoPorDefecto: borrador.mecanicoPorDefecto,
    razonMecanicoPorDefecto: borrador.razonMecanicoPorDefecto,
    lineas: [],
    respuestas: [],
  }
}

// Lo que impide agregar el primer trabajo o repuesto. "error" cuando no se resuelve desde la hoja.
export function faltaParaNacer(datos: Datos, proceso: Proceso): { texto: string; error: boolean } | undefined {
  const sinContrato = condicionDeContrato(datos, proceso)
  if (sinContrato) return { texto: sinContrato, error: true }
  const orden = ordenEnBorrador(datos, proceso)
  if (!orden.contratoId) return { texto: 'Elija el contrato para agregar trabajos y repuestos', error: false }
  if (!orden.dependenciaId) return { texto: 'Elija la dependencia para agregar trabajos y repuestos', error: false }
  return undefined
}

// PRF-03: la orden toma el siguiente número del contrato y nace "Pendiente de corte", salvo que ya se haya elegido el corte en la hoja.
export function asegurarOrden(datos: Datos, ctx: Contexto, procesoId: string): Datos {
  const proceso = procesoDe(datos, procesoId)
  if (proceso.ot || !ESTADOS_NACE_ORDEN.includes(proceso.estado) || faltaParaNacer(datos, proceso)) return datos
  const borrador = ordenEnBorrador(datos, proceso)
  const numero = datos.siguienteOt[borrador.contratoId] ?? 1
  const nuevos = actualizarProceso({ ...datos, siguienteOt: { ...datos.siguienteOt, [borrador.contratoId]: numero + 1 } }, procesoId, (p) => ({
    ...p,
    ordenBorrador: undefined,
    ot: { ...borrador, numero, creadaEn: ctx.ahora, mecanicoPorDefecto: borrador.mecanicoPorDefecto ?? mecanicoSugerido(datos, proceso) },
  }))
  return agregarEvento(nuevos, ctx, { procesoId, tipo: 'orden', descripcion: `Orden de trabajo ${numero} creada` })
}

// Guarda lo elegido en la hoja mientras la orden no existe.
function guardarBorrador(datos: Datos, procesoId: string, cambio: BorradorOrden): Datos {
  return actualizarProceso(datos, procesoId, (p) => ({ ...p, ordenBorrador: { ...p.ordenBorrador, ...cambio } }))
}

// Con varios contratos se elige en la hoja. Al cambiarlo, la dependencia y el corte vuelven a los del contrato nuevo.
export function elegirContratoDeOrden(datos: Datos, procesoId: string, contratoId: string): Datos {
  if (procesoDe(datos, procesoId).ot) return datos
  return guardarBorrador(datos, procesoId, { contratoId, dependenciaId: undefined, corte: undefined })
}

export function elegirDependenciaDeOrden(datos: Datos, procesoId: string, dependenciaId: string): Datos {
  if (procesoDe(datos, procesoId).ot) return datos
  return guardarBorrador(datos, procesoId, { dependenciaId })
}

export function resumenParaIniciar(proceso: Proceso) {
  return {
    aprobadas: lineasAprobadas(proceso).length,
    pendientes: lineasPendientesRespuesta(proceso).length,
    destinatarios: ['Coordinación administrativa'],
  }
}

// REC-06 punto 4 y punto 7: la firma del usuario se guarda en su usuario y se precarga en los formularios siguientes.
export function guardarFirmaUsuario(datos: Datos, usuarioId: string, imagen: string): Datos {
  return { ...datos, usuarios: datos.usuarios.map((u) => (u.id === usuarioId ? { ...u, firma: imagen } : u)) }
}

export interface NuevoIngreso {
  sedeId: string
  entidadId: string
  vehiculoId?: string
  vehiculo: DatosIngreso['vehiculo']
  vehiculoNoRegistrado: boolean
  vehiculoInactivo: boolean
  kilometraje?: number
  noEnciende: boolean
  observacionNoEnciende?: string
  kilometrajeInferior?: { observacion?: string; ultimo: number }
  falla: string
  observacionesConductor?: string
  ordenServicio: Archivo[]
  fotos: Archivo[]
  inventario?: RegistroInventario[]
  firmaConductor: Firma
  firmaAsesor: Firma
}

// REC-02 punto 9, REC-03 y REC-04: crea el proceso en "Ingresado" con su consecutivo y avisa a la coordinación.
export function crearIngreso(datos: Datos, ctx: Contexto, nuevo: NuevoIngreso): { datos: Datos; procesoId: string; consecutivo: number } {
  const consecutivo = datos.siguienteConsecutivo
  const procesoId = `p-${consecutivo}`
  const sinOrdenServicio = nuevo.ordenServicio.length === 0
  const ingreso: DatosIngreso = {
    fecha: ctx.ahora,
    asesorId: ctx.usuarioId,
    vehiculo: nuevo.vehiculo,
    vehiculoNoRegistrado: nuevo.vehiculoNoRegistrado,
    vehiculoInactivo: nuevo.vehiculoInactivo,
    kilometraje: nuevo.noEnciende ? undefined : nuevo.kilometraje,
    noEnciende: nuevo.noEnciende,
    observacionNoEnciende: nuevo.noEnciende ? nuevo.observacionNoEnciende : undefined,
    kilometrajeInferior: nuevo.kilometrajeInferior ? { confirmado: true, ...nuevo.kilometrajeInferior } : undefined,
    falla: nuevo.falla,
    observacionesConductor: nuevo.observacionesConductor,
    ordenServicio: nuevo.ordenServicio,
    sinOrdenServicio,
    fotos: nuevo.fotos,
    inventario: nuevo.inventario,
    firmaConductor: nuevo.firmaConductor,
    firmaAsesor: nuevo.firmaAsesor,
  }
  const proceso: Proceso = {
    id: procesoId,
    consecutivo,
    vehiculoId: nuevo.vehiculoId ?? '',
    entidadId: nuevo.entidadId,
    sedeId: nuevo.sedeId,
    estado: 'ingresado',
    fechaIngreso: ctx.ahora,
    fechaEstado: ctx.ahora,
    ingreso,
    ordenServicio: { datosPropios: {} },
    alertaKilometraje: Boolean(nuevo.kilometrajeInferior),
    diagnosticos: [],
    envios: [],
    actividadesAprobadas: [],
    controles: [],
  }
  let nuevos: Datos = {
    ...datos,
    procesos: [...datos.procesos, proceso],
    siguienteConsecutivo: consecutivo + 1,
    ultimaSedeUsada: { ...datos.ultimaSedeUsada, [ctx.usuarioId]: nuevo.sedeId },
  }
  if (nuevo.vehiculoId && ingreso.kilometraje !== undefined) {
    nuevos = {
      ...nuevos,
      kilometrajes: [
        ...nuevos.kilometrajes,
        {
          id: nuevoId('km'),
          vehiculoId: nuevo.vehiculoId,
          procesoId,
          fecha: ctx.ahora,
          origen: 'ingreso',
          kilometraje: ingreso.kilometraje,
          inferior: Boolean(nuevo.kilometrajeInferior),
          estadoAlerta: nuevo.kilometrajeInferior ? 'pendiente' : undefined,
        },
      ],
    }
  }
  nuevos = agregarEvento(nuevos, ctx, { procesoId, tipo: 'estado', estadoNuevo: 'ingresado' })
  nuevos = notificar(nuevos, ctx, { procesoId, evento: 'Nuevo ingreso', funcionalidades: COORDINACION })
  if (sinOrdenServicio) nuevos = notificar(nuevos, ctx, { procesoId, evento: 'Ingreso sin orden de servicio', funcionalidades: COORDINACION })
  if (nuevo.kilometrajeInferior) nuevos = notificar(nuevos, ctx, { procesoId, evento: 'Kilometraje inferior al último registrado', funcionalidades: COORDINACION })
  if (nuevo.vehiculoNoRegistrado) nuevos = notificar(nuevos, ctx, { procesoId, evento: 'Ingreso de un vehículo no registrado', funcionalidades: COORDINACION })
  if (nuevo.vehiculoInactivo) nuevos = notificar(nuevos, ctx, { procesoId, evento: 'Ingreso de un vehículo inactivo', funcionalidades: COORDINACION })
  return { datos: nuevos, procesoId, consecutivo }
}

// DIA-01 a DIA-03: registro y actualización del diagnóstico por la coordinación administrativa, con la foto de la hoja del mecánico.
// El primer diagnóstico registrado pasa el proceso de "Habilitado para diagnóstico" a "Diagnosticado" (20/11/2026).
export function registrarDiagnostico(
  datos: Datos,
  ctx: Contexto,
  procesoId: string,
  diagnosticoId: string,
  registro: { fotos: Archivo[] },
): Datos {
  const proceso = procesoDe(datos, procesoId)
  const diagnostico = proceso.diagnosticos.find((d) => d.id === diagnosticoId)
  if (!diagnostico) return datos
  const actualizacion = diagnostico.estado === 'registrado'
  let nuevos = actualizarProceso(datos, procesoId, (p) => ({
    ...p,
    diagnosticos: p.diagnosticos.map((d) =>
      d.id === diagnosticoId ? { ...d, ...registro, estado: 'registrado', fechaRegistro: actualizacion ? d.fechaRegistro : ctx.ahora } : d,
    ),
  }))
  if (actualizacion) return agregarEvento(nuevos, ctx, { procesoId, tipo: 'orden', descripcion: `Diagnóstico ${diagnostico.numero} actualizado` })
  nuevos = agregarEvento(nuevos, ctx, { procesoId, tipo: 'orden', descripcion: `Diagnóstico ${diagnostico.numero} registrado` })
  if (proceso.estado === 'habilitado') nuevos = cambiarEstado(nuevos, ctx, procesoId, 'diagnosticado')
  return nuevos
}

// OT-03: la orden siempre se puede ajustar desde el área administrativa mientras no tenga corte o su corte esté "Abierto".
// Antes de la respuesta de la entidad se edita sin motivo; después, con motivo (solo reducir o retirar; un aumento es un ítem nuevo).
export function modoEdicionOrden(proceso: Proceso): 'libre' | 'con_motivo' | 'solo_lectura' {
  const ot = proceso.ot
  if (ot?.corte && ot.estadoCorte !== 'abierto') return 'solo_lectura'
  switch (proceso.estado) {
    case 'diagnosticado':
    case 'pendiente_respuesta':
      // Antes de la respuesta de la entidad (también mientras responde) se edita sin motivo.
      return 'libre'
    case 'no_autorizado':
    case 'autorizado':
    case 'autorizado_parcialmente':
    case 'en_reparacion':
    case 'reparado':
    case 'en_control_calidad':
    case 'listo_entrega':
    case 'entregado':
      return 'con_motivo'
    default:
      return 'solo_lectura'
  }
}

// OT-03: lo que la entidad aún no ha respondido se edita libremente; solo lo aprobado se ajusta con motivo (reducir o retirar).
export function modoEdicionLinea(proceso: Proceso, linea: LineaOrden): 'libre' | 'con_motivo' | 'solo_lectura' {
  const modo = modoEdicionOrden(proceso)
  if (modo === 'con_motivo' && linea.respuesta === 'pendiente') return 'libre'
  // Si el proceso volvió a "Pendiente de respuesta" desde "No autorizado", lo que la entidad ya respondió se ajusta con motivo.
  if (modo === 'libre' && linea.respuesta !== 'pendiente') return 'con_motivo'
  return modo
}

// OT-03: desde "En control de calidad" no se agregan ítems a la orden de trabajo.
export function puedeAgregarEnOrden(proceso: Proceso): boolean {
  return modoEdicionOrden(proceso) !== 'solo_lectura' && !['en_control_calidad', 'listo_entrega', 'entregado'].includes(proceso.estado)
}

export type NuevaLinea = Omit<LineaOrden, 'id' | 'respuesta' | 'agregadaDespuesDeAutorizar'>

// OT-01 puntos 10 a 12 y OT-03 punto 4: después de la autorización la línea queda pendiente de respuesta.
export function agregarLinea(datosPrevios: Datos, ctx: Contexto, procesoId: string, nueva: NuevaLinea): Datos {
  const datos = asegurarOrden(datosPrevios, ctx, procesoId)
  const proceso = procesoDe(datos, procesoId)
  if (!proceso.ot) return datosPrevios
  const despues = modoEdicionOrden(proceso) === 'con_motivo'
  const linea: LineaOrden = { ...nueva, id: nuevoId('l'), respuesta: 'pendiente', agregadaDespuesDeAutorizar: despues || undefined }
  const nuevos = actualizarProceso(datos, procesoId, (p) => ({ ...p, ot: p.ot && { ...p.ot, lineas: [...p.ot.lineas, linea] } }))
  return agregarEvento(nuevos, ctx, {
    procesoId,
    tipo: 'orden',
    descripcion: `${nueva.origen === 'no_contemplado' ? 'No contemplado agregado' : 'Trabajo o repuesto agregado'}: ${nueva.descripcion}`,
    nuevo: `${nueva.cantidad} ${nueva.unidad}`,
    observacion: nueva.razonCambio ? `Mecánico ${datos.mecanicos.find((m) => m.id === nueva.mecanicoId)?.nombre}: ${nueva.razonCambio}` : undefined,
  })
}

export type CambioNoContemplado = Pick<LineaOrden, 'descripcion' | 'tipo' | 'cantidad' | 'valorUnitario' | 'iva' | 'diagnosticoId' | 'noContemplado'>

// OT-03 punto 2: un no contemplado que la entidad no ha respondido se corrige completo, sin motivo. El historial guarda lo que cambió.
export function modificarNoContemplado(datos: Datos, ctx: Contexto, procesoId: string, lineaId: string, cambio: CambioNoContemplado): Datos {
  const proceso = procesoDe(datos, procesoId)
  const linea = proceso.ot?.lineas.find((l) => l.id === lineaId)
  if (!linea || linea.origen !== 'no_contemplado' || linea.respuesta !== 'pendiente' || modoEdicionLinea(proceso, linea) !== 'libre' || enviadaSinRespuesta(proceso, linea)) return datos
  const resumen = (l: CambioNoContemplado) => [l.descripcion, l.tipo === 'repuesto' ? 'Repuesto' : 'Trabajo', `Cantidad ${l.cantidad}`, `Valor unitario ${moneda(l.valorUnitario)} sin IVA`, `IVA ${l.iva} %`]
  const antes = resumen(linea)
  const despues = resumen(cambio)
  const cambiados = antes.map((_, i) => i).filter((i) => antes[i] !== despues[i])
  const nuevos = actualizarProceso(datos, procesoId, (p) => ({
    ...p,
    ot: p.ot && { ...p.ot, lineas: p.ot.lineas.map((l) => (l.id === lineaId ? { ...l, ...cambio } : l)) },
  }))
  return agregarEvento(nuevos, ctx, {
    procesoId,
    tipo: 'orden',
    descripcion: `No contemplado modificado: ${cambio.descripcion}`,
    anterior: cambiados.length > 0 ? cambiados.map((i) => antes[i]).join(', ') : undefined,
    nuevo: cambiados.length > 0 ? cambiados.map((i) => despues[i]).join(', ') : undefined,
  })
}

// OT-03 puntos 2 y 4: en "Diagnosticado" se ajusta sin motivo; en "Autorizado" y "En reparación", con motivo.
export function ajustarLinea(datos: Datos, ctx: Contexto, procesoId: string, lineaId: string, cambio: { cantidad: number; observacion?: string }, motivo?: string): Datos {
  const linea = procesoDe(datos, procesoId).ot?.lineas.find((l) => l.id === lineaId)
  if (!linea) return datos
  // De lo enviado sin respuesta solo cambia la observación.
  if (cambio.cantidad !== linea.cantidad && enviadaSinRespuesta(procesoDe(datos, procesoId), linea)) return datos
  const nuevos = actualizarProceso(datos, procesoId, (p) => ({
    ...p,
    ot: p.ot && { ...p.ot, lineas: p.ot.lineas.map((l) => (l.id === lineaId ? { ...l, cantidad: cambio.cantidad, observacion: cambio.observacion } : l)) },
  }))
  return agregarEvento(nuevos, ctx, {
    procesoId,
    tipo: 'orden',
    descripcion: `Ajuste de ${linea.descripcion}`,
    anterior: `Cantidad ${linea.cantidad}`,
    nuevo: `Cantidad ${cambio.cantidad}`,
    observacion: motivo,
  })
}

// OT-03 punto 4 (valor): el valor unitario de una línea aprobada se ajusta según la respuesta de la entidad, con motivo. Los ítems de la oferta
// solo lo permiten si el contrato lo admite; los no contemplados siempre. El ajuste aplica a la orden de trabajo y no cambia la oferta.
export function puedeAjustarValor(datos: Datos, proceso: Proceso, linea: LineaOrden): boolean {
  if (linea.respuesta !== 'aprobado' || modoEdicionLinea(proceso, linea) !== 'con_motivo') return false
  return linea.origen === 'no_contemplado' || Boolean(datos.contratos.find((c) => c.id === proceso.ot?.contratoId)?.permiteAjustarValor)
}

export function ajustarValorLinea(datos: Datos, ctx: Contexto, procesoId: string, lineaId: string, valor: number, motivo: string): Datos {
  const linea = procesoDe(datos, procesoId).ot?.lineas.find((l) => l.id === lineaId)
  if (!linea || valor === linea.valorUnitario) return datos
  const nuevos = actualizarProceso(datos, procesoId, (p) => ({
    ...p,
    ot: p.ot && { ...p.ot, lineas: p.ot.lineas.map((l) => (l.id === lineaId ? { ...l, valorUnitario: valor, valorAprobado: valor } : l)) },
  }))
  return agregarEvento(nuevos, ctx, {
    procesoId,
    tipo: 'orden',
    descripcion: `Ajuste del valor de ${linea.descripcion}`,
    anterior: `Valor unitario ${moneda(linea.valorUnitario)} sin IVA`,
    nuevo: `Valor unitario ${moneda(valor)} sin IVA`,
    observacion: motivo,
  })
}

// En "Diagnosticado" el trabajo o repuesto de una línea se cambia por otro ítem de la oferta desde su celda, sin motivo; la línea conserva
// cantidad, diagnóstico, mecánico y observación, y toma descripción, tipo, unidad, valor e IVA del ítem nuevo.
export function reemplazarItemLinea(datos: Datos, ctx: Contexto, procesoId: string, lineaId: string, item: ItemOferta): Datos {
  const linea = procesoDe(datos, procesoId).ot?.lineas.find((l) => l.id === lineaId)
  if (!linea || linea.itemId === item.id || enviadaSinRespuesta(procesoDe(datos, procesoId), linea)) return datos
  const nuevos = actualizarProceso(datos, procesoId, (p) => ({
    ...p,
    ot: {
      ...p.ot!,
      lineas: p.ot!.lineas.map((l) =>
        l.id === lineaId ? { ...l, itemId: item.id, codigo: item.codigo, descripcion: item.descripcion, tipo: item.tipo, unidad: item.unidad, valorUnitario: item.valorSinIva, iva: item.iva } : l,
      ),
    },
  }))
  return agregarEvento(nuevos, ctx, { procesoId, tipo: 'orden', descripcion: 'Trabajo o repuesto cambiado', anterior: linea.descripcion, nuevo: item.descripcion })
}

export function retirarLinea(datos: Datos, ctx: Contexto, procesoId: string, lineaId: string, motivo?: string): Datos {
  const proceso = procesoDe(datos, procesoId)
  const linea = proceso.ot?.lineas.find((l) => l.id === lineaId)
  if (!linea || enviadaSinRespuesta(proceso, linea)) return datos
  const libre = modoEdicionLinea(proceso, linea) === 'libre'
  const nuevos = actualizarProceso(datos, procesoId, (p) => ({
    ...p,
    ot: p.ot && {
      ...p.ot,
      lineas: libre
        ? p.ot.lineas.filter((l) => l.id !== lineaId)
        : p.ot.lineas.map((l) => (l.id === lineaId ? { ...l, retirada: { motivo: motivo ?? '', fecha: ctx.ahora, usuarioId: ctx.usuarioId } } : l)),
    },
  }))
  return agregarEvento(nuevos, ctx, { procesoId, tipo: 'orden', descripcion: `Trabajo o repuesto retirado: ${linea.descripcion}`, observacion: motivo })
}

// OT-02 puntos 3 a 9: cambio del mecánico por línea o de los seleccionados, con razón; se notifica al nuevo.
export function cambiarMecanicoLineas(datos: Datos, ctx: Contexto, procesoId: string, lineaIds: string[], mecanicoId: string, razon: string): Datos {
  const proceso = procesoDe(datos, procesoId)
  const nombre = (id: string) => datos.mecanicos.find((m) => m.id === id)?.nombre ?? id
  const afectadas = proceso.ot?.lineas.filter((l) => lineaIds.includes(l.id) && l.mecanicoId !== mecanicoId) ?? []
  if (afectadas.length === 0) return datos
  // LIQ-02: se guarda de quién era el trabajo o repuesto y si el cambio fue con la reparación ya iniciada.
  const ejecucionIniciada = ['en_reparacion', 'reparado', 'en_control_calidad', 'listo_entrega', 'entregado'].includes(proceso.estado)
  let nuevos = actualizarProceso(datos, procesoId, (p) => ({
    ...p,
    ot: p.ot && {
      ...p.ot,
      lineas: p.ot.lineas.map((l) => (afectadas.some((a) => a.id === l.id) ? { ...l, mecanicoId, razonCambio: razon, reasignada: { de: l.mecanicoId, fecha: ctx.ahora, ejecucionIniciada } } : l)),
    },
  }))
  for (const linea of afectadas) {
    nuevos = agregarEvento(nuevos, ctx, { procesoId, tipo: 'asignacion', descripcion: `Mecánico de ${linea.descripcion}`, anterior: nombre(linea.mecanicoId), nuevo: nombre(mecanicoId), observacion: razon })
  }
  return nuevos
}

// OT-02 puntos 1 y 2: si se elige otro diferente al sugerido, o no hay sugerencia, se registra la razón.
export function cambiarMecanicoPorDefecto(datos: Datos, ctx: Contexto, procesoId: string, mecanicoId: string, razon?: string): Datos {
  const proceso = procesoDe(datos, procesoId)
  if (!proceso.ot) return guardarBorrador(datos, procesoId, { mecanicoPorDefecto: mecanicoId, razonMecanicoPorDefecto: razon })
  const nombre = (id?: string) => datos.mecanicos.find((m) => m.id === id)?.nombre ?? 'Sin mecánico'
  const nuevos = actualizarProceso(datos, procesoId, (p) => ({ ...p, ot: p.ot && { ...p.ot, mecanicoPorDefecto: mecanicoId, razonMecanicoPorDefecto: razon } }))
  return agregarEvento(nuevos, ctx, { procesoId, tipo: 'asignacion', descripcion: 'Mecánico por defecto de la orden de trabajo', anterior: nombre(proceso.ot?.mecanicoPorDefecto), nuevo: nombre(mecanicoId), observacion: razon })
}

// OT-01 punto 14 (alerta de saldo): la coordinación puede cambiar la dependencia de la orden de trabajo.
export function cambiarDependencia(datos: Datos, ctx: Contexto, procesoId: string, dependenciaId: string, motivo: string): Datos {
  const proceso = procesoDe(datos, procesoId)
  const nombre = (id?: string) => datos.dependencias.find((d) => d.id === id)?.nombre ?? ''
  const nuevos = actualizarProceso(datos, procesoId, (p) => ({ ...p, ot: p.ot && { ...p.ot, dependenciaId } }))
  return agregarEvento(nuevos, ctx, { procesoId, tipo: 'dependencia', descripcion: 'Dependencia de la orden de trabajo', anterior: nombre(proceso.ot?.dependenciaId), nuevo: nombre(dependenciaId), observacion: motivo })
}

// El tipo de mantenimiento es informativo: no cambia el proceso, los precios ni la aprobación. Se puede cambiar en cualquier momento y queda en el historial.
export function cambiarTipoMantenimiento(datos: Datos, ctx: Contexto, procesoId: string, tipo: 'preventivo' | 'correctivo'): Datos {
  const ot = procesoDe(datos, procesoId).ot
  if (!ot) return guardarBorrador(datos, procesoId, { tipoMantenimiento: tipo })
  const actual = ot.tipoMantenimiento
  if (actual === tipo) return datos
  const texto = (valor?: 'preventivo' | 'correctivo') => (valor === 'preventivo' ? 'Preventivo' : valor === 'correctivo' ? 'Correctivo' : 'Sin elegir')
  const nuevos = actualizarProceso(datos, procesoId, (p) => ({ ...p, ot: p.ot && { ...p.ot, tipoMantenimiento: tipo } }))
  return agregarEvento(nuevos, ctx, { procesoId, tipo: 'orden', descripcion: 'Tipo de mantenimiento de la orden de trabajo', anterior: texto(actual), nuevo: texto(tipo) })
}

// Asociación al corte de facturación: solo se ofrecen los cortes abiertos del contrato. Sin número, la orden vuelve a "Pendiente de corte".
export function cambiarCorte(datos: Datos, ctx: Contexto, procesoId: string, numero?: number): Datos {
  const proceso = procesoDe(datos, procesoId)
  if (!proceso.ot) {
    const contratoId = ordenEnBorrador(datos, proceso).contratoId
    if (numero !== undefined && !datos.cortes.some((c) => c.contratoId === contratoId && c.numero === numero && c.estado === 'abierto')) return datos
    return guardarBorrador(datos, procesoId, { corte: numero })
  }
  const ot = proceso.ot
  if (ot.corte === numero) return datos
  if (numero !== undefined && !datos.cortes.some((c) => c.contratoId === ot.contratoId && c.numero === numero && c.estado === 'abierto')) return datos
  if (ot.corte !== undefined && ot.estadoCorte !== 'abierto') return datos
  const texto = (valor?: number) => (valor ? `Corte ${valor}` : 'Pendiente de corte')
  const nuevos = actualizarProceso(datos, procesoId, (p) => ({
    ...p,
    ot: p.ot && { ...p.ot, corte: numero, estadoCorte: numero === undefined ? undefined : 'abierto', situacionCobro: numero === undefined ? 'pendiente_corte' : 'en_corte' },
  }))
  return agregarEvento(nuevos, ctx, { procesoId, tipo: 'orden', descripcion: 'Corte de la orden de trabajo', anterior: texto(ot.corte), nuevo: texto(numero) })
}

export interface DecisionLinea {
  lineaId: string
  decision: 'aprobado' | 'rechazado'
  cantidad: number
  valor: number
}

// ENT-01: el resultado lo calcula el sistema a partir de la decisión por línea.
export function resultadoDe(decisiones: { decision?: 'aprobado' | 'rechazado' }[]): 'total' | 'parcial' | 'rechazo' | null {
  if (decisiones.length === 0 || decisiones.some((d) => !d.decision)) return null
  const aprobadas = decisiones.filter((d) => d.decision === 'aprobado').length
  if (aprobadas === decisiones.length) return 'total'
  if (aprobadas === 0) return 'rechazo'
  return 'parcial'
}

// ENT-01: la coordinación elige qué va en el enlace, entre lo pendiente de respuesta, y lo copia; el sistema no envía nada. El proceso pasa a "Pendiente de respuesta".
// Después de la autorización, el enlace lleva solo lo pendiente de respuesta y el estado no cambia; con "No autorizado" y trabajos o
// repuestos nuevos, el proceso vuelve a "Pendiente de respuesta".
export function generarEnlaceDeRespuesta(datos: Datos, ctx: Contexto, procesoId: string, seleccion?: string[]): Datos {
  const proceso = procesoDe(datos, procesoId)
  const lineasIds = lineasPendientesRespuesta(proceso).map((l) => l.id).filter((id) => !seleccion || seleccion.includes(id))
  // Mientras la entidad no responda hay un solo enlace: conserva su dirección y solo cambia lo que lleva.
  const abierto = proceso.envios.find((e) => !e.respondidoEn)
  if (abierto) {
    const igual = lineasIds.length === abierto.lineasIds.length && lineasIds.every((id) => abierto.lineasIds.includes(id))
    if (!seleccion || lineasIds.length === 0 || igual) return datos
    const actualizados = actualizarProceso(datos, procesoId, (p) => ({ ...p, envios: p.envios.map((e) => (e.id === abierto.id ? { ...e, lineasIds } : e)) }))
    return agregarEvento(actualizados, ctx, { procesoId, tipo: 'envio', descripcion: 'Enlace de respuesta actualizado para la entidad' })
  }
  if (seleccion && lineasIds.length === 0) return datos
  const codigo = `${Math.random().toString(36).slice(2, 6)}-${Math.random().toString(36).slice(2, 6)}`
  let nuevos = actualizarProceso(datos, procesoId, (p) => ({
    ...p,
    envios: [...p.envios, { id: nuevoId('e'), codigo, fecha: ctx.ahora, usuarioId: ctx.usuarioId, lineasIds }],
  }))
  nuevos = agregarEvento(nuevos, ctx, { procesoId, tipo: 'envio', descripcion: 'Enlace de respuesta generado para la entidad' })
  if (proceso.estado === 'diagnosticado' || proceso.estado === 'no_autorizado') nuevos = cambiarEstado(nuevos, ctx, procesoId, 'pendiente_respuesta')
  return nuevos
}

export function procesoDeEnlace(datos: Datos, codigo: string): { proceso: Proceso; envioId: string } | undefined {
  for (const proceso of datos.procesos) {
    const envio = proceso.envios.find((e) => e.codigo === codigo)
    if (envio) return { proceso, envioId: envio.id }
  }
  return undefined
}

// ENT-01: el enlace solo lo abre y lo responde, con su sesión, un supervisor activo del contrato de la orden.
export function puedeResponderEnlace(datos: Datos, usuario: Usuario | undefined, proceso: Proceso): boolean {
  return Boolean(usuario && usuario.tipo === 'supervisor' && puede(usuario, 'supervisor_responder') && enAlcance(datos, usuario, proceso))
}

// ENT-01: a quién se le puede enviar la orden.
export function supervisoresDe(datos: Datos, proceso: Proceso): Usuario[] {
  return datos.usuarios.filter((u) => puedeResponderEnlace(datos, u, proceso) && u.permisos.supervisor_responder.recibeNotificaciones)
}

// ENT-01 y PAT-05: avisa en el sistema y por correo a los supervisores del contrato. El aviso abre la orden para responderla.
export function enviarAlSupervisor(datos: Datos, ctx: Contexto, procesoId: string): Datos {
  const proceso = procesoDe(datos, procesoId)
  const envio = proceso.envios.find((e) => !e.respondidoEn)
  const destinatarios = supervisoresDe(datos, proceso)
  if (!envio || destinatarios.length === 0) return datos
  const avisos: Notificacion[] = destinatarios.map((u) => ({
    id: nuevoId('n'),
    usuarioId: u.id,
    fecha: ctx.ahora,
    evento: 'Orden de trabajo por autorizar',
    procesoId,
    ruta: `/respuesta/${envio.codigo}`,
    leida: false,
    correo: true,
  }))
  const marcados = actualizarProceso(datos, procesoId, (p) => ({ ...p, envios: p.envios.map((e) => (e.id === envio.id ? { ...e, enviadoEn: ctx.ahora } : e)) }))
  const conAvisos = { ...marcados, notificaciones: [...marcados.notificaciones, ...avisos] }
  return agregarEvento(conAvisos, ctx, { procesoId, tipo: 'envio', descripcion: `Orden de trabajo enviada a ${destinatarios.map(nombreCompleto).join(', ')}` })
}

// ENT-01: el supervisor responde por el enlace con la sesión iniciada. El sistema calcula el resultado, guarda la respuesta como soporte
// (no se adjuntan archivos), cambia el estado y notifica a la coordinación. La entidad no propone valores.
export function responderPorEnlace(datos: Datos, ctx: Contexto, codigo: string, decisiones: { lineaId: string; decision: 'aprobado' | 'rechazado'; cantidad: number }[]): Datos {
  const encontrado = procesoDeEnlace(datos, codigo)
  if (!encontrado) return datos
  const { proceso, envioId } = encontrado
  const envio = proceso.envios.find((e) => e.id === envioId)!
  const resultado = resultadoDe(decisiones)
  const usuario = datos.usuarios.find((u) => u.id === ctx.usuarioId)
  if (envio.respondidoEn || !resultado || !puedeResponderEnlace(datos, usuario, proceso)) return datos
  // Si la coordinación cambió lo que lleva el enlace, no se acepta una respuesta sobre lo anterior.
  if (decisiones.length !== envio.lineasIds.length || !decisiones.every((d) => envio.lineasIds.includes(d.lineaId))) return datos
  const { ahora, usuarioId } = ctx
  const lineas = proceso.ot?.lineas ?? []
  const detalle = decisiones.map((d) => {
    const linea = lineas.find((l) => l.id === d.lineaId)!
    return { lineaId: d.lineaId, decision: d.decision, cantidad: d.cantidad, valor: linea.valorUnitario, propuestoCantidad: linea.cantidad, propuestoValor: linea.valorUnitario }
  })
  const antesDeResponder = proceso.estado === 'pendiente_respuesta'
  let nuevos = actualizarProceso(datos, proceso.id, (p) => ({
    ...p,
    envios: p.envios.map((e) => (e.id === envioId ? { ...e, respondidoEn: ahora } : e)),
    ot: p.ot && {
      ...p.ot,
      lineas: p.ot.lineas.map((l) => {
        const d = decisiones.find((x) => x.lineaId === l.id)
        if (!d) return l
        return d.decision === 'aprobado' ? { ...l, respuesta: 'aprobado' as const, cantidadAprobada: d.cantidad, valorAprobado: l.valorUnitario } : { ...l, respuesta: 'rechazado' as const }
      }),
      respuestas: [...p.ot.respuestas, { id: nuevoId('r'), fecha: ahora, usuarioId, envioId, resultado, decisiones: detalle }],
    },
  }))
  const autorizadas = decisiones.filter((d) => d.decision === 'aprobado').length
  const texto = { total: 'Autorización total', parcial: `Autorización parcial (${autorizadas} de ${decisiones.length})`, rechazo: 'No autorización total' }[resultado]
  nuevos = agregarEvento(nuevos, ctx, { procesoId: proceso.id, tipo: 'aprobacion', descripcion: texto })
  if (antesDeResponder) {
    const estado = { total: 'autorizado', parcial: 'autorizado_parcialmente', rechazo: 'no_autorizado' }[resultado] as IdEstado
    nuevos = cambiarEstado(nuevos, ctx, proceso.id, estado)
  }
  return notificar(nuevos, ctx, { procesoId: proceso.id, evento: 'Respuesta de la entidad', funcionalidades: COORDINACION })
}

// EJE-05 punto 6: el control de calidad se guarda sin completar; hay un solo control en registro por ronda.
export function guardarControl(datos: Datos, procesoId: string, control: ControlCalidad): Datos {
  return actualizarProceso(datos, procesoId, (p) => ({
    ...p,
    controles: p.controles.some((c) => c.numero === control.numero) ? p.controles.map((c) => (c.numero === control.numero ? control : c)) : [...p.controles, control],
  }))
}

// EJE-05: al completar queda de solo lectura con fecha y usuario y se notifica a la coordinación.
export function completarControl(datos: Datos, ctx: Contexto, procesoId: string, control: ControlCalidad): Datos {
  let nuevos = guardarControl(datos, procesoId, { ...control, completado: { fecha: ctx.ahora, usuarioId: ctx.usuarioId } })
  const sinMarcar = control.verificaciones.filter((v) => !v.marcada).length
  nuevos = agregarEvento(nuevos, ctx, {
    procesoId,
    tipo: 'orden',
    descripcion: `Control de calidad ${control.numero} completado`,
    observacion: sinMarcar > 0 ? `${sinMarcar} sin marcar` : undefined,
  })
  return notificar(nuevos, ctx, { procesoId, evento: 'Control de calidad completado', funcionalidades: COORDINACION })
}

// SAL-01 punto 2: al guardar con las dos firmas, el proceso pasa a "Entregado"; el kilometraje queda en el histórico.
export function registrarSalida(datos: Datos, ctx: Contexto, procesoId: string, salida: Omit<Salida, 'usuarioId' | 'fecha'>, kmInferior: boolean): Datos {
  const proceso = procesoDe(datos, procesoId)
  let nuevos = actualizarProceso(datos, procesoId, (p) => ({ ...p, salida: { ...salida, fecha: ctx.ahora, usuarioId: ctx.usuarioId } }))
  if (proceso.vehiculoId && salida.kilometraje !== undefined) {
    nuevos = {
      ...nuevos,
      kilometrajes: [
        ...nuevos.kilometrajes,
        { id: nuevoId('km'), vehiculoId: proceso.vehiculoId, procesoId, fecha: ctx.ahora, origen: 'salida', kilometraje: salida.kilometraje, inferior: kmInferior, estadoAlerta: kmInferior ? 'pendiente' : undefined },
      ],
    }
  }
  nuevos = cambiarEstado(nuevos, ctx, procesoId, 'entregado', { observacion: `Recibe ${salida.firmaConductor.nombre}, C.C. ${salida.firmaConductor.documento}` })
  if (kmInferior) nuevos = notificar(nuevos, ctx, { procesoId, evento: 'Kilometraje inferior al último registrado', funcionalidades: COORDINACION })
  return notificar(nuevos, ctx, { procesoId, evento: 'Vehículo entregado', funcionalidades: COORDINACION })
}

// SAL-02 punto 5: la coordinación marca el kilometraje de salida como no obligatorio, con motivo.
export function marcarKmSalidaNoObligatorio(datos: Datos, ctx: Contexto, procesoId: string, motivo: string): Datos {
  const nuevos = actualizarProceso(datos, procesoId, (p) => ({ ...p, kmSalidaNoObligatorio: motivo }))
  return agregarEvento(nuevos, ctx, { procesoId, tipo: 'orden', descripcion: 'Kilometraje de salida no obligatorio', observacion: motivo })
}
