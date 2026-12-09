import type { Datos, ItemOferta, Proceso } from '../../datos/tipos'

export function categoriaDe(datos: Datos, proceso: Proceso): string | undefined {
  return datos.vinculaciones.find((v) => v.vehiculoId === proceso.vehiculoId && v.contratoId === proceso.ot?.contratoId)?.categoria
}

// OT-01 punto 10: ítems activos de la oferta del contrato que aplican a la categoría del vehículo o a todos;
// si un ítem existe para la categoría y para todos, prevalece el de la categoría.
export function itemsAplicables(datos: Datos, proceso: Proceso): ItemOferta[] {
  const contratoId = proceso.ot?.contratoId
  const categoria = categoriaDe(datos, proceso)
  const activos = datos.oferta.filter((i) => i.contratoId === contratoId && i.activo && (!i.categoria || i.categoria === categoria))
  const conCategoria = new Set(activos.filter((i) => i.categoria).map((i) => `${i.codigo}-${i.tipo}`))
  return activos.filter((i) => i.categoria || !conCategoria.has(`${i.codigo}-${i.tipo}`))
}

function normalizar(texto: string): string {
  return texto
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .trim()
}

export function buscarEnOferta(items: ItemOferta[], texto: string): ItemOferta[] {
  const palabras = normalizar(texto).split(/\s+/).filter(Boolean)
  if (palabras.length === 0) return items
  return items.filter((i) => {
    const contenido = `${i.codigo} ${normalizar(i.descripcion)}`
    return palabras.every((p) => contenido.includes(p))
  })
}

// Antes de registrar un no contemplado se valida que no exista en la oferta.
export function existeEnOferta(items: ItemOferta[], descripcion: string): ItemOferta | undefined {
  const buscada = normalizar(descripcion)
  if (buscada.length < 4) return undefined
  return items.find((i) => normalizar(i.descripcion) === buscada)
}

export function etiquetaDiagnostico(proceso: Proceso, diagnosticoId?: string): string {
  const d = proceso.diagnosticos.find((x) => x.id === diagnosticoId)
  return d ? `D${d.numero}` : ''
}
