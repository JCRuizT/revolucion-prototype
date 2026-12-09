import { agregarEvento, nuevoId, procesoDe, type Contexto } from './acciones'
import { lineasAprobadas, totalesDe } from './procesos'
import type {
  AjusteLiquidacion,
  Archivo,
  Contrato,
  Corte,
  Datos,
  EstadoCorte,
  EventoCorte,
  LineaOrden,
  Liquidacion,
  OrdenLiquidada,
  PorcentajePago,
  Proceso,
  Suministro,
} from './tipos'

// Facturación: cortes y prefactura (PRF-03, PRF-04) y liquidación de pago a los mecánicos (LIQ-01 a LIQ-04).

export const TEXTO_ESTADO_CORTE: Record<EstadoCorte, string> = {
  abierto: 'Abierto',
  prefacturado: 'Prefacturado',
}

export const TEXTO_COBRO = { pendiente_corte: 'Pendiente de corte', en_corte: 'En corte', prefacturada: 'Prefacturada' } as const

export const nombreCorte = (corte: Corte) => `Corte ${corte.numero}`
export const corteDe = (datos: Datos, id: string | undefined) => datos.cortes.find((c) => c.id === id)

const evento = (ctx: Contexto, texto: string, extra: Partial<EventoCorte> = {}): EventoCorte => ({ fecha: ctx.ahora, usuarioId: ctx.usuarioId, texto, ...extra })

// ---------- Órdenes de un corte ----------

export function ordenesDelCorte(datos: Datos, corte: Corte): Proceso[] {
  return datos.procesos
    .filter((p) => p.ot && p.estado !== 'anulado' && p.ot.contratoId === corte.contratoId && p.ot.corte === corte.numero)
    .sort((a, b) => (a.ot?.numero ?? 0) - (b.ot?.numero ?? 0))
}

// Lo que se cobra de una orden: trabajos y repuestos aprobados por la entidad.
export const totalesOrden = (proceso: Proceso) => totalesDe(lineasAprobadas(proceso), true)

export function totalesCorte(datos: Datos, corte: Corte) {
  return ordenesDelCorte(datos, corte).reduce(
    (suma, p) => {
      const t = totalesOrden(p)
      return { subtotal: suma.subtotal + t.subtotal, iva: suma.iva + t.iva, total: suma.total + t.total }
    },
    { subtotal: 0, iva: 0, total: 0 },
  )
}

export const vehiculoSinEntregar = (proceso: Proceso) => proceso.estado !== 'entregado'

// Las órdenes entran al corte desde la orden de trabajo mientras el corte esté abierto.
export const corteAbierto = (corte: Corte) => corte.estado === 'abierto'

// PRF-03 punto 1: el corte toma el siguiente número del contrato. Las órdenes se le asignan desde cada orden de trabajo.
export function crearCorte(datos: Datos, ctx: Contexto, contratoId: string): { datos: Datos; id: string } {
  const numero = Math.max(0, ...datos.cortes.filter((c) => c.contratoId === contratoId).map((c) => c.numero)) + 1
  const corte: Corte = {
    id: nuevoId('corte'),
    contratoId,
    numero,
    estado: 'abierto',
    creadoEn: ctx.ahora,
    usuarioId: ctx.usuarioId,
    historial: [evento(ctx, 'Corte creado')],
  }
  return { datos: { ...datos, cortes: [...datos.cortes, corte] }, id: corte.id }
}

// PRF-04: al confirmar la prefactura el corte queda "Prefacturado" y sus órdenes "Prefacturada".
// El valor con IVA de las órdenes se descuenta del saldo del contrato y de la dependencia.
export function confirmarPrefactura(datos: Datos, ctx: Contexto, corteId: string): Datos {
  const corte = corteDe(datos, corteId)
  if (!corte || !corteAbierto(corte) || ordenesDelCorte(datos, corte).length === 0) return datos
  const prefacturado: Corte = { ...corte, estado: 'prefacturado', historial: [...corte.historial, evento(ctx, 'Prefactura confirmada')] }
  let nuevos: Datos = {
    ...datos,
    cortes: datos.cortes.map((c) => (c.id === corteId ? prefacturado : c)),
    procesos: datos.procesos.map((p) =>
      p.ot && p.ot.contratoId === corte.contratoId && p.ot.corte === corte.numero
        ? { ...p, ot: { ...p.ot, estadoCorte: 'prefacturado' as const, situacionCobro: 'prefacturada' as const } }
        : p,
    ),
  }
  for (const p of ordenesDelCorte(nuevos, prefacturado)) {
    nuevos = agregarEvento(nuevos, ctx, { procesoId: p.id, tipo: 'orden', descripcion: 'Situación de cobro de la orden de trabajo', anterior: 'En corte', nuevo: 'Prefacturada' })
  }
  return nuevos
}

