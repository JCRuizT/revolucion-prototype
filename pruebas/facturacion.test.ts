import { describe, expect, it } from 'vitest'
import { cambiarCorte } from '../src/datos/acciones'
import { crearDatosDeDemostracion } from '../src/datos/demo'
import {
  agregarAjuste,
  calcularLiquidacion,
  confirmarPrefactura,
  crearCorte,
  crearLiquidacion,
  ordenesDelCorte,
  ordenesLiquidables,
  recalcularLiquidacion,
  registrarPagoLiquidacion,
} from '../src/datos/facturacion'
import { filasSubpresupuesto, guardarConcepto } from '../src/datos/contabilidad'
import { capasContrato } from '../src/datos/saldos'
import { corregirFactura, estadoDe, facturadoDelContrato, registrarFactura, registrarPagoFactura } from '../src/datos/facturas'
import { planPrefactura } from '../src/documentos/prefactura'
import type { Archivo } from '../src/datos/tipos'

const ctx = { usuarioId: 'esteban', ahora: new Date().toISOString() }
const soporte: Archivo[] = [{ id: 'a1', nombre: 'soporte.pdf', tipo: 'application/pdf', fecha: ctx.ahora, usuarioId: 'esteban' }]

describe('cortes de facturación', () => {
  it('crear un corte toma el siguiente número del contrato, queda abierto y no asocia órdenes', () => {
    const datos = crearDatosDeDemostracion()
    const { datos: nuevos, id } = crearCorte(datos, ctx, 'c-sena')
    const corte = nuevos.cortes.find((c) => c.id === id)!
    expect(corte.numero).toBe(2)
    expect(corte.estado).toBe('abierto')
    expect(ordenesDelCorte(nuevos, corte)).toEqual([])
    expect(nuevos.procesos.filter((p) => p.ot?.contratoId === 'c-sena' && p.ot.situacionCobro === 'pendiente_corte').length).toBeGreaterThan(0)
  })

  it('la orden se asigna al corte abierto desde la orden de trabajo y puede volver a pendiente de corte', () => {
    let datos = crearDatosDeDemostracion()
    const { datos: conCorte, id } = crearCorte(datos, ctx, 'c-sena')
    datos = conCorte
    const corte = datos.cortes.find((c) => c.id === id)!
    const orden = datos.procesos.find((p) => p.ot?.contratoId === 'c-sena' && p.ot.situacionCobro === 'pendiente_corte')!
    datos = cambiarCorte(datos, ctx, orden.id, corte.numero)
    const asignada = datos.procesos.find((p) => p.id === orden.id)!.ot!
    expect(asignada.corte).toBe(corte.numero)
    expect(asignada.estadoCorte).toBe('abierto')
    expect(asignada.situacionCobro).toBe('en_corte')
    datos = cambiarCorte(datos, ctx, orden.id, undefined)
    const liberada = datos.procesos.find((p) => p.id === orden.id)!.ot!
    expect(liberada.corte).toBeUndefined()
    expect(liberada.situacionCobro).toBe('pendiente_corte')
  })

  it('no se asigna una orden a un corte prefacturado ni a un corte de otro contrato', () => {
    const datos = crearDatosDeDemostracion()
    const prefacturado = datos.cortes.find((c) => c.contratoId === 'c-sena' && c.estado === 'prefacturado')!
    const orden = datos.procesos.find((p) => p.ot?.contratoId === 'c-sena' && p.ot.situacionCobro === 'pendiente_corte')!
    expect(cambiarCorte(datos, ctx, orden.id, prefacturado.numero)).toBe(datos)
    const otroContrato = datos.cortes.find((c) => c.contratoId === 'c-policia' && c.estado === 'abierto')!
    expect(cambiarCorte(datos, ctx, orden.id, otroContrato.numero)).toBe(datos)
  })

  it('al confirmar la prefactura el corte y sus órdenes quedan prefacturados y se descuenta el saldo del contrato', () => {
    let datos = crearDatosDeDemostracion()
    const antes = capasContrato(datos, 'c-policia')
    const corte = datos.cortes.find((c) => c.contratoId === 'c-policia' && c.numero === 6)!
    expect(corte.estado).toBe('abierto')
    datos = confirmarPrefactura(datos, ctx, corte.id)
    const despues = capasContrato(datos, 'c-policia')
    expect(datos.cortes.find((c) => c.id === corte.id)?.estado).toBe('prefacturado')
    expect(ordenesDelCorte(datos, corte).every((p) => p.ot?.situacionCobro === 'prefacturada' && p.ot.estadoCorte === 'prefacturado')).toBe(true)
    expect(despues.ejecutado).toBeGreaterThan(antes.ejecutado)
    expect(despues.ejecutado + despues.comprometido).toBe(antes.ejecutado + antes.comprometido)
  })

  it('no se confirma la prefactura de un corte sin órdenes ni de uno ya prefacturado', () => {
    const datos = crearDatosDeDemostracion()
    const { datos: conCorte, id } = crearCorte(datos, ctx, 'c-sena')
    expect(confirmarPrefactura(conCorte, ctx, id)).toBe(conCorte)
    const prefacturado = datos.cortes.find((c) => c.estado === 'prefacturado')!
    expect(confirmarPrefactura(datos, ctx, prefacturado.id)).toBe(datos)
  })

  it('una orden de un corte prefacturado queda en solo lectura para el cambio de corte', () => {
    const datos = crearDatosDeDemostracion()
    const prefacturado = datos.cortes.find((c) => c.estado === 'prefacturado' && ordenesDelCorte(datos, c).length > 0)!
    const orden = ordenesDelCorte(datos, prefacturado)[0]
    expect(cambiarCorte(datos, ctx, orden.id, undefined)).toBe(datos)
  })

  it('el plan de prefactura genera un archivo por plantilla y avisa de lo que no queda incluido', () => {
    const datos = crearDatosDeDemostracion()
    const corte = datos.cortes.find((c) => c.contratoId === 'c-policia' && c.numero === 6)!
    const plan = planPrefactura(datos, corte)
    expect(plan.archivos.length).toBeGreaterThan(0)
    expect(plan.archivos.every((a) => a.nombre.endsWith('.xlsx'))).toBe(true)
    expect(plan.sinIncluir).toEqual([])
  })
})

