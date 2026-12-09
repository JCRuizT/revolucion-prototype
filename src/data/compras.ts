import { actualizarProceso, agregarEvento, nuevoId, notificar, procesoDe, type Contexto } from './acciones'
import type {
  Archivo,
  CondicionPago,
  CotizacionProveedor,
  Datos,
  LineaOrden,
  LineaSolicitud,
  MotivoNovedad,
  OrdenCompra,
  Proceso,
  RespuestaCotizacion,
  SituacionCompra,
  Solicitud,
} from './types'

// COM-01 a COM-12: solicitudes de compra, cotización por proveedor, cuadro de control, órdenes de compra, aprobación, envío al proveedor,
// llegada, pagos y alertas. Solo para los trabajos y repuestos asignados al mecánico "INTERNO".

export const ESTADOS_PARA_SOLICITAR = ['diagnosticado', 'autorizado', 'autorizado_parcialmente', 'en_reparacion']
export const ESTADOS_PARA_ORDEN_DE_COMPRA = ['autorizado', 'autorizado_parcialmente', 'en_reparacion']

export const TEXTO_ESTADO_SOLICITUD: Record<Solicitud['estado'], string> = { solicitada: 'Solicitada', en_cotizacion: 'En cotización', cotizada: 'Cotizada' }
export const TEXTO_ESTADO_OC: Record<OrdenCompra['estado'], string> = {
  borrador: 'Borrador',
  en_aprobacion: 'En aprobación',
  aprobada: 'Aprobada',
  recibida: 'Recibida',
  anulada: 'Anulada',
}
export const TEXTO_NOVEDAD: Record<MotivoNovedad, string> = { equivocado: 'Equivocado', defectuoso: 'Defectuoso', faltante: 'Faltante' }

// En qué va una solicitud. Con órdenes de compra por generar no lleva texto: se ve el botón para generarlas.
export type EtapaSolicitud = '' | 'Por cotizar' | 'Esperando autorización' | 'Órdenes de compra creadas'
export function etapaSolicitud(datos: Datos, solicitud: Solicitud): EtapaSolicitud {
  if (solicitud.estado !== 'cotizada') return 'Por cotizar'
  if (lineasPorGenerar(datos, solicitud).length > 0) return ''
  const ids = new Set(solicitud.lineas.map((l) => l.lineaId))
  return datos.ordenesCompra.some((o) => o.lineas.some((l) => ids.has(l.lineaId))) ? 'Órdenes de compra creadas' : 'Esperando autorización'
}

export const CONDICIONES_PAGO: CondicionPago[] = ['Anticipado', 'Contra entrega', 'Crédito']
const DIAS_AVISO_CREDITO = 3

export const numeroSolicitud = (numero: number) => String(numero).padStart(4, '0')
export const numeroOrdenCompra = (numero: number) => `OC-${String(numero).padStart(4, '0')}`
// El borrador y la orden en aprobación no tienen número: lo asigna el sistema al aprobar.
export const etiquetaOrden = (orden: OrdenCompra) => (orden.numero ? numeroOrdenCompra(orden.numero) : 'Sin número')

const esInterno = (datos: Datos, linea: LineaOrden) => Boolean(datos.mecanicos.find((m) => m.id === linea.mecanicoId)?.interno)

export function lineaDe(proceso: Proceso, lineaId: string): LineaOrden | undefined {
  return proceso.ot?.lineas.find((l) => l.id === lineaId)
}

// COM-01 punto 1: trabajos y repuestos de INTERNO sin solicitud vigente, con el proceso entre "Diagnosticado" y "En reparación".
export function lineasSolicitables(datos: Datos, proceso: Proceso): LineaOrden[] {
  if (!proceso.ot || !ESTADOS_PARA_SOLICITAR.includes(proceso.estado)) return []
  return proceso.ot.lineas.filter((l) => !l.retirada && l.respuesta !== 'rechazado' && esInterno(datos, l) && (l.compra ?? 'sin_solicitud') === 'sin_solicitud')
}

// COM-03 punto 1: trabajos y repuestos autorizados de INTERNO que todavía no están en una orden de compra vigente.
export function lineasParaOrdenDeCompra(datos: Datos, proceso: Proceso): LineaOrden[] {
  if (!proceso.ot || !ESTADOS_PARA_ORDEN_DE_COMPRA.includes(proceso.estado)) return []
  const enOrden = new Set(datos.ordenesCompra.filter((o) => o.procesoId === proceso.id && o.estado !== 'anulada').flatMap((o) => o.lineas.map((l) => l.lineaId)))
  return proceso.ot.lineas.filter((l) => !l.retirada && l.respuesta === 'aprobado' && esInterno(datos, l) && !enOrden.has(l.id))
}

export const solicitudesDe = (datos: Datos, procesoId: string) => datos.solicitudes.filter((s) => s.procesoId === procesoId)
export const ordenesDe = (datos: Datos, procesoId: string) => datos.ordenesCompra.filter((o) => o.procesoId === procesoId)

// COM-01 punto 5: la pestaña Compras muestra una fila por trabajo o repuesto con el paso en que va, ordenada por urgencia.
export type PasoCompra = 'atrasado' | 'sin_pedir' | 'por_comprar' | 'cotizando' | 'por_llegar' | 'llego'
export type EsperaCompra = 'borrador' | 'aprobacion' | 'sin_orden' | 'sin_autorizar'

const URGENCIA: PasoCompra[] = ['atrasado', 'sin_pedir', 'por_comprar', 'cotizando', 'por_llegar', 'llego']

export interface FilaCompra {
  lineaId: string
  descripcion: string
  tipo: LineaOrden['tipo']
  cantidad: number
  paso: PasoCompra
  // Según el paso: cuándo se pidió, cuándo llega, cuándo debía llegar o cuándo llegó.
  fecha?: string
  diasAtraso?: number
  // Lo que falta en "por comprar".
  espera?: EsperaCompra
  recibidas?: number
  // Con la orden de compra o con la solicitud cotizada ya se sabe a quién se le compra y cuánto cuesta.
  proveedorId?: string
  costo?: number
  solicitud?: Solicitud
  orden?: OrdenCompra
  anuladas: OrdenCompra[]
}

