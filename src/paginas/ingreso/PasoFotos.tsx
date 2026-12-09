import { useCallback, useRef, useState } from 'react'
import { Camera, ImagePlus, Trash2 } from 'lucide-react'
import { AreaTexto } from '../../componentes/AreaTexto'
import { Miniatura } from '../../componentes/Archivos'
import { Boton } from '../../componentes/Boton'
import { Camara } from '../../componentes/Camara'
import { ConPie } from '../../componentes/ConPie'
import { usePegarArchivos } from '../../componentes/usePegarArchivos'
import { Ventana } from '../../componentes/Ventana'
import { useConfirmar } from '../../componentes/VentanaConfirmar'
import { borrarArchivo, guardarArchivo, useUrlArchivo, validarArchivo } from '../../datos/archivos'
import type { Archivo, Usuario } from '../../datos/tipos'
import type { Borrador, Errores } from './borrador'

interface PropiedadesPaso {
  usuario: Usuario
  borrador: Borrador
  cambiar: (cambio: Partial<Borrador> | ((actual: Borrador) => Partial<Borrador>)) => void
  errores: Errores
}

// REC-05: cámara integrada y galería; mínimo cinco fotos; observación y quitar antes de guardar.
export function PasoFotos({ usuario, borrador, cambiar, errores }: PropiedadesPaso) {
  const galeria = useRef<HTMLInputElement>(null)
  const zona = useRef<HTMLDivElement>(null)
  const [camara, setCamara] = useState(false)
  const [sinPermiso, setSinPermiso] = useState(false)
  const [abierta, setAbierta] = useState<string | null>(null)
  const { pedir, ventana: confirmacion } = useConfirmar()
  const [problema, setProblema] = useState<string | null>(null)
  const fotos = borrador.fotos.filter((f) => f.tipo.startsWith('image/')).length
  const videos = borrador.fotos.length - fotos
  const seleccionada = borrador.fotos.find((f) => f.id === abierta)

  const agregar = useCallback((archivo: Archivo) => cambiar((actual) => ({ fotos: [...actual.fotos, archivo] })), [cambiar])
  const alSinPermiso = useCallback(() => {
    setCamara(false)
    setSinPermiso(true)
  }, [])

  const subir = async (lista: ArrayLike<File> | null) => {
    if (!lista) return
    for (const archivo of Array.from(lista)) {
      const error = validarArchivo(archivo, 'evidencia')
      if (error) {
        setProblema(error)
        continue
      }
      setProblema(null)
      agregar(await guardarArchivo(archivo, archivo.name, usuario.id))
    }
  }

  // PAT-02: las imágenes también se pueden pegar con Ctrl+V.
  usePegarArchivos(zona, (archivos) => void subir(archivos))

  const actualizar = (id: string, cambio: Partial<Archivo>) => cambiar((actual) => ({ fotos: actual.fotos.map((f) => (f.id === id ? { ...f, ...cambio } : f)) }))

  return (
    <div ref={zona} className="flex flex-col gap-5">
      <div className="flex flex-col gap-2 sm:flex-row">
        <Boton
          onPress={() => {
            setSinPermiso(false)
            setCamara(true)
          }}
        >
          <Camera size={18} aria-hidden="true" />
          Tomar fotos y videos
        </Boton>
        <Boton variante="secundario" onPress={() => galeria.current?.click()}>
          <ImagePlus size={18} aria-hidden="true" />
          Subir desde la galería
        </Boton>
        <input
          ref={galeria}
          type="file"
          accept="image/jpeg,image/png,video/mp4,video/quicktime"
          multiple
          hidden
          onChange={(evento) => {
            void subir(evento.target.files)
            evento.target.value = ''
          }}
        />
      </div>
      {sinPermiso && <p className="font-medium text-alerta-texto">Permita el acceso a la cámara para tomar fotos y videos</p>}

      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="font-semibold">{`${fotos} ${fotos === 1 ? 'foto' : 'fotos'} y ${videos} ${videos === 1 ? 'video' : 'videos'}`}</p>
      </div>

      <ConPie error={problema ?? errores.fotos} suelto={borrador.fotos.length > 0} alerta>
      {borrador.fotos.length === 0 ? (
        <p className="con-pie-control rounded-xl border border-dashed border-borde px-5 py-10 text-center text-texto-sec">Agregue al menos cinco fotos</p>
      ) : (
        <div>
        <ul className="grid grid-cols-3 gap-2 sm:grid-cols-4 lg:grid-cols-6" aria-label="Fotos y videos del ingreso">
          {borrador.fotos.map((f, i) => (
            <li key={f.id}>
              <Miniatura archivo={f} etiqueta={`${f.tipo.startsWith('video/') ? 'video' : 'foto'} ${i + 1}`} tamano="aspect-[4/3] w-full" alAbrir={() => setAbierta(f.id)} />
              {f.observacion && <p className="mt-1 truncate text-sm text-texto-sec">{f.observacion}</p>}
            </li>
          ))}
        </ul>
        </div>
      )}
      </ConPie>

      <Camara abierta={camara} usuarioId={usuario.id} alCerrar={() => setCamara(false)} alCapturar={agregar} sinPermiso={alSinPermiso} />
      {seleccionada && (
        <VistaFoto
          archivo={seleccionada}
          alCerrar={() => setAbierta(null)}
          alObservar={(observacion) => actualizar(seleccionada.id, { observacion: observacion || undefined })}
          alQuitar={() =>
            pedir({
              titulo: seleccionada.tipo.startsWith('video/') ? '¿Quitar el video?' : '¿Quitar la foto?',
              textoConfirmar: 'Quitar',
              alConfirmar: () => {
                void borrarArchivo(seleccionada.id)
                cambiar((actual) => ({ fotos: actual.fotos.filter((f) => f.id !== seleccionada.id) }))
                setAbierta(null)
              },
            })
          }
        />
      )}
      {confirmacion}
    </div>
  )
}

function VistaFoto({ archivo, alCerrar, alObservar, alQuitar }: { archivo: Archivo; alCerrar: () => void; alObservar: (texto: string) => void; alQuitar: () => void }) {
  const { url } = useUrlArchivo(archivo.id)
  const esFoto = archivo.tipo.startsWith('image/')
  return (
    <Ventana
      abierta
      alCerrar={alCerrar}
      titulo={esFoto ? 'Foto del ingreso' : 'Video del ingreso'}
      acciones={
        <>
          <Boton variante="peligro" onPress={alQuitar}>
            <Trash2 size={18} aria-hidden="true" />
            Quitar
          </Boton>
          <Boton onPress={alCerrar}>Listo</Boton>
        </>
      }
    >
      <div className="flex flex-col gap-4">
        <div className="relative flex min-h-56 items-center justify-center overflow-hidden rounded-lg bg-superficie-suave">
          {url && esFoto && <img src={url} alt={archivo.observacion ?? 'Foto del ingreso'} className="max-h-[50vh] w-auto" />}
          {url && !esFoto && <video src={url} controls className="max-h-[50vh] w-full" />}
        </div>
        <AreaTexto etiqueta="Observación" opcional valor={archivo.observacion ?? ''} alCambiar={alObservar} filas={2} descripcion='Por ejemplo, "Rayón en la puerta trasera derecha"' />
      </div>
    </Ventana>
  )
}
