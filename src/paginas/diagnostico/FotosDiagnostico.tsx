import { useRef, useState } from 'react'
import { Camera, ImagePlus, X } from 'lucide-react'
import { Button } from 'react-aria-components'
import { Miniatura } from '../../componentes/Archivos'
import { Camara } from '../../componentes/Camara'
import { ConPie } from '../../componentes/ConPie'
import { usePegarArchivos } from '../../componentes/usePegarArchivos'
import { useConfirmar } from '../../componentes/VentanaConfirmar'
import { guardarArchivo, validarArchivo } from '../../datos/archivos'
import type { Archivo } from '../../datos/tipos'

interface PropiedadesFotos {
  fotos: Archivo[]
  usuarioId: string
  error?: string
  alCambiar: (fotos: Archivo[]) => void
}

const CASILLA = 'aspect-[4/3] rounded-lg'
const ACCION = `${CASILLA} flex cursor-pointer flex-col items-center justify-center gap-1.5 border border-info-borde bg-marca-suave px-1.5 text-center text-sm font-semibold text-marca hover:brightness-95`
// Casillas vacías para que se vea cuántas fotos caben a la vista antes de crecer la cuadrícula.
const CASILLAS_MINIMAS = 4

// DIA-04: un solo grupo de fotos del diagnóstico. Las dos primeras casillas son las acciones (cámara y galería); las demás, las fotos.
export function FotosDiagnostico({ fotos, usuarioId, error, alCambiar }: PropiedadesFotos) {
  const galeria = useRef<HTMLInputElement>(null)
  const zona = useRef<HTMLDivElement>(null)
  const [camara, setCamara] = useState(false)
  const [problema, setProblema] = useState<string | null>(null)
  const { pedir, ventana: confirmacion } = useConfirmar()
  // La cámara y la galería agregan varias fotos seguidas: se parte siempre de la lista más reciente.
  const vigentes = useRef(fotos)
  vigentes.current = fotos

  const agregar = (archivo: Archivo) => {
    vigentes.current = [...vigentes.current, archivo]
    alCambiar(vigentes.current)
  }

  const subir = async (lista: File[]) => {
    for (const archivo of lista) {
      const mensaje = validarArchivo(archivo, 'imagen')
      if (mensaje) {
        setProblema(mensaje)
        continue
      }
      setProblema(null)
      agregar(await guardarArchivo(archivo, archivo.name, usuarioId))
    }
  }
  // PAT-02: también se pueden pegar con Ctrl+V (capturas o imágenes copiadas).
  usePegarArchivos(zona, (archivos) => void subir(archivos))

  return (
    <div ref={zona} className="flex flex-col gap-2">
      <ConPie error={problema ?? error} suelto alerta>
      <div>
      <div className="grid grid-cols-3 gap-2">
        <Button onPress={() => setCamara(true)} className={ACCION}>
          <Camera size={28} aria-hidden="true" />
          Tomar foto
        </Button>
        <Button onPress={() => galeria.current?.click()} className={ACCION}>
          <ImagePlus size={28} aria-hidden="true" />
          Elegir de la galería
        </Button>
        {fotos.map((foto, indice) => (
          <div key={foto.id} className={`relative ${CASILLA}`}>
            <Miniatura archivo={foto} etiqueta={`Foto ${indice + 1} del diagnóstico`} tamano="size-full" />
            <Button
              aria-label={`Quitar la foto ${indice + 1} del diagnóstico`}
              onPress={() => pedir({ titulo: '¿Quitar la foto?', texto: `Foto ${indice + 1} del diagnóstico.`, textoConfirmar: 'Quitar', alConfirmar: () => alCambiar(fotos.filter((f) => f.id !== foto.id)) })}
              className="absolute top-1 right-1 flex size-7 cursor-pointer items-center justify-center rounded-full border border-linea bg-superficie text-texto-sec hover:text-error"
            >
              <X size={16} aria-hidden="true" />
            </Button>
          </div>
        ))}
        {Array.from({ length: Math.max(0, CASILLAS_MINIMAS - fotos.length) }, (_, i) => (
          <div key={`vacia-${i}`} className={`${CASILLA} border-[1.5px] border-dashed border-borde bg-superficie-suave`} aria-hidden="true" />
        ))}
      </div>
      </div>
      </ConPie>
      <input
        ref={galeria}
        type="file"
        accept="image/jpeg,image/png"
        multiple
        hidden
        onChange={(evento) => {
          const lista = Array.from(evento.target.files ?? [])
          evento.target.value = ''
          void subir(lista)
        }}
      />
      {confirmacion}
      <Camara abierta={camara} usuarioId={usuarioId} alCerrar={() => setCamara(false)} alCapturar={agregar} sinPermiso={() => setCamara(false)} />
    </div>
  )
}