export function filasDeCompra(datos: Datos, proceso: Proceso, ahora: string): FilaCompra[] {
  const ordenes = ordenesDe(datos, proceso.id)
  const solicitudes = solicitudesDe(datos, proceso.id).sort((a, b) => b.numero - a.numero)
  const vistas = new Set<string>()
  const filas: FilaCompra[] = []

  const agregar = (lineaId: string, solicitud?: Solicitud) => {
    if (vistas.has(lineaId)) return
    const linea = lineaDe(proceso, lineaId)
    const conLinea = ordenes.filter((o) => o.lineas.some((l) => l.lineaId === lineaId))
    // Lo que la entidad rechaza o se retira sale de la compra, salvo que ya tenga una orden.
    if (conLinea.length === 0 && (!linea || linea.retirada || linea.respuesta === 'rechazado')) return
    vistas.add(lineaId)
    const orden = conLinea.find((o) => o.estado !== 'anulada')
    const lineaOrden = orden?.lineas.find((l) => l.lineaId === lineaId)
    const cualquiera = lineaOrden ?? conLinea[0]?.lineas.find((l) => l.lineaId === lineaId)
    const base = {
      lineaId,
      descripcion: linea?.descripcion ?? cualquiera?.descripcion ?? '',
      tipo: linea?.tipo ?? (cualquiera?.tipo === 'S' ? 'mano_obra' : 'repuesto'),
      cantidad: linea?.cantidad ?? cualquiera?.cantidad ?? 1,
      solicitud,
      orden,
      anuladas: conLinea.filter((o) => o.estado === 'anulada'),
    } satisfies Partial<FilaCompra>

    if (orden && lineaOrden) {
      const compra = { ...base, proveedorId: orden.proveedorId, costo: totalLinea(lineaOrden) }
      if (lineaCompleta(lineaOrden)) {
        const llegada = [...orden.llegadas].reverse().find((x) => x.lineas.some((l) => l.id === lineaOrden.id))
        filas.push({ ...compra, paso: 'llego', fecha: llegada?.fecha })
      } else if (orden.estado !== 'aprobada') {
        filas.push({ ...compra, paso: 'por_comprar', espera: orden.estado === 'borrador' ? 'borrador' : 'aprobacion' })
      } else {
        const entrega = lineaOrden.fechaEntrega
        const dias = entrega ? Math.round((new Date(aDia(ahora)).getTime() - new Date(aDia(entrega)).getTime()) / dia) : 0
        filas.push({ ...compra, paso: dias > 0 ? 'atrasado' : 'por_llegar', fecha: entrega, diasAtraso: dias > 0 ? dias : undefined, recibidas: lineaOrden.recibida || undefined })
      }
      return
    }
    if (solicitud && solicitud.estado !== 'cotizada') {
      filas.push({ ...base, paso: 'cotizando', fecha: solicitud.fecha })
      return
    }
    if (!solicitud && lineasSolicitables(datos, proceso).some((l) => l.id === lineaId)) {
      filas.push({ ...base, paso: 'sin_pedir' })
      return
    }
    const sl = solicitud?.lineas.find((l) => l.lineaId === lineaId)
    const elegida = solicitud && sl ? ofertaElegida(datos, solicitud, sl) : undefined
    filas.push({
      ...base,
      paso: 'por_comprar',
      espera: linea?.respuesta === 'pendiente' ? 'sin_autorizar' : 'sin_orden',
      proveedorId: elegida?.proveedorId,
      costo: elegida ? costoOferta(base.cantidad, elegida) : undefined,
    })
  }

  // Primero se recogen en el orden de las solicitudes: lo que falta pedir, las solicitudes de la más reciente a la más antigua y lo que solo tiene orden.
  const pedidas = new Set(solicitudes.flatMap((s) => s.lineas.map((l) => l.lineaId)))
  for (const l of lineasSolicitables(datos, proceso)) if (!pedidas.has(l.id)) agregar(l.id)
  for (const s of solicitudes) for (const l of s.lineas) agregar(l.lineaId, s)
  for (const o of ordenes) for (const l of o.lineas) agregar(l.lineaId)
  // Después se ordenan por urgencia: lo más atrasado y lo que llega antes van primero.
  return filas.sort((a, b) => URGENCIA.indexOf(a.paso) - URGENCIA.indexOf(b.paso) || (b.diasAtraso ?? 0) - (a.diasAtraso ?? 0) || (a.paso === 'por_llegar' ? (a.fecha ?? '').localeCompare(b.fecha ?? '') : 0))
}

// ---------- Valores de una orden de compra ----------

export const totalLinea = (l: OrdenCompra['lineas'][number]) => l.cantidad * l.valor
export const totalOrden = (orden: OrdenCompra) => orden.lineas.reduce((suma, l) => suma + totalLinea(l), 0)
export const pagadoDe = (orden: OrdenCompra) => orden.pagos.reduce((suma, p) => suma + p.valor, 0)
export const saldoDe = (orden: OrdenCompra) => totalOrden(orden) - pagadoDe(orden)

const dia = 24 * 60 * 60 * 1000
const sumarDias = (iso: string, dias: number) => new Date(new Date(iso).getTime() + dias * dia).toISOString()
const aDia = (iso: string) => iso.slice(0, 10)

const lineaCompleta = (l: OrdenCompra['lineas'][number]) => (l.tipo === 'S' ? Boolean(l.servicioHecho) : l.recibida >= l.cantidad)
export const lineasRecibidas = (orden: OrdenCompra) => orden.lineas.filter(lineaCompleta).length

// COM-10: vencimiento del crédito = fecha de aprobación más los días de crédito.
export function vencimientoDe(orden: OrdenCompra): string | undefined {
  if (orden.condicionPago !== 'Crédito' || !orden.aprobada || !orden.diasCredito) return undefined
  return sumarDias(orden.aprobada.fecha, orden.diasCredito)
}

export type EstadoPago = 'Por pagar' | 'Pagada' | 'Vencida'
export function estadoPagoDe(orden: OrdenCompra, ahora: string): EstadoPago {
  if (saldoDe(orden) <= 0) return 'Pagada'
  const vence = vencimientoDe(orden)
  return vence && aDia(vence) < aDia(ahora) ? 'Vencida' : 'Por pagar'
}

export interface AlertasOrden {
  // Días de atraso de la entrega más vencida sin su cantidad completa.
  entrega?: number
  credito?: 'por_vencer' | 'vencido'
}

// COM-12: entrega atrasada y crédito por vencer o vencido.
export function alertasDeOrden(orden: OrdenCompra, ahora: string): AlertasOrden {
  if (orden.estado !== 'aprobada' && orden.estado !== 'recibida') return {}
  const alertas: AlertasOrden = {}
  if (orden.estado === 'aprobada') {
    const atrasos = orden.lineas.filter((l) => !lineaCompleta(l) && l.fechaEntrega && aDia(l.fechaEntrega) < aDia(ahora)).map((l) => Math.round((new Date(aDia(ahora)).getTime() - new Date(aDia(l.fechaEntrega!)).getTime()) / dia))
    if (atrasos.length > 0) alertas.entrega = Math.max(...atrasos)
  }
  const vence = vencimientoDe(orden)
  if (vence && saldoDe(orden) > 0) {
    const faltan = Math.round((new Date(aDia(vence)).getTime() - new Date(aDia(ahora)).getTime()) / dia)
    if (faltan < 0) alertas.credito = 'vencido'
    else if (faltan <= DIAS_AVISO_CREDITO) alertas.credito = 'por_vencer'
  }
  return alertas
}

export function textoAlertas(alertas: AlertasOrden): string[] {
  return [
    ...(alertas.entrega !== undefined ? [`Entrega atrasada ${alertas.entrega} ${alertas.entrega === 1 ? 'día' : 'días'}`] : []),
    ...(alertas.credito === 'por_vencer' ? ['Crédito por vencer'] : []),
    ...(alertas.credito === 'vencido' ? ['Pago vencido'] : []),
  ]
}

