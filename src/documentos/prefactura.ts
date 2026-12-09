import type { Workbook, Worksheet } from 'exceljs'
import { ordenesDelCorte } from '../datos/facturacion'
import { lineasAprobadas, totalesDe } from '../datos/procesos'
import type { Corte, Datos, LineaOrden, PlantillaPrefactura, Proceso } from '../datos/tipos'
import { fecha } from '../utiles/formato'

// Prefactura de un corte: un archivo por cada plantilla de la entidad o, si la plantilla es por orden de trabajo, uno por cada orden.
// Cada plantilla define el tipo de fila, el orden, el subtotal y los ítems incluidos.

const AZUL = 'FF065682'
const GRIS = 'FFE6EAEE'
const BORDE = { style: 'thin' as const, color: { argb: 'FF9AA5B1' } }
const FORMATO_MONEDA = '"$" #,##0'

interface LineaCobrable {
  proceso: Proceso
  linea: LineaOrden
  maestra?: string
}

export interface ArchivoPlanificado {
  nombre: string
  plantilla: PlantillaPrefactura
  // Cada elemento es una orden con las líneas que esta plantilla le incluye.
  ordenes: { proceso: Proceso; lineas: LineaOrden[] }[]
}

export interface PlanPrefactura {
  archivos: ArchivoPlanificado[]
  // Trabajos y repuestos cobrables que ninguna plantilla incluye.
  sinIncluir: { proceso: Proceso; linea: LineaOrden }[]
}

// Solo entran los trabajos y repuestos cobrables: aprobados y, si no están en la oferta, con sus cotizaciones de soporte.
function cobrables(datos: Datos, proceso: Proceso): LineaCobrable[] {
  return lineasAprobadas(proceso)
    .filter((l) => !l.noContemplado || l.noContemplado.cotizaciones.length > 0)
    .map((linea) => ({ proceso, linea, maestra: datos.oferta.find((o) => o.id === linea.itemId)?.maestra }))
}

function incluye(plantilla: PlantillaPrefactura, maestra?: string): boolean {
  const { modo, maestras } = plantilla.items
  if (modo === 'todos') return true
  const esta = maestra !== undefined && maestras.includes(maestra)
  return modo === 'solo' ? esta : !esta
}

