import type { ReactNode } from 'react'
import { Button, Tooltip, TooltipTrigger } from 'react-aria-components'

interface PropiedadesBotonIcono {
  // Nombre accesible del botón; también es el texto emergente al pasar el cursor o enfocarlo (regla 5 de contenido).
  texto: string
  alPresionar: () => void
  children: ReactNode
  className?: string
  deshabilitado?: boolean
}

// Botón de solo ícono con su texto emergente.
export function BotonIcono({ texto, alPresionar, children, className = '', deshabilitado }: PropiedadesBotonIcono) {
  return (
    <TooltipTrigger delay={400}>
      <Button
        aria-label={texto}
        isDisabled={deshabilitado}
        onPress={alPresionar}
        className={`flex shrink-0 cursor-pointer items-center justify-center text-texto-sec hover:bg-superficie-suave disabled:cursor-default disabled:opacity-60 ${className}`}
      >
        {children}
      </Button>
      <Tooltip offset={6} className="rounded-lg bg-institucional px-2.5 py-1.5 text-sm text-white">
        {texto}
      </Tooltip>
    </TooltipTrigger>
  )
}
