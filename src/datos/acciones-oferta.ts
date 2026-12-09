import { nuevoId, type Contexto } from './acciones'
import type { Archivo, Datos, EventoOferta, ItemOferta } from './tipos'
import { moneda } from '../utiles/formato'

// Acciones de la oferta económica (VEH-03, VEH-04 y Gestión de oferta económica).

function registrar(datos: Datos, ctx: Contexto, evento: Omit<EventoOferta, 'id' | 'fecha' | 'usuarioId'>): Datos {
  return { ...datos, historialOferta: [...datos.historialOferta, { id: nuevoId('ho'), fecha: ctx.ahora, usuarioId: ctx.usuarioId, ...evento }] }
}

export function normalizarTexto(texto: string): string {
  return texto.trim().replace(/\s+/g, ' ').toLowerCase()
}

export function itemUsado(datos: Datos, itemId: string): boolean {
  return datos.procesos.some((p) => p.ot?.lineas.some((l) => l.itemId === itemId))
}

export function valorConIva(valorSinIva: number, iva: number): number {
  return Math.round(valorSinIva * (1 + iva / 100))
}

export function valorSinIvaDe(valorConIvaDado: number, iva: number): number {
  return Math.round(valorConIvaDado / (1 + iva / 100))
}

// "El ítem ya existe en la oferta del contrato para la categoría <categoría>".
export function itemRepetido(datos: Datos, contratoId: string, item: Pick<ItemOferta, 'descripcion' | 'tipo' | 'categoria'>, excepto?: string): string | undefined {
  const existe = datos.oferta.some(
    (i) => i.id !== excepto && i.contratoId === contratoId && i.activo && i.tipo === item.tipo && (i.categoria ?? '') === (item.categoria ?? '') && normalizarTexto(i.descripcion) === normalizarTexto(item.descripcion),
  )
  return existe ? `El concepto ya existe en la oferta del contrato para la categoría ${item.categoria ?? 'Todos los vehículos'}` : undefined
}

export type NuevoItem = Omit<ItemOferta, 'id' | 'contratoId' | 'activo' | 'origen' | 'fechaRegistro'>

// Registro individual: "Oferta original" (con documento de la oferta y justificación) o "Adicionado a la oferta" (con soporte de la entidad).
export function crearItems(datos: Datos, ctx: Contexto, contratoId: string, items: NuevoItem[], origen: ItemOferta['origen']): Datos {
  let nuevos = datos
  for (const item of items) {
    const id = nuevoId('it')
    nuevos = { ...nuevos, oferta: [...nuevos.oferta, { ...item, id, contratoId, activo: true, origen, fechaRegistro: ctx.ahora }] }
    nuevos = registrar(nuevos, ctx, {
      contratoId,
      itemId: id,
      tipo: 'creacion',
      descripcion: `${origen === 'original' ? 'Concepto de la oferta original registrado' : 'Concepto adicionado a la oferta'}: ${item.descripcion}${item.categoria ? `, ${item.categoria}` : ''}`,
      motivo: item.justificacion,
      soporte: item.soporte,
    })
  }
  return nuevos
}

const CAMPOS: [keyof ItemOferta, string, boolean][] = [
  ['codigo', 'Código del concepto', false],
  ['maestra', 'Concepto de la maestra de procedimientos', false],
  ['descripcion', 'Descripción en la oferta', false],
  ['unidad', 'Unidad', false],
  ['valorSinIva', 'Valor unitario sin IVA', true],
  ['iva', 'IVA (%)', true],
]

// VEH-04: el cambio de valor de un ítem ya usado es un ajuste especial; el de uno nunca usado, una corrección.
export function modificarItem(datos: Datos, ctx: Contexto, itemId: string, cambios: Partial<ItemOferta>, motivo: string, soporte: Archivo[]): Datos {
  const anterior = datos.oferta.find((i) => i.id === itemId)
  if (!anterior) return datos
  const usado = itemUsado(datos, itemId)
  let nuevos: Datos = { ...datos, oferta: datos.oferta.map((i) => (i.id === itemId ? { ...i, ...cambios } : i)) }
  const texto = (campo: keyof ItemOferta, valor: unknown) => (valor === undefined || valor === '' ? 'Vacío' : campo === 'valorSinIva' ? moneda(Number(valor)) : campo === 'iva' ? `${valor} %` : String(valor))
  for (const [campo, nombre, esValor] of CAMPOS) {
    if (!(campo in cambios) || texto(campo, anterior[campo]) === texto(campo, cambios[campo])) continue
    nuevos = registrar(nuevos, ctx, {
      contratoId: anterior.contratoId,
      itemId,
      tipo: esValor && usado ? 'ajuste_especial' : 'modificacion',
      descripcion: `${esValor && usado ? 'Ajuste especial' : 'Modificación'} de ${anterior.descripcion}: ${nombre}`,
      anterior: texto(campo, anterior[campo]),
      nuevo: texto(campo, cambios[campo]),
      motivo,
      soporte: soporte.length > 0 ? soporte : undefined,
    })
  }
  return nuevos
}

