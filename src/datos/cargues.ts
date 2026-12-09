import { nuevoId, type Contexto } from './acciones'
import { crearCategoria, crearItems, itemUsado, modificarItem, normalizarTexto, valorConIva, valorSinIvaDe, type NuevoItem } from './acciones-oferta'
import { crearVehiculo, modificarVinculacion, vincularContrato } from './acciones-vehiculos'
import { categoriasDe, normalizarPlaca } from './procesos'
import type { Archivo, Datos, ItemOferta, Vehiculo } from './tipos'
import { fecha, moneda } from '../utiles/formato'

// PAT-09 y las historias de cargue masivo: validación por fila, vista previa por resultado y aplicación al confirmar.

export type Celda = string | number | undefined
export type Fila = { numero: number; valores: Record<string, Celda> }

export interface Hallazgo {
  fila: number
  columna: string
  motivo: string
}

export interface FilaRevisada {
  fila: number
  descripcion: string
  detalle?: string
  actual?: string
  nuevo?: string
}

export interface Revision<T> {
  leidas: number
  grupos: { id: string; nombre: string; filas: FilaRevisada[] }[]
  advertencias: Hallazgo[]
  errores: Hallazgo[]
  aplicar: T[]
}

export const COLUMNAS_OFERTA = [
  'Código del ítem',
  'Ítem de la maestra de procedimientos',
  'Descripción en la oferta',
  'Tipo',
  'Categoría del vehículo',
  'Unidad',
  'Valor unitario sin IVA',
  'IVA (%)',
  'Valor unitario con IVA',
]

export const COLUMNAS_VEHICULOS = ['Placa', 'Sigla', 'Marca', 'Línea', 'Clase', 'Modelo', 'Cilindraje', 'Color', 'Tipo de combustible', 'VIN', 'Número de motor', 'Categoría del vehículo', 'Dependencia']

const texto = (valor: Celda) => (valor === undefined || valor === null ? '' : String(valor).trim())

function numeroDe(valor: Celda): number | null | undefined {
  const t = texto(valor)
  if (!t) return undefined
  const limpio = t.replace(/[$\s]/g, '').replace(/\.(?=\d{3}(\D|$))/g, '').replace(',', '.')
  const n = Number(limpio)
  return Number.isFinite(n) ? n : null
}

// ---------- Oferta ----------

export type MotivoCargue = 'correccion' | 'actualizacion'

export interface AccionOferta {
  tipo: 'crear' | 'modificar' | 'ajuste'
  item: NuevoItem
  itemId?: string
}

export interface RevisionOferta extends Revision<AccionOferta> {
  categoriasNuevas: string[]
}

