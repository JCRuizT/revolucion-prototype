import type { ReactNode } from 'react'
import { Inbox, type LucideIcon } from 'lucide-react'

interface PropiedadesVacio {
  // Una frase que dice qué pasa o qué hacer.
  children: ReactNode
  icono?: LucideIcon
  // La acción, solo si ya existe en la pantalla (por ejemplo, "Limpiar filtros").
  accion?: ReactNode
  // Sin caja propia, cuando ya va dentro de un panel o una tabla con borde.
  sinCaja?: boolean
  className?: string
}

// Estado vacío único: centrado en su caja, con ícono, una frase y la acción si existe.
export function EstadoVacio({ children, icono: Icono = Inbox, accion, sinCaja = false, className = '' }: PropiedadesVacio) {
  return (
    <div className={`flex flex-col items-center justify-center gap-1.5 px-4 py-6 text-center ${sinCaja ? '' : 'rounded-xl border border-linea bg-superficie'} ${className}`}>
      <Icono size={18} className="text-texto-sec" aria-hidden="true" />
      <p className="max-w-md text-texto-sec">{children}</p>
      {accion}
    </div>
  )
}
