import { describe, expect, it } from 'vitest'
import {
  alertasDeOrden,
  anularOrden,
  aprobarOrden,
  aprobarOrdenesDeProceso,
  cotizacionEditable,
  cuadroDe,
  devolverACotizar,
  devolverOrden,
  elegirOferta,
  enviarAAprobacion,
  estadoPagoDe,
  etapaSolicitud,
  filasDeCompra,
  finalizarCotizacion,
  guardarCotizacionProveedor,
  ofertaElegida,
  pagadoDe,
  pendienteDeOrden,
  quitarCotizacionProveedor,
  registrarLlegada,
  registrarPago,
  saldoDe,
  totalOrden,
} from '../src/datos/compras'
import { crearDatosDeDemostracion } from '../src/datos/demo'
import type { Archivo, Datos, OrdenCompra } from '../src/datos/tipos'

const ahora = new Date(2026, 10, 14, 10, 0)
const jefe = { usuarioId: 'hernan', ahora: ahora.toISOString() }
const almacenista = { usuarioId: 'rosa', ahora: ahora.toISOString() }
const coordinacion = { usuarioId: 'valentina', ahora: ahora.toISOString() }
const soporte = [{ id: 'a1', nombre: 'recibo.pdf', tipo: 'application/pdf', tamano: 1000 }] as unknown as Archivo[]

const orden = (datos: Datos, id: string) => datos.ordenesCompra.find((o) => o.id === id)!

describe('aprobación de la orden de compra', () => {
  const base = crearDatosDeDemostracion(ahora)
  const enAprobacion = base.ordenesCompra.find((o) => o.estado === 'en_aprobacion')!

  it('el borrador y la orden en aprobación no tienen número', () => {
    expect(base.ordenesCompra.filter((o) => ['borrador', 'en_aprobacion'].includes(o.estado)).every((o) => o.numero === undefined)).toBe(true)
    expect(base.ordenesCompra.filter((o) => ['aprobada', 'recibida'].includes(o.estado)).every((o) => o.numero !== undefined)).toBe(true)
  })

  it('al aprobar se asigna el número siguiente, se firma y sale el correo al proveedor', () => {
    const mayor = Math.max(...base.ordenesCompra.map((o) => o.numero ?? 0))
    const nueva = orden(aprobarOrden(base, jefe, enAprobacion.id), enAprobacion.id)
    expect(nueva.estado).toBe('aprobada')
    expect(nueva.numero).toBe(mayor + 1)
    expect(nueva.aprobada?.usuarioId).toBe('hernan')
    const correos = base.proveedores.find((p) => p.id === nueva.proveedorId)?.correos ?? []
    expect(nueva.envios.at(-1)?.resultado).toBe(correos.length > 0 ? 'enviada' : 'sin_correo')
    expect(nueva.envios.at(-1)?.destinatarios).toEqual(correos)
  })

  it('quien creó la orden no la aprueba', () => {
    const sin = aprobarOrden(base, { ...jefe, usuarioId: enAprobacion.solicitadoPor }, enAprobacion.id)
    expect(orden(sin, enAprobacion.id).estado).toBe('en_aprobacion')
  })

  it('devolver pide motivo y regresa la orden a borrador', () => {
    expect(orden(devolverOrden(base, jefe, enAprobacion.id, ''), enAprobacion.id).estado).toBe('en_aprobacion')
    const nueva = orden(devolverOrden(base, jefe, enAprobacion.id, 'Falta el despacho'), enAprobacion.id)
    expect(nueva.estado).toBe('borrador')
    expect(nueva.devuelta?.motivo).toBe('Falta el despacho')
    expect(nueva.numero).toBeUndefined()
  })

  it('al aprobar una OT, la orden sin marcar sigue en aprobación', () => {
    const otra: OrdenCompra = { ...enAprobacion, id: 'oc-prueba-2' }
    const ambas = { ...base, ordenesCompra: [...base.ordenesCompra, otra] }
    const resultado = aprobarOrdenesDeProceso(ambas, jefe, enAprobacion.procesoId, [enAprobacion.id])
    expect(orden(resultado, enAprobacion.id).estado).toBe('aprobada')
    expect(orden(resultado, otra.id).estado).toBe('en_aprobacion')
  })

  it('un borrador solo se envía a aprobación con condición de pago', () => {
    const borrador: OrdenCompra = { ...enAprobacion, id: 'oc-borrador', estado: 'borrador', condicionPago: undefined }
    const datos = { ...base, ordenesCompra: [...base.ordenesCompra, borrador] }
    expect(orden(enviarAAprobacion(datos, almacenista, borrador.id), borrador.id).estado).toBe('borrador')
    const conCondicion = { ...datos, ordenesCompra: datos.ordenesCompra.map((o) => (o.id === borrador.id ? { ...o, condicionPago: 'Contra entrega' as const } : o)) }
    expect(orden(enviarAAprobacion(conCondicion, almacenista, borrador.id), borrador.id).estado).toBe('en_aprobacion')
  })

  it('cada orden dice cuál es su siguiente acción', () => {
    expect(pendienteDeOrden(enAprobacion, true)).toBe('Aprobar o devolver')
    expect(pendienteDeOrden(enAprobacion, false)).toBe('Sin pendientes')
  })
})