// ---------- Liquidación de mecánicos ----------

const plural = (n: number, uno: string, varios: string) => `${n} ${n === 1 ? uno : varios}`

export const numeroLiquidacion = (numero: number) => `LQ-${String(numero).padStart(6, '0')}`
export const TEXTO_ESTADO_LIQUIDACION: Record<Liquidacion['estado'], string> = { calculada: 'Por pagar', pagada: 'Pagada' }

export const liquidacionDe = (datos: Datos, id: string | undefined) => datos.liquidaciones.find((l) => l.id === id)
export const liquidacionEditable = (liquidacion: Liquidacion) => liquidacion.estado === 'calculada'

// LIQ-01: el porcentaje vigente del mecánico en el contrato.
export function porcentajeVigente(datos: Datos, contratoId: string, mecanicoId: string, ahora = new Date()): PorcentajePago | undefined {
  const hoy = ahora.getTime()
  return datos.porcentajesPago
    .filter((p) => p.contratoId === contratoId && p.mecanicoId === mecanicoId && new Date(p.desde).getTime() <= hoy && (!p.hasta || new Date(`${p.hasta}T23:59:59`).getTime() >= hoy))
    .sort((a, b) => new Date(b.desde).getTime() - new Date(a.desde).getTime())[0]
}

function lineasYaLiquidadas(datos: Datos, excluirLiquidacionId?: string): Set<string> {
  return new Set(datos.liquidaciones.filter((l) => l.id !== excluirLiquidacionId).flatMap((l) => l.ordenes.flatMap((o) => o.lineaIds)))
}

// LIQ-02 puntos 1 y 5: trabajos y repuestos aprobados asignados al mecánico que no están en otra liquidación.
export function lineasLiquidables(datos: Datos, proceso: Proceso, mecanicoId: string, excluirLiquidacionId?: string): LineaOrden[] {
  const mecanico = datos.mecanicos.find((m) => m.id === mecanicoId)
  if (!mecanico || mecanico.interno) return []
  const tomadas = lineasYaLiquidadas(datos, excluirLiquidacionId)
  return lineasAprobadas(proceso).filter((l) => l.mecanicoId === mecanicoId && !tomadas.has(l.id))
}

// Órdenes con trabajos o repuestos del mecánico que aún no están en una liquidación.
export function ordenesLiquidables(datos: Datos, mecanicoId: string, excluirLiquidacionId?: string): Proceso[] {
  return datos.procesos
    .filter((p) => p.ot && p.estado !== 'anulado' && lineasLiquidables(datos, p, mecanicoId, excluirLiquidacionId).length > 0)
    .sort((a, b) => (a.ot?.numero ?? 0) - (b.ot?.numero ?? 0))
}

export interface ItemLiquidado {
  linea: LineaOrden
  base: number
  // Marca en el último control de calidad completado.
  marcada: boolean
  reasignada?: LineaOrden['reasignada']
}

export interface OrdenCalculada {
  orden: OrdenLiquidada
  proceso: Proceso
  contrato?: Contrato
  items: ItemLiquidado[]
  base: number
  bruto: number
  suministros: Suministro[]
  totalSuministros: number
}

export interface CalculoLiquidacion {
  ordenes: OrdenCalculada[]
  bruto: number
  suministros: number
  descuentos: number
  ajustes: number
  neto: number
}

function marcadaEnControl(proceso: Proceso, lineaId: string): boolean {
  const completados = proceso.controles.filter((c) => c.completado)
  const ultimo = completados[completados.length - 1]
  return Boolean(ultimo?.verificaciones.find((v) => v.lineaId === lineaId)?.marcada)
}

export const sumaAjustes = (liquidacion: Liquidacion, tipo: AjusteLiquidacion['tipo']) => liquidacion.ajustes.filter((a) => a.tipo === tipo).reduce((suma, a) => suma + a.valor, 0)

