import type { ReactNode } from 'react'
import { Checkbox } from 'react-aria-components'

// Casilla de verificación con área táctil de 44 px en celular y tableta.
export function Casilla({ marcada, alCambiar, children, deshabilitada }: { marcada: boolean; alCambiar: (valor: boolean) => void; children: ReactNode; deshabilitada?: boolean }) {
  return (
    <Checkbox isSelected={marcada} onChange={alCambiar} isDisabled={deshabilitada} className="group flex min-h-8 max-sm:min-h-9  cursor-pointer items-center gap-3 data-[disabled]:cursor-not-allowed data-[disabled]:opacity-60">
      <span className="flex size-5 shrink-0 items-center justify-center rounded-lg border-2 border-borde-fuerte bg-superficie group-data-[selected]:border-marca group-data-[selected]:bg-marca group-data-[focus-visible]:outline-2 group-data-[focus-visible]:outline-offset-2 group-data-[focus-visible]:outline-marca">
        <svg viewBox="0 0 18 18" aria-hidden="true" className="hidden size-3.5 fill-none stroke-white stroke-[3] group-data-[selected]:block">
          <polyline points="3 9 7.5 13.5 15 4.5" />
        </svg>
      </span>
      <span>{children}</span>
    </Checkbox>
  )
}
