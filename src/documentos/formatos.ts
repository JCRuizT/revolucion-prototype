import { lineasAprobadas, vehiculoDe } from '../datos/procesos'
import { etiquetaOrden, totalLinea, totalOrden } from '../datos/compras'
import type { Datos, Firma, OrdenCompra, Proceso, RegistroInventario } from '../datos/tipos'
import { fecha, fechaHora, hora, horasDeUso, kilometraje, moneda, nombreCompleto } from '../utiles/formato'
import { Pdf, type FirmaPdf } from './pdf'

// REC-01: formatos de ingreso y de salida. Sin plantilla de la entidad se usa el formato general del taller,
// que reproduce el formato impreso actual del taller.
export const TALLER = {
  nombre: 'Revolución Motors S.A.S.',
  direccion: 'Calle 9 No. 63A-05, Cali',
  telefono: '318 727 1483',
}

const VALOR_INVENTARIO = { si: 'Sí', no: 'No', na: 'No aplica' }

function datosComunes(datos: Datos, proceso: Proceso) {
  const vehiculo = vehiculoDe(datos, proceso)
  const v = proceso.ingreso.vehiculo
  const entidad = datos.entidades.find((e) => e.id === proceso.entidadId)
  const contrato = proceso.ot ? datos.contratos.find((c) => c.id === proceso.ot?.contratoId) : undefined
  const uso = (valor?: number) => (valor === undefined ? '' : vehiculo?.horometro ? horasDeUso(valor) : kilometraje(valor))
  return { vehiculo, v, entidad, contrato, uso }
}

const textoFirma = (f: Firma) => (f.documento ? `${f.nombre}, C.C. ${f.documento}` : f.nombre)
const firmaPdf = (titulo: string, f: Firma): FirmaPdf => ({ titulo, imagen: f.imagen, texto: textoFirma(f) })

function inventarioPdf(pdf: Pdf, registros: RegistroInventario[], datos: Datos, ingreso?: RegistroInventario[]) {
  pdf.titulo('Inventario')
  const encabezados = ingreso ? ['Elemento', 'Ingreso', 'Salida', 'Observación'] : ['Elemento', 'Estado', 'Observación']
  const rangos = ingreso ? [[1, 3], [4, 4], [5, 5], [6, 8]] : [[1, 3], [4, 5], [6, 8]]
  pdf.fila(encabezados.map((valor, i) => ({ desde: rangos[i][0], hasta: rangos[i][1], valor: valor.toUpperCase(), negrita: true, fondo: true, tamano: 8 })))
  for (const r of registros) {
    const nombre = datos.inventario.find((e) => e.id === r.elementoId)?.nombre ?? ''
    const valores = ingreso
      ? [nombre, VALOR_INVENTARIO[ingreso.find((x) => x.elementoId === r.elementoId)?.valor ?? 'na'], VALOR_INVENTARIO[r.valor], r.observacion ?? '']
      : [nombre, VALOR_INVENTARIO[r.valor], r.observacion ?? '']
    pdf.fila(valores.map((valor, i) => ({ desde: rangos[i][0], hasta: rangos[i][1], valor })))
  }
}

