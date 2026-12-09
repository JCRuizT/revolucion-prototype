import { lineasVigentes, totalesDe } from './procesos'
import type { Contrato, Datos, LineaOrden, Proceso } from './tipos'

// FIN-06: capas del saldo de un contrato. Ejecutado = cortes prefacturados; comprometido = trabajos y repuestos
// aprobados de órdenes no prefacturadas; por autorizar = pendientes de respuesta de la entidad (informativo).
// Quedan (proyectado) = total - ejecutado - comprometido. Valores con IVA.
export interface Capas {
  total: number
  ejecutado: number
  comprometido: number
  porAutorizar: number
  quedan: number
  usado: number
}

function capasVacias(total: number): Capas {
  return { total, ejecutado: 0, comprometido: 0, porAutorizar: 0, quedan: total, usado: 0 }
}

function cerrar(capas: Capas): Capas {
  const quedan = capas.total - capas.ejecutado - capas.comprometido
  return { ...capas, quedan, usado: capas.total > 0 ? Math.round(((capas.ejecutado + capas.comprometido) / capas.total) * 100) : 0 }
}

// Una línea cuenta en "por autorizar" mientras espera la respuesta; un no contemplado sin soporte no descuenta saldo.
function enPorAutorizar(linea: LineaOrden): boolean {
  return linea.respuesta === 'pendiente' && linea.origen === 'oferta'
}

export function valorLinea(linea: LineaOrden, aprobado = false): number {
  return totalesDe([linea], aprobado).total
}

function procesosDelContrato(datos: Datos, contratoId: string): Proceso[] {
  return datos.procesos.filter((p) => p.ot?.contratoId === contratoId && p.estado !== 'anulado')
}

export function capasContrato(datos: Datos, contratoId: string, dependenciaId?: string): Capas {
  const total = datos.subpresupuestos.filter((s) => s.contratoId === contratoId && (!dependenciaId || s.dependenciaId === dependenciaId)).reduce((suma, s) => suma + s.valor, 0)
  const capas = capasVacias(total)
  capas.ejecutado = datos.prefacturado.filter((s) => s.contratoId === contratoId && (!dependenciaId || s.dependenciaId === dependenciaId)).reduce((suma, s) => suma + s.valor, 0)
  for (const proceso of procesosDelContrato(datos, contratoId)) {
    const ot = proceso.ot!
    if (dependenciaId && ot.dependenciaId !== dependenciaId) continue
    const lineas = lineasVigentes(proceso)
    const aprobadas = lineas.filter((l) => l.respuesta === 'aprobado')
    if (ot.situacionCobro === 'prefacturada') capas.ejecutado += totalesDe(aprobadas, true).total
    else capas.comprometido += totalesDe(aprobadas, true).total
    capas.porAutorizar += totalesDe(lineas.filter(enPorAutorizar)).total
  }
  return cerrar(capas)
}

export function enAlerta(contrato: Contrato, capas: Capas): boolean {
  return capas.total > 0 && capas.usado >= contrato.porcentajeAlerta
}

// Lo que aporta una orden (comprometido y por autorizar), para el panel del expediente.
export function aporteDeLaOrden(proceso: Proceso) {
  const lineas = lineasVigentes(proceso)
  return {
    comprometido: totalesDe(lineas.filter((l) => l.respuesta === 'aprobado'), true).total,
    porAutorizar: totalesDe(lineas.filter(enPorAutorizar)).total,
  }
}

// OT-01 punto 14 y FIN-06 punto 8: efecto de agregar una línea antes de guardarla.
export function efectoEnElSaldo(datos: Datos, proceso: Proceso, valor: number) {
  const ot = proceso.ot!
  const contrato = capasContrato(datos, ot.contratoId)
  const dependencia = capasContrato(datos, ot.contratoId, ot.dependenciaId)
  return {
    contratoSiAprueba: contrato.quedan - valor,
    dependenciaSiAprueba: dependencia.quedan - valor,
    supera: contrato.quedan - valor < 0 || dependencia.quedan - valor < 0,
  }
}