describe('liquidación de mecánicos', () => {
  it('calcula el neto: porcentaje de la base menos suministros y descuentos, más ajustes', () => {
    const datos = crearDatosDeDemostracion()
    const liquidacion = datos.liquidaciones.find((l) => l.numero === 12)!
    const calculo = calcularLiquidacion(datos, liquidacion)
    expect(calculo.ordenes.length).toBe(2)
    expect(calculo.suministros).toBe(2 * 18_500 + 96_000)
    expect(calculo.neto).toBe(calculo.bruto - calculo.suministros)
    const conDescuento = agregarAjuste(datos, ctx, liquidacion.id, { tipo: 'descuento', concepto: 'Retención', valor: 10_000, motivo: 'Retención del periodo', soporte: [] })
    const conAmbos = agregarAjuste(conDescuento, ctx, liquidacion.id, { tipo: 'ajuste', concepto: 'Trabajo no reconocido', valor: 50_000, motivo: 'El área decide pagarlo', soporte: [] })
    expect(calcularLiquidacion(conAmbos, conAmbos.liquidaciones.find((l) => l.numero === 12)!).neto).toBe(calculo.neto - 10_000 + 50_000)
  })

  it('un descuento o un ajuste exige motivo', () => {
    const datos = crearDatosDeDemostracion()
    const liquidacion = datos.liquidaciones.find((l) => l.numero === 12)!
    expect(agregarAjuste(datos, ctx, liquidacion.id, { tipo: 'descuento', concepto: 'Retención', valor: 10_000, motivo: ' ', soporte: [] })).toBe(datos)
  })

  it('al registrar el pago queda pagada y de solo lectura', () => {
    let datos = crearDatosDeDemostracion()
    const liquidacion = datos.liquidaciones.find((l) => l.numero === 12)!
    expect(registrarPagoLiquidacion(datos, ctx, liquidacion.id, [])).toBe(datos)
    datos = registrarPagoLiquidacion(datos, ctx, liquidacion.id, soporte)
    expect(datos.liquidaciones.find((l) => l.numero === 12)?.estado).toBe('pagada')
    expect(recalcularLiquidacion(datos, ctx, liquidacion.id)).toBe(datos)
    expect(agregarAjuste(datos, ctx, liquidacion.id, { tipo: 'ajuste', concepto: 'Ajuste', valor: 1, motivo: 'Motivo', soporte: [] })).toBe(datos)
  })

  it('un trabajo solo puede estar en una liquidación y los de INTERNO no se liquidan', () => {
    const datos = crearDatosDeDemostracion()
    expect(ordenesLiquidables(datos, 'interno')).toEqual([])
    const enLiquidacion = new Set(datos.liquidaciones.flatMap((l) => l.ordenes.flatMap((o) => o.lineaIds)))
    for (const p of ordenesLiquidables(datos, 'daza')) {
      expect(p.ot?.lineas.filter((l) => l.mecanicoId === 'daza' && l.respuesta === 'aprobado').some((l) => !enLiquidacion.has(l.id))).toBe(true)
    }
  })

  it('sin porcentaje vigente en el contrato no se incluye la orden', () => {
    const datos = crearDatosDeDemostracion()
    // FULL TORQUE no tiene porcentaje en EMCALI.
    const emcali = datos.procesos.find((p) => p.ot?.contratoId === 'c-emcali')!
    const { datos: nuevos, id } = crearLiquidacion(datos, ctx, 'full-torque', [emcali.id])
    expect(nuevos.liquidaciones.find((l) => l.id === id)?.ordenes).toEqual([])
  })

  it('un trabajo reasignado con la reparación iniciada queda marcado', () => {
    const datos = crearDatosDeDemostracion()
    const calculo = calcularLiquidacion(datos, datos.liquidaciones.find((l) => l.numero === 12)!)
    expect(calculo.ordenes.flatMap((o) => o.items).some((i) => i.reasignada?.ejecucionIniciada)).toBe(true)
  })
})

