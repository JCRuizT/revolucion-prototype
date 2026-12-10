import { ETAPAS, conAutorizacion, esActivo, etapaDe, type Etapa } from './estados'
import { puede } from './permisos'
import type { Categoria, Contrato, Datos, IdEstado, LineaOrden, Proceso, Usuario, Vehiculo, Vinculacion } from './types'

const HORA = 3_600_000

// Datos relacionados del proceso.
export function vehiculoDe(datos: Datos, proceso: Proceso): Vehiculo | undefined {
  return datos.vehiculos.find((v) => v.id === proceso.vehiculoId)
}

export function contratosElegibles(datos: Datos, proceso: Proceso): Contrato[] {
  const sede = datos.sedes.find((s) => s.id === proceso.sedeId)
  const sedePrincipal = sede?.tipo === 'satelite' ? sede.principalId : sede?.id
  return datos.vinculaciones
    .filter((v) => v.vehiculoId === proceso.vehiculoId && v.activa)
    .map((v) => datos.contratos.find((c) => c.id === v.contratoId))
    .filter((c): c is Contrato => Boolean(c && c.activo && c.entidadId === proceso.entidadId && c.sedeId === sedePrincipal))
}

export function categoriasDe(datos: Datos, contratoId: string): Categoria[] {
  return datos.categorias.filter((c) => c.contratoId === contratoId && c.activa)
}

// HAB-02 punto 10: en un contrato con categorías, la vinculación necesita su categoría.
export function vinculacionConCategoria(datos: Datos, vinculacion: Vinculacion): boolean {
  return Boolean(vinculacion.categoria) || categoriasDe(datos, vinculacion.contratoId).length === 0
}

export function contratosElegiblesConCategoria(datos: Datos, proceso: Proceso): Contrato[] {
  const vinculadas = datos.vinculaciones.filter((v) => v.vehiculoId === proceso.vehiculoId && v.activa)
  return contratosElegibles(datos, proceso).filter((c) => vinculadas.some((v) => v.contratoId === c.id && vinculacionConCategoria(datos, v)))
}

export function contratoDe(datos: Datos, proceso: Proceso): Contrato | undefined {
  if (proceso.ot) return datos.contratos.find((c) => c.id === proceso.ot?.contratoId)
  const elegibles = contratosElegibles(datos, proceso)
  return elegibles.length === 1 ? elegibles[0] : undefined
}

export function lineasVigentes(proceso: Proceso): LineaOrden[] {
  return proceso.ot?.lineas.filter((l) => !l.retirada) ?? []
}

export function lineasAprobadas(proceso: Proceso): LineaOrden[] {
  return lineasVigentes(proceso).filter((l) => l.respuesta === 'aprobado')
}

// ENT-01: lo que viaja en un enlace que la entidad aún no responde queda fijo: no cambia su descripción, cantidad ni valor, y no se
// retira.
export function enviadaSinRespuesta(proceso: Proceso, linea: LineaOrden): boolean {
  return proceso.envios.some((e) => !e.respondidoEn && e.lineasIds.includes(linea.id))
}

// Trabajos y repuestos agregados después del primer envío que todavía no van en ningún enlace.
export function lineasSinEnviar(proceso: Proceso): LineaOrden[] {
  if (proceso.envios.length === 0) return []
  return lineasPendientesRespuesta(proceso).filter((l) => !proceso.envios.some((e) => e.lineasIds.includes(l.id)))
}

export type SituacionEnvio = 'sin_enviar' | 'enviada' | 'autorizada' | 'no_autorizada'

// ENT-01: en qué va cada trabajo o repuesto frente al supervisor.
export function situacionDeEnvio(proceso: Proceso, linea: LineaOrden): SituacionEnvio {
  if (linea.respuesta === 'aprobado') return 'autorizada'
  if (linea.respuesta === 'rechazado') return 'no_autorizada'
  const abierto = proceso.envios.find((e) => !e.respondidoEn && e.lineasIds.includes(linea.id))
  // Copiar el enlace no cuenta como enviado: solo lo que se envió desde el sistema.
  return abierto?.enviadoEn ? 'enviada' : 'sin_enviar'
}

