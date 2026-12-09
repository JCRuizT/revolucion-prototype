import { useEffect, useRef, useState } from 'react'
import SignaturePad from 'signature_pad'
import { X } from 'lucide-react'
import { Button, Dialog, Heading, Modal, ModalOverlay } from 'react-aria-components'
import { Boton } from './Boton'

interface PropiedadesAreaFirma {
  abierta: boolean
  titulo: string
  alCerrar: () => void
  alAceptar: (imagen: string) => void
}

// La imagen se recorta al trazo para que se vea completa en los espacios de firma y en los formatos.
function recortar(pad: SignaturePad): string {
  const puntos = pad.toData().flatMap((trazo) => trazo.points)
  const margen = 10
  const xs = puntos.map((p) => p.x)
  const ys = puntos.map((p) => p.y)
  const x = Math.floor(Math.min(...xs) - margen)
  const y = Math.floor(Math.min(...ys) - margen)
  const ancho = Math.ceil(Math.max(...xs) - x + margen)
  const alto = Math.ceil(Math.max(...ys) - y + margen)
  const svg = pad
    .toSVG()
    .replace(/viewBox="[^"]*"/, `viewBox="${x} ${y} ${ancho} ${alto}"`)
    .replace(/width="[^"]*"/, `width="${ancho}"`)
    .replace(/height="[^"]*"/, `height="${alto}"`)
  return `data:image/svg+xml;base64,${btoa(svg)}`
}

// REC-06: área de firma a pantalla completa, con el dedo o el mouse, con "Limpiar" y "Aceptar firma".
export function AreaFirma({ abierta, titulo, alCerrar, alAceptar }: PropiedadesAreaFirma) {
  const lienzo = useRef<HTMLCanvasElement>(null)
  const panel = useRef<SignaturePad | null>(null)
  const [vacia, setVacia] = useState(true)

  useEffect(() => {
    if (!abierta) return
    let pad: SignaturePad | null = null
    const iniciar = () => {
      const canvas = lienzo.current
      if (!canvas) return
      const escala = Math.max(window.devicePixelRatio || 1, 1)
      canvas.width = canvas.offsetWidth * escala
      canvas.height = canvas.offsetHeight * escala
      canvas.getContext('2d')?.scale(escala, escala)
      pad = new SignaturePad(canvas, { penColor: '#001a33', minWidth: 1, maxWidth: 2.6 })
      pad.addEventListener('endStroke', () => setVacia(pad?.isEmpty() ?? true))
      panel.current = pad
      setVacia(true)
    }
    const cuadro = window.requestAnimationFrame(iniciar)
    return () => {
      window.cancelAnimationFrame(cuadro)
      pad?.off()
      panel.current = null
    }
  }, [abierta])

  const limpiar = () => {
    panel.current?.clear()
    setVacia(true)
  }

  return (
    <ModalOverlay isOpen={abierta} onOpenChange={(abrir) => !abrir && alCerrar()} className="ventana-fondo fixed inset-0 z-50 flex bg-institucional/40">
      <Modal className="flex size-full flex-col bg-superficie">
        <Dialog className="flex h-full flex-col outline-none">
          <div className="flex items-start justify-between gap-4 border-b border-linea px-5 py-3 lg:px-8">
            <div>
              <Heading slot="title" className="text-lg font-semibold">
                {titulo}
              </Heading>            </div>
            <Button aria-label="Cerrar" onPress={alCerrar} className="-mr-2 flex size-8 max-sm:size-9  shrink-0 cursor-pointer items-center justify-center rounded-lg text-texto-sec hover:bg-superficie-suave">
              <X size={20} aria-hidden="true" />
            </Button>
          </div>
          <div className="relative flex-1 p-4 lg:p-8">
            <canvas ref={lienzo} aria-label="Área para firmar" className="size-full touch-none rounded-xl border-2 border-dashed border-borde bg-superficie-suave" />
            {vacia && <p className="pointer-events-none absolute inset-x-0 bottom-12 text-center text-texto-sec lg:bottom-16">Firme dentro del recuadro</p>}
          </div>
          <div className="flex justify-between gap-3 border-t border-linea px-5 py-3 lg:px-8">
            <Boton variante="secundario" onPress={limpiar}>
              Limpiar
            </Boton>
            <Boton
              isDisabled={vacia}
              onPress={() => {
                if (!panel.current || panel.current.isEmpty()) return
                alAceptar(recortar(panel.current))
              }}
            >
              Aceptar firma
            </Boton>
          </div>
        </Dialog>
      </Modal>
    </ModalOverlay>
  )
}
