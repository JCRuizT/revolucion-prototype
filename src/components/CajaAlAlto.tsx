import type { ReactNode } from 'react'

// Una hoja que cabe en la pantalla. En escritorio la caja toma el alto que queda y el contenido va posicionado dentro para que sus filas no
// la estiren: crece hasta ese alto y de ahí en adelante se desplaza la tabla. En pantallas muy bajas conserva un mínimo y se desplaza la
// página. En celular y tableta no cambia nada: se desplaza la página.
// El contenido es una columna: lo fijo lleva "shrink-0" y lo que se desplaza, "min-h-0" y "lg:overflow-y-auto".
export function CajaAlAlto({ children, minimo, activa = true }: { children: ReactNode; minimo: string; activa?: boolean }) {
  return (
    <div className={`relative flex shrink-0 flex-col ${activa ? `lg:flex-1 ${minimo}` : ''}`}>
      <div className={`flex min-h-0 flex-col ${activa ? 'lg:absolute lg:inset-x-0 lg:top-0 lg:max-h-full' : ''}`}>{children}</div>
    </div>
  )
}
