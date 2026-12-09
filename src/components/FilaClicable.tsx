import type { MouseEvent, ReactNode } from 'react'

const CONTROLES = 'a, button, input, select, textarea, label'

// Fila de una tabla que abre su registro con un clic en cualquier parte. El enlace de la fila se conserva para el teclado.
// No abre si el clic fue en un control de la fila, en algo que se abrió desde ella (llega por portal) o al seleccionar texto.
// Sin "alAbrir" es una fila normal.
export function FilaClicable({ como: Elemento = 'tr', alAbrir, className = '', children }: { como?: 'tr' | 'li'; alAbrir?: () => void; className?: string; children: ReactNode }) {
  const abrir = (evento: MouseEvent<HTMLElement>) => {
    const origen = evento.target as Element
    if (!evento.currentTarget.contains(origen) || origen.closest(CONTROLES) || window.getSelection()?.toString()) return
    alAbrir?.()
  }
  return (
    <Elemento onClick={alAbrir ? abrir : undefined} className={`${className} ${alAbrir ? 'cursor-pointer hover:bg-superficie-suave' : ''}`}>
      {children}
    </Elemento>
  )
}