export function lineasPendientesRespuesta(proceso: Proceso): LineaOrden[] {
  return lineasVigentes(proceso).filter((l) => l.respuesta === 'pendiente')
}

// EJE-03: lo que la entidad autorizó y la coordinación aún no ha aprobado para el taller.
export function lineasPorAprobar(proceso: Proceso): LineaOrden[] {
  const aprobadas = new Set(proceso.actividadesAprobadas.flatMap((a) => a.lineasIds))
  return lineasAprobadas(proceso).filter((l) => !aprobadas.has(l.id))
}

// Líneas que van al taller: las autorizadas cuya aprobación ya hizo la coordinación (cuadro del jefe de taller).
export function lineasDelTaller(proceso: Proceso): LineaOrden[] {
  const aprobadas = new Set(proceso.actividadesAprobadas.flatMap((a) => a.lineasIds))
  return lineasAprobadas(proceso).filter((l) => aprobadas.has(l.id))
}

export function actividadesAprobadas(proceso: Proceso): boolean {
  return proceso.actividadesAprobadas.length > 0
}

// EJE-01 y EJE-03: la entidad ya autorizó y la coordinación aún no ha pasado ninguna actividad al taller.
export function faltaPasarActividades(proceso: Proceso): boolean {
  return conAutorizacion(proceso.estado) && !actividadesAprobadas(proceso)
}

// ENT-01: el envío vigente es el último que la entidad aún no ha respondido.
export function envioPendiente(proceso: Proceso) {
  const ultimo = proceso.envios.at(-1)
  return ultimo && !ultimo.respondidoEn ? ultimo : undefined
}

export function vehiculoRegistradoYVinculado(datos: Datos, proceso: Proceso): boolean {
  const vehiculo = vehiculoDe(datos, proceso)
  if (!vehiculo?.activo) return false
  return datos.vinculaciones.some((v) => v.vehiculoId === vehiculo.id && v.activa)
}

export function ultimoControl(proceso: Proceso) {
  return proceso.controles.at(-1)
}

// EJE-06: cada ronda de reparación tiene su control; cuenta el completado desde la última entrada a "En control de calidad".
export function controlCompleto(proceso: Proceso): boolean {
  const completado = ultimoControl(proceso)?.completado
  if (!completado) return false
  return proceso.estado !== 'en_control_calidad' || completado.fecha >= proceso.fechaEstado
}

// Tiempos y alerta de tiempo (BAN-03, FIN-01).
export function tiempoEnEstado(proceso: Proceso, ahora: number): number {
  return ahora - new Date(proceso.fechaEstado).getTime()
}

export function tiempoEnProceso(proceso: Proceso, ahora: number): number {
  return ahora - new Date(proceso.fechaIngreso).getTime()
}

export function alertaDeTiempo(datos: Datos, proceso: Proceso, ahora: number): { maximoHoras: number } | null {
  const maximo = datos.tiemposMaximos[proceso.estado]
  if (!maximo || !esActivo(proceso.estado)) return null
  return tiempoEnEstado(proceso, ahora) > maximo * HORA ? { maximoHoras: maximo } : null
}

// Alertas 2 a 6 de BAN-03.
export interface AlertasProceso {
  sinOrdenServicio: boolean
  vehiculoNoRegistrado: boolean
  kilometrajeInferior: boolean
  pendientesRespuesta: number
  comprasSinAprobar: number
}