export function revisarOferta(datos: Datos, contratoId: string, filas: Fila[], conAjusteEspecial: boolean): RevisionOferta {
  const errores: Hallazgo[] = []
  const advertencias: Hallazgo[] = []
  const nuevos: FilaRevisada[] = []
  const correcciones: FilaRevisada[] = []
  const ajustes: FilaRevisada[] = []
  const sinCambios: FilaRevisada[] = []
  const maestraNueva: FilaRevisada[] = []
  const aplicar: AccionOferta[] = []
  const categoriasContrato = datos.categorias.filter((c) => c.contratoId === contratoId)
  const categoriasNuevas = new Set<string>()
  const maestras = new Set(datos.oferta.map((i) => normalizarTexto(i.maestra ?? i.descripcion)))
  const vistas = new Map<string, number>()

  for (const { numero, valores } of filas) {
    const codigo = texto(valores['Código del ítem'])
    const maestra = texto(valores['Ítem de la maestra de procedimientos'])
    const descripcion = texto(valores['Descripción en la oferta'])
    const tipoTexto = normalizarTexto(texto(valores['Tipo']))
    const categoria = texto(valores['Categoría del vehículo']) || undefined
    const unidad = texto(valores['Unidad']).toUpperCase() || 'UN'
    const ivaLeido = numeroDe(valores['IVA (%)'])
    const sinIvaLeido = numeroDe(valores['Valor unitario sin IVA'])
    const conIvaLeido = numeroDe(valores['Valor unitario con IVA'])
    const antes = errores.length
    if (!maestra) errores.push({ fila: numero, columna: 'Ítem de la maestra de procedimientos', motivo: 'Está vacío' })
    if (!descripcion) errores.push({ fila: numero, columna: 'Descripción en la oferta', motivo: 'Está vacía' })
    if (!tipoTexto) errores.push({ fila: numero, columna: 'Tipo', motivo: 'Está vacío' })
    else if (tipoTexto !== 'repuesto' && tipoTexto !== 'mano de obra') errores.push({ fila: numero, columna: 'Tipo', motivo: 'Debe ser "Repuesto" o "Mano de obra"' })
    if (sinIvaLeido === undefined && conIvaLeido === undefined) errores.push({ fila: numero, columna: 'Valor unitario sin IVA', motivo: 'No tiene ninguno de los dos valores' })
    if (sinIvaLeido === null || (sinIvaLeido !== undefined && sinIvaLeido <= 0)) errores.push({ fila: numero, columna: 'Valor unitario sin IVA', motivo: 'Debe ser un número mayor que cero' })
    if (conIvaLeido === null || (conIvaLeido !== undefined && conIvaLeido <= 0)) errores.push({ fila: numero, columna: 'Valor unitario con IVA', motivo: 'Debe ser un número mayor que cero' })
    if (ivaLeido === null || (ivaLeido !== undefined && (ivaLeido < 0 || ivaLeido > 100))) errores.push({ fila: numero, columna: 'IVA (%)', motivo: 'Debe estar entre 0 y 100' })
    const tipo: ItemOferta['tipo'] = tipoTexto === 'repuesto' ? 'repuesto' : 'mano_obra'
    const clave = `${normalizarTexto(descripcion)}|${tipo}|${normalizarTexto(categoria ?? '')}`
    if (descripcion && vistas.has(clave)) errores.push({ fila: numero, columna: 'Descripción en la oferta', motivo: `Fila repetida con la misma descripción, tipo y categoría (fila ${vistas.get(clave)})` })
    else vistas.set(clave, numero)
    if (errores.length > antes) continue

    const iva = ivaLeido ?? 19
    const sinIva = sinIvaLeido ?? valorSinIvaDe(conIvaLeido!, iva)
    if (sinIvaLeido !== undefined && conIvaLeido !== undefined && Math.abs(valorConIva(sinIvaLeido!, iva) - conIvaLeido!) > 1) {
      advertencias.push({ fila: numero, columna: 'Valor unitario con IVA', motivo: `Difiere en más de un peso del valor sin IVA más el IVA (${moneda(valorConIva(sinIvaLeido!, iva))}). Se cargan los valores del archivo` })
    }
    if (categoria && !categoriasContrato.some((c) => normalizarTexto(c.nombre) === normalizarTexto(categoria))) {
      if (!categoriasNuevas.has(categoria)) advertencias.push({ fila: numero, columna: 'Categoría del vehículo', motivo: `La categoría "${categoria}" no existe en el contrato. Se crea al confirmar` })
      categoriasNuevas.add(categoria)
    }
    if (!maestras.has(normalizarTexto(maestra))) {
      maestraNueva.push({ fila: numero, descripcion: maestra })
      advertencias.push({ fila: numero, columna: 'Ítem de la maestra de procedimientos', motivo: 'No existe en la maestra. Se crea al confirmar' })
      maestras.add(normalizarTexto(maestra))
    }
    const nombreCategoria = categoriasContrato.find((c) => normalizarTexto(c.nombre) === normalizarTexto(categoria ?? ''))?.nombre ?? categoria
    const item: NuevoItem = { codigo, maestra: maestra.toUpperCase(), descripcion: descripcion.toUpperCase(), tipo, categoria: nombreCategoria, unidad, valorSinIva: Math.round(sinIva), iva }
    const existente = datos.oferta.find((i) => i.contratoId === contratoId && i.tipo === tipo && (i.categoria ?? '') === (nombreCategoria ?? '') && normalizarTexto(i.descripcion) === normalizarTexto(descripcion))
    const resumen = `${descripcion.toUpperCase()}, ${tipo === 'repuesto' ? 'repuesto' : 'mano de obra'}${nombreCategoria ? `, ${nombreCategoria}` : ''}`
    if (!existente) {
      nuevos.push({ fila: numero, descripcion: resumen, nuevo: moneda(item.valorSinIva) })
      aplicar.push({ tipo: 'crear', item })
    } else if (existente.valorSinIva !== item.valorSinIva || existente.iva !== item.iva) {
      const revisada = { fila: numero, descripcion: resumen, actual: `${moneda(existente.valorSinIva)}, IVA ${existente.iva} %`, nuevo: `${moneda(item.valorSinIva)}, IVA ${item.iva} %` }
      if (itemUsado(datos, existente.id)) {
        ajustes.push(conAjusteEspecial ? revisada : { ...revisada, detalle: 'No se aplica: necesita el permiso de ajuste especial' })
        if (conAjusteEspecial) aplicar.push({ tipo: 'ajuste', item, itemId: existente.id })
        else advertencias.push({ fila: numero, columna: 'Valor unitario sin IVA', motivo: 'Cambia el valor de un concepto ya usado en órdenes de trabajo: es un ajuste especial y no se aplica sin ese permiso' })
      } else {
        correcciones.push(revisada)
        aplicar.push({ tipo: 'modificar', item, itemId: existente.id })
      }
    } else {
      sinCambios.push({ fila: numero, descripcion: resumen })
    }
  }

  return {
    leidas: filas.length,
    grupos: [
      { id: 'nuevos', nombre: 'Nuevos', filas: nuevos },
      { id: 'correccion', nombre: 'Corrección de valor', filas: correcciones },
      { id: 'ajuste', nombre: 'Ajuste especial', filas: ajustes },
      { id: 'sin_cambios', nombre: 'Sin cambios', filas: sinCambios },
      { id: 'maestra', nombre: 'Nuevos en la maestra', filas: maestraNueva },
      { id: 'categorias', nombre: 'Categorías nuevas', filas: [...categoriasNuevas].map((c, i) => ({ fila: i + 1, descripcion: c })) },
    ],
    advertencias,
    errores,
    aplicar,
    categoriasNuevas: [...categoriasNuevas],
  }
}

