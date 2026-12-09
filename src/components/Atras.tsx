import { createContext, useContext, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { ChevronLeft } from 'lucide-react'
import { Link } from 'react-router'

// Ranura de la barra superior de escritorio donde las páginas internas dejan su flecha de regreso (NAV-04).
export const RanuraAtras = createContext<HTMLElement | null>(null)

// Flecha de regreso en la barra superior, junto al título. Sin fila propia en la página; en celular y tableta no se muestra.
export function Atras({ to, texto }: { to: string; texto: string }): ReactNode {
  const ranura = useContext(RanuraAtras)
  if (!ranura) return null
  return createPortal(
    <Link to={to} title={`Volver a ${texto}`} aria-label={`Volver a ${texto}`} className="-ml-2 -mr-2 flex size-8 shrink-0 items-center justify-center rounded-lg text-marca hover:bg-marca-suave">
      <ChevronLeft size={20} aria-hidden="true" />
    </Link>,
    ranura,
  )
}