export function alertasDe(datos: Datos, proceso: Proceso): AlertasProceso {
  const activo = esActivo(proceso.estado)
  const comprasSinAprobar = lineasAprobadas(proceso).filter(
    (l) => datos.mecanicos.find((m) => m.id === l.mecanicoId)?.interno && !['oc_aprobada', 'recibida'].includes(l.compra ?? 'sin_solicitud'),
  ).length
  return {
    sinOrdenServicio: activo && !tieneOrdenServicio(proceso),
    vehiculoNoRegistrado: activo && !vehiculoRegistradoYVinculado(datos, proceso),
    kilometrajeInferior: activo && proceso.alertaKilometraje,
    pendientesRespuesta: activo ? lineasPendientesRespuesta(proceso).length : 0,
    comprasSinAprobar: activo && ['autorizado', 'autorizado_parcialmente', 'en_reparacion'].includes(proceso.estado) ? comprasSinAprobar : 0,
  }
}

// EXP-05: el personal interno ve las alertas; el supervisor no.
export function veAlertasInternas(usuario: Usuario): boolean {
  return usuario.tipo === 'taller'
}

// EXP-06: el jefe de taller y el resto del personal ven la alerta de tiempo.
export function veAlertaDeTiempo(usuario: Usuario): boolean {
  return usuario.tipo === 'taller'
}

// Semáforo de la orden (D-40, FIN-06): rojo sin orden de servicio (prevalece), sin color antes de
// "Autorizado" o "Autorizado parcialmente", amarillo de ahí a "Listo para entrega", verde "Entregado".
export type ColorSemaforo = 'rojo' | 'sin_color' | 'amarillo' | 'verde'

// REC-08: la orden de servicio de la entidad cuenta cuando hay un documento adjunto; no hay casilla que la marque.
export function tieneOrdenServicio(proceso: Proceso): boolean {
  return proceso.ingreso.ordenServicio.length > 0
}

export function colorSemaforo(proceso: Proceso): ColorSemaforo {
  if (!tieneOrdenServicio(proceso) && proceso.estado !== 'anulado') return 'rojo'
  if (proceso.estado === 'entregado') return 'verde'
  if (['autorizado', 'autorizado_parcialmente', 'en_reparacion', 'reparado', 'en_control_calidad', 'listo_entrega'].includes(proceso.estado)) return 'amarillo'
  return 'sin_color'
}

export const NOMBRE_COLOR: Record<ColorSemaforo, string> = {
  rojo: 'Falta orden de servicio',
  sin_color: 'Sin autorizar',
  amarillo: 'En proceso',
  verde: 'Entregado',
}

// Alcance de datos (Permisos y alcance por sede; ACC-08).
export function enAlcance(datos: Datos, usuario: Usuario, proceso: Proceso): boolean {
  if (usuario.tipo === 'supervisor') {
    const contrato = contratoDe(datos, proceso)
    return Boolean(contrato && usuario.contratos.includes(contrato.id))
  }
  return usuario.alcanceGlobal || usuario.sedes.includes(proceso.sedeId)
}

// Vista de la bandeja según las funcionalidades del usuario, con unión (vistas por funcionalidad).
export function enVista(datos: Datos, usuario: Usuario, proceso: Proceso): boolean {
  if (!puede(usuario, 'bandeja') || !enAlcance(datos, usuario, proceso)) return false
  if (puede(usuario, 'ingresos_consultar') || puede(usuario, 'ot_consultar')) return true
  if (puede(usuario, 'supervisor_consultar') && usuario.tipo === 'supervisor') return true
  // FIN-05: la gerencia general ve los procesos activos de su alcance, con su estado y su historial.
  if (puede(usuario, 'monitoreo') && !['entregado', 'anulado'].includes(proceso.estado)) return true
  if (puede(usuario, 'ingreso_jefe_consultar')) return true
  if (puede(usuario, 'ot_autorizadas') && ['autorizado', 'autorizado_parcialmente', 'en_reparacion', 'reparado', 'en_control_calidad'].includes(proceso.estado) && actividadesAprobadas(proceso)) return true
  if (puede(usuario, 'ingreso_firmas') && ['ingresado', 'listo_entrega'].includes(proceso.estado)) return true
  return false
}

