import { nuevoId } from './acciones'
import { capasContrato } from './saldos'
import type { ConceptoContable, CostoTransversal, Datos, EstampillaContrato, ParametroGlobal } from './tipos'

// Parámetros contables (D-27 a D-31). Regla de inmutabilidad: un cambio en el catálogo no modifica los contratos que ya
// tienen asignado el concepto, salvo que quien lo cambia elija aplicarlo también a ellos.

// ---------- Parámetros financieros globales ----------

export type ValoresParametro = Omit<ParametroGlobal, 'id'>

export function guardarParametroGlobal(datos: Datos, valores: ValoresParametro, id?: string): Datos {
  const limpio = { ...valores, nombre: valores.nombre.trim(), descripcion: valores.descripcion?.trim() || undefined }
  if (id) return { ...datos, parametrosGlobales: datos.parametrosGlobales.map((p) => (p.id === id ? { ...p, ...limpio } : p)) }
  return { ...datos, parametrosGlobales: [...datos.parametrosGlobales, { ...limpio, id: nuevoId('pg') }] }
}

// ---------- Catálogo de conceptos ----------

export type ValoresConcepto = Omit<ConceptoContable, 'id'>

export const contratosConConcepto = (datos: Datos, conceptoId: string) =>
  new Set([...datos.estampillas.filter((e) => e.conceptoId === conceptoId).map((e) => e.contratoId), ...datos.costosTransversales.filter((c) => c.conceptoId === conceptoId).map((c) => c.contratoId)]).size

export function guardarConcepto(datos: Datos, valores: ValoresConcepto, id?: string, aplicarAContratos = false): Datos {
  const limpio: ValoresConcepto = {
    ...valores,
    concepto: valores.concepto.trim(),
    fundamento: valores.fundamento?.trim() || undefined,
    notas: valores.notas?.trim() || undefined,
    hasta: valores.hasta || undefined,
  }
  if (!id) return { ...datos, conceptos: [...datos.conceptos, { ...limpio, id: nuevoId('cn') }] }
  let nuevos: Datos = { ...datos, conceptos: datos.conceptos.map((c) => (c.id === id ? { ...c, ...limpio } : c)) }
  if (aplicarAContratos) {
    nuevos = {
      ...nuevos,
      estampillas: nuevos.estampillas.map((e) => (e.conceptoId === id ? { ...e, concepto: limpio.concepto, territorio: limpio.territorio, base: limpio.base, tasaCatalogo: limpio.tasa } : e)),
      costosTransversales: nuevos.costosTransversales.map((c) => (c.conceptoId === id ? { ...c, concepto: limpio.concepto } : c)),
    }
  }
  return nuevos
}

// ---------- Costos transversales por contrato ----------

export function asignarCosto(datos: Datos, valores: { contratoId: string; conceptoId: string; fecha: string; valorSinIva: number; notas?: string }): Datos {
  const concepto = datos.conceptos.find((c) => c.id === valores.conceptoId)
  if (!concepto) return datos
  const costo: CostoTransversal = { ...valores, id: nuevoId('ct'), concepto: concepto.concepto, notas: valores.notas?.trim() || undefined }
  return { ...datos, costosTransversales: [...datos.costosTransversales, costo] }
}

export function modificarCosto(datos: Datos, id: string, valores: { fecha: string; valorSinIva: number; notas?: string }): Datos {
  return { ...datos, costosTransversales: datos.costosTransversales.map((c) => (c.id === id ? { ...c, ...valores, notas: valores.notas?.trim() || undefined } : c)) }
}

export function retirarCosto(datos: Datos, id: string): Datos {
  return { ...datos, costosTransversales: datos.costosTransversales.filter((c) => c.id !== id) }
}

// ---------- Estampillas por contrato ----------

// Tasa aplicable: la tarifa especial si existe; si no, la del catálogo.
export const tasaAplicable = (estampilla: EstampillaContrato) => estampilla.tarifaEspecial ?? estampilla.tasaCatalogo

export function asignarEstampilla(datos: Datos, valores: { contratoId: string; conceptoId: string; tarifaEspecial?: number; notas?: string }): Datos {
  const concepto = datos.conceptos.find((c) => c.id === valores.conceptoId)
  if (!concepto || datos.estampillas.some((e) => e.contratoId === valores.contratoId && e.conceptoId === valores.conceptoId)) return datos
  const estampilla: EstampillaContrato = {
    id: nuevoId('es'),
    contratoId: valores.contratoId,
    conceptoId: concepto.id,
    concepto: concepto.concepto,
    territorio: concepto.territorio,
    base: concepto.base,
    tasaCatalogo: concepto.tasa,
    tarifaEspecial: valores.tarifaEspecial,
    notas: valores.notas?.trim() || undefined,
  }
  return { ...datos, estampillas: [...datos.estampillas, estampilla] }
}

export function modificarEstampilla(datos: Datos, id: string, valores: { tarifaEspecial?: number; notas?: string }): Datos {
  return { ...datos, estampillas: datos.estampillas.map((e) => (e.id === id ? { ...e, tarifaEspecial: valores.tarifaEspecial, notas: valores.notas?.trim() || undefined } : e)) }
}

export function retirarEstampilla(datos: Datos, id: string): Datos {
  return { ...datos, estampillas: datos.estampillas.filter((e) => e.id !== id) }
}

// ---------- Subpresupuesto por contrato y dependencia ----------

export interface FilaSubpresupuesto {
  contratoId: string
  dependenciaId: string
  asignado: number
  consumido: number
  saldo: number
  ejecucion: number
}

// El consumido es el valor con IVA de las órdenes de la dependencia cuyo corte está "Prefacturado".
export function filasSubpresupuesto(datos: Datos): FilaSubpresupuesto[] {
  return datos.subpresupuestos.map((s) => {
    const consumido = capasContrato(datos, s.contratoId, s.dependenciaId).ejecutado
    return {
      contratoId: s.contratoId,
      dependenciaId: s.dependenciaId,
      asignado: s.valor,
      consumido,
      saldo: s.valor - consumido,
      ejecucion: s.valor > 0 ? (consumido / s.valor) * 100 : 0,
    }
  })
}

export function guardarSubpresupuesto(datos: Datos, contratoId: string, dependenciaId: string, valor: number): Datos {
  const existe = datos.subpresupuestos.some((s) => s.contratoId === contratoId && s.dependenciaId === dependenciaId)
  return {
    ...datos,
    subpresupuestos: existe
      ? datos.subpresupuestos.map((s) => (s.contratoId === contratoId && s.dependenciaId === dependenciaId ? { ...s, valor } : s))
      : [...datos.subpresupuestos, { contratoId, dependenciaId, valor }],
  }
}