export const ultimoEnvio = (orden: OrdenCompra) => orden.envios[orden.envios.length - 1]
export const TEXTO_ENVIO: Record<NonNullable<ReturnType<typeof ultimoEnvio>>['resultado'], string> = { enviada: 'Enviada', sin_correo: 'Sin correo', fallo: 'Falló' }
export function textoEnvio(orden: OrdenCompra): string {
  const e = ultimoEnvio(orden)
  if (!e) return 'Sin enviar'
  if (e.resultado === 'sin_correo') return 'Sin correo'
  if (e.resultado === 'fallo') return 'Falló'
  return e.medio === 'correo' ? 'Enviada por correo' : 'Enviada por otro medio'
}
export const envioPendiente = (orden: OrdenCompra) => {
  const e = ultimoEnvio(orden)
  return orden.estado === 'aprobada' && (!e || e.resultado !== 'enviada')
}

// COM-04: la siguiente acción de cada orden en la lista.
export function pendienteDeOrden(orden: OrdenCompra, esJefeDeCompras = false): string {
  const faltan = orden.lineas.length - lineasRecibidas(orden)
  switch (orden.estado) {
    case 'borrador':
      return 'Enviar a aprobación'
    case 'en_aprobacion':
      return esJefeDeCompras ? 'Aprobar o devolver' : 'Sin pendientes'
    case 'aprobada':
      if (envioPendiente(orden)) return 'Enviar al proveedor'
      if (faltan > 0) return `Recibir ${lineasRecibidas(orden)} de ${orden.lineas.length} líneas`
      return saldoDe(orden) > 0 ? 'Registrar pago' : 'Sin pendientes'
    case 'recibida':
      return saldoDe(orden) > 0 ? 'Registrar pago' : 'Sin pendientes'
    default:
      return 'Sin pendientes'
  }
}

function fijarCompra(datos: Datos, procesoId: string, lineaIds: string[], compra: SituacionCompra): Datos {
  return actualizarProceso(datos, procesoId, (p) => ({ ...p, ot: p.ot && { ...p.ot, lineas: p.ot.lineas.map((l) => (lineaIds.includes(l.id) ? { ...l, compra } : l)) } }))
}

// La situación de cada línea es el paso más avanzado de su compra.
function recalcularCompraDeOrden(datos: Datos, orden: OrdenCompra): Datos {
  let nuevos = datos
  for (const l of orden.lineas) {
    const compra: SituacionCompra =
      orden.estado === 'anulada' || orden.estado === 'borrador'
        ? 'cotizada'
        : lineaCompleta(l)
          ? 'recibida'
          : orden.estado === 'en_aprobacion'
            ? 'oc_aprobacion'
            : 'oc_aprobada'
    nuevos = fijarCompra(nuevos, orden.procesoId, [l.lineaId], compra)
  }
  return nuevos
}

function actualizarSolicitud(datos: Datos, id: string, cambio: (s: Solicitud) => Solicitud): Datos {
  return { ...datos, solicitudes: datos.solicitudes.map((s) => (s.id === id ? cambio(s) : s)) }
}

function actualizarOrden(datos: Datos, id: string, cambio: (o: OrdenCompra) => OrdenCompra): Datos {
  return { ...datos, ordenesCompra: datos.ordenesCompra.map((o) => (o.id === id ? cambio(o) : o)) }
}

const evento = (ctx: Contexto, texto: string, motivo?: string) => ({ fecha: ctx.ahora, usuarioId: ctx.usuarioId, texto, motivo })

// ---------- Solicitud de compra (COM-01) ----------

export function crearSolicitud(datos: Datos, ctx: Contexto, procesoId: string, lineaIds: string[], observacion?: string): { datos: Datos; id: string } {
  const numero = Math.max(0, ...datos.solicitudes.map((s) => s.numero)) + 1
  const solicitud: Solicitud = {
    id: nuevoId('sol'),
    numero,
    procesoId,
    estado: 'solicitada',
    fecha: ctx.ahora,
    usuarioId: ctx.usuarioId,
    observacion: observacion?.trim() || undefined,
    lineas: lineaIds.map((lineaId) => ({ lineaId, respuestas: [] })),
    cotizaciones: [],
  }
  let nuevos: Datos = { ...datos, solicitudes: [...datos.solicitudes, solicitud] }
  nuevos = fijarCompra(nuevos, procesoId, lineaIds, 'solicitada')
  nuevos = agregarEvento(nuevos, ctx, { procesoId, tipo: 'orden', descripcion: `Solicitud de compra ${numeroSolicitud(numero)} creada`, nuevo: `${lineaIds.length} ${lineaIds.length === 1 ? 'trabajo o repuesto' : 'trabajos y repuestos'}` })
  nuevos = notificar(nuevos, ctx, { procesoId, evento: 'Solicitud de compra', funcionalidades: ['compras_cotizar'] })
  return { datos: nuevos, id: solicitud.id }
}

// ---------- Cotización por proveedor (COM-02) ----------

// Las cotizaciones se pueden cambiar mientras ninguno de sus trabajos o repuestos esté en una orden de compra.
export const cotizacionEditable = (datos: Datos, solicitud: Solicitud) => {
  const ids = new Set(solicitud.lineas.map((l) => l.lineaId))
  return !datos.ordenesCompra.some((o) => o.estado !== 'anulada' && o.lineas.some((l) => ids.has(l.lineaId)))
}

// Costo de una oferta: valor unitario sin IVA por la cantidad.
export const costoOferta = (cantidad: number, oferta: RespuestaCotizacion) => cantidad * (oferta.precio ?? 0)

// Con IVA, el valor sin IVA es el escrito entre 1,19, redondeado al peso. Sin IVA, se usa tal como se escribió.
export const valorSinIva = (valor: number, conIva: boolean) => (conIva ? Math.round(valor / 1.19) : valor)

const cantidadDe = (datos: Datos, solicitud: Solicitud, lineaId: string) => lineaDe(procesoDe(datos, solicitud.procesoId), lineaId)?.cantidad ?? 1

// La más económica de un trabajo o repuesto. Con el mismo costo, la que se registró primero.
export function ofertaMasEconomica(cantidad: number, linea: LineaSolicitud): RespuestaCotizacion | undefined {
  let mejor: RespuestaCotizacion | undefined
  for (const r of linea.respuestas) if (r.precio && (!mejor || costoOferta(cantidad, r) < costoOferta(cantidad, mejor))) mejor = r
  return mejor
}

// Oferta elegida: la que se eligió a mano o, si no, la más económica.
export function ofertaElegida(datos: Datos, solicitud: Solicitud, linea: LineaSolicitud): RespuestaCotizacion | undefined {
  const manual = linea.elegidaManual ? linea.respuestas.find((r) => r.proveedorId === linea.elegidaManual) : undefined
  return manual ?? ofertaMasEconomica(cantidadDe(datos, solicitud, linea.lineaId), linea)
}

export const lineaConOferta = (l: LineaSolicitud) => l.respuestas.some((r) => (r.precio ?? 0) > 0)
export const solicitudCompleta = (s: Solicitud) => s.lineas.length > 0 && s.lineas.every(lineaConOferta)