describe('llegada y pagos', () => {
  const base = crearDatosDeDemostracion(ahora)
  const aprobada = base.ordenesCompra.find((o) => o.estado === 'aprobada' && o.lineas.every((l) => l.tipo === 'R') && o.lineas.some((l) => l.recibida < l.cantidad))!

  it('la llegada completa pasa la orden a recibida y guarda quién recibe', () => {
    const todo = orden(registrarLlegada(base, almacenista, aprobada.id, 'pedro', aprobada.lineas.map((x) => ({ id: x.id, cantidad: x.cantidad }))), aprobada.id)
    expect(todo.estado).toBe('recibida')
    expect(todo.llegadas.at(-1)?.recibeId).toBe('pedro')
  })

  it('una llegada parcial deja la orden aprobada', () => {
    const doble: OrdenCompra = { ...aprobada, id: 'oc-doble', lineas: [{ ...aprobada.lineas[0], id: 'l-d', cantidad: 3, recibida: 0 }] }
    const datos = { ...base, ordenesCompra: [...base.ordenesCompra, doble] }
    const parcial = orden(registrarLlegada(datos, almacenista, 'oc-doble', 'pedro', [{ id: 'l-d', cantidad: 2 }]), 'oc-doble')
    expect(parcial.estado).toBe('aprobada')
    expect(parcial.lineas[0].recibida).toBe(2)
  })

  it('un servicio sin soporte no se marca hecho', () => {
    const conServicio: OrdenCompra = { ...aprobada, id: 'oc-servicio', lineas: [{ ...aprobada.lineas[0], id: 'l-s', tipo: 'S', cantidad: 1, recibida: 0, servicioHecho: false, soporteServicio: undefined }] }
    const datos = { ...base, ordenesCompra: [...base.ordenesCompra, conServicio] }
    expect(orden(registrarLlegada(datos, almacenista, 'oc-servicio', 'pedro', [{ id: 'l-s', cantidad: 1, servicioHecho: true }]), 'oc-servicio').estado).toBe('aprobada')
    expect(orden(registrarLlegada(datos, almacenista, 'oc-servicio', 'pedro', [{ id: 'l-s', cantidad: 1, servicioHecho: true, soporteServicio: soporte }]), 'oc-servicio').estado).toBe('recibida')
  })

  it('el pago exige soporte y no supera el saldo', () => {
    const sinPagos: OrdenCompra = { ...aprobada, id: 'oc-sin-pagos', pagos: [] }
    const datos = { ...base, ordenesCompra: [...base.ordenesCompra, sinPagos] }
    const saldo = saldoDe(sinPagos)
    expect(saldo).toBeGreaterThan(0)
    expect(pagadoDe(orden(registrarPago(datos, almacenista, ahora.toISOString(), [], [{ ordenId: sinPagos.id, valor: saldo }]), sinPagos.id))).toBe(0)
    expect(pagadoDe(orden(registrarPago(datos, almacenista, ahora.toISOString(), soporte, [{ ordenId: sinPagos.id, valor: saldo + 1 }]), sinPagos.id))).toBe(0)
    const pagada = orden(registrarPago(datos, almacenista, ahora.toISOString(), soporte, [{ ordenId: sinPagos.id, valor: saldo }]), sinPagos.id)
    expect(saldoDe(pagada)).toBe(0)
    expect(estadoPagoDe(pagada, ahora.toISOString())).toBe('Pagada')
  })

  it('un pago puede cubrir varias órdenes del mismo proveedor, pero no de proveedores distintos', () => {
    const una: OrdenCompra = { ...aprobada, id: 'oc-una', pagos: [] }
    const misma: OrdenCompra = { ...aprobada, id: 'oc-misma', pagos: [] }
    const distinta: OrdenCompra = { ...aprobada, id: 'oc-distinta', pagos: [], proveedorId: base.proveedores.find((p) => p.id !== aprobada.proveedorId)!.id }
    const datos = { ...base, ordenesCompra: [...base.ordenesCompra, una, misma, distinta] }
    const junto = registrarPago(datos, almacenista, ahora.toISOString(), soporte, [{ ordenId: 'oc-una', valor: 1 }, { ordenId: 'oc-misma', valor: Math.floor(totalOrden(misma) / 2) }])
    expect(orden(junto, 'oc-una').pagos).toHaveLength(1)
    expect(orden(junto, 'oc-misma').pagos.at(-1)?.soporte).toEqual(soporte)
    const mezclado = registrarPago(datos, almacenista, ahora.toISOString(), soporte, [{ ordenId: 'oc-una', valor: 1 }, { ordenId: 'oc-distinta', valor: 1 }])
    expect(orden(mezclado, 'oc-una').pagos).toHaveLength(0)
  })
})