// Barra de avance (EXP-02): completada, actual, pendiente u omitida.
export type EstadoEtapa = 'completada' | 'actual' | 'pendiente' | 'omitida'

export function etapasDe(datos: Datos, proceso: Proceso): { etapa: Etapa; estado: EstadoEtapa }[] {
  const cambios = datos.historial.filter((h) => h.procesoId === proceso.id && h.tipo === 'estado')
  const omitidas = new Set<Etapa>()
  for (const cambio of cambios) {
    if (cambio.estadoNuevo !== 'listo_entrega') continue
    if (cambio.estadoAnterior === 'ingresado' || cambio.estadoAnterior === 'habilitado') {
      ;(['Diagnóstico', 'Autorización', 'Reparación', 'Calidad'] as Etapa[]).forEach((e) => omitidas.add(e))
    }
    if (cambio.estadoAnterior === 'no_autorizado') {
      omitidas.add('Reparación')
      omitidas.add('Calidad')
    }
  }
  const actual = etapaDe(proceso.estado)
  const indiceActual = actual ? ETAPAS.indexOf(actual) : -1
  return ETAPAS.map((etapa, indice) => {
    if (proceso.estado === 'entregado') return { etapa, estado: omitidas.has(etapa) ? 'omitida' : 'completada' }
    if (indice < indiceActual) return { etapa, estado: omitidas.has(etapa) ? 'omitida' : 'completada' }
    if (indice === indiceActual) return { etapa, estado: 'actual' }
    return { etapa, estado: 'pendiente' }
  })
}

// Gestiones pendientes (BAN-01, textos de la regla 10) y acciones del encabezado (EXP-03, REC-09).
export type IdGestion =
  | 'autorizar_diagnostico'
  | 'enviar_entidad'
  | 'aprobar_actividades'
  | 'iniciar_reparacion'
  | 'terminar_reparacion'
  | 'pasar_calidad'
  | 'hacer_control_calidad'
  | 'marcar_listo'
  | 'regresar_reparacion'
  | 'hacer_diagnostico'
  | 'entregar_vehiculo'
  | 'salida_sin_atencion'
  | 'anular_ingreso'

export const TEXTO_GESTION: Record<IdGestion, string> = {
  autorizar_diagnostico: 'Autorizar diagnóstico',
  enviar_entidad: 'Enviar al supervisor',
  aprobar_actividades: 'Pasar actividades al taller',
  iniciar_reparacion: 'Iniciar reparación',
  terminar_reparacion: 'Terminar reparación',
  pasar_calidad: 'Pasar a control de calidad',
  hacer_control_calidad: 'Hacer control de calidad',
  marcar_listo: 'Marcar listo para entrega',
  regresar_reparacion: 'Regresar a reparación',
  hacer_diagnostico: 'Cargar diagnóstico',
  entregar_vehiculo: 'Entregar vehículo',
  salida_sin_atencion: 'Salida sin atención',
  anular_ingreso: 'Anular el ingreso',
}

// HAB-02: la coordinación puede autorizar otro diagnóstico desde "Habilitado para diagnóstico" hasta "Listo para entrega"; con el proceso
// "Entregado" o "Anulado" no. Autorizarlo no cambia el estado.
export const ESTADOS_OTRO_DIAGNOSTICO: IdEstado[] = [
  'habilitado',
  'diagnosticado',
  'pendiente_respuesta',
  'no_autorizado',
  'autorizado',
  'autorizado_parcialmente',
  'en_reparacion',
  'reparado',
  'en_control_calidad',
  'listo_entrega',
]

// DIA-01 (20/11/2026): la coordinación administrativa registra el diagnóstico apenas se autoriza, en cualquier estado en que se pueda
// autorizar otro, incluido "Habilitado para diagnóstico" (sin "Iniciar diagnóstico" ni "En diagnóstico").
export const ESTADOS_PARA_REGISTRAR_DIAGNOSTICO: IdEstado[] = ESTADOS_OTRO_DIAGNOSTICO