describe('parámetros contables', () => {
  it('un cambio en el concepto no afecta a los contratos que ya lo tienen, salvo que se aplique', () => {
    const datos = crearDatosDeDemostracion()
    const concepto = datos.conceptos.find((c) => c.id === 'cn-cultura')!
    const { id: _id, ...valores } = concepto
    const sinAplicar = guardarConcepto(datos, { ...valores, tasa: 3 }, concepto.id, false)
    expect(sinAplicar.conceptos.find((c) => c.id === concepto.id)?.tasa).toBe(3)
    expect(sinAplicar.estampillas.find((e) => e.conceptoId === concepto.id)?.tasaCatalogo).toBe(1)
    const aplicado = guardarConcepto(datos, { ...valores, tasa: 3 }, concepto.id, true)
    expect(aplicado.estampillas.find((e) => e.conceptoId === concepto.id)?.tasaCatalogo).toBe(3)
  })

  it('el consumido del subpresupuesto es lo prefacturado de la dependencia', () => {
    const datos = crearDatosDeDemostracion()
    for (const fila of filasSubpresupuesto(datos)) {
      expect(fila.saldo).toBe(fila.asignado - fila.consumido)
      expect(fila.consumido).toBe(capasContrato(datos, fila.contratoId, fila.dependenciaId).ejecutado)
    }
  })
})

describe('Facturas y pagos', () => {
  const datos = crearDatosDeDemostracion(new Date('2026-12-05T10:00:00'))
  const ctx = { usuarioId: 'esteban', ahora: '2026-12-05T15:00:00.000Z' }
  const nueva = { contratoId: 'c-cvc', numero: 'FE-2000', valor: 5_000_000, fecha: '2026-12-05' }

  it('lo facturado de cada contrato no supera lo prefacturado en los datos de demostración', () => {
    for (const c of datos.contratos) expect(facturadoDelContrato(datos, c.id)).toBeLessThanOrEqual(capasContrato(datos, c.id).ejecutado)
  })

  it('registrar una factura suma a lo facturado sin cambiar el saldo del contrato', () => {
    const despues = registrarFactura(datos, ctx, nueva)
    expect(facturadoDelContrato(despues, 'c-cvc')).toBe(5_000_000)
    expect(capasContrato(despues, 'c-cvc')).toEqual(capasContrato(datos, 'c-cvc'))
  })

  it('no registra un número repetido ni un valor en cero', () => {
    expect(registrarFactura(datos, ctx, { ...nueva, numero: ' fe-1079 ' })).toBe(datos)
    expect(registrarFactura(datos, ctx, { ...nueva, valor: 0 })).toBe(datos)
  })

  it('el pago parcial y el total cambian el estado, y no se paga de más', () => {
    const conFactura = registrarFactura(datos, ctx, nueva)
    const id = conFactura.facturas.at(-1)!.id
    const factura = (d: typeof datos) => d.facturas.find((f) => f.id === id)!
    expect(estadoDe(factura(conFactura))).toBe('por_pagar')
    const parcial = registrarPagoFactura(conFactura, ctx, id, 2_000_000)
    expect(estadoDe(factura(parcial))).toBe('parcial')
    expect(registrarPagoFactura(parcial, ctx, id, 3_000_001)).toBe(parcial)
    expect(estadoDe(factura(registrarPagoFactura(parcial, ctx, id, 3_000_000)))).toBe('pagada')
  })
})

describe('Corrección de facturas y pagos', () => {
  const datos = crearDatosDeDemostracion(new Date('2026-12-05T10:00:00'))
  const factura = datos.facturas.find((f) => f.numero === 'FE-1064')!
  const base = { contratoId: factura.contratoId, numero: factura.numero, valor: factura.valor, fecha: factura.fecha, pagos: factura.pagos }
  const de = (d: typeof datos) => d.facturas.find((f) => f.id === factura.id)!

  it('corrige el valor de la factura y de su pago, y recalcula el estado', () => {
    const despues = corregirFactura(datos, factura.id, { ...base, valor: 50_000_000, pagos: [{ id: factura.pagos[0].id, valor: 50_000_000 }] })
    expect(de(despues).valor).toBe(50_000_000)
    expect(estadoDe(de(despues))).toBe('pagada')
  })

  it('no deja los pagos por encima del valor, un pago en cero ni el número de otra factura', () => {
    expect(corregirFactura(datos, factura.id, { ...base, valor: 29_000_000 })).toBe(datos)
    expect(corregirFactura(datos, factura.id, { ...base, pagos: [{ id: factura.pagos[0].id, valor: 0 }] })).toBe(datos)
    expect(corregirFactura(datos, factura.id, { ...base, numero: 'FE-1079' })).toBe(datos)
  })
})