describe('anulación y alertas', () => {
  const base = crearDatosDeDemostracion(ahora)
  const aprobada = base.ordenesCompra.find((o) => o.estado === 'aprobada' && o.llegadas.length === 0)!

  it('anular pide motivo y deja las líneas disponibles para generar de nuevo', () => {
    expect(orden(anularOrden(base, almacenista, aprobada.id, ''), aprobada.id).estado).toBe('aprobada')
    const nueva = anularOrden(base, almacenista, aprobada.id, 'El proveedor no tiene el repuesto')
    expect(orden(nueva, aprobada.id).estado).toBe('anulada')
    const proceso = nueva.procesos.find((p) => p.id === aprobada.procesoId)!
    const ids = aprobada.lineas.map((l) => l.lineaId)
    expect(proceso.ot!.lineas.filter((l) => ids.includes(l.id)).every((l) => l.compra === 'cotizada')).toBe(true)
  })

  it('una orden con llegadas no se anula', () => {
    const recibida = base.ordenesCompra.find((o) => o.estado === 'recibida')!
    expect(orden(anularOrden(base, almacenista, recibida.id, 'Motivo'), recibida.id).estado).toBe('recibida')
  })

  it('avisa la entrega atrasada y el crédito por vencer o vencido', () => {
    const lineas = aprobada.lineas.map((l) => ({ ...l, recibida: 0, servicioHecho: false, fechaEntrega: new Date(2026, 10, 11).toISOString() }))
    const atrasada: OrdenCompra = { ...aprobada, lineas, condicionPago: 'Crédito', diasCredito: 10, aprobada: { usuarioId: 'hernan', fecha: new Date(2026, 10, 5).toISOString() }, pagos: [] }
    const alertas = alertasDeOrden(atrasada, ahora.toISOString())
    expect(alertas.entrega).toBe(3)
    expect(alertas.credito).toBe('por_vencer')
    const vencida = { ...atrasada, diasCredito: 5 }
    expect(alertasDeOrden(vencida, ahora.toISOString()).credito).toBe('vencido')
    expect(estadoPagoDe(vencida, ahora.toISOString())).toBe('Vencida')
  })
})

