import type { ReactNode } from 'react'
import { Switch } from 'react-aria-components'

// Interruptor de una opción que se aplica al instante: el texto a la izquierda y, a la derecha, "Sí" o "No" con el interruptor.
export function Interruptor({ marcado, alCambiar, children }: { marcado: boolean; alCambiar: (valor: boolean) => void; children: ReactNode }) {
  return (
    <Switch isSelected={marcado} onChange={alCambiar} className="group flex min-h-12 w-full cursor-pointer items-center justify-between gap-6 py-2 outline-none">
      <span className="min-w-0 flex-1">{children}</span>
      <span className="flex shrink-0 items-center gap-3">
        <span className="w-6 text-right text-sm text-texto-sec">{marcado ? 'Sí' : 'No'}</span>
        <span className="relative h-6 w-10 rounded-full bg-borde-fuerte transition-colors group-data-[focus-visible]:outline-2 group-data-[focus-visible]:outline-offset-2 group-data-[focus-visible]:outline-marca group-data-[selected]:bg-marca">
          <span className="absolute top-[3px] left-[3px] size-[18px] rounded-full bg-white transition-transform group-data-[selected]:translate-x-4" />
        </span>
      </span>
    </Switch>
  )
}
