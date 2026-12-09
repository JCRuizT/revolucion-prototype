import type { ReactNode } from 'react'
import { Button, Dialog, DialogTrigger, OverlayArrow, Popover, Tooltip, TooltipTrigger } from 'react-aria-components'

interface PropiedadesIndicador {
  texto: string
  children: ReactNode
  className?: string
}

// Ícono con su texto explicativo al pasar el cursor o al tocarlo (BAN-03, regla 14).
export function Indicador({ texto, children, className = '' }: PropiedadesIndicador) {
  return (
    <TooltipTrigger delay={250}>
      <DialogTrigger>
        <Button
          aria-label={texto}
          onPress={() => undefined}
          className={`flex min-h-8 max-sm:min-h-9  min-w-8 max-sm:min-w-9   cursor-pointer items-center justify-center rounded-lg ${className}`}
        >
          {children}
        </Button>
        <Popover placement="top" offset={6} className="max-w-xs rounded-lg bg-institucional px-3 py-2 text-sm text-white shadow-flota">
          <Dialog aria-label={texto} className="outline-none">
            {texto}
          </Dialog>
        </Popover>
      </DialogTrigger>
      <Tooltip offset={6} className="max-w-xs rounded-lg bg-institucional px-3 py-2 text-sm text-white shadow-flota">
        <OverlayArrow>
          <svg width={8} height={8} viewBox="0 0 8 8" className="fill-institucional" aria-hidden="true">
            <path d="M0 0 L4 4 L8 0" />
          </svg>
        </OverlayArrow>
        {texto}
      </Tooltip>
    </TooltipTrigger>
  )
}
