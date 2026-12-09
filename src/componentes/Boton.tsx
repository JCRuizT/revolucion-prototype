import { Button, type ButtonProps } from 'react-aria-components'
import { claseBoton, type VarianteBoton } from './estilos'

interface PropiedadesBoton extends Omit<ButtonProps, 'className'> {
  variante?: VarianteBoton
  className?: string
  // Botón de proceso o de acción de lógica: mientras no se pueda usar no se pinta y aparece cuando llegue su momento (regla 17 de contenido).
  // Los de confirmar, guardar y las ventanas no lo usan: se quedan a la vista, deshabilitados.
  ocultarSiInactivo?: boolean
}

export function Boton({ variante = 'principal', className = '', isDisabled, ocultarSiInactivo, ...propiedades }: PropiedadesBoton) {
  if (isDisabled && ocultarSiInactivo) return null
  return <Button {...propiedades} isDisabled={isDisabled} className={`${claseBoton(variante)} ${className}`} />
}
