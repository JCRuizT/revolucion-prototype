import { MoreHorizontal } from 'lucide-react'
import type { ReactNode } from 'react'
import { Button, Menu, MenuItem, MenuTrigger, Popover } from 'react-aria-components'
import { Boton } from './Boton'
import { generarDocumento } from './BotonDescarga'
import { BOTON_DE_ICONO, CAJA_FLOTANTE, OPCION_DE_MENU, OPCION_DE_PELIGRO, type VarianteBoton } from './estilos'

// Una acción como dato, para poder mostrarla como botón o dentro del menú.
export interface Accion {
  id: string
  texto: string
  alPresionar?: () => void
  // Documento que se genera al elegirla (formatos y órdenes de compra).
  generar?: () => Promise<void>
  variante?: VarianteBoton
  icono?: ReactNode
  // Quita o anula: en el menú va al final, en rojo.
  peligro?: boolean
  // Botón propio cuando necesita algo más que presionarse (avance de una descarga o una lista).
  boton?: ReactNode
  // Si en el menú se parte en varias opciones (por ejemplo, un cuadro de control por solicitud).
  opciones?: { id: string; texto: string; peligro?: boolean; alPresionar: () => void }[]
}

export function BotonDeAccion({ accion }: { accion: Accion }) {
  if (accion.boton) return <>{accion.boton}</>
  return (
    <Boton variante={accion.variante ?? 'principal'} onPress={accion.alPresionar}>
      {accion.icono}
      {accion.texto}
    </Boton>
  )
}

// Cuando no caben, las acciones nunca se apilan ni se estiran: una sola línea con la que toca hacer ahora y, en el menú de tres puntos,
// todas las demás (indicación del usuario, 30/11/2026). La principal ("visible") es opcional: sin ella queda solo el menú.
export function LineaDeAcciones({ visible, resto, etiqueta = 'Más acciones' }: { visible?: Accion; resto: Accion[]; etiqueta?: string }) {
  const enMenu = resto
    .flatMap((a) => a.opciones ?? [{ id: a.id, texto: a.texto, peligro: a.peligro, alPresionar: () => (a.generar ? void generarDocumento(a.generar) : a.alPresionar?.()) }])
    .sort((a, b) => Number(Boolean(a.peligro)) - Number(Boolean(b.peligro)))
  return (
    <div data-acciones className="ml-auto flex max-w-full min-w-0 items-center justify-end gap-2">
      {visible && <BotonDeAccion accion={visible} />}
      {enMenu.length > 0 && (
        <MenuTrigger>
          <Button aria-label={etiqueta} className={`${BOTON_DE_ICONO} border border-borde bg-superficie text-texto`}>
            <MoreHorizontal size={18} aria-hidden="true" />
          </Button>
          <Popover placement="bottom end" className={`min-w-56 ${CAJA_FLOTANTE}`}>
            <Menu className="outline-none" onAction={(clave) => enMenu.find((a) => a.id === clave)?.alPresionar()}>
              {enMenu.map((a) => (
                <MenuItem key={a.id} id={a.id} className={`${OPCION_DE_MENU} ${a.peligro ? `${OPCION_DE_PELIGRO} not-first:border-t not-first:border-linea` : ''}`}>
                  {a.texto}
                </MenuItem>
              ))}
            </Menu>
          </Popover>
        </MenuTrigger>
      )}
    </div>
  )
}