// COM-02: con la primera oferta pasa a "En cotización". Si estaba "Cotizada" y un trabajo se queda sin ofertas, vuelve a "En cotización".
function recalcularEstadoSolicitud(datos: Datos, ctx: Contexto, solicitudId: string): Datos {
  const solicitud = datos.solicitudes.find((s) => s.id === solicitudId)
  if (!solicitud) return datos
  const lineaIds = solicitud.lineas.map((l) => l.lineaId)
  const hayOfertas = solicitud.lineas.some(lineaConOferta)
  const numero = numeroSolicitud(solicitud.numero)
  if (solicitud.estado === 'solicitada' && hayOfertas) {
    const nuevos = actualizarSolicitud(datos, solicitudId, (s) => ({ ...s, estado: 'en_cotizacion' }))
    return agregarEvento(fijarCompra(nuevos, solicitud.procesoId, lineaIds, 'en_cotizacion'), ctx, { procesoId: solicitud.procesoId, tipo: 'orden', descripcion: `Solicitud de compra ${numero} en cotización` })
  }
  if (solicitud.estado === 'en_cotizacion' && !hayOfertas) {
    const nuevos = actualizarSolicitud(datos, solicitudId, (s) => ({ ...s, estado: 'solicitada' }))
    return fijarCompra(nuevos, solicitud.procesoId, lineaIds, 'solicitada')
  }
  if (solicitud.estado === 'cotizada' && !solicitudCompleta(solicitud)) {
    const nuevos = actualizarSolicitud(datos, solicitudId, (s) => ({ ...s, estado: 'en_cotizacion', cotizadaEn: undefined }))
    return fijarCompra(nuevos, solicitud.procesoId, lineaIds, 'en_cotizacion')
  }
  return datos
}

export interface LineaDeCotizacion {
  lineaId: string
  // Valor unitario como lo dio el proveedor, con o sin IVA.
  valor: number
  conIva: boolean
  nota?: string
}

export interface DatosCotizacion {
  proveedorId: string
  soporte?: Archivo[]
  lineas: LineaDeCotizacion[]
}

// COM-02 criterios 1 y 7: agrega o reemplaza la cotización de un proveedor. Un proveedor tiene una sola por solicitud.
export function guardarCotizacionProveedor(datos: Datos, ctx: Contexto, solicitudId: string, cotizacion: DatosCotizacion): Datos {
  const solicitud = datos.solicitudes.find((s) => s.id === solicitudId)
  const validas = cotizacion.lineas.filter((l) => l.valor > 0 && solicitud?.lineas.some((sl) => sl.lineaId === l.lineaId))
  const unicas = new Map(validas.map((l) => [l.lineaId, l]))
  if (!solicitud || !cotizacionEditable(datos, solicitud) || unicas.size === 0) return datos
  const nueva: CotizacionProveedor = { proveedorId: cotizacion.proveedorId, soporte: cotizacion.soporte?.length ? cotizacion.soporte : undefined }
  const nuevos = actualizarSolicitud(datos, solicitudId, (s) => ({
    ...s,
    // Al modificarla conserva su lugar en la lista de cotizaciones registradas.
    cotizaciones: s.cotizaciones.some((c) => c.proveedorId === nueva.proveedorId) ? s.cotizaciones.map((c) => (c.proveedorId === nueva.proveedorId ? nueva : c)) : [...s.cotizaciones, nueva],
    lineas: s.lineas.map((l) => {
      const resto = l.respuestas.filter((r) => r.proveedorId !== cotizacion.proveedorId)
      const dato = unicas.get(l.lineaId)
      const respuestas = dato
        ? [...resto, { proveedorId: cotizacion.proveedorId, precio: valorSinIva(dato.valor, dato.conIva), valorEscrito: dato.valor, conIva: dato.conIva, nota: dato.nota?.trim() || undefined }]
        : resto
      const sigue = l.elegidaManual && respuestas.some((r) => r.proveedorId === l.elegidaManual)
      return { ...l, respuestas, elegidaManual: sigue ? l.elegidaManual : undefined, justificacion: sigue ? l.justificacion : undefined }
    }),
  }))
  return recalcularEstadoSolicitud(nuevos, ctx, solicitudId)
}

// COM-02 criterio 7: "Quitar cotización" elimina todas las ofertas del proveedor y su soporte.
export function quitarCotizacionProveedor(datos: Datos, ctx: Contexto, solicitudId: string, proveedorId: string): Datos {
  const solicitud = datos.solicitudes.find((s) => s.id === solicitudId)
  if (!solicitud || !cotizacionEditable(datos, solicitud)) return datos
  const nuevos = actualizarSolicitud(datos, solicitudId, (s) => ({
    ...s,
    cotizaciones: s.cotizaciones.filter((c) => c.proveedorId !== proveedorId),
    lineas: s.lineas.map((l) => {
      const respuestas = l.respuestas.filter((r) => r.proveedorId !== proveedorId)
      const sigue = l.elegidaManual && respuestas.some((r) => r.proveedorId === l.elegidaManual)
      return { ...l, respuestas, elegidaManual: sigue ? l.elegidaManual : undefined, justificacion: sigue ? l.justificacion : undefined }
    }),
  }))
  return recalcularEstadoSolicitud(nuevos, ctx, solicitudId)
}

// COM-02 criterio 3: elegir la más económica quita la justificación. Elegir otra la exige.
export function elegirOferta(datos: Datos, ctx: Contexto, solicitudId: string, lineaId: string, proveedorId: string, justificacion?: string): Datos {
  const solicitud = datos.solicitudes.find((s) => s.id === solicitudId)
  const linea = solicitud?.lineas.find((l) => l.lineaId === lineaId)
  if (!solicitud || !linea || !cotizacionEditable(datos, solicitud) || !linea.respuestas.some((r) => r.proveedorId === proveedorId)) return datos
  const mejor = ofertaMasEconomica(cantidadDe(datos, solicitud, lineaId), linea)
  const cambio: Partial<LineaSolicitud> =
    mejor?.proveedorId === proveedorId
      ? { elegidaManual: undefined, justificacion: undefined }
      : justificacion?.trim()
        ? { elegidaManual: proveedorId, justificacion: { texto: justificacion.trim(), fecha: ctx.ahora, usuarioId: ctx.usuarioId } }
        : {}
  if (Object.keys(cambio).length === 0) return datos
  return actualizarSolicitud(datos, solicitudId, (s) => ({ ...s, lineas: s.lineas.map((l) => (l.lineaId === lineaId ? { ...l, ...cambio } : l)) }))
}

// COM-02 criterio 5: "Finalizar cotización" pasa la solicitud a "Cotizada" y avisa a la coordinación.
export function finalizarCotizacion(datos: Datos, ctx: Contexto, solicitudId: string): Datos {
  const solicitud = datos.solicitudes.find((s) => s.id === solicitudId)
  if (!solicitud || solicitud.estado !== 'en_cotizacion' || !solicitudCompleta(solicitud) || !cotizacionEditable(datos, solicitud)) return datos
  const lineaIds = solicitud.lineas.map((l) => l.lineaId)
  let nuevos = actualizarSolicitud(datos, solicitudId, (s) => ({ ...s, estado: 'cotizada', cotizadaEn: ctx.ahora, devuelta: undefined }))
  nuevos = fijarCompra(nuevos, solicitud.procesoId, lineaIds, 'cotizada')
  nuevos = agregarEvento(nuevos, ctx, { procesoId: solicitud.procesoId, tipo: 'orden', descripcion: `Solicitud de compra ${numeroSolicitud(solicitud.numero)} cotizada` })
  return notificar(nuevos, ctx, { procesoId: solicitud.procesoId, evento: 'Solicitud de compra cotizada', funcionalidades: ['compras_solicitud'] })
}