export function inactivarItem(datos: Datos, ctx: Contexto, itemId: string, motivo: string): Datos {
  const item = datos.oferta.find((i) => i.id === itemId)
  if (!item) return datos
  const nuevos: Datos = { ...datos, oferta: datos.oferta.map((i) => (i.id === itemId ? { ...i, activo: false } : i)) }
  return registrar(nuevos, ctx, { contratoId: item.contratoId, itemId, tipo: 'inactivacion', descripcion: `Concepto inactivado:${item.descripcion}`, motivo })
}

export function reactivarItem(datos: Datos, ctx: Contexto, itemId: string, motivo: string): Datos {
  const item = datos.oferta.find((i) => i.id === itemId)
  if (!item) return datos
  const nuevos: Datos = { ...datos, oferta: datos.oferta.map((i) => (i.id === itemId ? { ...i, activo: true } : i)) }
  return registrar(nuevos, ctx, { contratoId: item.contratoId, itemId, tipo: 'reactivacion', descripcion: `Concepto reactivado:${item.descripcion}`, motivo })
}

export function eliminarItem(datos: Datos, ctx: Contexto, itemId: string, motivo: string): Datos {
  const item = datos.oferta.find((i) => i.id === itemId)
  if (!item) return datos
  const nuevos: Datos = { ...datos, oferta: datos.oferta.filter((i) => i.id !== itemId) }
  return registrar(nuevos, ctx, { contratoId: item.contratoId, tipo: 'eliminacion', descripcion: `Concepto eliminado:${item.codigo} ${item.descripcion}${item.categoria ? `, ${item.categoria}` : ''}`, motivo })
}

// Categorías: nombre único en el contrato, sin distinguir mayúsculas ni espacios repetidos.
export function categoriaRepetida(datos: Datos, contratoId: string, nombre: string, excepto?: string): boolean {
  return datos.categorias.some((c) => c.id !== excepto && c.contratoId === contratoId && normalizarTexto(c.nombre) === normalizarTexto(nombre))
}

export function usoDeCategoria(datos: Datos, contratoId: string, nombre: string) {
  return {
    vehiculos: datos.vinculaciones.filter((v) => v.contratoId === contratoId && v.activa && v.categoria === nombre).length,
    items: datos.oferta.filter((i) => i.contratoId === contratoId && i.activo && i.categoria === nombre).length,
  }
}

export function crearCategoria(datos: Datos, ctx: Contexto, contratoId: string, nombre: string, descripcion?: string): Datos {
  const nuevos: Datos = { ...datos, categorias: [...datos.categorias, { id: nuevoId('cat'), contratoId, nombre: nombre.trim().replace(/\s+/g, ' '), descripcion, activa: true }] }
  return registrar(nuevos, ctx, { contratoId, tipo: 'categoria', descripcion: `Categoría creada: ${nombre.trim()}` })
}

// Al cambiar el nombre, los ítems y los vehículos asociados la conservan con el nuevo nombre.
export function modificarCategoria(datos: Datos, ctx: Contexto, categoriaId: string, nombre: string, descripcion?: string): Datos {
  const categoria = datos.categorias.find((c) => c.id === categoriaId)
  if (!categoria) return datos
  const limpio = nombre.trim().replace(/\s+/g, ' ')
  const renombrar = <T extends { categoria?: string; contratoId: string }>(x: T): T => (x.contratoId === categoria.contratoId && x.categoria === categoria.nombre ? { ...x, categoria: limpio } : x)
  let nuevos: Datos = {
    ...datos,
    categorias: datos.categorias.map((c) => (c.id === categoriaId ? { ...c, nombre: limpio, descripcion } : c)),
    oferta: datos.oferta.map(renombrar),
    vinculaciones: datos.vinculaciones.map(renombrar),
  }
  if (categoria.nombre !== limpio) nuevos = registrar(nuevos, ctx, { contratoId: categoria.contratoId, tipo: 'categoria', descripcion: 'Nombre de la categoría', anterior: categoria.nombre, nuevo: limpio })
  if ((categoria.descripcion ?? '') !== (descripcion ?? '')) nuevos = registrar(nuevos, ctx, { contratoId: categoria.contratoId, tipo: 'categoria', descripcion: `Descripción de la categoría ${limpio}`, anterior: categoria.descripcion || 'Vacío', nuevo: descripcion || 'Vacío' })
  return nuevos
}

export function cambiarEstadoCategoria(datos: Datos, ctx: Contexto, categoriaId: string, activa: boolean): Datos {
  const categoria = datos.categorias.find((c) => c.id === categoriaId)
  if (!categoria) return datos
  const nuevos: Datos = { ...datos, categorias: datos.categorias.map((c) => (c.id === categoriaId ? { ...c, activa } : c)) }
  return registrar(nuevos, ctx, { contratoId: categoria.contratoId, tipo: 'categoria', descripcion: `Categoría ${activa ? 'reactivada' : 'inactivada'}: ${categoria.nombre}` })
}
