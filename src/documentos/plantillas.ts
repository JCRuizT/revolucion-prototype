import type { Worksheet } from 'exceljs'
import { categoriasDe } from '../datos/procesos'
import { COLUMNAS_OFERTA, COLUMNAS_VEHICULOS, type Celda, type Fila, type Hallazgo } from '../datos/cargues'
import type { Datos } from '../datos/tipos'

// PAT-09 y las historias de cargue masivo: plantilla con su hoja de datos y la hoja "Instrucciones".

export type TipoCargue = 'oferta' | 'vehiculos'

const HOJA: Record<TipoCargue, string> = { oferta: 'Oferta', vehiculos: 'Vehículos' }
const COLUMNAS: Record<TipoCargue, string[]> = { oferta: COLUMNAS_OFERTA, vehiculos: COLUMNAS_VEHICULOS }

const INSTRUCCIONES: Record<TipoCargue, [string, string, string][]> = {
  oferta: [
    ['Código del ítem', 'Opcional', 'Código del ítem en la oferta de la entidad'],
    ['Ítem de la maestra de procedimientos', 'Obligatorio', 'Nombre del trabajo o repuesto en la maestra. Si no existe, se crea'],
    ['Descripción en la oferta', 'Obligatorio', 'Como aparece en la oferta de la entidad'],
    ['Tipo', 'Obligatorio', '"Repuesto" o "Mano de obra". Un ítem con los dos valores va en dos filas'],
    ['Categoría del vehículo', 'Opcional', 'Vacía si aplica a todos los vehículos. Una fila por categoría'],
    ['Unidad', 'Opcional', 'Vacía se registra UN'],
    ['Valor unitario sin IVA', 'Uno de los dos valores', 'Número mayor que cero. Si falta, se calcula con el IVA'],
    ['IVA (%)', 'Opcional', 'Entre 0 y 100. Si queda vacío, se registra 19'],
    ['Valor unitario con IVA', 'Uno de los dos valores', 'Número mayor que cero. Si falta, se calcula con el IVA'],
  ],
  vehiculos: [
    ['Placa', 'Obligatorio', 'Entre 5 y 7 letras o números, sin guiones ni espacios'],
    ['Sigla', 'Opcional', 'Única en el sistema'],
    ['Marca', 'Obligatorio', 'Se guarda en mayúsculas'],
    ['Línea', 'Obligatorio', 'Se guarda en mayúsculas'],
    ['Clase', 'Obligatorio', 'Por ejemplo, Camioneta'],
    ['Modelo', 'Obligatorio', 'Año de cuatro dígitos'],
    ['Cilindraje', 'Opcional', 'Número, en c.c.'],
    ['Color', 'Obligatorio', ''],
    ['Tipo de combustible', 'Opcional', 'Gasolina, Diésel, Gas natural, Eléctrico o Híbrido'],
    ['VIN', 'Opcional', '17 caracteres, sin las letras I, O ni Q. Único en el sistema'],
    ['Número de motor', 'Opcional', ''],
    ['Categoría del vehículo', 'Obligatorio si el contrato maneja categorías', 'Una de las categorías activas del contrato'],
    ['Dependencia', 'Obligatorio', 'Una de las dependencias de la entidad del contrato'],
  ],
}