describe('cotización por proveedor', () => {
  const base = crearDatosDeDemostracion(ahora)
  const abierta = base.solicitudes.find((s) => s.estado === 'solicitada')!
  const linea = abierta.lineas[0].lineaId
  const [pa, pb] = base.proveedores.filter((p) => p.activo).slice(0, 2)
  const solicitud = (datos: Datos) => datos.solicitudes.find((s) => s.id === abierta.id)!

  it('la primera oferta pasa la solicitud a en cotización y queda elegida la más económica', () => {
    let datos = guardarCotizacionProveedor(base, almacenista, abierta.id, { proveedorId: pa.id, soporte, lineas: [{ lineaId: linea, valor: 142800, conIva: true, nota: ' Entrega mañana ' }] })
    expect(solicitud(datos).estado).toBe('en_cotizacion')
    expect(solicitud(datos).cotizaciones).toHaveLength(1)
    datos = guardarCotizacionProveedor(datos, almacenista, abierta.id, { proveedorId: pb.id, lineas: [{ lineaId: linea, valor: 100000, conIva: false }] })
    expect(ofertaElegida(datos, solicitud(datos), solicitud(datos).lineas[0])?.proveedorId).toBe(pb.id)
  })

  it('con IVA guarda el valor escrito y calcula el valor sin IVA. Sin IVA usa el valor tal como está', () => {
    const conIva = guardarCotizacionProveedor(base, almacenista, abierta.id, { proveedorId: pa.id, lineas: [{ lineaId: linea, valor: 77350, conIva: true, nota: ' Solo tiene 1 ' }] })
    expect(solicitud(conIva).lineas[0].respuestas[0]).toMatchObject({ precio: 65000, valorEscrito: 77350, conIva: true, nota: 'Solo tiene 1' })
    const redondeada = guardarCotizacionProveedor(base, almacenista, abierta.id, { proveedorId: pa.id, lineas: [{ lineaId: linea, valor: 100000, conIva: true }] })
    expect(solicitud(redondeada).lineas[0].respuestas[0].precio).toBe(84034)
    const sinIva = guardarCotizacionProveedor(base, almacenista, abierta.id, { proveedorId: pa.id, lineas: [{ lineaId: linea, valor: 77350, conIva: false }] })
    expect(solicitud(sinIva).lineas[0].respuestas[0]).toMatchObject({ precio: 77350, valorEscrito: 77350, conIva: false })
  })

  it('aprobar no propone la fecha de entrega y el total de la orden es cantidad por valor', () => {
    const enAprobacion = base.ordenesCompra.find((o) => o.estado === 'en_aprobacion')!
    const aprobada = orden(aprobarOrden(base, jefe, enAprobacion.id), enAprobacion.id)
    expect(aprobada.lineas.every((l) => l.fechaEntrega === undefined)).toBe(true)
    expect(totalOrden(aprobada)).toBe(aprobada.lineas.reduce((s, l) => s + l.cantidad * l.valor, 0))
  })

  it('elegir otra oferta exige justificación y elegir la más económica la quita', () => {
    let datos = guardarCotizacionProveedor(base, almacenista, abierta.id, { proveedorId: pa.id, lineas: [{ lineaId: linea, valor: 120000, conIva: false }] })
    datos = guardarCotizacionProveedor(datos, almacenista, abierta.id, { proveedorId: pb.id, lineas: [{ lineaId: linea, valor: 100000, conIva: false }] })
    expect(solicitud(elegirOferta(datos, almacenista, abierta.id, linea, pa.id)).lineas[0].elegidaManual).toBeUndefined()
    const con = elegirOferta(datos, almacenista, abierta.id, linea, pa.id, 'Entrega mañana')
    expect(solicitud(con).lineas[0].elegidaManual).toBe(pa.id)
    expect(solicitud(con).lineas[0].justificacion?.texto).toBe('Entrega mañana')
    expect(solicitud(elegirOferta(con, almacenista, abierta.id, linea, pb.id)).lineas[0].justificacion).toBeUndefined()
  })

  it('finalizar pasa a cotizada con todos los trabajos con oferta, y quitar la cotización la regresa', () => {
    const una = guardarCotizacionProveedor(base, almacenista, abierta.id, { proveedorId: pa.id, lineas: abierta.lineas.map((l) => ({ lineaId: l.lineaId, valor: 50000, conIva: false })) })
    const finalizada = finalizarCotizacion(una, almacenista, abierta.id)
    expect(solicitud(finalizada).estado).toBe('cotizada')
    expect(solicitud(quitarCotizacionProveedor(finalizada, almacenista, abierta.id, pa.id)).estado).toBe('en_cotizacion')
  })

  it('la coordinación devuelve a cotizar con motivo mientras no haya órdenes', () => {
    const cotizada = base.solicitudes.find((s) => s.estado === 'cotizada' && !base.ordenesCompra.some((o) => o.solicitudId === s.id))!
    expect(cotizacionEditable(base, cotizada)).toBe(true)
    expect(devolverACotizar(base, coordinacion, cotizada.id, '').solicitudes.find((s) => s.id === cotizada.id)!.estado).toBe('cotizada')
    const devuelta = devolverACotizar(base, coordinacion, cotizada.id, 'Buscar otra batería').solicitudes.find((s) => s.id === cotizada.id)!
    expect(devuelta.estado).toBe('en_cotizacion')
    expect(devuelta.devuelta?.motivo).toBe('Buscar otra batería')
  })

  it('con órdenes creadas, la cotización ya no se edita y la etapa lo dice', () => {
    const conOrden = base.solicitudes.find((s) => base.ordenesCompra.some((o) => o.solicitudId === s.id && o.estado !== 'anulada'))!
    expect(cotizacionEditable(base, conOrden)).toBe(false)
    expect(etapaSolicitud(base, conOrden)).toBe('Órdenes de compra creadas')
  })

  it('el margen en vivo solo cuenta los trabajos con oferta elegida', () => {
    const cotizada = base.solicitudes.find((s) => s.estado === 'cotizada' && s.lineas.length > 0)!
    const parcialmente = { ...cotizada, lineas: cotizada.lineas.map((l, i) => (i === 0 ? l : { ...l, respuestas: [], elegidaManual: undefined })) }
    const parcial = cuadroDe(base, parcialmente, true)
    const completo = cuadroDe(base, parcialmente)
    expect(parcial.filas.length).toBeLessThanOrEqual(completo.filas.length)
    expect(parcial.filas.every((f) => f.propio || f.cuesta !== undefined)).toBe(true)
  })
})