export function aplicarCargueOferta(
  datos: Datos,
  ctx: Contexto,
  contratoId: string,
  revision: RevisionOferta,
  meta: { archivo: string; motivo?: MotivoCargue; soporte: Archivo[] },
): { datos: Datos; totales: Record<string, number> } {
  let nuevos = datos
  for (const categoria of revision.categoriasNuevas) nuevos = crearCategoria(nuevos, ctx, contratoId, categoria)
  const origen: ItemOferta['origen'] = meta.motivo === 'actualizacion' ? 'adicionado' : 'original'
  const motivoTexto = meta.motivo === 'actualizacion' ? 'Actualización aprobada por la entidad' : meta.motivo === 'correccion' ? 'Corrección del cargue' : 'Cargue inicial de la oferta'
  const crear = revision.aplicar.filter((a) => a.tipo === 'crear').map((a) => ({ ...a.item, soporte: meta.soporte }))
  if (crear.length > 0) nuevos = crearItems(nuevos, ctx, contratoId, crear, origen)
  for (const accion of revision.aplicar.filter((a) => a.tipo !== 'crear')) {
    nuevos = modificarItem(nuevos, ctx, accion.itemId!, { valorSinIva: accion.item.valorSinIva, iva: accion.item.iva, unidad: accion.item.unidad, codigo: accion.item.codigo || undefined }, `Cargue masivo: ${motivoTexto}`, meta.soporte)
  }
  const totales = { creados: crear.length, modificados: revision.aplicar.length - crear.length, sinCambios: revision.grupos.find((g) => g.id === 'sin_cambios')?.filas.length ?? 0 }
  nuevos = {
    ...nuevos,
    cargues: [...nuevos.cargues, { id: nuevoId('cargue'), tipo: 'oferta', contratoId, fecha: ctx.ahora, usuarioId: ctx.usuarioId, archivo: meta.archivo, motivo: meta.motivo ? motivoTexto : undefined, soporte: meta.soporte, totales }],
  }
  return { datos: nuevos, totales }
}

// ---------- Vehículos ----------

export interface AccionVehiculo {
  tipo: 'crear' | 'vincular' | 'actualizar'
  vehiculo: Omit<Vehiculo, 'id' | 'activo'>
  vehiculoId?: string
  vinculacionId?: string
  categoria?: string
  dependenciaId?: string
}

