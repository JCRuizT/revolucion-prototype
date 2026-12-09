import { useRef, useState, type ReactNode } from 'react'
import { Camera, Download, FileText, Image as IconoImagen, Mic, Paperclip, Video, X } from 'lucide-react'
import { Button } from 'react-aria-components'
import { aceptaDe, formatosPermitidos, guardarArchivo, useUrlArchivo, validarArchivo, type ClaseArchivo } from '../datos/archivos'
import type { Archivo } from '../datos/tipos'
import { fechaHora } from '../utiles/formato'
import { useEscritorio } from '../utiles/useEscritorio'
import { Boton } from './Boton'
import { ConPie } from './ConPie'
import { usePegarArchivos } from './usePegarArchivos'
import { Ventana } from './Ventana'
import { useConfirmar } from './VentanaConfirmar'
import { claseBoton } from './estilos'

function IconoDe({ tipo, tamano = 22 }: { tipo: string; tamano?: number }) {
  if (tipo.startsWith('image/')) return <IconoImagen size={tamano} aria-hidden="true" />
  if (tipo.startsWith('video/')) return <Video size={tamano} aria-hidden="true" />
  if (tipo.startsWith('audio/')) return <Mic size={tamano} aria-hidden="true" />
  return <FileText size={tamano} aria-hidden="true" />
}

// Miniatura de una foto o video; abre el visor (PAT-04 punto 4).
export function Miniatura({ archivo, etiqueta, tamano = 'h-20 w-28', alAbrir }: { archivo: Archivo; etiqueta?: string; tamano?: string; alAbrir?: () => void }) {
  const { url } = useUrlArchivo(archivo.id)
  const [abierto, setAbierto] = useState(false)
  const nombre = etiqueta ?? archivo.observacion ?? archivo.nombre
  return (
    <>
      <Button
        aria-label={`Ver ${nombre}`}
        onPress={() => (alAbrir ? alAbrir() : setAbierto(true))}
        className={`relative flex shrink-0 cursor-pointer items-center justify-center overflow-hidden rounded-lg border border-linea bg-superficie-suave text-texto-sec ${tamano}`}
      >
        {url && archivo.tipo.startsWith('image/') ? (
          <img src={url} alt="" className="size-full object-cover" />
        ) : url && archivo.tipo.startsWith('video/') ? (
          <video src={url} className="size-full object-cover" muted />
        ) : (
          <IconoDe tipo={archivo.tipo} />
        )}
      </Button>
      {!alAbrir && <Visor archivo={archivo} abierto={abierto} alCerrar={() => setAbierto(false)} />}
    </>
  )
}

export function Visor({ archivo, abierto, alCerrar }: { archivo: Archivo; abierto: boolean; alCerrar: () => void }) {
  const { url } = useUrlArchivo(abierto ? archivo.id : undefined)
  return (
    <Ventana abierta={abierto} alCerrar={alCerrar} titulo={archivo.observacion ?? archivo.nombre}>
      <div className="flex flex-col gap-4">
        <div className="flex min-h-64 items-center justify-center overflow-hidden rounded-lg bg-superficie-suave text-texto-sec">
          {url && archivo.tipo.startsWith('image/') && <img src={url} alt={archivo.observacion ?? archivo.nombre} className="max-h-[60vh] w-auto" />}
          {url && archivo.tipo.startsWith('video/') && <video src={url} controls className="max-h-[60vh] w-full" />}
          {url && archivo.tipo.startsWith('audio/') && <audio src={url} controls className="w-full" />}
          {url && archivo.tipo === 'application/pdf' && <iframe src={url} title={archivo.nombre} className="h-[60vh] w-full" />}
          {!url && (
            <span className="flex flex-col items-center gap-2 p-8">
              <IconoDe tipo={archivo.tipo} tamano={40} />
              <span className="text-sm">{archivo.nombre}</span>
            </span>
          )}
        </div>
        <p className="text-sm text-texto-sec">{fechaHora(archivo.fecha)}</p>
        {url && (
          <a href={url} download={archivo.nombre} className={`${claseBoton('secundario')} self-start`}>
            <Download size={18} aria-hidden="true" />
            Descargar
          </a>
        )}
      </div>
    </Ventana>
  )
}

// Enlace a un soporte o documento adjunto, con su visor. En una columna de tabla va sin ícono, subrayado y recortado si no cabe.
export function EnlaceArchivo({ archivo, sinIcono }: { archivo: Archivo; sinIcono?: boolean }) {
  const [abierto, setAbierto] = useState(false)
  return (
    <>
      <Button onPress={() => setAbierto(true)} className="inline-flex min-h-8 max-sm:min-h-9 max-w-full cursor-pointer items-center gap-1.5 rounded-lg text-left font-medium text-marca hover:text-marca-oscuro">
        {!sinIcono && <Paperclip size={16} className="shrink-0" aria-hidden="true" />}
        {sinIcono ? <span className="truncate underline">{archivo.nombre}</span> : archivo.nombre}
      </Button>
      <Visor archivo={archivo} abierto={abierto} alCerrar={() => setAbierto(false)} />
    </>
  )
}

interface PropiedadesZona {
  etiqueta: string
  clase: ClaseArchivo
  archivos: Archivo[]
  alCambiar: (archivos: Archivo[]) => void
  usuarioId: string
  obligatorio?: boolean
  multiple?: boolean
  error?: string
  // Acción propia de quien usa la zona (por ejemplo, la cámara de la aplicación); reemplaza el "Tomar foto" del celular.
  accion?: ReactNode
}

