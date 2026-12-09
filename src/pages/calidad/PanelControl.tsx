import type { ReactNode } from 'react'

// Un control de calidad es una sola hoja: un panel con su título y partes separadas por barras (tablero "1 Una sola hoja", 16/11/2026).
export function PanelControl({ titulo, nota, children }: { titulo: string; nota?: ReactNode; children: ReactNode }) {
  return (
    <section aria-label={titulo} className="overflow-hidden rounded-xl border border-linea bg-superficie">
      <div className="flex flex-wrap items-baseline justify-between gap-2 px-5 pt-3 pb-2.5">
        <h2 className="text-lg font-semibold">{titulo}</h2>
        {nota && <span className="text-sm text-texto-sec">{nota}</span>}
      </div>
      {children}
    </section>
  )
}

export function BarraParte({ children }: { children: ReactNode }) {
  return <h3 className="border-t border-linea bg-superficie-suave px-5 py-2 text-sm font-semibold text-texto-sec">{children}</h3>
}

// Columnas de la fila de cada trabajo o repuesto: casilla, nombre, tipo, cantidad y observación.
export const COLUMNAS_VERIFICACION = 'lg:grid-cols-[28px_minmax(0,1fr)_90px_64px_minmax(0,1.1fr)]'
export const FILA_VERIFICACION = `grid grid-cols-[28px_minmax(0,1fr)] gap-x-3.5 gap-y-2.5 border-t border-linea px-5 py-3.5 lg:items-center lg:py-2.5 ${COLUMNAS_VERIFICACION}`