export function revisarVehiculos(datos: Datos, contratoId: string, filas: Fila[]): Revision<AccionVehiculo> {
  const contrato = datos.contratos.find((c) => c.id === contratoId)
  const categorias = categoriasDe(datos, contratoId)
  const dependencias = datos.dependencias.filter((d) => d.entidadId === contrato?.entidadId)
  const errores: Hallazgo[] = []
  const advertencias: Hallazgo[] = []
  const grupos = { nuevos: [] as FilaRevisada[], vincular: [] as FilaRevisada[], cambios: [] as FilaRevisada[], sinCambios: [] as FilaRevisada[] }
  const aplicar: AccionVehiculo[] = []
  const vistos = { placa: new Map<string, number>(), sigla: new Map<string, number>(), vin: new Map<string, number>() }
  const anio = new Date().getFullYear() + 1

  for (const { numero, valores } of filas) {
    const placa = texto(valores['Placa']).toUpperCase().replace(/\s/g, '')
    const sigla = texto(valores['Sigla']).toUpperCase() || undefined
    const marca = texto(valores['Marca']).toUpperCase()
    const linea = texto(valores['Línea']).toUpperCase()
    const clase = texto(valores['Clase'])
    const modelo = numeroDe(valores['Modelo'])
    const cilindraje = numeroDe(valores['Cilindraje'])
    const color = texto(valores['Color'])
    const combustible = texto(valores['Tipo de combustible']) || undefined
    const vin = texto(valores['VIN']).toUpperCase() || undefined
    const motor = texto(valores['Número de motor']).toUpperCase() || undefined
    const categoriaTexto = texto(valores['Categoría del vehículo'])
    const dependenciaTexto = texto(valores['Dependencia'])
    const antes = errores.length
    if (!/^[A-Z0-9]{5,7}$/.test(placa)) errores.push({ fila: numero, columna: 'Placa', motivo: placa ? 'Debe tener entre 5 y 7 letras o números, sin guiones' : 'Está vacía' })
    if (!marca) errores.push({ fila: numero, columna: 'Marca', motivo: 'Está vacía' })
    if (!linea) errores.push({ fila: numero, columna: 'Línea', motivo: 'Está vacía' })
    if (!clase) errores.push({ fila: numero, columna: 'Clase', motivo: 'Está vacía' })
    if (!modelo || modelo < 1950 || modelo > anio || !Number.isInteger(modelo)) errores.push({ fila: numero, columna: 'Modelo', motivo: `Debe ser un año de cuatro dígitos entre 1950 y ${anio}` })
    if (cilindraje === null) errores.push({ fila: numero, columna: 'Cilindraje', motivo: 'Debe ser un número' })
    if (!color) errores.push({ fila: numero, columna: 'Color', motivo: 'Está vacío' })
    if (vin && !/^[A-HJ-NPR-Z0-9]{17}$/.test(vin)) errores.push({ fila: numero, columna: 'VIN', motivo: 'Debe tener 17 caracteres, sin las letras I, O ni Q' })
    for (const [campo, valor, nombre] of [['placa', placa, 'Placa'], ['sigla', sigla, 'Sigla'], ['vin', vin, 'VIN']] as const) {
      if (!valor) continue
      const mapa = vistos[campo]
      const clave = normalizarPlaca(valor)
      if (mapa.has(clave)) errores.push({ fila: numero, columna: nombre, motivo: `${nombre} repetida en el archivo (fila ${mapa.get(clave)})` })
      else mapa.set(clave, numero)
    }
    const existente = datos.vehiculos.find((v) => normalizarPlaca(v.placa) === normalizarPlaca(placa))
    if (sigla) {
      const otro = datos.vehiculos.find((v) => v.sigla && normalizarPlaca(v.sigla) === normalizarPlaca(sigla) && v.id !== existente?.id)
      if (otro) errores.push({ fila: numero, columna: 'Sigla', motivo: `La sigla pertenece al vehículo ${otro.placa}` })
    }
    if (vin) {
      const otro = datos.vehiculos.find((v) => v.vin === vin && v.id !== existente?.id)
      if (otro) errores.push({ fila: numero, columna: 'VIN', motivo: `El VIN pertenece al vehículo ${otro.placa}` })
    }
    let categoria: string | undefined
    if (categorias.length > 0) {
      if (!categoriaTexto) errores.push({ fila: numero, columna: 'Categoría del vehículo', motivo: 'Está vacía y el contrato maneja categorías' })
      else {
        categoria = categorias.find((c) => normalizarTexto(c.nombre) === normalizarTexto(categoriaTexto))?.nombre
        if (!categoria) errores.push({ fila: numero, columna: 'Categoría del vehículo', motivo: `La categoría "${categoriaTexto}" no existe o está inactiva en el contrato` })
      }
    }
    const dependencia = dependencias.find((d) => normalizarTexto(d.nombre) === normalizarTexto(dependenciaTexto))
    if (!dependenciaTexto) errores.push({ fila: numero, columna: 'Dependencia', motivo: 'Está vacía' })
    else if (!dependencia) errores.push({ fila: numero, columna: 'Dependencia', motivo: `"${dependenciaTexto}" no pertenece a la entidad del contrato` })
    if (errores.length > antes) continue

    const vehiculo = { placa, sigla, marca, linea, clase, modelo: modelo!, cilindraje: cilindraje ?? undefined, color, combustible, vin, motor, horometro: false }
    const resumen = `${placa}, ${marca} ${linea}`
    if (!existente) {
      grupos.nuevos.push({ fila: numero, descripcion: resumen, detalle: [categoria, dependencia?.nombre].filter(Boolean).join(', ') })
      aplicar.push({ tipo: 'crear', vehiculo, categoria, dependenciaId: dependencia!.id })
      continue
    }
    const diferencias = (['marca', 'linea', 'clase', 'modelo', 'color'] as const).filter((c) => normalizarTexto(String(existente[c])) !== normalizarTexto(String(vehiculo[c])))
    if (diferencias.length > 0) {
      advertencias.push({ fila: numero, columna: diferencias.join(', '), motivo: `Datos diferentes a los registrados: ${diferencias.map((c) => `${String(existente[c])} en el sistema y ${String(vehiculo[c])} en el archivo`).join('. ')}` })
    }
    const vinculacion = datos.vinculaciones.find((v) => v.vehiculoId === existente.id && v.contratoId === contratoId)
    if (!vinculacion || !vinculacion.activa) {
      grupos.vincular.push({ fila: numero, descripcion: resumen, detalle: vinculacion ? 'Se reactiva la vinculación' : [categoria, dependencia?.nombre].filter(Boolean).join(', ') })
      aplicar.push({ tipo: 'vincular', vehiculo, vehiculoId: existente.id, categoria, dependenciaId: dependencia!.id })
    } else if ((vinculacion.categoria ?? '') !== (categoria ?? '') || vinculacion.dependenciaId !== dependencia!.id) {
      const nombreDep = (id?: string) => datos.dependencias.find((d) => d.id === id)?.nombre ?? 'Sin dependencia'
      grupos.cambios.push({ fila: numero, descripcion: resumen, actual: [vinculacion.categoria, nombreDep(vinculacion.dependenciaId)].filter(Boolean).join(', '), nuevo: [categoria, dependencia!.nombre].filter(Boolean).join(', ') })
      aplicar.push({ tipo: 'actualizar', vehiculo, vehiculoId: existente.id, vinculacionId: vinculacion.id, categoria, dependenciaId: dependencia!.id })
    } else {
      grupos.sinCambios.push({ fila: numero, descripcion: resumen })
    }
  }

  return {
    leidas: filas.length,
    grupos: [
      { id: 'nuevos', nombre: 'Nuevos', filas: grupos.nuevos },
      { id: 'vincular', nombre: 'Se vincularán', filas: grupos.vincular },
      { id: 'cambios', nombre: 'Con cambio de categoría o dependencia', filas: grupos.cambios },
      { id: 'sin_cambios', nombre: 'Sin cambios', filas: grupos.sinCambios },
    ],
    advertencias,
    errores,
    aplicar,
  }
}