// Formato de ingreso (REC-01 y REC-08): datos del ingreso, inventario y firmas. Se descarga en PDF.
export async function descargarFormatoIngreso(datos: Datos, proceso: Proceso) {
  const { vehiculo, v, entidad, contrato, uso } = datosComunes(datos, proceso)
  const ingreso = proceso.ingreso
  const asesor = datos.usuarios.find((u) => u.id === ingreso.asesorId)
  const titulo = 'Formato de recepción de vehículo'
  const pdf = await Pdf.crear(titulo, TALLER)
  await pdf.encabezado(titulo, '', [
    ['Fecha de ingreso', fecha(ingreso.fecha)],
    ['Hora', hora(ingreso.fecha)],
    ['Nombre del propietario', entidad?.nombre ?? ''],
    ['C.C./NIT', entidad?.nit ?? ''],
    ['Contrato No.', contrato?.numero ?? ''],
    ['Orden de trabajo', proceso.ot ? String(proceso.ot.numero) : ''],
    ['Placa', v.placa],
    ['Sigla', v.sigla ?? ''],
    ['Marca', `${v.marca} ${v.linea}`.trim()],
    ['Modelo', String(v.modelo)],
    ['Clase', v.clase],
    ['Color', v.color],
    [ingreso.noEnciende ? 'Kilometraje' : vehiculo?.horometro ? 'Horas de uso' : 'Kilometraje', ingreso.noEnciende ? `No enciende: ${ingreso.observacionNoEnciende ?? ''}` : uso(ingreso.kilometraje)],
    ['Orden de servicio', ingreso.ordenServicio.length > 0 ? 'Adjunta' : 'Sin orden de servicio'],
  ])
  pdf.titulo('Descripción de la falla')
  pdf.texto(ingreso.falla)
  pdf.titulo('Observaciones')
  pdf.texto(ingreso.observacionesConductor ?? '')
  if (ingreso.inventario) inventarioPdf(pdf, ingreso.inventario, datos)
  pdf.titulo('Registro fotográfico')
  pdf.texto(`${ingreso.fotos.filter((f) => f.tipo.startsWith('image/')).length} fotografías y ${ingreso.fotos.filter((f) => f.tipo.startsWith('video/')).length} videos registrados en el sistema`, 1)
  await pdf.firmas(firmaPdf('Quien entrega el vehículo (conductor)', ingreso.firmaConductor), firmaPdf(`Quien recibe${asesor ? ` (${nombreCompleto(asesor)})` : ''}`, ingreso.firmaAsesor))
  pdf.nota('El taller y sus empleados no se responsabilizan por objetos dentro del vehículo que no hayan sido inventariados y entregados al recepcionista.')
  pdf.guardar(`Ingreso ${v.placa}.pdf`)
}

// Formato de salida (SAL-01 a SAL-03): trabajos realizados, kilometraje de salida, inventario comparado y firmas. Se descarga en PDF.
export async function descargarFormatoSalida(datos: Datos, proceso: Proceso) {
  const salida = proceso.salida
  if (!salida) return
  const { v, entidad, contrato, uso } = datosComunes(datos, proceso)
  const titulo = 'Formato de entrega de vehículo'
  const pdf = await Pdf.crear(titulo, TALLER)
  await pdf.encabezado(titulo, '', [
    ['Fecha de salida', fecha(salida.fecha)],
    ['Hora', hora(salida.fecha)],
    ['Nombre del propietario', entidad?.nombre ?? ''],
    ['C.C./NIT', entidad?.nit ?? ''],
    ['Contrato No.', contrato?.numero ?? ''],
    ['Orden de trabajo', proceso.ot ? String(proceso.ot.numero) : ''],
    ['Placa', v.placa],
    ['Sigla', v.sigla ?? ''],
    ['Marca', `${v.marca} ${v.linea}`.trim()],
    ['Modelo', String(v.modelo)],
    ['Kilometraje de ingreso', uso(proceso.ingreso.kilometraje)],
    ['Kilometraje de salida', salida.kilometraje !== undefined ? uso(salida.kilometraje) : `No obligatorio: ${proceso.kmSalidaNoObligatorio ?? ''}`],
  ])
  pdf.titulo('Trabajo realizado')
  const trabajos = lineasAprobadas(proceso)
  if (trabajos.length === 0) pdf.texto('Salida sin trabajos realizados', 1)
  trabajos.forEach((l, i) => {
    pdf.fila([{ desde: 1, hasta: 1, valor: i + 1, centro: true }, { desde: 2, hasta: 7, valor: l.descripcion }, { desde: 8, hasta: 8, valor: l.cantidadAprobada ?? l.cantidad, centro: true }])
  })
  pdf.titulo('Recomendaciones')
  pdf.texto(salida.recomendaciones ?? '')
  if (salida.inventario) inventarioPdf(pdf, salida.inventario, datos, proceso.ingreso.inventario ?? [])
  await pdf.firmas(firmaPdf('Quien entrega (taller)', salida.firmaAsesor), firmaPdf('Quien recibe (conductor)', salida.firmaConductor))
  pdf.guardar(`Salida ${v.placa}.pdf`)
}

