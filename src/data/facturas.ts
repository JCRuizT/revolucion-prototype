import { nuevoId, type Contexto } from './acciones'
import { capasContrato } from './saldos'
import type { Datos, Factura } from './types'

// PRF-05 y FIN-07: facturas reales de cada contrato y sus pagos. Son aparte de la prefactura del corte:
// registrarlas no cambia el saldo del contrato.

export type EstadoFactura = 'por_pagar' | 'parcial' | 'pagada'

export const TEXTO_ESTADO_FACTURA: Record<EstadoFactura, string> = {
  por_pagar: 'Por pagar',
  parcial: 'Pago parcial',
  pagada: 'Pagada',
}

export const pagadoDe = (factura: Factura) => factura.pagos.reduce((suma, p) => suma + p.valor, 0)
export const porCobrarDe = (factura: Factura) => Math.max(0, factura.valor - pagadoDe(factura))

export function estadoDe(factura: Factura): EstadoFactura {
  if (porCobrarDe(factura) === 0) return 'pagada'
  return pagadoDe(factura) > 0 ? 'parcial' : 'por_pagar'
}

// La más reciente primero.
export function facturasDelContrato(datos: Datos, contratoId: string): Factura[] {
  return datos.facturas
    .filter((f) => f.contratoId === contratoId)
    .sort((a, b) => b.fecha.localeCompare(a.fecha) || b.registradaEn.localeCompare(a.registradaEn))
}

export const facturadoDelContrato = (datos: Datos, contratoId: string) => facturasDelContrato(datos, contratoId).reduce((suma, f) => suma + f.valor, 0)

export function resumenFacturacion(datos: Datos, contratoId: string) {
  const facturas = facturasDelContrato(datos, contratoId)
  const facturado = facturas.reduce((suma, f) => suma + f.valor, 0)
  const pagado = facturas.reduce((suma, f) => suma + pagadoDe(f), 0)
  const porCobrar = facturas.reduce((suma, f) => suma + porCobrarDe(f), 0)
  return { prefacturado: capasContrato(datos, contratoId).ejecutado, facturado, pagado, porCobrar }
}

// El número no se repite, sin distinguir mayúsculas ni espacios.
const clave = (numero: string) => numero.replace(/\s+/g, '').toLowerCase()
export const facturaConNumero = (datos: Datos, numero: string) => datos.facturas.find((f) => clave(f.numero) === clave(numero))

export interface DatosFactura {
  contratoId: string
  numero: string
  valor: number
  fecha: string
}

export function registrarFactura(datos: Datos, ctx: Contexto, valores: DatosFactura): Datos {
  const numero = valores.numero.trim()
  if (!datos.contratos.some((c) => c.id === valores.contratoId) || !numero || valores.valor <= 0 || !valores.fecha || facturaConNumero(datos, numero)) return datos
  const factura: Factura = { ...valores, numero, id: nuevoId('fac'), registradaEn: ctx.ahora, usuarioId: ctx.usuarioId, pagos: [] }
  return { ...datos, facturas: [...datos.facturas, factura] }
}

export interface CorreccionFactura extends DatosFactura {
  pagos: { id: string; valor: number }[]
}

// Corrige un error de digitación en la factura o en sus pagos. Los pagos siguen sin superar el valor de la factura.
export function corregirFactura(datos: Datos, facturaId: string, valores: CorreccionFactura): Datos {
  const factura = datos.facturas.find((f) => f.id === facturaId)
  const numero = valores.numero.trim()
  if (!factura || !datos.contratos.some((c) => c.id === valores.contratoId) || !numero || valores.valor <= 0 || !valores.fecha) return datos
  const repetida = facturaConNumero(datos, numero)
  if (repetida && repetida.id !== facturaId) return datos
  const pagos = factura.pagos.map((p) => ({ ...p, valor: valores.pagos.find((x) => x.id === p.id)?.valor ?? p.valor }))
  if (pagos.some((p) => p.valor <= 0) || pagos.reduce((suma, p) => suma + p.valor, 0) > valores.valor) return datos
  const corregida: Factura = { ...factura, contratoId: valores.contratoId, numero, valor: valores.valor, fecha: valores.fecha, pagos }
  return { ...datos, facturas: datos.facturas.map((f) => (f.id === facturaId ? corregida : f)) }
}

// El pago no puede superar lo que falta por cobrar de la factura.
export function registrarPagoFactura(datos: Datos, ctx: Contexto, facturaId: string, valor: number): Datos {
  const factura = datos.facturas.find((f) => f.id === facturaId)
  if (!factura || valor <= 0 || valor > porCobrarDe(factura)) return datos
  const pago = { id: nuevoId('pago'), valor, fecha: ctx.ahora, usuarioId: ctx.usuarioId }
  return { ...datos, facturas: datos.facturas.map((f) => (f.id === facturaId ? { ...f, pagos: [...f.pagos, pago] } : f)) }
}
