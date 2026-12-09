import type { ReactNode } from 'react'

// Acciones de toda una lista (por ejemplo, "Nuevo vehículo"): van al final de la fila de filtros, a la derecha. Si no caben en esa fila,
// bajan juntas y siguen a la derecha. Nunca van en la barra superior (indicación del usuario, 30/11/2026). En una ficha, las acciones van
// en la banda del registro (EncabezadoDeFicha).
export function AccionesDePagina({ children, className = '' }: { children: ReactNode; className?: string }) {
  return <div className={className || 'ml-auto flex flex-wrap justify-end gap-2'}>{children}</div>
}