// COM-09: orden de compra para descargar y enviar al proveedor. Lleva solo lo que el proveedor necesita: el número, la fecha,
// sus datos, la condición de pago y, por línea, la descripción, las observaciones del repuesto, la cantidad, el valor y el total.
// No lleva la placa ni los datos del vehículo, la entidad, el contrato, la orden de trabajo, lo que se cobra a la entidad ni el margen.
export async function descargarOrdenCompra(datos: Datos, orden: OrdenCompra) {
  const proveedor = datos.proveedores.find((p) => p.id === orden.proveedorId)
  const numero = etiquetaOrden(orden)
  const persona = (id: string, momento?: string) => {
    const u = datos.usuarios.find((x) => x.id === id)
    return u ? `${nombreCompleto(u)}${momento ? `, ${fechaHora(momento)}` : ''}` : ''
  }
  const creacion = orden.historial[0]?.fecha ?? orden.fecha
  const pdf = await Pdf.crear('Orden de compra', TALLER)
  await pdf.encabezado('Orden de compra', numero, [['Fecha', fecha(orden.fecha)]])
  pdf.titulo('Datos del proveedor')
  pdf.pares([
    ['Razón social', proveedor?.nombre ?? ''],
    ['NIT o cédula', proveedor?.nit ?? ''],
    ['Dirección', proveedor?.direccion ?? ''],
    ['Teléfono', proveedor?.telefono ?? ''],
    ['Condición de pago', orden.condicionPago === 'Crédito' && orden.diasCredito ? `Crédito, ${orden.diasCredito} días` : (orden.condicionPago ?? '')],
  ])
  pdf.titulo('Detalle')
  pdf.fila(
    (
      [
        ['Descripción', 1, 2],
        ['Observaciones del repuesto', 3, 5],
        ['Cant.', 6, 6],
        ['Valor unit.', 7, 7],
        ['Total', 8, 8],
      ] as [string, number, number][]
    ).map(([valor, desde, hasta]) => ({ desde, hasta, valor, negrita: true, fondo: true, centro: true })),
  )
  for (const l of orden.lineas) {
    pdf.fila([
      { desde: 1, hasta: 2, valor: l.descripcion },
      { desde: 3, hasta: 5, valor: l.observaciones ?? '' },
      { desde: 6, hasta: 6, valor: l.cantidad, centro: true },
      { desde: 7, hasta: 7, valor: moneda(l.valor) },
      { desde: 8, hasta: 8, valor: moneda(totalLinea(l)) },
    ])
  }
  pdf.pares([['Total de la orden', moneda(totalOrden(orden))]])
  pdf.titulo('Firmas')
  pdf.pares([
    ['Solicitado por', persona(orden.solicitadoPor, creacion)],
    ['Autorizado por', orden.aprobada ? persona(orden.aprobada.usuarioId, orden.aprobada.fecha) : 'Pendiente'],
  ])
  pdf.guardar(`Orden de compra ${numero}.pdf`)
}

// COM-04 punto 12: aviso de anulación para el proveedor. Lleva el número y la fecha de la orden y dice que quedó sin efecto, sin el motivo.
export async function descargarAvisoAnulacion(datos: Datos, orden: OrdenCompra) {
  const proveedor = datos.proveedores.find((p) => p.id === orden.proveedorId)
  const numero = etiquetaOrden(orden)
  const pdf = await Pdf.crear('Aviso de anulación', TALLER)
  await pdf.encabezado('Aviso de anulación', numero, [['Fecha de la orden', fecha(orden.fecha)]])
  pdf.titulo('Datos del proveedor')
  pdf.pares([
    ['Razón social', proveedor?.nombre ?? ''],
    ['NIT o cédula', proveedor?.nit ?? ''],
  ])
  pdf.texto(`La orden de compra ${numero} del ${fecha(orden.fecha)} quedó sin efecto.`)
  pdf.guardar(`Aviso de anulación ${numero}.pdf`)
}