// LIQ-03: la base es el valor aprobado de los trabajos y repuestos del mecánico; el neto resta los suministros y los descuentos y suma los ajustes.
export function calcularLiquidacion(datos: Datos, liquidacion: Liquidacion): CalculoLiquidacion {
  const ordenes: OrdenCalculada[] = liquidacion.ordenes.flatMap((orden) => {
    const proceso = datos.procesos.find((p) => p.id === orden.procesoId)
    if (!proceso?.ot) return []
    const items: ItemLiquidado[] = (proceso.ot.lineas ?? [])
      .filter((l) => orden.lineaIds.includes(l.id) && !orden.quitadas.includes(l.id))
      .map((linea) => {
        const t = totalesDe([linea], true)
        return { linea, base: orden.base === 'con_iva' ? t.total : t.subtotal, marcada: marcadaEnControl(proceso, linea.id), reasignada: linea.reasignada }
      })
    const base = items.reduce((suma, i) => suma + i.base, 0)
    const suministros = datos.suministros.filter((s) => items.some((i) => i.linea.id === s.lineaId))
    return [
      {
        orden,
        proceso,
        contrato: datos.contratos.find((c) => c.id === proceso.ot?.contratoId),
        items,
        base,
        bruto: Math.round((base * orden.porcentaje) / 100),
        suministros,
        totalSuministros: suministros.reduce((suma, s) => suma + s.cantidad * s.costoUnitario, 0),
      },
    ]
  })
  const bruto = ordenes.reduce((suma, o) => suma + o.bruto, 0)
  const suministros = ordenes.reduce((suma, o) => suma + o.totalSuministros, 0)
  const descuentos = sumaAjustes(liquidacion, 'descuento')
  const ajustes = sumaAjustes(liquidacion, 'ajuste')
  return { ordenes, bruto, suministros, descuentos, ajustes, neto: bruto - suministros - descuentos + ajustes }
}

function ordenLiquidada(datos: Datos, liquidacionId: string | undefined, procesoId: string, mecanicoId: string, ahora: Date, anterior?: OrdenLiquidada): OrdenLiquidada | null {
  const proceso = procesoDe(datos, procesoId)
  const porcentaje = porcentajeVigente(datos, proceso.ot?.contratoId ?? '', mecanicoId, ahora)
  if (!porcentaje) return null
  const quitadas = anterior?.quitadas ?? []
  const lineaIds = lineasLiquidables(datos, proceso, mecanicoId, liquidacionId)
    .map((l) => l.id)
    .filter((id) => !quitadas.includes(id))
  return { procesoId, porcentaje: porcentaje.porcentaje, base: porcentaje.base, lineaIds, quitadas }
}

function actualizarLiquidacion(datos: Datos, id: string, cambio: (liquidacion: Liquidacion) => Liquidacion): Datos {
  return { ...datos, liquidaciones: datos.liquidaciones.map((l) => (l.id === id ? cambio(l) : l)) }
}

// LIQ-01: una liquidación por mecánico agrupa las órdenes elegidas; queda "Calculada" con el siguiente número.
export function crearLiquidacion(datos: Datos, ctx: Contexto, mecanicoId: string, procesoIds: string[]): { datos: Datos; id: string } {
  const ahora = new Date(ctx.ahora)
  const ordenes = procesoIds.map((id) => ordenLiquidada(datos, undefined, id, mecanicoId, ahora)).filter((o): o is OrdenLiquidada => o !== null && o.lineaIds.length > 0)
  const liquidacion: Liquidacion = {
    id: nuevoId('liq'),
    numero: Math.max(0, ...datos.liquidaciones.map((l) => l.numero)) + 1,
    mecanicoId,
    estado: 'calculada',
    fecha: ctx.ahora,
    usuarioId: ctx.usuarioId,
    calculadaEn: ctx.ahora,
    ordenes,
    ajustes: [],
    historial: [evento(ctx, 'Liquidación calculada', { motivo: plural(ordenes.length, 'orden de trabajo incluida', 'órdenes de trabajo incluidas') })],
  }
  return { datos: { ...datos, liquidaciones: [...datos.liquidaciones, liquidacion] }, id: liquidacion.id }
}

