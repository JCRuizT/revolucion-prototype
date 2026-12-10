import { puedeResponderEnlace } from './acciones'
import { lineasVigentes } from './procesos'
import type { Datos, EnvioEntidad, LineaOrden, Proceso, Usuario } from './types'

export interface Solicitud {
  proceso: Proceso
  envio: EnvioEntidad
}

export function lineasDeSolicitud({ proceso, envio }: Solicitud): LineaOrden[] {
  return lineasVigentes(proceso).filter((l) => envio.lineasIds.includes(l.id))
}

// SUP-05: las órdenes de trabajo que la coordinación envió al supervisor, lo más reciente primero. Copiar el enlace no las publica.
export function solicitudesDeAprobacion(datos: Datos, usuario: Usuario | undefined): { porResponder: Solicitud[]; respondidas: Solicitud[] } {
  const todas = datos.procesos
    .flatMap((proceso) => (puedeResponderEnlace(datos, usuario, proceso) ? proceso.envios.filter((e) => e.enviadoEn).map((envio) => ({ proceso, envio })) : []))
    .filter((s) => lineasDeSolicitud(s).length > 0)
  return {
    porResponder: todas.filter((s) => !s.envio.respondidoEn).sort((a, b) => b.envio.enviadoEn!.localeCompare(a.envio.enviadoEn!)),
    respondidas: todas.filter((s) => s.envio.respondidoEn).sort((a, b) => b.envio.respondidoEn!.localeCompare(a.envio.respondidoEn!)),
  }
}