function descargar(contenido: ArrayBuffer, nombre: string) {
  const blob = new Blob([contenido], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' })
  const url = URL.createObjectURL(blob)
  const enlace = document.createElement('a')
  enlace.href = url
  enlace.download = nombre
  document.body.appendChild(enlace)
  enlace.click()
  enlace.remove()
  window.setTimeout(() => URL.revokeObjectURL(url), 2000)
}

function encabezado(hoja: Worksheet, columnas: string[]) {
  hoja.addRow(columnas)
  const fila = hoja.getRow(1)
  fila.font = { bold: true, color: { argb: 'FFFFFFFF' } }
  fila.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF065682' } }
  hoja.columns.forEach((c) => (c.width = 24))
  hoja.views = [{ state: 'frozen', ySplit: 1 }]
}

export async function descargarPlantilla(tipo: TipoCargue, datos: Datos, contratoId: string) {
  const { Workbook } = await import('exceljs')
  const libro = new Workbook()
  const contrato = datos.contratos.find((c) => c.id === contratoId)
  const hoja = libro.addWorksheet(HOJA[tipo])
  encabezado(hoja, COLUMNAS[tipo])
  const instrucciones = libro.addWorksheet('Instrucciones')
  instrucciones.addRow([`Plantilla de ${tipo === 'oferta' ? 'oferta económica' : 'vehículos'} del contrato ${contrato?.numero ?? ''}`]).font = { bold: true, size: 13 }
  instrucciones.addRow([])
  instrucciones.addRow(['Columna', 'Obligatoriedad', 'Formato y valores permitidos']).font = { bold: true }
  for (const fila of INSTRUCCIONES[tipo]) instrucciones.addRow(fila)
  instrucciones.addRow([])
  const categorias = categoriasDe(datos, contratoId).map((c) => c.nombre)
  instrucciones.addRow(['Categorías activas del contrato', categorias.length > 0 ? categorias.join(', ') : 'El contrato no maneja categorías']).font = { bold: true }
  if (tipo === 'vehiculos') {
    const dependencias = datos.dependencias.filter((d) => d.entidadId === contrato?.entidadId).map((d) => d.nombre)
    instrucciones.addRow(['Dependencias de la entidad', dependencias.join(', ')]).font = { bold: true }
  }
  if (tipo === 'oferta') {
    instrucciones.addRow([])
    instrucciones.addRow(['Ejemplo', '', '']).font = { bold: true }
    instrucciones.addRow(['110', 'Cambio de pastillas de freno', 'CAMBIO PASTILLAS DE FRENO DELANTERAS', 'Mano de obra', categorias[0] ?? '', 'UN', 85000, 19, 101150])
  }
  instrucciones.columns.forEach((c) => (c.width = 34))
  const contenido = await libro.xlsx.writeBuffer()
  descargar(contenido as ArrayBuffer, `Plantilla de ${tipo === 'oferta' ? 'oferta económica' : 'vehículos'} ${contrato?.numero ?? ''}.xlsx`)
}

// Lee la hoja de la plantilla; si no tiene la hoja o las columnas, devuelve el motivo.
export async function leerArchivo(tipo: TipoCargue, archivo: File): Promise<{ filas: Fila[] } | { error: string }> {
  const { Workbook } = await import('exceljs')
  const libro = new Workbook()
  try {
    await libro.xlsx.load(await archivo.arrayBuffer())
  } catch {
    return { error: 'No se pudo leer el archivo. Use la plantilla en Excel (.xlsx).' }
  }
  const hoja = libro.getWorksheet(HOJA[tipo])
  if (!hoja) return { error: `El archivo no tiene la hoja "${HOJA[tipo]}" de la plantilla` }
  const titulos = (hoja.getRow(1).values as unknown[]).slice(1).map((v) => String(v ?? '').trim())
  const faltan = COLUMNAS[tipo].filter((c) => !titulos.includes(c))
  if (faltan.length > 0) return { error: `Faltan las columnas de la plantilla: ${faltan.join(', ')}` }
  const filas: Fila[] = []
  hoja.eachRow((fila, numero) => {
    if (numero === 1) return
    const valores: Record<string, Celda> = {}
    let conDatos = false
    titulos.forEach((titulo, i) => {
      const celda = fila.getCell(i + 1).value as unknown
      const valor = celda && typeof celda === 'object' && 'result' in (celda as object) ? (celda as { result: Celda }).result : celda && typeof celda === 'object' && 'text' in (celda as object) ? (celda as { text: string }).text : (celda as Celda)
      if (valor !== null && valor !== undefined && String(valor).trim() !== '') conDatos = true
      valores[titulo] = valor ?? undefined
    })
    if (conDatos) filas.push({ numero, valores })
  })
  if (filas.length === 0) return { error: 'La hoja no tiene filas con datos' }
  return { filas }
}

export async function descargarErrores(errores: Hallazgo[], nombre: string) {
  const { Workbook } = await import('exceljs')
  const libro = new Workbook()
  const hoja = libro.addWorksheet('Errores')
  encabezado(hoja, ['Fila', 'Columna', 'Motivo'])
  for (const e of errores) hoja.addRow([e.fila, e.columna, e.motivo])
  hoja.getColumn(3).width = 70
  const contenido = await libro.xlsx.writeBuffer()
  descargar(contenido as ArrayBuffer, nombre)
}
