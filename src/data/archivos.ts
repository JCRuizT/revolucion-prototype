import { useEffect, useState } from 'react'
import { del, get, set } from 'idb-keyval'
import { nuevoId } from './acciones'
import type { Archivo } from './types'

// DIS-03: fotos, videos, notas de voz y soportes se guardan en IndexedDB; los datos solo guardan la referencia.

export type ClaseArchivo = 'soporte' | 'evidencia' | 'imagen' | 'plantilla' | 'cargue' | 'audio'

const PERMITIDOS: Record<ClaseArchivo, { tipos: string[]; extensiones: string[]; texto: string }> = {
  soporte: { tipos: ['application/pdf', 'image/jpeg', 'image/png'], extensiones: ['pdf', 'jpg', 'jpeg', 'png'], texto: 'PDF, JPG, JPEG o PNG' },
  evidencia: { tipos: ['image/jpeg', 'image/png', 'video/mp4', 'video/quicktime'], extensiones: ['jpg', 'jpeg', 'png', 'mp4', 'mov'], texto: 'JPG, JPEG, PNG, MP4 o MOV' },
  imagen: { tipos: ['image/jpeg', 'image/png'], extensiones: ['jpg', 'jpeg', 'png'], texto: 'JPG, JPEG o PNG' },
  plantilla: { tipos: ['application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'], extensiones: ['xlsx'], texto: 'Excel (.xlsx)' },
  cargue: { tipos: ['application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'], extensiones: ['xlsx'], texto: 'Excel (.xlsx)' },
  audio: { tipos: ['audio/webm', 'audio/ogg', 'audio/mp4', 'audio/mpeg'], extensiones: ['webm', 'ogg', 'm4a', 'mp3'], texto: 'audio' },
}

const MB = 1024 * 1024

export function formatosPermitidos(clase: ClaseArchivo): string {
  return PERMITIDOS[clase].texto
}

export function aceptaDe(clase: ClaseArchivo): string {
  return PERMITIDOS[clase].extensiones.map((e) => `.${e}`).join(',')
}

// PAT-02 y PAT-04: formato de la clase y tamaño máximo (10 MB por archivo, 100 MB por video).
export function validarArchivo(archivo: File, clase: ClaseArchivo): string | null {
  const extension = archivo.name.split('.').pop()?.toLowerCase() ?? ''
  const permitido = PERMITIDOS[clase]
  if (!permitido.tipos.includes(archivo.type) && !permitido.extensiones.includes(extension)) {
    return `Formato no permitido. Use ${permitido.texto}`
  }
  const esVideo = archivo.type.startsWith('video/')
  const limite = esVideo ? 100 * MB : 10 * MB
  if (archivo.size > limite) return `El archivo supera el tamaño máximo de ${esVideo ? '100 MB' : '10 MB'}`
  return null
}

export async function guardarArchivo(contenido: Blob, nombre: string, usuarioId: string, extra: Partial<Archivo> = {}): Promise<Archivo> {
  const id = nuevoId('archivo')
  await set(id, contenido)
  return { id, nombre, tipo: contenido.type || 'application/octet-stream', fecha: new Date().toISOString(), usuarioId, ...extra }
}

export function obtenerArchivo(id: string): Promise<Blob | undefined> {
  return get<Blob>(id)
}

export function borrarArchivo(id: string): Promise<void> {
  return del(id)
}

// URL temporal del archivo guardado; null si no existe (por ejemplo, en los datos de demostración).
export function useUrlArchivo(id: string | undefined): { url: string | null; cargando: boolean } {
  const [estado, setEstado] = useState<{ url: string | null; cargando: boolean }>({ url: null, cargando: Boolean(id) })
  useEffect(() => {
    if (!id) {
      setEstado({ url: null, cargando: false })
      return
    }
    let url: string | null = null
    let vigente = true
    obtenerArchivo(id)
      .then((blob) => {
        if (!vigente) return
        url = blob ? URL.createObjectURL(blob) : null
        setEstado({ url, cargando: false })
      })
      .catch(() => vigente && setEstado({ url: null, cargando: false }))
    return () => {
      vigente = false
      if (url) URL.revokeObjectURL(url)
    }
  }, [id])
  return estado
}
