import { Car, Clock, FileX, Gauge, Hourglass, ShoppingCart, type LucideIcon } from 'lucide-react'
import { Indicador } from '../../componentes/Indicador'
import { TEXTO_ALERTA, type IdAlerta } from './fila'

const ICONO_ALERTA: Record<IdAlerta, LucideIcon> = {
  sinOrdenServicio: FileX,
  vehiculoNoRegistrado: Car,
  kilometrajeInferior: Gauge,
  pendientesRespuesta: Hourglass,
  comprasSinAprobar: ShoppingCart,
}

export function IconosAlerta({ alertas }: { alertas: IdAlerta[] }) {
  if (alertas.length === 0) return null
  return (
    <span className="flex flex-wrap items-center gap-1 text-alerta-texto">
      {alertas.map((id) => {
        const Icono = ICONO_ALERTA[id]
        return (
          <Indicador key={id} texto={TEXTO_ALERTA[id]} className="hover:bg-alerta-fondo">
            <Icono size={18} aria-hidden="true" />
          </Indicador>
        )
      })}
    </span>
  )
}

// Tiempo en el estado; resaltado como alerta cuando supera el máximo (BAN-03 punto 1).
export function TiempoEnEstado({ tiempo, alerta }: { tiempo: string; alerta: string | null }) {
  if (!alerta) return <span className="whitespace-nowrap text-texto-sec">{tiempo}</span>
  return (
    <Indicador texto={alerta} className="min-h-6! rounded-lg bg-alerta-fondo px-2 text-sm font-medium text-alerta-texto">
      <span className="flex items-center gap-1.5 whitespace-nowrap">
        <Clock size={16} aria-hidden="true" />
        {tiempo}
      </span>
    </Indicador>
  )
}