// COM-07: la coordinación devuelve la solicitud cotizada, sin órdenes de compra, con un motivo.
export function devolverACotizar(datos: Datos, ctx: Contexto, solicitudId: string, motivo: string): Datos {
  const solicitud = datos.solicitudes.find((s) => s.id === solicitudId)
  if (!solicitud || solicitud.estado !== 'cotizada' || !cotizacionEditable(datos, solicitud) || !motivo.trim()) return datos
  const lineaIds = solicitud.lineas.map((l) => l.lineaId)
  let nuevos = actualizarSolicitud(datos, solicitudId, (s) => ({ ...s, estado: 'en_cotizacion', cotizadaEn: undefined, devuelta: { usuarioId: ctx.usuarioId, fecha: ctx.ahora, motivo: motivo.trim() } }))
  nuevos = fijarCompra(nuevos, solicitud.procesoId, lineaIds, 'en_cotizacion')
  nuevos = agregarEvento(nuevos, ctx, { procesoId: solicitud.procesoId, tipo: 'orden', descripcion: `Solicitud de compra ${numeroSolicitud(solicitud.numero)} devuelta a cotizar`, observacion: motivo.trim() })
  return notificar(nuevos, ctx, { procesoId: solicitud.procesoId, evento: 'Solicitud de compra devuelta a cotizar', funcionalidades: ['compras_cotizar'] })
}

// ---------- Cuadro de control (COM-07) ----------

export interface FilaCuadro {
  lineaId: string
  descripcion: string
  tipo: LineaOrden['tipo']
  cantidad: number
  // Valor unitario sin IVA de la orden de trabajo. "seCobra" es el subtotal.
  valorUnitario: number
  seCobra: number
  proveedorId?: string
  costoUnitario?: number
  cuesta?: number
  ganancia?: number
  propio: boolean
}

export interface Cuadro {
  filas: FilaCuadro[]
  seCobra: number
  cuesta: number
  ganancia: number
  margen: number | null
  esperado: number
}

// Se cobra y cuesta van sin IVA. El trabajo propio no tiene costo: su valor completo suma a la ganancia total.
// Con "soloConOferta" se dejan por fuera los trabajos y repuestos que todavía no tienen ofertas: es el margen en vivo de la cotización.
export function cuadroDe(datos: Datos, solicitud: Solicitud, soloConOferta = false): Cuadro {
  const proceso = procesoDe(datos, solicitud.procesoId)
  const enSolicitudes = new Set(datos.solicitudes.filter((s) => s.procesoId === proceso.id).flatMap((s) => s.lineas.map((l) => l.lineaId)))
  const filas: FilaCuadro[] = []
  for (const sl of solicitud.lineas) {
    const l = lineaDe(proceso, sl.lineaId)
    if (!l) continue
    const elegida = ofertaElegida(datos, solicitud, sl)
    if (soloConOferta && !elegida) continue
    const seCobra = l.cantidad * l.valorUnitario
    const cuesta = elegida ? costoOferta(l.cantidad, elegida) : undefined
    filas.push({ lineaId: l.id, descripcion: l.descripcion, tipo: l.tipo, cantidad: l.cantidad, valorUnitario: l.valorUnitario, seCobra, proveedorId: elegida?.proveedorId, costoUnitario: elegida?.precio, cuesta, ganancia: cuesta !== undefined ? seCobra - cuesta : undefined, propio: false })
  }
  for (const l of proceso.ot?.lineas ?? []) {
    if (l.retirada || l.respuesta === 'rechazado' || !esInterno(datos, l) || enSolicitudes.has(l.id)) continue
    filas.push({ lineaId: l.id, descripcion: l.descripcion, tipo: l.tipo, cantidad: l.cantidad, valorUnitario: l.valorUnitario, seCobra: l.cantidad * l.valorUnitario, propio: true })
  }
  const seCobra = filas.reduce((s, f) => s + f.seCobra, 0)
  const cuesta = filas.reduce((s, f) => s + (f.cuesta ?? 0), 0)
  const ganancia = seCobra - cuesta
  const margen = seCobra > 0 ? (ganancia / seCobra) * 100 : null
  const esperado = datos.contratos.find((c) => c.id === proceso.ot?.contratoId)?.margenEsperado ?? 30
  return { filas, seCobra, cuesta, ganancia, margen, esperado }
}

// ---------- Órdenes de compra (COM-03 y COM-04) ----------

export interface LineaPorGenerar {
  linea: LineaOrden
  proveedorId: string
  valor: number
  observaciones?: string
}

// COM-03: con la solicitud "Cotizada", lo autorizado de INTERNO con oferta elegida y sin orden, listo para agrupar por proveedor.
export function lineasPorGenerar(datos: Datos, solicitud: Solicitud): LineaPorGenerar[] {
  if (solicitud.estado !== 'cotizada') return []
  const proceso = procesoDe(datos, solicitud.procesoId)
  const pendientes = lineasParaOrdenDeCompra(datos, proceso)
  return solicitud.lineas.flatMap((sl) => {
    const linea = pendientes.find((l) => l.id === sl.lineaId)
    const elegida = ofertaElegida(datos, solicitud, sl)
    return linea && elegida?.precio ? [{ linea, proveedorId: elegida.proveedorId, valor: elegida.precio, observaciones: solicitud.observacion }] : []
  })
}

export interface SeleccionOrden {
  lineaId: string
  proveedorId: string
  valor: number
  tipo: 'R' | 'S'
  cantidad: number
  observaciones?: string
}

export interface CondicionDeOrden {
  condicionPago?: CondicionPago
  diasCredito?: number
}

