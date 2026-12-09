import { esActivo } from './estados'
import { lineasVigentes } from './procesos'
import type { Datos, Proceso } from './types'

// El mecánico sugerido para un diagnóstico o para los ítems de la orden de trabajo.
export type OrigenSugerencia = 'servicio_externo' | 'algoritmo_interno'

export interface SugerenciaMecanico {
  mecanicoId: string
  origen: OrigenSugerencia
}

// Servicio web del sistema externo: recibe el proceso (placa, contrato, categoría, sucursal y tipo de mantenimiento) y devuelve el
// mecánico viable que recomienda, o nada. En el prototipo se simula con una tabla por entidad; puede fallar o no responder.
export type ServicioExterno = (proceso: Proceso) => string | undefined

const SUGERENCIA_POR_ENTIDAD: Record<string, string> = { policia: 'daza', syj: 'daza', sena: 'interno', emcali: 'interno', cvc: 'electroautos' }

export const servicioExternoSimulado: ServicioExterno = (proceso) => SUGERENCIA_POR_ENTIDAD[proceso.entidadId]

// Paso 1: consulta al servicio externo; si responde con un mecánico activo, esa es la sugerencia.
// Paso 2 (algoritmo interno, solo mecánicos activos, el primer criterio que dé resultado):
//   a) el mecánico del último diagnóstico o de la última reparación del mismo vehículo;
//   b) entre los mecánicos externos, el que tenga menos diagnósticos por cargar e ítems en ejecución en la sucursal de atención;
//   c) "INTERNO".
export function sugerirMecanico(datos: Datos, proceso: Proceso, servicio: ServicioExterno = servicioExternoSimulado): SugerenciaMecanico {
  const activos = new Set(datos.mecanicos.filter((m) => m.activo).map((m) => m.id))

  let delServicio: string | undefined
  try {
    delServicio = servicio(proceso)
  } catch {
    delServicio = undefined
  }
  if (delServicio && activos.has(delServicio)) return { mecanicoId: delServicio, origen: 'servicio_externo' }

  const delVehiculo = datos.procesos.filter((p) => p.vehiculoId === proceso.vehiculoId).toSorted((a, b) => b.fechaIngreso.localeCompare(a.fechaIngreso))
  for (const anterior of delVehiculo) {
    const ultimoDiagnostico = anterior.diagnosticos.filter((d) => d.mecanicoId).toSorted((a, b) => b.fechaAutorizacion.localeCompare(a.fechaAutorizacion))[0]
    const candidato = [ultimoDiagnostico?.mecanicoId, anterior.ot?.mecanicoPorDefecto].find((id) => id && activos.has(id))
    if (candidato) return { mecanicoId: candidato, origen: 'algoritmo_interno' }
  }

  const carga = new Map<string, number>()
  const sumar = (id: string | undefined) => id && carga.set(id, (carga.get(id) ?? 0) + 1)
  for (const p of datos.procesos.filter((x) => x.sedeId === proceso.sedeId && esActivo(x.estado))) {
    p.diagnosticos.filter((d) => d.estado === 'por_registrar').forEach((d) => sumar(d.mecanicoId))
    if (p.estado === 'en_reparacion') lineasVigentes(p).forEach((l) => sumar(l.mecanicoId))
  }
  const externo = datos.mecanicos.filter((m) => m.activo && !m.interno).toSorted((a, b) => (carga.get(a.id) ?? 0) - (carga.get(b.id) ?? 0))[0]
  if (externo) return { mecanicoId: externo.id, origen: 'algoritmo_interno' }

  const interno = datos.mecanicos.find((m) => m.interno) ?? datos.mecanicos.find((m) => m.activo)
  return { mecanicoId: interno?.id ?? '', origen: 'algoritmo_interno' }
}