// DIA-01: la coordinación administrativa registra el diagnóstico que se autorizó.
export function diagnosticoPendiente(proceso: Proceso) {
  return proceso.diagnosticos.find((d) => d.estado === 'por_registrar')
}

// ENT-01 y ENT-02: con "No autorizado" el vehículo puede salir sin reparación o, si la entidad acepta revisar trabajos o repuestos
// nuevos, volver a "Pendiente de respuesta".
export function esSalidaSinReparacion(proceso: Proceso): boolean {
  return proceso.estado === 'no_autorizado'
}

export function gestionesPendientes(usuario: Usuario | undefined, proceso: Proceso): IdGestion[] {
  if (!usuario) return []
  const e: IdEstado = proceso.estado
  const lista: IdGestion[] = []
  if (e === 'ingresado' && puede(usuario, 'autorizar_diagnostico')) lista.push('autorizar_diagnostico')
  if (ESTADOS_PARA_REGISTRAR_DIAGNOSTICO.includes(e) && puede(usuario, 'diagnostico_crear') && diagnosticoPendiente(proceso)) {
    lista.push('hacer_diagnostico')
  }
  // ENT-01: el envío del enlace deja el proceso en "Pendiente de respuesta"; la entidad responde por el enlace. En "Diagnosticado" queda
  // pendiente aunque la orden no exista todavía: el botón aparece cuando se cumplen las condiciones.
  if (e === 'diagnosticado' && puede(usuario, 'estados_enviar')) lista.push('enviar_entidad')
  // Mientras la entidad no responda, "Enviar al supervisor" sigue disponible con el mismo enlace.
  if (e === 'pendiente_respuesta' && puede(usuario, 'estados_enviar')) lista.push('enviar_entidad')
  // ENT-01: con "No autorizado" y trabajos o repuestos nuevos pendientes de respuesta, la coordinación también puede copiar el enlace
  // con ellos; el proceso vuelve a "Pendiente de respuesta".
  if (esSalidaSinReparacion(proceso) && lineasPendientesRespuesta(proceso).length > 0 && puede(usuario, 'estados_enviar')) lista.push('enviar_entidad')
  // ENT-02: con "No autorizado", la gestión es pasar el vehículo a "Listo para entrega".
  if (esSalidaSinReparacion(proceso) && puede(usuario, 'estados_listo')) lista.push('marcar_listo')
  if (['autorizado', 'autorizado_parcialmente', 'en_reparacion'].includes(e) && lineasPorAprobar(proceso).length > 0 && puede(usuario, 'estados_actividades')) lista.push('aprobar_actividades')
  if (conAutorizacion(e) && actividadesAprobadas(proceso) && puede(usuario, 'estados_reparacion')) lista.push('iniciar_reparacion')
  if (e === 'en_reparacion' && puede(usuario, 'estados_reparado')) lista.push('terminar_reparacion')
  if (e === 'reparado' && puede(usuario, 'estados_calidad')) lista.push('pasar_calidad')
  if (e === 'en_control_calidad' && !controlCompleto(proceso) && puede(usuario, 'calidad_crear')) lista.push('hacer_control_calidad')
  if (e === 'en_control_calidad' && controlCompleto(proceso) && puede(usuario, 'estados_listo')) lista.push('marcar_listo', 'regresar_reparacion')
  if (e === 'listo_entrega' && puede(usuario, 'ingreso_firmas')) lista.push('entregar_vehiculo')
  return lista
}

export function accionesSecundarias(usuario: Usuario | undefined, proceso: Proceso): IdGestion[] {
  if (!usuario || !['ingresado', 'habilitado'].includes(proceso.estado)) return []
  const lista: IdGestion[] = []
  if (puede(usuario, 'estados_listo')) lista.push('salida_sin_atencion')
  if (puede(usuario, 'estados_anular')) lista.push('anular_ingreso')
  return lista
}

