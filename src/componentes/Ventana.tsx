import type { ReactNode } from 'react'
import { X } from 'lucide-react'
import { Button, Dialog, Heading, Modal, ModalOverlay } from 'react-aria-components'
import { BOTON_DE_ICONO } from './estilos'
import { useVentanaBloqueada } from './useVentanaBloqueada'

// Tres anchos y ningún otro: pequeña 448 px (la de siempre), mediana 672 px y grande 896 px.
const ANCHOS = { pequena: 'lg:max-w-md', mediana: 'lg:max-w-2xl', grande: 'lg:max-w-4xl' } as const
export type AnchoVentana = keyof typeof ANCHOS

interface PropiedadesVentana {
  abierta: boolean
  alCerrar: () => void
  titulo: string
  // Sin contenido, la ventana queda con el título y los botones.
  children?: ReactNode
  acciones?: ReactNode
  alerta?: boolean
  ancho?: AnchoVentana
}

// Ventana emergente centrada; en la presentación compacta ocupa toda la pantalla (DIS-02, PAT-01).
export function Ventana({ abierta, alCerrar, titulo, children, acciones, alerta = false, ancho = 'pequena' }: PropiedadesVentana) {
  const { propsFondo, propsVentana, claseRebote } = useVentanaBloqueada()
  return (
    <ModalOverlay
      isOpen={abierta}
      onOpenChange={(abrir) => !abrir && alCerrar()}
      className="ventana-fondo fixed inset-0 z-50 flex items-stretch justify-center bg-institucional/40 lg:items-center lg:p-6"
      {...propsFondo}
    >
      <Modal {...propsVentana} className={`ventana-caja flex w-full flex-col overflow-hidden bg-superficie shadow-flota lg:max-h-[90vh] lg:rounded-xl ${ANCHOS[ancho]} ${claseRebote}`}>
        <Dialog role={alerta ? 'alertdialog' : 'dialog'} className="flex min-h-0 flex-1 flex-col outline-none">
          <div className="flex shrink-0 items-center justify-between gap-4 border-b border-linea px-4 py-2 lg:px-6 lg:py-3">
            <Heading slot="title" className="min-w-0 text-lg font-semibold text-texto">
              {titulo}
            </Heading>
            <Button aria-label="Cerrar" onPress={alCerrar} className={`${BOTON_DE_ICONO} -mr-2`}>
              <X size={18} aria-hidden="true" />
            </Button>
          </div>
          {children ? <div className="min-h-0 flex-1 overflow-y-auto px-4 py-4 text-texto lg:px-6">{children}</div> : <div className="flex-1 lg:flex-none" />}
          {acciones && (
            <div className="flex shrink-0 flex-wrap items-center justify-end gap-2 border-t border-linea px-4 py-3 lg:px-6">
              {acciones}
            </div>
          )}
        </Dialog>
      </Modal>
    </ModalOverlay>
  )
}
