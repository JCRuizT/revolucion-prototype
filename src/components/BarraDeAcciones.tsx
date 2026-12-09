import type { ReactNode } from 'react'

// "Cancelar" y "Guardar" de un formulario en página: se quedan a la vista al pie mientras se llena. La acción principal va al final.
export function BarraDeAcciones({ children, className = '' }: { children: ReactNode; className?: string }) {
  return (
    <div className={`sticky -bottom-3 z-10 -mb-3 flex justify-end gap-2 border-t border-linea bg-superficie py-3 lg:-bottom-4 lg:-mb-4 ${className}`}>
      {children}
    </div>
  )
}