// HAB-02: sin un contrato que se pueda asignar, la hoja dice qué hay que resolver antes de agregar trabajos.
export function condicionDeContrato(datos: Datos, proceso: Proceso): string | undefined {
  if (contratosElegiblesConCategoria(datos, proceso).length > 0) return undefined
  const sinCategoria = datos.vinculaciones.find((v) => v.vehiculoId === proceso.vehiculoId && v.activa && !vinculacionConCategoria(datos, v))
  const numero = sinCategoria ? datos.contratos.find((c) => c.id === sinCategoria.contratoId)?.numero : undefined
  return numero ? 'Asigne la categoría del vehículo en el contrato ' + numero : 'Vehículo vinculado a un contrato de la sucursal'
}

// EXP-04, tabla 1: condiciones que bloquean.
export interface Condicion {
  texto: string
  cumple: boolean
}

export function condicionesDe(datos: Datos, gestion: IdGestion, proceso: Proceso): Condicion[] {
  switch (gestion) {
    case 'autorizar_diagnostico':
      return [
        { texto: 'Orden de servicio de la entidad', cumple: tieneOrdenServicio(proceso) },
        { texto: 'Vehículo registrado y vinculado a un contrato', cumple: vehiculoRegistradoYVinculado(datos, proceso) },
      ]
    case 'enviar_entidad':
      return proceso.estado === 'no_autorizado'
        ? [{ texto: 'La orden de trabajo tiene al menos un trabajo o repuesto pendiente de respuesta', cumple: lineasPendientesRespuesta(proceso).length > 0 }]
        : [
            { texto: 'La orden de trabajo tiene al menos un trabajo o repuesto', cumple: lineasVigentes(proceso).length > 0 },
            // Solo antes del primer envío: sin tipo de mantenimiento la entidad no recibe la orden.
            ...(proceso.estado === 'diagnosticado' ? [{ texto: 'Tipo de mantenimiento', cumple: Boolean(proceso.ot?.tipoMantenimiento) }] : []),
          ]
    case 'aprobar_actividades':
      return [{ texto: 'La orden de trabajo tiene al menos un trabajo o repuesto autorizado', cumple: lineasPorAprobar(proceso).length > 0 }]
    case 'iniciar_reparacion':
      return [
        { texto: 'Las actividades están aprobadas por la coordinación', cumple: actividadesAprobadas(proceso) },
        { texto: 'La orden de trabajo tiene al menos un trabajo o repuesto autorizado', cumple: lineasAprobadas(proceso).length > 0 },
      ]
    case 'marcar_listo':
      return proceso.estado === 'en_control_calidad' ? [{ texto: 'Control de calidad completo', cumple: controlCompleto(proceso) }] : []
    case 'regresar_reparacion': {
      const control = ultimoControl(proceso)
      const sinMarcar = Boolean(control?.verificaciones.some((v) => !v.marcada))
      return [{ texto: 'Control de calidad completo con trabajos o repuestos sin marcar', cumple: Boolean(control?.completado) && sinMarcar }]
    }
    default:
      return []
  }
}