// PAT-02 y PAT-04: zona de adjuntar con los formatos permitidos; en celular, "Tomar foto" y "Elegir archivo".
export function ZonaAdjuntar({ etiqueta, clase, archivos, alCambiar, usuarioId, obligatorio, multiple = true, error, accion }: PropiedadesZona) {
  const escritorio = useEscritorio()
  const entrada = useRef<HTMLInputElement>(null)
  const camara = useRef<HTMLInputElement>(null)
  const zona = useRef<HTMLDivElement>(null)
  const [mensaje, setMensaje] = useState<string | null>(null)
  const { pedir, ventana: confirmacion } = useConfirmar()
  const id = `zona-${etiqueta.replace(/\s+/g, '-').toLowerCase()}`

  const agregar = async (lista: ArrayLike<File> | null) => {
    if (!lista) return
    const nuevos: Archivo[] = []
    for (const archivo of Array.from(lista)) {
      const problema = validarArchivo(archivo, clase)
      if (problema) {
        setMensaje(problema)
        continue
      }
      nuevos.push(await guardarArchivo(archivo, archivo.name, usuarioId))
    }
    if (nuevos.length > 0) {
      setMensaje(null)
      alCambiar(multiple ? [...archivos, ...nuevos] : nuevos.slice(0, 1))
    }
  }

  const aceptaImagenes = clase === 'soporte' || clase === 'evidencia' || clase === 'imagen'
  // PAT-02: las zonas de PDF o imagen también reciben lo que se pega con Ctrl+V.
  usePegarArchivos(zona, (archivos) => void agregar(archivos), aceptaImagenes)

  return (
    <div ref={zona} className="flex flex-col gap-1.5">
      <span id={id} className="font-medium">
        {etiqueta}
        {obligatorio && <span aria-hidden="true"> *</span>}
      </span>
      <ConPie error={mensaje ?? error} alerta>
      <div
        onDragOver={(evento) => evento.preventDefault()}
        onDrop={(evento) => {
          evento.preventDefault()
          void agregar(evento.dataTransfer.files)
        }}
        className={`con-pie-control flex flex-col gap-3 rounded-lg border border-dashed px-4 py-3 ${error ? 'border-error' : 'border-borde'} bg-superficie`}
      >
        <div className="flex flex-wrap items-center gap-2">
          {accion}
          {!accion && !escritorio && aceptaImagenes && (
            <Button onPress={() => camara.current?.click()} className={claseBoton('secundario')}>
              <Camera size={18} aria-hidden="true" />
              Tomar foto
            </Button>
          )}
          <Button aria-describedby={id} onPress={() => entrada.current?.click()} className={claseBoton('secundario')}>
            <Paperclip size={18} aria-hidden="true" />
            {escritorio ? 'Seleccionar archivo' : 'Elegir archivo'}
          </Button>
          {escritorio && <span className="text-sm text-texto-sec">{aceptaImagenes ? 'o arrástrelo aquí, o péguelo con Ctrl+V' : 'o arrástrelo aquí'}</span>}
        </div>
        <span className="text-sm text-texto-sec">{formatosPermitidos(clase)}</span>
        {archivos.length > 0 && (
          <ul className="flex flex-col gap-1">
            {archivos.map((archivo) => (
              <li key={archivo.id} className="flex items-center justify-between gap-2">
                <EnlaceArchivo archivo={archivo} />
                <Button aria-label={`Quitar ${archivo.nombre}`} onPress={() => pedir({ titulo: '¿Quitar el archivo?', texto: archivo.nombre, textoConfirmar: 'Quitar', alConfirmar: () => alCambiar(archivos.filter((a) => a.id !== archivo.id)) })} className="flex size-8 max-sm:size-9  cursor-pointer items-center justify-center rounded-lg text-texto-sec hover:bg-superficie-suave">
                  <X size={16} aria-hidden="true" />
                </Button>
              </li>
            ))}
          </ul>
        )}
        <input ref={entrada} type="file" hidden multiple={multiple} accept={aceptaDe(clase)} onChange={(evento) => void agregar(evento.target.files)} />
        <input ref={camara} type="file" hidden accept="image/*" capture="environment" onChange={(evento) => void agregar(evento.target.files)} />
      </div>
      </ConPie>
      {confirmacion}
    </div>
  )
}

// Botón que abre el selector de un solo archivo, con la validación de formato de su clase; el aviso de error queda debajo.
export function BotonAdjuntar({ texto, clase, usuarioId, alAdjuntar }: { texto: string; clase: ClaseArchivo; usuarioId: string; alAdjuntar: (archivo: Archivo) => void }) {
  const entrada = useRef<HTMLInputElement>(null)
  const [mensaje, setMensaje] = useState<string | null>(null)
  const elegir = async (lista: FileList | null) => {
    const archivo = lista?.[0]
    if (!archivo) return
    const problema = validarArchivo(archivo, clase)
    if (problema) {
      setMensaje(problema)
      return
    }
    setMensaje(null)
    alAdjuntar(await guardarArchivo(archivo, archivo.name, usuarioId))
  }
  return (
    <>
      <ConPie error={mensaje} suelto alerta>
        <Boton variante="suave" onPress={() => entrada.current?.click()}>
          {texto}
        </Boton>
      </ConPie>
      <input
        ref={entrada}
        type="file"
        hidden
        accept={aceptaDe(clase)}
        onChange={(evento) => {
          void elegir(evento.target.files)
          evento.target.value = ''
        }}
      />
    </>
  )
}