// "Crear órdenes de compra": una orden en "Borrador" por proveedor, sin número, con la condición de pago que se eligió para cada uno.
export function generarBorradores(datos: Datos, ctx: Contexto, procesoId: string, elegidas: SeleccionOrden[], condiciones: Record<string, CondicionDeOrden> = {}, solicitudId?: string): { datos: Datos; ids: string[] } {
  const proceso = procesoDe(datos, procesoId)
  let nuevos = datos
  const ids: string[] = []
  const proveedores = [...new Set(elegidas.map((e) => e.proveedorId))]
  for (const proveedorId of proveedores) {
    const proveedor = datos.proveedores.find((p) => p.id === proveedorId)
    const condicion = condiciones[proveedorId]?.condicionPago ?? proveedor?.condicionPago
    const lineas = elegidas
      .filter((e) => e.proveedorId === proveedorId)
      .map((e) => ({
        id: nuevoId('olc'),
        lineaId: e.lineaId,
        tipo: e.tipo,
        descripcion: lineaDe(proceso, e.lineaId)?.descripcion ?? '',
        observaciones: e.observaciones?.trim() || undefined,
        cantidad: e.cantidad,
        valor: e.valor,
        recibida: 0,
        novedades: [],
      }))
    const orden: OrdenCompra = {
      id: nuevoId('oc'),
      procesoId,
      proveedorId,
      estado: 'borrador',
      fecha: ctx.ahora,
      solicitadoPor: ctx.usuarioId,
      condicionPago: condicion,
      diasCredito: condicion === 'Crédito' ? (condiciones[proveedorId]?.diasCredito ?? proveedor?.diasCredito) : undefined,
      solicitudId,
      lineas,
      envios: [],
      llegadas: [],
      pagos: [],
      historial: [evento(ctx, 'Borrador creado')],
    }
    nuevos = { ...nuevos, ordenesCompra: [...nuevos.ordenesCompra, orden] }
    nuevos = agregarEvento(nuevos, ctx, { procesoId, tipo: 'orden', descripcion: 'Orden de compra creada en borrador' })
    ids.push(orden.id)
  }
  return { datos: nuevos, ids }
}

export const ordenEditable = (orden: OrdenCompra) => orden.estado === 'borrador'

export interface CambioOrden {
  condicionPago?: CondicionPago
  diasCredito?: number
  observaciones?: string
  lineas?: OrdenCompra['lineas']
}

export function guardarOrden(datos: Datos, ordenId: string, cambio: CambioOrden): Datos {
  return actualizarOrden(datos, ordenId, (o) => (ordenEditable(o) ? { ...o, ...cambio, diasCredito: (cambio.condicionPago ?? o.condicionPago) === 'Crédito' ? (cambio.diasCredito ?? o.diasCredito) : undefined } : o))
}

// COM-04: en "Borrador" se puede quitar una línea. Queda sin orden de compra y vuelve a la pantalla de generar.
export function quitarLineaDeOrden(datos: Datos, ctx: Contexto, ordenId: string, lineaOrdenId: string): Datos {
  const orden = datos.ordenesCompra.find((o) => o.id === ordenId)
  const quitada = orden?.lineas.find((l) => l.id === lineaOrdenId)
  if (!orden || !quitada || !ordenEditable(orden) || orden.lineas.length < 2) return datos
  const nuevos = actualizarOrden(datos, ordenId, (o) => ({ ...o, lineas: o.lineas.filter((l) => l.id !== lineaOrdenId), historial: [...o.historial, evento(ctx, `Línea quitada: ${quitada.descripcion}`)] }))
  return fijarCompra(nuevos, orden.procesoId, [quitada.lineaId], 'cotizada')
}

// "Enviar a aprobación" pasa la orden a "En aprobación" y avisa al jefe de compras.
export function enviarAAprobacion(datos: Datos, ctx: Contexto, ordenId: string): Datos {
  const orden = datos.ordenesCompra.find((o) => o.id === ordenId)
  if (!orden || !ordenEditable(orden) || !orden.condicionPago) return datos
  const reenvio = Boolean(orden.devuelta)
  let nuevos = actualizarOrden(datos, ordenId, (o) => ({ ...o, estado: 'en_aprobacion', devuelta: undefined, historial: [...o.historial, evento(ctx, reenvio ? 'Enviada de nuevo a aprobación' : 'Enviada a aprobación')] }))
  nuevos = recalcularCompraDeOrden(nuevos, { ...orden, estado: 'en_aprobacion' })
  nuevos = agregarEvento(nuevos, ctx, { procesoId: orden.procesoId, tipo: 'orden', descripcion: `Orden de compra de ${datos.proveedores.find((p) => p.id === orden.proveedorId)?.nombre ?? ''} en aprobación` })
  return notificar(nuevos, ctx, { procesoId: orden.procesoId, evento: 'Orden de compra en aprobación', funcionalidades: ['oc_aprobar'] })
}

// COM-09: el correo se simula. Sale a todos los correos del proveedor. Sin correos, el envío queda "Sin correo".
function envioPorCorreo(datos: Datos, ctx: Contexto, orden: OrdenCompra): OrdenCompra['envios'][number] {
  const correos = datos.proveedores.find((p) => p.id === orden.proveedorId)?.correos ?? []
  return { id: nuevoId('env'), medio: 'correo', fecha: ctx.ahora, usuarioId: ctx.usuarioId, destinatarios: correos, resultado: correos.length > 0 ? 'enviada' : 'sin_correo' }
}

// Aprobación del jefe de compras: asigna el número y envía el correo al proveedor. La fecha de entrega la escribe la almacenista.
export function aprobarOrden(datos: Datos, ctx: Contexto, ordenId: string, observacion?: string): Datos {
  const orden = datos.ordenesCompra.find((o) => o.id === ordenId)
  if (!orden || orden.estado !== 'en_aprobacion' || orden.solicitadoPor === ctx.usuarioId) return datos
  const numero = Math.max(0, ...datos.ordenesCompra.map((o) => o.numero ?? 0)) + 1
  const aprobada = { ...orden, numero, estado: 'aprobada' as const, aprobada: { usuarioId: ctx.usuarioId, fecha: ctx.ahora } }
  const envio = envioPorCorreo(datos, ctx, aprobada)
  const actualizada: OrdenCompra = {
    ...aprobada,
    envios: [...orden.envios, envio],
    historial: [...orden.historial, evento(ctx, `Aprobada con el número ${numeroOrdenCompra(numero)}`, observacion?.trim() || undefined), evento(ctx, envio.resultado === 'enviada' ? `Correo enviado a ${envio.destinatarios.length} ${envio.destinatarios.length === 1 ? 'destinatario' : 'destinatarios'}` : 'El proveedor no tiene correos registrados')],
  }
  let nuevos = actualizarOrden(datos, ordenId, () => actualizada)
  nuevos = recalcularCompraDeOrden(nuevos, actualizada)
  nuevos = agregarEvento(nuevos, ctx, { procesoId: orden.procesoId, tipo: 'aprobacion', descripcion: `Orden de compra ${numeroOrdenCompra(numero)} aprobada` })
  return notificar(nuevos, ctx, { procesoId: orden.procesoId, evento: 'Orden de compra aprobada', funcionalidades: ['oc_gestionar'] })
}

// Devolución del jefe de compras: la orden vuelve a "Borrador" con el motivo.
export function devolverOrden(datos: Datos, ctx: Contexto, ordenId: string, motivo: string): Datos {
  const orden = datos.ordenesCompra.find((o) => o.id === ordenId)
  if (!orden || orden.estado !== 'en_aprobacion' || !motivo.trim()) return datos
  let nuevos = actualizarOrden(datos, ordenId, (o) => ({ ...o, estado: 'borrador', devuelta: { usuarioId: ctx.usuarioId, fecha: ctx.ahora, motivo: motivo.trim() }, historial: [...o.historial, evento(ctx, 'Devuelta', motivo.trim())] }))
  nuevos = recalcularCompraDeOrden(nuevos, { ...orden, estado: 'borrador' })
  nuevos = agregarEvento(nuevos, ctx, { procesoId: orden.procesoId, tipo: 'aprobacion', descripcion: 'Orden de compra devuelta', observacion: motivo.trim() })
  return notificar(nuevos, ctx, { procesoId: orden.procesoId, evento: 'Orden de compra devuelta', funcionalidades: ['oc_gestionar'] })
}

