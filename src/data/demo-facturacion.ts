import type { Archivo, Corte, EventoCorte, Factura, Liquidacion, OrdenLiquidada, PlantillaPrefactura, PorcentajePago, Proceso, Suministro } from './types'

// Datos de demostración de Facturación: cortes de cada contrato, plantillas de prefactura de las entidades, porcentajes de pago
// de los mecánicos, liquidaciones y suministros. Se arman a partir de las órdenes de trabajo que ya existen para que todo cuadre.

const DIA = 24

export function construirFacturacion(
  procesos: Proceso[],
  hace: (horas: number) => string,
  archivo: (nombre: string, tipo: string, horas: number, usuarioId: string) => Archivo,
) {
  const FACTURADOR = 'esteban'

  // Historial de un corte: creado y, si está prefacturado, con la prefactura confirmada; "dias" es la antigüedad de su creación.
  const historialHasta = (dias: number, estado: Corte['estado']): EventoCorte[] => {
    const h: EventoCorte[] = [{ fecha: hace(dias * DIA), usuarioId: FACTURADOR, texto: 'Corte creado' }]
    if (estado === 'prefacturado') h.push({ fecha: hace((dias - 10) * DIA), usuarioId: FACTURADOR, texto: 'Prefactura confirmada' })
    return h
  }

  const corte = (contratoId: string, numero: number, estado: Corte['estado'], dias: number): Corte => ({
    id: `corte-${contratoId}-${numero}`,
    contratoId,
    numero,
    estado,
    creadoEn: hace(dias * DIA),
    usuarioId: FACTURADOR,
    historial: historialHasta(dias, estado),
  })

  const cortes: Corte[] = [
    corte('c-policia', 4, 'prefacturado', 110),
    corte('c-policia', 5, 'prefacturado', 62),
    corte('c-policia', 6, 'abierto', 14),
    corte('c-syj', 2, 'prefacturado', 70),
    corte('c-syj', 3, 'abierto', 24),
    corte('c-sena', 1, 'prefacturado', 58),
    corte('c-emcali', 1, 'prefacturado', 66),
    corte('c-cvc', 1, 'prefacturado', 52),
  ]

  // Cada orden refleja el estado de su corte.
  let procesosAjustados = procesos.map((p) => {
    const c = p.ot?.corte ? cortes.find((x) => x.contratoId === p.ot?.contratoId && x.numero === p.ot?.corte) : undefined
    return c && p.ot ? { ...p, ot: { ...p.ot, estadoCorte: c.estado } } : p
  })

  // Facturas reales: no superan lo prefacturado de cada contrato. CVC todavía no tiene ninguna.
  const factura = (contratoId: string, numero: string, valor: number, dias: number, pagado: number): Factura => {
    const d = new Date(hace(dias * DIA))
    const fecha = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
    return {
      id: `fac-${numero}`,
      contratoId,
      numero,
      valor,
      fecha,
      registradaEn: hace(dias * DIA),
      usuarioId: FACTURADOR,
      pagos: pagado > 0 ? [{ id: `pago-${numero}`, valor: pagado, fecha: hace(Math.max(1, dias - 25) * DIA), usuarioId: FACTURADOR }] : [],
    }
  }
  const facturas: Factura[] = [
    factura('c-policia', 'FE-1031', 98_000_000, 190, 98_000_000),
    factura('c-syj', 'FE-1038', 42_300_000, 164, 42_300_000),
    factura('c-emcali', 'FE-1049', 53_000_000, 130, 53_000_000),
    factura('c-syj', 'FE-1057', 31_700_000, 109, 31_700_000),
    factura('c-policia', 'FE-1064', 52_000_000, 60, 30_000_000),
    factura('c-sena', 'FE-1071', 17_500_000, 48, 0),
    factura('c-syj', 'FE-1079', 22_600_000, 36, 0),
  ]

  const plantillasPrefactura: PlantillaPrefactura[] = [
    { id: 'pl-policia-mto', entidadId: 'policia', nombre: 'Mantenimiento y reparaciones', unArchivoPor: 'corte', unaFilaPor: 'linea', ordenarPor: 'orden', subtotalPor: 'dependencia', items: { modo: 'excepto', maestras: ['REVISIÓN TÉCNICO-MECÁNICA LIVIANOS', 'REVISIÓN TÉCNICO-MECÁNICA PESADOS'] }, activa: true },
    { id: 'pl-policia-rtm', entidadId: 'policia', nombre: 'Revisión técnico-mecánica', unArchivoPor: 'corte', unaFilaPor: 'orden', ordenarPor: 'orden', subtotalPor: 'ninguno', items: { modo: 'solo', maestras: ['REVISIÓN TÉCNICO-MECÁNICA LIVIANOS', 'REVISIÓN TÉCNICO-MECÁNICA PESADOS'] }, activa: true },
    { id: 'pl-syj', entidadId: 'syj', nombre: 'Prefactura del corte', unArchivoPor: 'corte', unaFilaPor: 'linea', ordenarPor: 'dependencia', subtotalPor: 'dependencia', items: { modo: 'todos', maestras: [] }, activa: true },
    { id: 'pl-sena', entidadId: 'sena', nombre: 'Prefactura por vehículo', unArchivoPor: 'orden', unaFilaPor: 'linea', ordenarPor: 'orden', subtotalPor: 'ninguno', items: { modo: 'todos', maestras: [] }, activa: true },
    { id: 'pl-emcali', entidadId: 'emcali', nombre: 'Prefactura por gerencia', unArchivoPor: 'corte', unaFilaPor: 'linea', ordenarPor: 'dependencia', subtotalPor: 'dependencia', items: { modo: 'todos', maestras: [] }, activa: true },
    { id: 'pl-cvc', entidadId: 'cvc', nombre: 'Prefactura del corte', unArchivoPor: 'corte', unaFilaPor: 'item', ordenarPor: 'orden', subtotalPor: 'ninguno', items: { modo: 'todos', maestras: [] }, activa: true },
  ]

  const pago = (contratoId: string, mecanicoId: string, porcentaje: number, base: PorcentajePago['base']): PorcentajePago => ({
    id: `pct-${contratoId}-${mecanicoId}`,
    contratoId,
    mecanicoId,
    porcentaje,
    base,
    desde: hace(220 * DIA),
  })
  // Falta, a propósito, el porcentaje de FULL TORQUE y de ELECTROAUTOS en varios contratos: sin porcentaje no se liquida.
  const porcentajesPago: PorcentajePago[] = [
    pago('c-policia', 'daza', 30, 'sin_iva'),
    pago('c-policia', 'full-torque', 28, 'con_iva'),
    pago('c-policia', 'electroautos', 30, 'sin_iva'),
    pago('c-syj', 'daza', 30, 'sin_iva'),
    pago('c-syj', 'full-torque', 30, 'sin_iva'),
    pago('c-sena', 'daza', 30, 'sin_iva'),
    pago('c-emcali', 'daza', 25, 'con_iva'),
    pago('c-cvc', 'daza', 30, 'sin_iva'),
  ]

  const porId = (id: string) => procesosAjustados.find((p) => p.id === id)
  const lineasDe = (id: string, mecanicoId: string) => (porId(id)?.ot?.lineas ?? []).filter((l) => !l.retirada && l.respuesta === 'aprobado' && l.mecanicoId === mecanicoId)
  const orden = (id: string, mecanicoId: string, porcentaje: number, base: OrdenLiquidada['base']): OrdenLiquidada => ({ procesoId: id, porcentaje, base, lineaIds: lineasDe(id, mecanicoId).map((l) => l.id), quitadas: [] })

  // Un trabajo de DAZA en la orden 178 se reasignó desde FULL TORQUE con la reparación ya iniciada.
  const reasignable = lineasDe('p-119', 'daza').at(-1)
  if (reasignable) {
    procesosAjustados = procesosAjustados.map((p) =>
      p.id === 'p-119' && p.ot
        ? { ...p, ot: { ...p.ot, lineas: p.ot.lineas.map((l) => (l.id === reasignable.id ? { ...l, reasignada: { de: 'full-torque', fecha: hace(9 * DIA), ejecucionIniciada: true } } : l)) } }
        : p,
    )
  }

  const liquidaciones: Liquidacion[] = [
    {
      id: 'liq-11',
      numero: 11,
      mecanicoId: 'daza',
      estado: 'pagada',
      fecha: hace(26 * DIA),
      usuarioId: FACTURADOR,
      calculadaEn: hace(26 * DIA),
      ordenes: [orden('p-98', 'daza', 30, 'sin_iva'), orden('p-109', 'daza', 30, 'sin_iva')],
      ajustes: [
        { id: 'aj-11-1', tipo: 'descuento', concepto: 'Retención en la fuente', valor: 26_250, motivo: 'Retención del 4 % sobre el valor liquidado', soporte: [], fecha: hace(26 * DIA), usuarioId: FACTURADOR },
      ],
      pago: { fecha: hace(24 * DIA), usuarioId: FACTURADOR, soporte: [archivo('recibo-pago-LQ-000011.pdf', 'application/pdf', 24 * DIA, FACTURADOR)] },
      historial: [
        { fecha: hace(26 * DIA), usuarioId: FACTURADOR, texto: 'Liquidación calculada', motivo: '2 órdenes de trabajo incluidas' },
        { fecha: hace(26 * DIA), usuarioId: FACTURADOR, texto: 'Descuento agregado: Retención en la fuente' },
        { fecha: hace(24 * DIA), usuarioId: FACTURADOR, texto: 'Recibo de pago adjuntado' },
      ],
    },
    {
      id: 'liq-12',
      numero: 12,
      mecanicoId: 'daza',
      estado: 'calculada',
      fecha: hace(3 * DIA),
      usuarioId: FACTURADOR,
      calculadaEn: hace(3 * DIA),
      ordenes: [orden('p-117', 'daza', 30, 'sin_iva'), orden('p-119', 'daza', 30, 'sin_iva')],
      ajustes: [],
      historial: [{ fecha: hace(3 * DIA), usuarioId: FACTURADOR, texto: 'Liquidación calculada', motivo: '2 órdenes de trabajo incluidas' }],
    },
  ]

  // Elementos del almacén y repuestos pagados por el taller para trabajos de DAZA de la orden 178.
  const suministrada = lineasDe('p-119', 'daza')[0]
  const suministros: Suministro[] = suministrada
    ? [
        { id: 'sum-1', procesoId: 'p-119', lineaId: suministrada.id, tipo: 'elemento', descripcion: 'Soldadura y discos de corte', cantidad: 2, costoUnitario: 18_500, fecha: hace(8 * DIA), usuarioId: 'rosa' },
        { id: 'sum-2', procesoId: 'p-119', lineaId: suministrada.id, tipo: 'repuesto', descripcion: 'Pastillas de freno delanteras', cantidad: 1, costoUnitario: 96_000, fecha: hace(7 * DIA), usuarioId: 'rosa' },
      ]
    : []

  return { cortes, facturas, procesos: procesosAjustados, plantillasPrefactura, porcentajesPago, liquidaciones, suministros }
}