const limpiarNombre = (texto: string) => texto.replace(/[\\/:*?"<>|]/g, ' ').replace(/\s+/g, ' ').trim()

export function planPrefactura(datos: Datos, corte: Corte): PlanPrefactura {
  const contrato = datos.contratos.find((c) => c.id === corte.contratoId)
  const plantillas = datos.plantillasPrefactura.filter((p) => p.entidadId === contrato?.entidadId && p.activa)
  const ordenes = ordenesDelCorte(datos, corte)
  const todas = ordenes.flatMap((p) => cobrables(datos, p))
  const archivos: ArchivoPlanificado[] = []
  const incluidas = new Set<string>()

  for (const plantilla of plantillas) {
    const porOrden = ordenes
      .map((proceso) => ({ proceso, lineas: todas.filter((c) => c.proceso.id === proceso.id && incluye(plantilla, c.maestra)).map((c) => c.linea) }))
      .filter((o) => o.lineas.length > 0)
    for (const o of porOrden) for (const l of o.lineas) incluidas.add(l.id)
    if (porOrden.length === 0) continue
    if (plantilla.unArchivoPor === 'corte') {
      archivos.push({ nombre: `Prefactura corte ${corte.numero} ${plantilla.nombre}.xlsx`, plantilla, ordenes: porOrden })
    } else {
      for (const o of porOrden) {
        archivos.push({ nombre: `Prefactura corte ${corte.numero} orden ${o.proceso.ot?.numero} ${o.proceso.ingreso.vehiculo.placa}.xlsx`, plantilla, ordenes: [o] })
      }
    }
  }
  return {
    archivos: archivos.map((a) => ({ ...a, nombre: limpiarNombre(a.nombre) })),
    sinIncluir: todas.filter((c) => !incluidas.has(c.linea.id)).map(({ proceso, linea }) => ({ proceso, linea })),
  }
}

interface FilaPrefactura {
  grupo: string
  valores: (string | number)[]
  subtotal: number
  iva: number
  total: number
}

const TIPO_MANTENIMIENTO = { preventivo: 'Preventivo', correctivo: 'Correctivo' } as const

function claveGrupo(datos: Datos, proceso: Proceso, subtotalPor: PlantillaPrefactura['subtotalPor']): string {
  if (subtotalPor === 'dependencia') return datos.dependencias.find((d) => d.id === proceso.ot?.dependenciaId)?.nombre ?? ''
  if (subtotalPor === 'placa') return proceso.ingreso.vehiculo.placa
  if (subtotalPor === 'tipo') return proceso.ot?.tipoMantenimiento ? TIPO_MANTENIMIENTO[proceso.ot.tipoMantenimiento] : ''
  return ''
}

function claveOrden(datos: Datos, proceso: Proceso, ordenarPor: PlantillaPrefactura['ordenarPor']): string | number {
  if (ordenarPor === 'placa') return proceso.ingreso.vehiculo.placa
  if (ordenarPor === 'dependencia') return datos.dependencias.find((d) => d.id === proceso.ot?.dependenciaId)?.nombre ?? ''
  return proceso.ot?.numero ?? 0
}

function columnasDe(unaFilaPor: PlantillaPrefactura['unaFilaPor']): { titulo: string; ancho: number; moneda?: boolean }[] {
  if (unaFilaPor === 'orden') {
    return [
      { titulo: 'Orden de trabajo', ancho: 16 },
      { titulo: 'Placa', ancho: 12 },
      { titulo: 'Dependencia', ancho: 30 },
      { titulo: 'Tipo de mantenimiento', ancho: 22 },
      { titulo: 'Mano de obra', ancho: 16, moneda: true },
      { titulo: 'Repuestos', ancho: 16, moneda: true },
      { titulo: 'Subtotal', ancho: 16, moneda: true },
      { titulo: 'IVA', ancho: 16, moneda: true },
      { titulo: 'Total', ancho: 16, moneda: true },
    ]
  }
  if (unaFilaPor === 'item') {
    return [
      { titulo: 'Código', ancho: 12 },
      { titulo: 'Descripción', ancho: 48 },
      { titulo: 'Unidad', ancho: 10 },
      { titulo: 'Cantidad', ancho: 12 },
      { titulo: 'Valor unitario', ancho: 16, moneda: true },
      { titulo: 'Subtotal', ancho: 16, moneda: true },
      { titulo: 'IVA', ancho: 16, moneda: true },
      { titulo: 'Total', ancho: 16, moneda: true },
    ]
  }
  return [
    { titulo: 'Orden de trabajo', ancho: 16 },
    { titulo: 'Placa', ancho: 12 },
    { titulo: 'Dependencia', ancho: 30 },
    { titulo: 'Código', ancho: 12 },
    { titulo: 'Descripción', ancho: 48 },
    { titulo: 'Unidad', ancho: 10 },
    { titulo: 'Cantidad', ancho: 12 },
    { titulo: 'Valor unitario', ancho: 16, moneda: true },
    { titulo: 'IVA (%)', ancho: 10 },
    { titulo: 'Subtotal', ancho: 16, moneda: true },
    { titulo: 'Total', ancho: 16, moneda: true },
  ]
}

function filasDe(datos: Datos, archivo: ArchivoPlanificado): FilaPrefactura[] {
  const { plantilla } = archivo
  const dependencia = (p: Proceso) => datos.dependencias.find((d) => d.id === p.ot?.dependenciaId)?.nombre ?? ''
  const ordenes = [...archivo.ordenes].sort((a, b) => {
    const grupo = claveGrupo(datos, a.proceso, plantilla.subtotalPor).localeCompare(claveGrupo(datos, b.proceso, plantilla.subtotalPor), 'es')
    if (grupo !== 0) return grupo
    const x = claveOrden(datos, a.proceso, plantilla.ordenarPor)
    const y = claveOrden(datos, b.proceso, plantilla.ordenarPor)
    return typeof x === 'number' && typeof y === 'number' ? x - y : String(x).localeCompare(String(y), 'es')
  })

  if (plantilla.unaFilaPor === 'item') {
    const sumados = new Map<string, { codigo: string; descripcion: string; unidad: string; cantidad: number; valor: number; iva: number; subtotal: number; ivaValor: number }>()
    for (const { lineas } of ordenes) {
      for (const l of lineas) {
        const t = totalesDe([l], true)
        const cantidad = l.cantidadAprobada ?? l.cantidad
        const valor = l.valorAprobado ?? l.valorUnitario
        const clave = `${l.codigo ?? l.descripcion}|${l.tipo}|${valor}`
        const actual = sumados.get(clave) ?? { codigo: l.codigo ?? '', descripcion: l.descripcion, unidad: l.unidad, cantidad: 0, valor, iva: l.iva, subtotal: 0, ivaValor: 0 }
        sumados.set(clave, { ...actual, cantidad: actual.cantidad + cantidad, subtotal: actual.subtotal + t.subtotal, ivaValor: actual.ivaValor + t.iva })
      }
    }
    return [...sumados.values()]
      .sort((a, b) => a.codigo.localeCompare(b.codigo, 'es', { numeric: true }))
      .map((s) => ({ grupo: '', valores: [s.codigo, s.descripcion, s.unidad, s.cantidad, s.valor, s.subtotal, s.ivaValor, s.subtotal + s.ivaValor], subtotal: s.subtotal, iva: s.ivaValor, total: s.subtotal + s.ivaValor }))
  }

  if (plantilla.unaFilaPor === 'orden') {
    return ordenes.map(({ proceso, lineas }) => {
      const manoObra = totalesDe(lineas.filter((l) => l.tipo === 'mano_obra'), true).subtotal
      const repuestos = totalesDe(lineas.filter((l) => l.tipo === 'repuesto'), true).subtotal
      const t = totalesDe(lineas, true)
      return {
        grupo: claveGrupo(datos, proceso, plantilla.subtotalPor),
        valores: [proceso.ot?.numero ?? '', proceso.ingreso.vehiculo.placa, dependencia(proceso), proceso.ot?.tipoMantenimiento ? TIPO_MANTENIMIENTO[proceso.ot.tipoMantenimiento] : '', manoObra, repuestos, t.subtotal, t.iva, t.total],
        subtotal: t.subtotal,
        iva: t.iva,
        total: t.total,
      }
    })
  }

  return ordenes.flatMap(({ proceso, lineas }) =>
    lineas.map((l) => {
      const t = totalesDe([l], true)
      return {
        grupo: claveGrupo(datos, proceso, plantilla.subtotalPor),
        valores: [proceso.ot?.numero ?? '', proceso.ingreso.vehiculo.placa, dependencia(proceso), l.codigo ?? '', l.descripcion, l.unidad, l.cantidadAprobada ?? l.cantidad, l.valorAprobado ?? l.valorUnitario, l.iva, t.subtotal, t.total],
        subtotal: t.subtotal,
        iva: t.iva,
        total: t.total,
      }
    }),
  )
}

function pintarHoja(hoja: Worksheet, datos: Datos, corte: Corte, archivo: ArchivoPlanificado) {
  const contrato = datos.contratos.find((c) => c.id === corte.contratoId)
  const entidad = datos.entidades.find((e) => e.id === contrato?.entidadId)
  const columnas = columnasDe(archivo.plantilla.unaFilaPor)
  hoja.columns = columnas.map((c) => ({ width: c.ancho }))
  const datosEncabezado: [string, string][] = [
    ['Entidad', entidad?.nombre ?? ''],
    ['Contrato', contrato?.numero ?? ''],
    ['Corte', String(corte.numero)],
    ['Fecha de creación del corte', fecha(corte.creadoEn)],
  ]
  hoja.getCell('A1').value = 'Prefactura'
  hoja.getCell('A1').font = { bold: true, size: 14, color: { argb: AZUL } }
  datosEncabezado.forEach(([rotulo, valor], i) => {
    hoja.getCell(i + 2, 1).value = rotulo
    hoja.getCell(i + 2, 1).font = { bold: true }
    hoja.getCell(i + 2, 2).value = valor
  })

  const filaEncabezado = datosEncabezado.length + 3
  columnas.forEach((c, i) => {
    const celda = hoja.getCell(filaEncabezado, i + 1)
    celda.value = c.titulo
    celda.font = { bold: true, color: { argb: 'FFFFFFFF' } }
    celda.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: AZUL } }
    celda.alignment = { vertical: 'middle', horizontal: c.moneda ? 'right' : 'left', wrapText: true }
    celda.border = { top: BORDE, left: BORDE, bottom: BORDE, right: BORDE }
  })

  const columnaSubtotal = columnas.findIndex((c) => c.titulo === 'Subtotal')
  const columnaIva = columnas.findIndex((c) => c.titulo === 'IVA')
  const columnaTotal = columnas.findIndex((c) => c.titulo === 'Total')
  const escribir = (numeroFila: number, valores: (string | number)[], negrita = false, fondo = false) => {
    valores.forEach((valor, i) => {
      const celda = hoja.getCell(numeroFila, i + 1)
      celda.value = valor
      celda.font = { bold: negrita }
      celda.border = { top: BORDE, left: BORDE, bottom: BORDE, right: BORDE }
      if (fondo) celda.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: GRIS } }
      if (columnas[i]?.moneda) celda.numFmt = FORMATO_MONEDA
    })
  }
  const filaTotales = (rotulo: string, suma: { subtotal: number; iva: number; total: number }, fila: number, fondo: boolean) => {
    const valores: (string | number)[] = columnas.map(() => '')
    valores[0] = rotulo
    if (columnaSubtotal >= 0) valores[columnaSubtotal] = suma.subtotal
    if (columnaIva >= 0) valores[columnaIva] = suma.iva
    if (columnaTotal >= 0) valores[columnaTotal] = suma.total
    escribir(fila, valores, true, fondo)
  }

  let fila = filaEncabezado + 1
  const filas = filasDe(datos, archivo)
  const general = { subtotal: 0, iva: 0, total: 0 }
  let grupoActual: string | null = null
  let sumaGrupo = { subtotal: 0, iva: 0, total: 0 }
  const cerrarGrupo = () => {
    if (grupoActual !== null && archivo.plantilla.subtotalPor !== 'ninguno' && archivo.plantilla.unaFilaPor !== 'item') {
      filaTotales(`Subtotal ${grupoActual}`, sumaGrupo, fila, true)
      fila += 1
    }
  }
  for (const f of filas) {
    if (f.grupo !== grupoActual) {
      cerrarGrupo()
      grupoActual = f.grupo
      sumaGrupo = { subtotal: 0, iva: 0, total: 0 }
    }
    escribir(fila, f.valores)
    fila += 1
    sumaGrupo = { subtotal: sumaGrupo.subtotal + f.subtotal, iva: sumaGrupo.iva + f.iva, total: sumaGrupo.total + f.total }
    general.subtotal += f.subtotal
    general.iva += f.iva
    general.total += f.total
  }
  cerrarGrupo()
  filaTotales('Total del corte', general, fila, false)
  hoja.views = [{ state: 'frozen', ySplit: filaEncabezado }]
}