// COM-08: la decisión sobre una orden de trabajo aplica a sus órdenes "En aprobación". Al aprobar se puede dejar alguna sin marcar.
export const ordenesEnAprobacionDe = (datos: Datos, procesoId: string) => datos.ordenesCompra.filter((o) => o.procesoId === procesoId && o.estado === 'en_aprobacion')

export function aprobarOrdenesDeProceso(datos: Datos, ctx: Contexto, procesoId: string, ordenes?: string[], observacion?: string): Datos {
  return ordenesEnAprobacionDe(datos, procesoId)
    .filter((o) => !ordenes || ordenes.includes(o.id))
    .reduce((acumulado, o) => aprobarOrden(acumulado, ctx, o.id, observacion), datos)
}

export function devolverOrdenesDeProceso(datos: Datos, ctx: Contexto, procesoId: string, motivo: string): Datos {
  return ordenesEnAprobacionDe(datos, procesoId).reduce((acumulado, o) => devolverOrden(acumulado, ctx, o.id, motivo), datos)
}

// ---------- Envío al proveedor (COM-09) ----------

export function reenviarPorCorreo(datos: Datos, ctx: Contexto, ordenId: string): Datos {
  const orden = datos.ordenesCompra.find((o) => o.id === ordenId)
  if (!orden || (orden.estado !== 'aprobada' && orden.estado !== 'recibida')) return datos
  const envio = envioPorCorreo(datos, ctx, orden)
  return actualizarOrden(datos, ordenId, (o) => ({ ...o, envios: [...o.envios, envio], historial: [...o.historial, evento(ctx, envio.resultado === 'enviada' ? 'Correo reenviado' : 'El proveedor no tiene correos registrados')] }))
}

export function registrarEnvioOtroMedio(datos: Datos, ctx: Contexto, ordenId: string, medio: 'whatsapp' | 'otro'): Datos {
  const orden = datos.ordenesCompra.find((o) => o.id === ordenId)
  if (!orden || (orden.estado !== 'aprobada' && orden.estado !== 'recibida')) return datos
  const envio = { id: nuevoId('env'), medio, fecha: ctx.ahora, usuarioId: ctx.usuarioId, destinatarios: [], resultado: 'enviada' as const }
  return actualizarOrden(datos, ordenId, (o) => ({ ...o, envios: [...o.envios, envio], historial: [...o.historial, evento(ctx, medio === 'whatsapp' ? 'Enviada por WhatsApp' : 'Enviada por otro medio')] }))
}

// ---------- Llegada de lo comprado (COM-10) ----------

export function cambiarFechaEntrega(datos: Datos, ctx: Contexto, ordenId: string, lineaOrdenId: string, fecha: string): Datos {
  const orden = datos.ordenesCompra.find((o) => o.id === ordenId)
  if (!orden || orden.estado === 'recibida' || orden.estado === 'anulada') return datos
  const linea = orden.lineas.find((l) => l.id === lineaOrdenId)
  if (!linea || linea.fechaEntrega === fecha) return datos
  return actualizarOrden(datos, ordenId, (o) => ({ ...o, lineas: o.lineas.map((l) => (l.id === lineaOrdenId ? { ...l, fechaEntrega: fecha } : l)), historial: [...o.historial, evento(ctx, `${linea.fechaEntrega ? 'Fecha de entrega cambiada' : 'Fecha de entrega registrada'}: ${linea.descripcion}`)] }))
}

export interface LlegadaLinea {
  id: string
  cantidad: number
  servicioHecho?: boolean
  soporteServicio?: Archivo[]
}

// La llegada se registra por línea. La cantidad se suma a lo recibido. Un servicio se marca hecho con su soporte, obligatorio.
// Con todas las líneas completas, la orden pasa a "Recibida".
export function registrarLlegada(datos: Datos, ctx: Contexto, ordenId: string, recibeId: string, llegada: LlegadaLinea[]): Datos {
  const orden = datos.ordenesCompra.find((o) => o.id === ordenId)
  if (!orden || orden.estado !== 'aprobada') return datos
  const aplicadas: { id: string; cantidad: number }[] = []
  const lineas = orden.lineas.map((l) => {
    const r = llegada.find((x) => x.id === l.id)
    if (!r) return l
    if (l.tipo === 'S') {
      if (!r.servicioHecho || !(r.soporteServicio?.length || l.soporteServicio?.length)) return l
      aplicadas.push({ id: l.id, cantidad: l.cantidad })
      return { ...l, servicioHecho: true, recibida: l.cantidad, soporteServicio: r.soporteServicio?.length ? r.soporteServicio : l.soporteServicio }
    }
    const cantidad = Math.max(0, Math.min(r.cantidad, l.cantidad - l.recibida))
    if (cantidad === 0) return l
    aplicadas.push({ id: l.id, cantidad })
    return { ...l, recibida: l.recibida + cantidad }
  })
  if (aplicadas.length === 0) return datos
  const completa = lineas.every(lineaCompleta)
  const actualizada: OrdenCompra = {
    ...orden,
    lineas,
    estado: completa ? 'recibida' : 'aprobada',
    llegadas: [...orden.llegadas, { id: nuevoId('lleg'), fecha: ctx.ahora, usuarioId: ctx.usuarioId, recibeId, lineas: aplicadas }],
    historial: [...orden.historial, evento(ctx, completa ? 'Llegada completa registrada' : 'Llegada registrada')],
  }
  let nuevos = actualizarOrden(datos, ordenId, () => actualizada)
  nuevos = recalcularCompraDeOrden(nuevos, actualizada)
  return agregarEvento(nuevos, ctx, { procesoId: orden.procesoId, tipo: 'orden', descripcion: `Llegada de la orden de compra ${etiquetaOrden(actualizada)} registrada` })
}

// Novedad de una línea: motivo y nota opcional. No cambia el estado de la orden.
export function registrarNovedad(datos: Datos, ctx: Contexto, ordenId: string, lineaOrdenId: string, motivo: MotivoNovedad, nota?: string): Datos {
  const orden = datos.ordenesCompra.find((o) => o.id === ordenId)
  const linea = orden?.lineas.find((l) => l.id === lineaOrdenId)
  if (!orden || !linea || (orden.estado !== 'aprobada' && orden.estado !== 'recibida')) return datos
  const novedad = { motivo, nota: nota?.trim() || undefined, fecha: ctx.ahora, usuarioId: ctx.usuarioId }
  return actualizarOrden(datos, ordenId, (o) => ({ ...o, lineas: o.lineas.map((l) => (l.id === lineaOrdenId ? { ...l, novedades: [...l.novedades, novedad] } : l)), historial: [...o.historial, evento(ctx, `Novedad ${TEXTO_NOVEDAD[motivo].toLowerCase()}: ${linea.descripcion}`, nota?.trim() || undefined)] }))
}

