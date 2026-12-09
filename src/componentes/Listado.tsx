import type { ReactNode } from 'react'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { Button } from 'react-aria-components'

// Registro elegido en una lista: se señala como en el menú, con fondo suave y una barra a la izquierda, sin borde.
// Las esquinas de la izquierda son rectas para que la barra no se curve.
export const FILA_ELEGIDA = 'rounded-l-none! bg-marca-suave shadow-[inset_3px_0_0_var(--color-marca)]'

// Encabezado de columna que se queda arriba cuando la tabla se desplaza por dentro.
export const ENCABEZADO_FIJO = 'sticky top-0 z-10 bg-superficie-suave shadow-[inset_0_-1px_0_var(--color-linea)]'

// Página de listado: en escritorio ocupa el alto disponible, de modo que solo la tabla se desplaza
// y el paginador queda siempre a la vista. En celular y tableta la página se desplaza como siempre.
export function PaginaListado({ children }: { children: ReactNode }) {
  return <div className="flex min-h-0 flex-1 flex-col gap-3">{children}</div>
}

// Tabla con su propio desplazamiento (vertical y horizontal) y un pie fijo debajo, para el paginador.
export function MarcoTabla({ children, pie }: { children: ReactNode; pie?: ReactNode }) {
  return (
    <div className="flex min-h-0 flex-col overflow-hidden rounded-xl border border-linea bg-superficie">
      <div className="min-h-0 flex-1 overflow-auto">{children}</div>
      {pie && <div className="shrink-0 border-t border-linea bg-superficie">{pie}</div>}
    </div>
  )
}

// Celular y tableta: el paginador queda fijo al borde inferior de la pantalla mientras se recorren las tarjetas.
export function PieFijo({ children }: { children: ReactNode }) {
  return <div className="sticky bottom-0 z-10 -mx-4 mt-auto border-t border-linea bg-superficie px-4 lg:hidden">{children}</div>
}

interface PropiedadesPaginador {
  desde: number
  hasta: number
  total: number
  pagina: number
  paginas: number
  alCambiar: (pagina: number) => void
}

// Paginador con "<desde>–<hasta> de <total>" (BAN-06). Las páginas se numeran desde 1.
export function Paginador({ desde, hasta, total, pagina, paginas, alCambiar }: PropiedadesPaginador) {
  return (
    <div className="flex items-center justify-end gap-2 px-3 py-1.5 text-sm text-texto-sec">
      <span className="mr-1">{`${desde}–${hasta} de ${total}`}</span>
      <BotonPagina etiqueta="Página anterior" deshabilitado={pagina <= 1} alPresionar={() => alCambiar(pagina - 1)}>
        <ChevronLeft size={16} aria-hidden="true" />
      </BotonPagina>
      <BotonPagina etiqueta="Página siguiente" deshabilitado={pagina >= paginas} alPresionar={() => alCambiar(pagina + 1)}>
        <ChevronRight size={16} aria-hidden="true" />
      </BotonPagina>
    </div>
  )
}

function BotonPagina({ etiqueta, deshabilitado, alPresionar, children }: { etiqueta: string; deshabilitado: boolean; alPresionar: () => void; children: ReactNode }) {
  return (
    <Button
      aria-label={etiqueta}
      isDisabled={deshabilitado}
      onPress={alPresionar}
      className="flex size-8 max-sm:size-9  cursor-pointer items-center justify-center rounded-lg border border-linea bg-superficie text-texto hover:bg-superficie-suave disabled:cursor-default disabled:opacity-40 "
    >
      {children}
    </Button>
  )
}