// LIQ-03 punto 5: mientras esté "Calculada" se vuelve a leer lo asignado al mecánico y el porcentaje del contrato.
export function recalcularLiquidacion(datos: Datos, ctx: Contexto, id: string): Datos {
  const liquidacion = liquidacionDe(datos, id)
  if (!liquidacion || !liquidacionEditable(liquidacion)) return datos
  const ahora = new Date(ctx.ahora)
  const ordenes = liquidacion.ordenes.map((o) => ordenLiquidada(datos, id, o.procesoId, liquidacion.mecanicoId, ahora, o) ?? o).filter((o) => o.lineaIds.length > 0)
  // El sistema recalcula al abrir la liquidación: si nada cambió no se deja rastro en el historial.
  if (JSON.stringify(ordenes) === JSON.stringify(liquidacion.ordenes)) return datos
  return actualizarLiquidacion(datos, id, (l) => ({ ...l, ordenes, calculadaEn: ctx.ahora, historial: [...l.historial, evento(ctx, 'Liquidación recalculada')] }))
}

export function agregarOrdenALiquidacion(datos: Datos, ctx: Contexto, id: string, procesoId: string): Datos {
  const liquidacion = liquidacionDe(datos, id)
  if (!liquidacion || !liquidacionEditable(liquidacion) || liquidacion.ordenes.some((o) => o.procesoId === procesoId)) return datos
  const orden = ordenLiquidada(datos, id, procesoId, liquidacion.mecanicoId, new Date(ctx.ahora))
  if (!orden || orden.lineaIds.length === 0) return datos
  return actualizarLiquidacion(datos, id, (l) => ({ ...l, ordenes: [...l.ordenes, orden], historial: [...l.historial, evento(ctx, `Orden de trabajo ${procesoDe(datos, procesoId).ot?.numero} agregada`)] }))
}

export function quitarOrdenDeLiquidacion(datos: Datos, ctx: Contexto, id: string, procesoId: string): Datos {
  const liquidacion = liquidacionDe(datos, id)
  if (!liquidacion || !liquidacionEditable(liquidacion)) return datos
  return actualizarLiquidacion(datos, id, (l) => ({ ...l, ordenes: l.ordenes.filter((o) => o.procesoId !== procesoId), historial: [...l.historial, evento(ctx, `Orden de trabajo ${procesoDe(datos, procesoId).ot?.numero} quitada`)] }))
}

// LIQ-02 punto 4: se puede quitar un trabajo o repuesto de la liquidación.
export function quitarItemDeLiquidacion(datos: Datos, ctx: Contexto, id: string, procesoId: string, lineaId: string): Datos {
  const liquidacion = liquidacionDe(datos, id)
  if (!liquidacion || !liquidacionEditable(liquidacion)) return datos
  const descripcion = procesoDe(datos, procesoId).ot?.lineas.find((l) => l.id === lineaId)?.descripcion ?? ''
  return actualizarLiquidacion(datos, id, (l) => ({
    ...l,
    ordenes: l.ordenes.map((o) => (o.procesoId === procesoId ? { ...o, lineaIds: o.lineaIds.filter((x) => x !== lineaId), quitadas: [...o.quitadas, lineaId] } : o)).filter((o) => o.lineaIds.length > 0),
    historial: [...l.historial, evento(ctx, `Quitado de la liquidación: ${descripcion}`)],
  }))
}

// LIQ-03 y LIQ-04: concepto, valor y motivo obligatorios; el soporte es opcional.
export function agregarAjuste(datos: Datos, ctx: Contexto, id: string, ajuste: Pick<AjusteLiquidacion, 'tipo' | 'concepto' | 'valor' | 'motivo' | 'soporte'>): Datos {
  const liquidacion = liquidacionDe(datos, id)
  if (!liquidacion || !liquidacionEditable(liquidacion) || !ajuste.motivo.trim() || !ajuste.concepto.trim() || ajuste.valor <= 0) return datos
  const nuevo: AjusteLiquidacion = { ...ajuste, id: nuevoId('aj'), concepto: ajuste.concepto.trim(), motivo: ajuste.motivo.trim(), fecha: ctx.ahora, usuarioId: ctx.usuarioId }
  return actualizarLiquidacion(datos, id, (l) => ({ ...l, ajustes: [...l.ajustes, nuevo], historial: [...l.historial, evento(ctx, `${ajuste.tipo === 'descuento' ? 'Descuento' : 'Ajuste a favor'} agregado: ${nuevo.concepto}`)] }))
}