export function aplicarCargueVehiculos(datos: Datos, ctx: Contexto, contratoId: string, revision: Revision<AccionVehiculo>, archivo: string): { datos: Datos; totales: Record<string, number> } {
  let nuevos = datos
  const totales = { creados: 0, vinculados: 0, actualizados: 0, sinCambios: revision.grupos.find((g) => g.id === 'sin_cambios')?.filas.length ?? 0 }
  for (const accion of revision.aplicar) {
    if (accion.tipo === 'crear') {
      nuevos = crearVehiculo(nuevos, ctx, accion.vehiculo, { contratoId, categoria: accion.categoria, dependenciaId: accion.dependenciaId }).datos
      totales.creados++
    } else if (accion.tipo === 'vincular') {
      nuevos = vincularContrato(nuevos, ctx, accion.vehiculoId!, { contratoId, categoria: accion.categoria, dependenciaId: accion.dependenciaId })
      totales.vinculados++
    } else {
      nuevos = modificarVinculacion(nuevos, ctx, accion.vinculacionId!, { categoria: accion.categoria, dependenciaId: accion.dependenciaId }, `Cargue masivo ${fecha(ctx.ahora)}`)
      totales.actualizados++
    }
  }
  nuevos = { ...nuevos, cargues: [...nuevos.cargues, { id: nuevoId('cargue'), tipo: 'vehiculos', contratoId, fecha: ctx.ahora, usuarioId: ctx.usuarioId, archivo, totales }] }
  return { datos: nuevos, totales }
}
