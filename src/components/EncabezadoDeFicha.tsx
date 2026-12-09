import type { ReactNode } from 'react'

interface PropiedadesEncabezado {
  titulo: ReactNode
  // Estado del registro en texto plano, junto al nombre (sin etiquetas de color).
  estado?: ReactNode
  // Línea de apoyo bajo el nombre. No repite los datos que ya van en la banda.
  subtitulo?: ReactNode
  acciones?: ReactNode
  // Banda de datos fijos del registro, debajo del título.
  children?: ReactNode
}

// Un solo encabezado para todas las fichas: nombre y estado a la izquierda, acciones a la derecha y, si las hay, los datos en banda.
export function EncabezadoDeFicha({ titulo, estado, subtitulo, acciones, children }: PropiedadesEncabezado) {
  return (
    <div className="shrink-0 overflow-clip rounded-xl border border-linea bg-superficie">
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 px-4 py-2.5 lg:px-6">
        <div className="min-w-0">
          <div className="flex flex-wrap items-baseline gap-x-3">
            <h1 className="titulo-pagina min-w-0">{titulo}</h1>
            {estado && <span className="text-texto-sec">{estado}</span>}
          </div>
          {subtitulo && <p className="text-sm text-texto-sec">{subtitulo}</p>}
        </div>
        {acciones && <div className="flex flex-wrap items-center gap-2">{acciones}</div>}
      </div>
      {children && <div className="border-t border-linea">{children}</div>}
    </div>
  )
}