// EXP-04, tabla 2: alertas que no bloquean, en la confirmación.
export function alertasNoBloqueantes(datos: Datos, gestion: IdGestion, proceso: Proceso): string[] {
  if (gestion === 'iniciar_reparacion') {
    const n = alertasDe(datos, proceso).comprasSinAprobar
    return n > 0 ? [`${n} ${n === 1 ? 'línea' : 'líneas'} de INTERNO sin orden de compra aprobada o recibida`] : []
  }
  if (gestion === 'terminar_reparacion') {
    // Se separa lo que no se ha enviado de lo que la entidad todavía no responde. Ninguna de las dos impide terminar.
    const sinEnviar = lineasSinEnviar(proceso).length
    const pendientes = lineasPendientesRespuesta(proceso).length - sinEnviar
    const frase = (n: number, final: string) => `La orden de trabajo tiene ${n} ${n === 1 ? 'trabajo o repuesto' : 'trabajos o repuestos'} ${final}`
    return [
      ...(sinEnviar > 0 ? [frase(sinEnviar, 'sin enviar a la entidad')] : []),
      ...(pendientes > 0 ? [frase(pendientes, `${pendientes === 1 ? 'pendiente' : 'pendientes'} de respuesta de la entidad`)] : []),
    ]
  }
  if (gestion === 'marcar_listo') {
    const sinMarcar = ultimoControl(proceso)?.verificaciones.filter((v) => !v.marcada) ?? []
    if (sinMarcar.length === 0) return []
    const nombres = sinMarcar.map((v) => proceso.ot?.lineas.find((l) => l.id === v.lineaId)?.descripcion).join(', ')
    return [`${sinMarcar.length} ${sinMarcar.length === 1 ? 'trabajo o repuesto sin marcar' : 'trabajos o repuestos sin marcar'}: ${nombres}`]
  }
  return []
}

// Valores de la orden de trabajo (OT-03): valor unitario sin IVA y total con IVA.
export function totalesDe(lineas: LineaOrden[], usarAprobado = false) {
  let subtotal = 0
  let iva = 0
  for (const linea of lineas) {
    const cantidad = usarAprobado ? (linea.cantidadAprobada ?? linea.cantidad) : linea.cantidad
    const valor = usarAprobado ? (linea.valorAprobado ?? linea.valorUnitario) : linea.valorUnitario
    subtotal += cantidad * valor
    iva += cantidad * valor * (linea.iva / 100)
  }
  return { subtotal: Math.round(subtotal), iva: Math.round(iva), total: Math.round(subtotal + iva) }
}

// REC-02 y REC-04: consulta del vehículo por placa o sigla y su último kilometraje registrado.
export function normalizarPlaca(texto: string): string {
  return texto.toUpperCase().replace(/[^A-Z0-9]/g, '')
}

export function buscarVehiculo(datos: Datos, texto: string): Vehiculo | undefined {
  const buscado = normalizarPlaca(texto)
  if (!buscado) return undefined
  return datos.vehiculos.find((v) => normalizarPlaca(v.placa) === buscado || (v.sigla && normalizarPlaca(v.sigla) === buscado))
}

export function procesosActivosDelVehiculo(datos: Datos, placa: string, vehiculoId?: string): Proceso[] {
  const buscada = normalizarPlaca(placa)
  return datos.procesos.filter(
    (p) => esActivo(p.estado) && ((vehiculoId && p.vehiculoId === vehiculoId) || normalizarPlaca(p.ingreso.vehiculo.placa) === buscada),
  )
}

// El último registro es el más reciente de los procesos anteriores (ingreso, prueba de ruta o salida); los anulados no cuentan.
export function ultimoKilometraje(datos: Datos, vehiculoId: string): { kilometraje: number; fecha: string; ot?: number } | undefined {
  const anulados = new Set(datos.procesos.filter((p) => p.estado === 'anulado').map((p) => p.id))
  const registros = datos.kilometrajes
    .filter((k) => k.vehiculoId === vehiculoId && !(k.procesoId && anulados.has(k.procesoId)))
    .sort((a, b) => b.fecha.localeCompare(a.fecha))
  const [ultimo] = registros
  if (!ultimo) return undefined
  const proceso = datos.procesos.find((p) => p.id === ultimo.procesoId)
  return { kilometraje: ultimo.kilometraje, fecha: ultimo.fecha, ot: proceso?.ot?.numero }
}

export function entidadesDelVehiculo(datos: Datos, vehiculoId: string): string[] {
  const ids = datos.vinculaciones
    .filter((v) => v.vehiculoId === vehiculoId && v.activa)
    .map((v) => datos.contratos.find((c) => c.id === v.contratoId)?.entidadId)
    .filter((id): id is string => Boolean(id))
  return [...new Set(ids)].filter((id) => datos.entidades.some((e) => e.id === id && e.activa))
}
