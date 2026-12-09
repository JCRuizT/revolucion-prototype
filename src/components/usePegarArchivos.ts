import { useEffect, useRef, type RefObject } from 'react'

// PAT-02 (20/11/2026): las zonas de adjuntar PDF o imagen aceptan Ctrl+V para que subir un soporte sea más ágil: una captura de
// pantalla, una imagen copiada o un archivo copiado del explorador.
// Hay un solo oyente de pegado para toda la aplicación y cada zona se registra en él. Como puede haber varias zonas a la vez (una
// ventana encima de una página, o dos zonas en el mismo formulario), el archivo pegado va a una sola:
//   1. si hay una ventana abierta, solo cuentan las zonas de la ventana de más arriba; si no, las que no están en una ventana;
//   2. entre ellas, la zona que tiene el foco, o sobre la que está el puntero, o con la que se interactuó por última vez;
//   3. si nada de eso decide, la primera.
interface Zona {
  elemento: RefObject<HTMLElement | null>
  alPegar: (archivos: File[]) => void
}

const zonas = new Set<Zona>()
let ultima: Zona | null = null

const VENTANAS = '[role="dialog"],[role="alertdialog"]'

function nombreDeCaptura(archivo: File): File {
  // Las capturas y las imágenes copiadas llegan todas como "image.png": se les da un nombre con la fecha y la hora.
  if (!/^image\.(png|jpe?g)$/i.test(archivo.name)) return archivo
  const d = new Date()
  const dos = (n: number) => String(n).padStart(2, '0')
  const marca = `${d.getFullYear()}${dos(d.getMonth() + 1)}${dos(d.getDate())}-${dos(d.getHours())}${dos(d.getMinutes())}${dos(d.getSeconds())}`
  const extension = archivo.name.split('.').pop()?.toLowerCase()
  return new File([archivo], `captura-${marca}.${extension}`, { type: archivo.type })
}

function elegirZona(): Zona | undefined {
  const vivas = [...zonas].filter((z) => z.elemento.current?.isConnected)
  const ventanas = document.querySelectorAll(VENTANAS)
  const superior = ventanas[ventanas.length - 1]
  const candidatas = superior ? vivas.filter((z) => superior.contains(z.elemento.current)) : vivas.filter((z) => !z.elemento.current?.closest(VENTANAS))
  if (candidatas.length <= 1) return candidatas[0]
  const activo = document.activeElement
  return candidatas.find((z) => z.elemento.current?.contains(activo)) ?? (ultima && candidatas.includes(ultima) ? ultima : candidatas[0])
}

function alPegar(evento: ClipboardEvent) {
  const archivos = Array.from(evento.clipboardData?.files ?? [])
  // Pegar texto sigue funcionando como siempre: solo se atiende el pegado que trae archivos.
  if (archivos.length === 0) return
  const destino = elegirZona()
  if (!destino) return
  evento.preventDefault()
  destino.alPegar(archivos.map(nombreDeCaptura))
}

// Registra la zona mientras está en pantalla. `activo` en falso la deja fuera (por ejemplo, las zonas de plantillas Excel).
export function usePegarArchivos(elemento: RefObject<HTMLElement | null>, alPegarArchivos: (archivos: File[]) => void, activo = true) {
  const vigente = useRef(alPegarArchivos)
  vigente.current = alPegarArchivos

  useEffect(() => {
    if (!activo) return
    const zona: Zona = { elemento, alPegar: (archivos) => vigente.current(archivos) }
    const nodo = elemento.current
    const marcar = () => {
      ultima = zona
    }
    nodo?.addEventListener('pointerenter', marcar)
    nodo?.addEventListener('pointerdown', marcar)
    nodo?.addEventListener('focusin', marcar)
    if (zonas.size === 0) document.addEventListener('paste', alPegar)
    zonas.add(zona)
    return () => {
      zonas.delete(zona)
      if (ultima === zona) ultima = null
      nodo?.removeEventListener('pointerenter', marcar)
      nodo?.removeEventListener('pointerdown', marcar)
      nodo?.removeEventListener('focusin', marcar)
      if (zonas.size === 0) document.removeEventListener('paste', alPegar)
    }
  }, [elemento, activo])
}
