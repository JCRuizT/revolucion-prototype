import { useEffect, useRef, useState } from 'react'
import { Camera, Circle, Square, X } from 'lucide-react'
import { Button, Dialog, Heading, Modal, ModalOverlay } from 'react-aria-components'
import { guardarArchivo } from '../datos/archivos'
import type { Archivo } from '../datos/tipos'
import { Boton } from './Boton'
import { Miniatura } from './Archivos'
import { Segmentado } from './Segmentado'

interface PropiedadesCamara {
  abierta: boolean
  usuarioId: string
  alCerrar: () => void
  alCapturar: (archivo: Archivo) => void
  sinPermiso: () => void
}

type Modo = 'foto' | 'video'

function marcaDeTiempo(): string {
  const d = new Date()
  const dos = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}${dos(d.getMonth() + 1)}${dos(d.getDate())}-${dos(d.getHours())}${dos(d.getMinutes())}${dos(d.getSeconds())}`
}

// REC-05 punto 2 y PAT-04: cámara dentro de la aplicación; cada captura se agrega de inmediato, sin confirmar una por una.
export function Camara({ abierta, usuarioId, alCerrar, alCapturar, sinPermiso }: PropiedadesCamara) {
  const video = useRef<HTMLVideoElement>(null)
  const flujo = useRef<MediaStream | null>(null)
  const grabadora = useRef<MediaRecorder | null>(null)
  const [modo, setModo] = useState<Modo>('foto')
  const [grabando, setGrabando] = useState(false)
  const [capturas, setCapturas] = useState<Archivo[]>([])
  const [lista, setLista] = useState(false)

  useEffect(() => {
    if (!abierta) return
    let cancelado = false
    setCapturas([])
    navigator.mediaDevices
      ?.getUserMedia({ video: { facingMode: 'environment' }, audio: true })
      .catch(() => navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } }))
      .then((stream) => {
        if (cancelado) {
          stream.getTracks().forEach((pista) => pista.stop())
          return
        }
        flujo.current = stream
        if (video.current) video.current.srcObject = stream
        setLista(true)
      })
      .catch(() => {
        if (!cancelado) sinPermiso()
      })
    if (!navigator.mediaDevices) sinPermiso()
    return () => {
      cancelado = true
      grabadora.current?.state === 'recording' && grabadora.current.stop()
      flujo.current?.getTracks().forEach((pista) => pista.stop())
      flujo.current = null
      setLista(false)
      setGrabando(false)
    }
  }, [abierta, sinPermiso])

  const agregar = async (contenido: Blob, nombre: string) => {
    const archivo = await guardarArchivo(contenido, nombre, usuarioId)
    setCapturas((actual) => [...actual, archivo])
    alCapturar(archivo)
  }

  const tomarFoto = () => {
    const fuente = video.current
    if (!fuente || !fuente.videoWidth) return
    const lienzo = document.createElement('canvas')
    lienzo.width = fuente.videoWidth
    lienzo.height = fuente.videoHeight
    lienzo.getContext('2d')?.drawImage(fuente, 0, 0)
    lienzo.toBlob((blob) => blob && void agregar(blob, `foto-${marcaDeTiempo()}.jpg`), 'image/jpeg', 0.85)
  }

  const alternarGrabacion = () => {
    if (grabando) {
      grabadora.current?.stop()
      setGrabando(false)
      return
    }
    if (!flujo.current) return
    const partes: Blob[] = []
    const grabador = new MediaRecorder(flujo.current)
    grabador.ondataavailable = (evento) => evento.data.size > 0 && partes.push(evento.data)
    grabador.onstop = () => void agregar(new Blob(partes, { type: 'video/webm' }), `video-${marcaDeTiempo()}.webm`)
    grabador.start()
    grabadora.current = grabador
    setGrabando(true)
  }

  const fotos = capturas.filter((c) => c.tipo.startsWith('image/')).length
  const videos = capturas.length - fotos

  return (
    <ModalOverlay isOpen={abierta} onOpenChange={(abrir) => !abrir && alCerrar()} className="fixed inset-0 z-50 flex bg-black">
      <Modal className="flex size-full flex-col bg-black text-white">
        <Dialog className="flex h-full flex-col outline-none">
          <div className="flex items-center justify-between gap-4 px-4 py-2">
            <Heading slot="title" className="text-lg font-semibold">
              Tomar fotos y videos
            </Heading>
            <Button aria-label="Cerrar la cámara" onPress={alCerrar} className="flex size-8 max-sm:size-9  cursor-pointer items-center justify-center rounded-lg hover:bg-white/10">
              <X size={20} aria-hidden="true" />
            </Button>
          </div>
          <div className="relative flex flex-1 items-center justify-center overflow-hidden">
            <video ref={video} autoPlay playsInline muted className="max-h-full w-full object-contain" />
            {!lista && <p className="absolute text-white/80">Abriendo la cámara</p>}
            {grabando && (
              <span className="absolute top-3 left-3 flex items-center gap-2 rounded-full bg-error px-3 py-1 text-sm font-semibold">
                <span className="size-2 rounded-full bg-white" />
                Grabando
              </span>
            )}
          </div>
          {capturas.length > 0 && (
            <div className="flex gap-2 overflow-x-auto px-4 py-2" aria-label="Capturas">
              {capturas.map((c) => (
                <Miniatura key={c.id} archivo={c} tamano="h-14 w-20" />
              ))}
            </div>
          )}
          <div className="grid grid-cols-3 items-center gap-2 px-4 pt-2 pb-6">
            <div className="justify-self-start [&_button]:text-texto">
              <Segmentado
                etiqueta="Modo de la cámara"
                opciones={[
                  { id: 'foto', nombre: 'Foto' },
                  { id: 'video', nombre: 'Video' },
                ]}
                valor={modo}
                alCambiar={(nuevo) => !grabando && setModo(nuevo)}
              />
            </div>
            <Button
              aria-label={modo === 'foto' ? 'Tomar foto' : grabando ? 'Detener grabación' : 'Grabar video'}
              isDisabled={!lista}
              onPress={modo === 'foto' ? tomarFoto : alternarGrabacion}
              className="flex size-18 cursor-pointer items-center justify-center justify-self-center rounded-full border-4 border-white bg-white/10 disabled:opacity-40"
            >
              {modo === 'foto' ? (
                <Camera size={28} aria-hidden="true" />
              ) : grabando ? (
                <Square size={26} className="fill-error text-error" aria-hidden="true" />
              ) : (
                <Circle size={30} className="fill-error text-error" aria-hidden="true" />
              )}
            </Button>
            <div className="flex flex-col items-end gap-1 justify-self-end">
              <Boton onPress={alCerrar} isDisabled={grabando}>
                Listo
              </Boton>
              <span className="text-sm text-white/75">{`${fotos} ${fotos === 1 ? 'foto' : 'fotos'} y ${videos} ${videos === 1 ? 'video' : 'videos'}`}</span>
            </div>
          </div>
        </Dialog>
      </Modal>
    </ModalOverlay>
  )
}