// Con la orden "Recibida", corregir una llegada pide motivo y deja el cambio en el historial.
export function corregirLlegada(datos: Datos, ctx: Contexto, ordenId: string, llegada: { id: string; recibida: number }[], motivo: string): Datos {
  const orden = datos.ordenesCompra.find((o) => o.id === ordenId)
  if (!orden || (orden.estado !== 'recibida' && orden.estado !== 'aprobada') || (orden.estado === 'recibida' && !motivo.trim())) return datos
  const lineas = orden.lineas.map((l) => {
    const r = llegada.find((x) => x.id === l.id)
    return r && l.tipo === 'R' ? { ...l, recibida: Math.max(0, Math.min(r.recibida, l.cantidad)) } : l
  })
  const actualizada: OrdenCompra = {
    ...orden,
    lineas,
    estado: lineas.every(lineaCompleta) ? 'recibida' : 'aprobada',
    historial: [...orden.historial, evento(ctx, 'Llegada corregida', motivo.trim() || undefined)],
  }
  let nuevos = actualizarOrden(datos, ordenId, () => actualizada)
  nuevos = recalcularCompraDeOrden(nuevos, actualizada)
  return agregarEvento(nuevos, ctx, { procesoId: orden.procesoId, tipo: 'orden', descripcion: `Llegada de la orden de compra ${etiquetaOrden(actualizada)} corregida`, observacion: motivo.trim() || undefined })
}

// ---------- Pagos y factura (COM-11) ----------

export interface AplicacionPago {
  ordenId: string
  valor: number
}

// El pago se ejecuta por fuera del sistema. Aquí se registra con su soporte. Un pago puede cubrir varias órdenes aprobadas del mismo proveedor.
export function registrarPago(datos: Datos, ctx: Contexto, fecha: string, soporte: Archivo[], aplicaciones: AplicacionPago[]): Datos {
  const ordenes = aplicaciones.map((a) => datos.ordenesCompra.find((o) => o.id === a.ordenId))
  if (soporte.length === 0 || aplicaciones.length === 0 || ordenes.some((o) => !o || (o.estado !== 'aprobada' && o.estado !== 'recibida'))) return datos
  if (new Set(ordenes.map((o) => o!.proveedorId)).size > 1) return datos
  if (aplicaciones.some((a, i) => a.valor <= 0 || a.valor > saldoDe(ordenes[i]!))) return datos
  let nuevos = datos
  for (const a of aplicaciones) {
    nuevos = actualizarOrden(nuevos, a.ordenId, (o) => ({ ...o, pagos: [...o.pagos, { id: nuevoId('pago'), fecha, valor: a.valor, soporte, usuarioId: ctx.usuarioId }], historial: [...o.historial, evento(ctx, 'Pago registrado')] }))
    const o = nuevos.ordenesCompra.find((x) => x.id === a.ordenId)!
    nuevos = agregarEvento(nuevos, ctx, { procesoId: o.procesoId, tipo: 'orden', descripcion: `Pago de la orden de compra ${etiquetaOrden(o)} registrado`, soporte })
  }
  return nuevos
}

export function quitarPago(datos: Datos, ctx: Contexto, ordenId: string, pagoId: string, motivo: string): Datos {
  const orden = datos.ordenesCompra.find((o) => o.id === ordenId)
  if (!orden || !motivo.trim() || !orden.pagos.some((p) => p.id === pagoId)) return datos
  return actualizarOrden(datos, ordenId, (o) => ({ ...o, pagos: o.pagos.filter((p) => p.id !== pagoId), historial: [...o.historial, evento(ctx, 'Pago quitado', motivo.trim())] }))
}

export function adjuntarFactura(datos: Datos, ctx: Contexto, ordenId: string, archivos: Archivo[]): Datos {
  const orden = datos.ordenesCompra.find((o) => o.id === ordenId)
  if (!orden || archivos.length === 0 || (orden.estado !== 'aprobada' && orden.estado !== 'recibida')) return datos
  return actualizarOrden(datos, ordenId, (o) => ({ ...o, factura: [...(o.factura ?? []), ...archivos], historial: [...o.historial, evento(ctx, 'Factura del proveedor adjunta')] }))
}

// ---------- Anulación (COM-04) ----------

export const ordenAnulable = (orden: OrdenCompra) => ['borrador', 'en_aprobacion', 'aprobada'].includes(orden.estado) && orden.llegadas.length === 0

export function anularOrden(datos: Datos, ctx: Contexto, ordenId: string, motivo: string, aviso?: 'correo' | 'descarga' | 'ninguno'): Datos {
  const orden = datos.ordenesCompra.find((o) => o.id === ordenId)
  if (!orden || !ordenAnulable(orden) || !motivo.trim()) return datos
  const enviada = orden.envios.some((e) => e.resultado === 'enviada')
  const envios = aviso === 'correo' && enviada ? [...orden.envios, envioPorCorreo(datos, ctx, orden)] : orden.envios
  const actualizada: OrdenCompra = {
    ...orden,
    estado: 'anulada',
    envios,
    anulada: { usuarioId: ctx.usuarioId, fecha: ctx.ahora, motivo: motivo.trim(), aviso: enviada ? (aviso ?? 'ninguno') : undefined },
    historial: [...orden.historial, evento(ctx, 'Anulada', motivo.trim())],
  }
  let nuevos = actualizarOrden(datos, ordenId, () => actualizada)
  nuevos = recalcularCompraDeOrden(nuevos, actualizada)
  return agregarEvento(nuevos, ctx, { procesoId: orden.procesoId, tipo: 'orden', descripcion: `Orden de compra ${etiquetaOrden(orden)} anulada`, observacion: motivo.trim() })
}

// ---------- Proveedores ----------

// Historial de cotizaciones de un proveedor (COM-02): lo que cotizó y si fue la oferta elegida.
export function historicoDeProveedor(datos: Datos, proveedorId: string) {
  return datos.solicitudes
    .filter((s) => s.estado === 'cotizada')
    .flatMap((s) =>
      s.lineas.flatMap((l) => {
        const respuesta = l.respuestas.find((r) => r.proveedorId === proveedorId)
        if (!respuesta) return []
        return [{ solicitud: s, item: lineaDe(procesoDe(datos, s.procesoId), l.lineaId)?.descripcion ?? '', respuesta, elegido: ofertaElegida(datos, s, l)?.proveedorId === proveedorId }]
      }),
    )
    .sort((a, b) => (b.solicitud.cotizadaEn ?? b.solicitud.fecha).localeCompare(a.solicitud.cotizadaEn ?? a.solicitud.fecha))
}

// COM-10: las novedades de las llegadas de un proveedor, para evaluarlo.
export function novedadesDeProveedor(datos: Datos, proveedorId: string) {
  return datos.ordenesCompra
    .filter((o) => o.proveedorId === proveedorId)
    .flatMap((o) => o.lineas.flatMap((l) => l.novedades.map((n) => ({ orden: o, descripcion: l.descripcion, novedad: n }))))
    .sort((a, b) => b.novedad.fecha.localeCompare(a.novedad.fecha))
}