describe('compras del expediente ordenadas por urgencia', () => {
  const base = crearDatosDeDemostracion(ahora)
  const filasDe = (id: string) => filasDeCompra(base, base.procesos.find((p) => p.id === id)!, ahora.toISOString())

  it('cada trabajo o repuesto sale una sola vez', () => {
    for (const p of base.procesos) {
      const ids = filasDe(p.id).map((f) => f.lineaId)
      expect(new Set(ids).size).toBe(ids.length)
    }
  })

  it('ninguna orden de compra del proceso se pierde, tampoco las anuladas', () => {
    for (const p of base.procesos) {
      const enFilas = new Set(filasDe(p.id).flatMap((f) => [f.orden?.id, ...f.anuladas.map((o) => o.id)]))
      for (const o of base.ordenesCompra.filter((o) => o.procesoId === p.id)) expect(enFilas.has(o.id)).toBe(true)
    }
  })

  it('primero lo atrasado y lo que falta pedir, al final lo que llegó', () => {
    const urgencia = ['atrasado', 'sin_pedir', 'por_comprar', 'cotizando', 'por_llegar', 'llego']
    for (const p of base.procesos) {
      const orden = filasDe(p.id).map((f) => urgencia.indexOf(f.paso))
      expect(orden).toEqual([...orden].sort((a, b) => a - b))
    }
  })

  it('solo está atrasado lo aprobado cuya fecha de entrega ya pasó', () => {
    const todas = base.procesos.flatMap((p) => filasDe(p.id))
    for (const f of todas.filter((f) => f.paso === 'atrasado')) {
      expect(f.orden?.estado).toBe('aprobada')
      expect(f.diasAtraso).toBeGreaterThan(0)
    }
    for (const f of todas.filter((f) => f.paso === 'por_llegar' && f.fecha)) expect(f.fecha!.slice(0, 10) >= ahora.toISOString().slice(0, 10)).toBe(true)
    expect(todas.some((f) => f.paso === 'atrasado')).toBe(true)
  })

  it('el proveedor y el costo se muestran con orden de compra o con la solicitud cotizada', () => {
    const todas = base.procesos.flatMap((p) => filasDe(p.id))
    for (const f of todas) if (f.proveedorId) expect(Boolean(f.orden) || f.solicitud?.estado === 'cotizada').toBe(true)
    for (const f of todas.filter((f) => f.paso === 'cotizando')) expect(f.costo).toBeUndefined()
  })
})