async function construirLibro(datos: Datos, corte: Corte, archivo: ArchivoPlanificado): Promise<ArrayBuffer> {
  const { Workbook } = await import('exceljs')
  const libro: Workbook = new Workbook()
  libro.creator = 'Revolución Motors S.A.S.'
  const hoja = libro.addWorksheet('Prefactura', { pageSetup: { paperSize: 9, orientation: 'landscape', fitToPage: true, fitToWidth: 1, fitToHeight: 0 } })
  pintarHoja(hoja, datos, corte, archivo)
  return (await libro.xlsx.writeBuffer()) as ArrayBuffer
}

function descargarBlob(blob: Blob, nombre: string) {
  const url = URL.createObjectURL(blob)
  const enlace = document.createElement('a')
  enlace.href = url
  enlace.download = nombre
  document.body.appendChild(enlace)
  enlace.click()
  enlace.remove()
  window.setTimeout(() => URL.revokeObjectURL(url), 2000)
}

const TIPO_XLSX = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'

// Un solo archivo se descarga tal cual; si son varios, se descargan juntos en un .zip.
export async function descargarPrefactura(datos: Datos, corte: Corte): Promise<void> {
  const plan = planPrefactura(datos, corte)
  if (plan.archivos.length === 0) throw new Error('El corte no tiene trabajos ni repuestos para la prefactura')
  const libros = await Promise.all(plan.archivos.map(async (a) => ({ nombre: a.nombre, contenido: await construirLibro(datos, corte, a) })))
  if (libros.length === 1) {
    descargarBlob(new Blob([libros[0].contenido], { type: TIPO_XLSX }), libros[0].nombre)
    return
  }
  const { default: JSZip } = await import('jszip')
  const zip = new JSZip()
  const usados = new Set<string>()
  for (const l of libros) {
    let nombre = l.nombre
    for (let n = 2; usados.has(nombre); n += 1) nombre = l.nombre.replace(/\.xlsx$/, ` ${n}.xlsx`)
    usados.add(nombre)
    zip.file(nombre, l.contenido)
  }
  const contrato = datos.contratos.find((c) => c.id === corte.contratoId)
  const entidad = datos.entidades.find((e) => e.id === contrato?.entidadId)
  descargarBlob(await zip.generateAsync({ type: 'blob' }), limpiarNombre(`Prefactura corte ${corte.numero} ${entidad?.nombreCorto ?? ''}.zip`))
}
