import { Check, Clock, Link2, Send, X, type LucideIcon } from 'lucide-react'
import { supervisoresDe } from '../../data/acciones'
import { situacionDeEnvio, type SituacionEnvio } from '../../data/procesos'
import type { Datos, LineaOrden, Proceso } from '../../data/types'
import { fechaHora, nombreCompleto } from '../../utils/formato'

const ETIQUETAS: Record<SituacionEnvio, { texto: string; icono: LucideIcon; clase: string }> = {
  sin_enviar: { texto: 'Sin enviar', icono: Clock, clase: 'bg-alerta-fondo text-alerta-texto' },
  enlace_copiado: { texto: 'Enlace copiado', icono: Link2, clase: 'bg-superficie-suave text-texto-sec' },
  enviada: { texto: 'Enviado', icono: Send, clase: 'bg-marca-suave text-marca' },
  autorizada: { texto: 'Autorizado', icono: Check, clase: 'bg-exito-fondo text-exito' },
  no_autorizada: { texto: 'No autorizado', icono: X, clase: 'bg-error-fondo text-error' },
}

// ENT-01: marca de cada trabajo o repuesto en la cotización. La de "Enviado" dice a quién y cuándo al pasar el cursor.
export function EtiquetaEnvio({ datos, proceso, linea }: { datos: Datos; proceso: Proceso; linea: LineaOrden }) {
  const situacion = situacionDeEnvio(proceso, linea)
  const { texto, icono: Icono, clase } = ETIQUETAS[situacion]
  const envio = proceso.envios.find((e) => !e.respondidoEn && e.lineasIds.includes(linea.id))
  const detalle = situacion === 'enviada' && envio?.enviadoEn ? `Enviado a ${supervisoresDe(datos, proceso).map(nombreCompleto).join(', ')} el ${fechaHora(envio.enviadoEn)}` : undefined
  return (
    <span title={detalle} className={`inline-flex items-center gap-1 rounded-sm px-1.5 font-semibold whitespace-nowrap ${clase}`}>
      <Icono size={13} aria-hidden="true" />
      {texto}
    </span>
  )
}