export function retirarAjuste(datos: Datos, ctx: Contexto, id: string, ajusteId: string): Datos {
  const liquidacion = liquidacionDe(datos, id)
  const ajuste = liquidacion?.ajustes.find((a) => a.id === ajusteId)
  if (!liquidacion || !ajuste || !liquidacionEditable(liquidacion)) return datos
  return actualizarLiquidacion(datos, id, (l) => ({ ...l, ajustes: l.ajustes.filter((a) => a.id !== ajusteId), historial: [...l.historial, evento(ctx, `${ajuste.tipo === 'descuento' ? 'Descuento' : 'Ajuste a favor'} retirado: ${ajuste.concepto}`)] }))
}

// LIQ-03 punto 6: con el soporte, la liquidación pasa a "Pagada" y queda de solo lectura.
export function registrarPagoLiquidacion(datos: Datos, ctx: Contexto, id: string, soporte: Archivo[]): Datos {
  const liquidacion = liquidacionDe(datos, id)
  if (!liquidacion || !liquidacionEditable(liquidacion) || soporte.length === 0) return datos
  return actualizarLiquidacion(datos, id, (l) => ({ ...l, estado: 'pagada', pago: { fecha: ctx.ahora, usuarioId: ctx.usuarioId, soporte }, historial: [...l.historial, evento(ctx, 'Recibo de pago adjuntado', { soporte })] }))
}

// Porcentaje de pago del mecánico en un contrato: nuevo (sin id) o modificado.
export function guardarPorcentajePago(datos: Datos, valores: Omit<PorcentajePago, 'id'>, id?: string): Datos {
  if (id) return { ...datos, porcentajesPago: datos.porcentajesPago.map((p) => (p.id === id ? { ...p, ...valores } : p)) }
  return { ...datos, porcentajesPago: [...datos.porcentajesPago, { ...valores, id: nuevoId('pct') }] }
}

export function quitarPorcentajePago(datos: Datos, id: string): Datos {
  return { ...datos, porcentajesPago: datos.porcentajesPago.filter((p) => p.id !== id) }
}

// ---------- Elementos y repuestos entregados al mecánico ----------

export const TEXTO_TIPO_SUMINISTRO: Record<Suministro['tipo'], string> = { elemento: 'Elemento del almacén', repuesto: 'Repuesto pagado por el taller' }

// El registro se puede cambiar mientras la liquidación del trabajo no esté pagada.
export function suministroEditable(datos: Datos, suministro: Suministro): boolean {
  return !datos.liquidaciones.some((l) => l.estado === 'pagada' && l.ordenes.some((o) => o.lineaIds.includes(suministro.lineaId)))
}

export function registrarSuministro(datos: Datos, ctx: Contexto, procesoId: string, lineaId: string, valores: Pick<Suministro, 'tipo' | 'descripcion' | 'cantidad' | 'costoUnitario'>): Datos {
  const linea = procesoDe(datos, procesoId).ot?.lineas.find((l) => l.id === lineaId)
  const mecanico = datos.mecanicos.find((m) => m.id === linea?.mecanicoId)
  if (!linea || !mecanico || mecanico.interno || valores.cantidad <= 0 || valores.costoUnitario <= 0 || !valores.descripcion.trim()) return datos
  const suministro: Suministro = { ...valores, descripcion: valores.descripcion.trim(), id: nuevoId('sum'), procesoId, lineaId, fecha: ctx.ahora, usuarioId: ctx.usuarioId }
  const nuevos = { ...datos, suministros: [...datos.suministros, suministro] }
  return agregarEvento(nuevos, ctx, { procesoId, tipo: 'orden', descripcion: `${TEXTO_TIPO_SUMINISTRO[valores.tipo]} entregado a ${mecanico.nombre}`, nuevo: `${valores.cantidad} ${suministro.descripcion}` })
}

export function quitarSuministro(datos: Datos, id: string): Datos {
  const suministro = datos.suministros.find((s) => s.id === id)
  if (!suministro || !suministroEditable(datos, suministro)) return datos
  return { ...datos, suministros: datos.suministros.filter((s) => s.id !== id) }
}

export const suministrosDeOrden = (datos: Datos, procesoId: string) => datos.suministros.filter((s) => s.procesoId === procesoId)
