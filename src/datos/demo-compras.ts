import type { Archivo, CondicionPago, CotizacionProveedor, LineaOrden, LineaOrdenCompra, OrdenCompra, Proceso, Proveedor, RespuestaCotizacion, Solicitud } from './tipos'

// Datos de demostración de Compras (COM-01 a COM-12). Proveedores y personas inventados. Las solicitudes y las órdenes de compra
// se arman a partir de la situación de compra que ya tienen los trabajos y repuestos de INTERNO, para que todo cuadre.

const PROVEEDORES: Proveedor[] = [
  { id: 'pv-frenos', nombre: 'Frenos del Valle S.A.S.', nit: '900.482.115-3', direccion: 'Calle 25 Norte # 4N-18, Cali', telefono: '3158223641', correos: ['ventas@frenosdelvalle.example.co', 'cartera@frenosdelvalle.example.co'], contacto: 'Jorge Arenas', condicionPago: 'Crédito', diasCredito: 30, activo: true },
  { id: 'pv-cali', nombre: 'Repuestos Cali Ltda.', nit: '805.019.442-7', direccion: 'Carrera 8 # 22-40, Cali', telefono: '3102847596', correos: ['pedidos@repuestoscali.example.co', 'despachos@repuestoscali.example.co'], contacto: 'Marcela Ospina', condicionPago: 'Crédito', diasCredito: 15, activo: true },
  { id: 'pv-pacifico', nombre: 'AutoPartes del Pacífico S.A.S.', nit: '901.233.678-1', direccion: 'Avenida 3N # 52-10, Cali', telefono: '3176650021', correos: ['comercial@autopartespacifico.example.co'], contacto: 'Andrés Mosquera', condicionPago: 'Contra entrega', activo: true },
  { id: 'pv-baterias', nombre: 'Baterías Andina S.A.S.', nit: '890.311.906-5', direccion: 'Calle 15 # 9-45, Cali', telefono: '3203391847', correos: ['ventas@bateriasandina.example.co'], contacto: 'Liliana Torres', condicionPago: 'Anticipado', activo: true },
  { id: 'pv-lubricantes', nombre: 'Lubricantes y Filtros del Cauca', nit: '900.761.320-8', direccion: 'Carrera 1 # 34-12, Cali', telefono: '3145508762', contacto: 'Hernando Muñoz', condicionPago: 'Contra entrega', activo: true },
  { id: 'pv-rectificadora', nombre: 'Rectificadora Industrial del Valle', nit: '800.154.073-2', direccion: 'Calle 13 # 31-20, Cali', telefono: '3118840359', correos: ['servicios@rectificadoravalle.example.co'], contacto: 'Fabio Cárdenas', condicionPago: 'Crédito', diasCredito: 30, activo: true },
  { id: 'pv-sur', nombre: 'Distribuciones del Sur Ltda.', nit: '890.402.667-9', direccion: 'Carrera 44 # 5-30, Cali', telefono: '3009127455', activo: false },
]

const redondear = (n: number) => Math.round(n / 500) * 500

// "dias" solo sirve para armar la fecha de entrega de las órdenes de demostración. No es un campo de la oferta.
type Oferta = { proveedorId: string; precio: number; valorEscrito: number; conIva: boolean; dias: number }

interface VarianteOrden {
  // Días atrás en que se aprobó. Sin valor, se aprobó hace poco.
  aprobadaHaceDias?: number
  condicion?: CondicionPago
  dias?: number
  pago?: 'total' | 'mitad' | 'ninguno'
  factura?: boolean
  entregaAtrasada?: boolean
}

export function construirCompras(
  procesos: Proceso[],
  hace: (horas: number) => string,
  archivo: (nombre: string, tipo: string, horas: number, usuarioId: string) => Archivo,
) {
  const internas = (p: Proceso) => (p.ot?.lineas ?? []).filter((l) => l.mecanicoId === 'interno' && !l.retirada)
  const costo = (cantidad: number, o: Oferta) => cantidad * o.precio

  // Trabajos y repuestos de INTERNO distintos: cada uno lo cotizan dos o tres proveedores activos (los servicios, la rectificadora y otro).
  const descripciones = new Map<string, LineaOrden>()
  for (const p of procesos) for (const l of internas(p)) if (!descripciones.has(l.descripcion)) descripciones.set(l.descripcion, l)
  const activos = PROVEEDORES.filter((p) => p.activo && p.id !== 'pv-rectificadora')
  const ofertasDe = new Map<string, Oferta[]>()
  ;[...descripciones.entries()].forEach(([descripcion, linea], i) => {
    const base = linea.valorUnitario * 0.68
    const elegidos = linea.tipo === 'mano_obra' ? ['pv-rectificadora', activos[i % activos.length].id] : [0, 1, 2].map((k) => activos[(i + k) % activos.length].id)
    ofertasDe.set(
      descripcion,
      elegidos.map((proveedorId, k) => {
        const recargo = linea.tipo === 'mano_obra' || (i + k) % 3 === 0 ? 0 : (8000 + (k % 2) * 4000) / linea.cantidad
        const precio = redondear(base * (0.93 + k * 0.07) + recargo)
        // Casi todos dan el precio con IVA. Algunos lo dan sin IVA.
        const conIva = !(k === 1 && i % 3 === 0)
        return { proveedorId, precio, valorEscrito: conIva ? Math.round(precio * 1.19) : precio, conIva, dias: 1 + ((i + k) % 4) }
      }),
    )
  })

  const solicitudes: Solicitud[] = []
  const ordenesCompra: OrdenCompra[] = []
  let numeroSolicitud = 0
  let consecutivoOrden = 0
  let numeroAprobada = 0
  let aprobadas = 0
  let recibidas = 0
  const ordenados = [...procesos].filter((p) => internas(p).some((l) => l.compra && l.compra !== 'sin_solicitud')).sort((a, b) => a.consecutivo - b.consecutivo)

  ordenados.forEach((p, indice) => {
    const lineas = internas(p).filter((l) => l.compra && l.compra !== 'sin_solicitud')
    const ofertasDeLinea = (l: LineaOrden): Oferta[] => [...(ofertasDe.get(l.descripcion) ?? [])].sort((a, b) => a.proveedorId.localeCompare(b.proveedorId))
    const elegidaDe = (l: LineaOrden) => [...ofertasDeLinea(l)].sort((a, b) => costo(l.cantidad, a) - costo(l.cantidad, b))[0]
    const respuestasDe = (l: LineaOrden): RespuestaCotizacion[] => ofertasDeLinea(l).map((o, i) => ({ proveedorId: o.proveedorId, precio: o.precio, valorEscrito: o.valorEscrito, conIva: o.conIva, nota: i === 1 ? `Entrega en ${o.dias} ${o.dias === 1 ? 'día' : 'días'}` : undefined }))
    const cotizacionesDe = (grupo: LineaOrden[], horas: number): CotizacionProveedor[] => {
      const ids = [...new Set(grupo.flatMap((l) => ofertasDeLinea(l).map((o) => o.proveedorId)))].sort()
      return ids.map((proveedorId) => ({ proveedorId, soporte: [archivo(`cotizacion-${proveedorId.slice(3)}-${p.consecutivo}.pdf`, 'application/pdf', horas, 'valentina')] }))
    }
    const horas = 30 + indice * 4

    const abiertas = lineas.filter((l) => l.compra === 'solicitada')
    if (abiertas.length > 0) {
      solicitudes.push({
        id: `sol-${++numeroSolicitud}`, numero: numeroSolicitud, procesoId: p.id, estado: 'solicitada', fecha: hace(horas - 8), usuarioId: 'valentina',
        lineas: abiertas.map((l) => ({ lineaId: l.id, respuestas: [] })), cotizaciones: [],
      })
    }
    // En cotización: el primer trabajo o repuesto ya tiene ofertas de varios proveedores y los demás todavía no.
    const enCotizacion = lineas.filter((l) => l.compra === 'en_cotizacion')
    if (enCotizacion.length > 0) {
      solicitudes.push({
        id: `sol-${++numeroSolicitud}`, numero: numeroSolicitud, procesoId: p.id, estado: 'en_cotizacion', fecha: hace(horas - 4), usuarioId: 'valentina',
        lineas: enCotizacion.map((l, i) => ({ lineaId: l.id, respuestas: i === 0 ? respuestasDe(l) : [] })),
        cotizaciones: cotizacionesDe(enCotizacion.slice(0, 1), horas - 3),
      })
    }
    const cotizadas = lineas.filter((l) => l.compra === 'cotizada')
    const conOrden = lineas.filter((l) => ['oc_aprobacion', 'oc_aprobada', 'recibida'].includes(l.compra!))
    // En la primera solicitud con ofertas de varios proveedores se elige a mano una que no es la más económica, con su justificación.
    const lineaDeSolicitud = (l: LineaOrden, manual: boolean) => {
      const elegida = elegidaDe(l)
      const otra = ofertasDeLinea(l).find((o) => o.proveedorId !== elegida.proveedorId)
      return manual && otra && l.tipo === 'repuesto'
        ? { lineaId: l.id, respuestas: respuestasDe(l), elegidaManual: otra.proveedorId, justificacion: { texto: 'Entrega al día siguiente y la otra oferta tarda una semana', fecha: hace(horas - 5), usuarioId: 'valentina' } }
        : { lineaId: l.id, respuestas: respuestasDe(l) }
    }
    const preferida = (l: LineaOrden) => elegidaDe(l)
    let solicitudPorGenerar: string | undefined
    if (cotizadas.length > 0) {
      solicitudPorGenerar = `sol-${++numeroSolicitud}`
      solicitudes.push({
        id: solicitudPorGenerar, numero: numeroSolicitud, procesoId: p.id, estado: 'cotizada', fecha: hace(horas), usuarioId: 'valentina', cotizadaEn: hace(horas - 5),
        lineas: cotizadas.map((l, i) => lineaDeSolicitud(l, indice === 0 && i === 0)), cotizaciones: cotizacionesDe(cotizadas, horas - 3),
      })
    }
    let solicitudCotizada: string | undefined
    if (conOrden.length > 0) {
      solicitudCotizada = `sol-${++numeroSolicitud}`
      solicitudes.push({
        id: solicitudCotizada, numero: numeroSolicitud, procesoId: p.id, estado: 'cotizada', fecha: hace(horas), usuarioId: 'valentina', cotizadaEn: hace(horas - 5),
        lineas: conOrden.map((l) => lineaDeSolicitud(l, false)), cotizaciones: cotizacionesDe(conOrden, horas - 3),
      })
    }

    // Arma una orden de compra con sus líneas, envíos, llegadas y pagos.
    const crearOrden = (grupo: LineaOrden[], proveedorId: string, estado: OrdenCompra['estado'], solicitudId: string | undefined, variante: VarianteOrden = {}) => {
      const proveedor = PROVEEDORES.find((v) => v.id === proveedorId)!
      const idOrden = `oc-${++consecutivoOrden}`
      const fecha = hace(horas - 8)
      const aprobada = estado === 'aprobada' || estado === 'recibida'
      const fechaAprobacion = variante.aprobadaHaceDias ? hace(24 * variante.aprobadaHaceDias) : hace(horas - 14)
      let condicionPago: CondicionPago = variante.condicion ?? proveedor.condicionPago ?? 'Contra entrega'
      let diasCredito = variante.dias ?? proveedor.diasCredito
      if (condicionPago === 'Crédito' && !diasCredito) diasCredito = 30

      const lineasOrden: LineaOrdenCompra[] = grupo.map((l, i) => {
        const o = preferida(l)
        const recibida = estado === 'recibida'
        const entrega = new Date(new Date(fechaAprobacion).getTime() + o.dias * 24 * 60 * 60 * 1000).toISOString()
        return {
          id: `olc-${idOrden.slice(3)}-${i + 1}`,
          lineaId: l.id,
          tipo: (l.tipo === 'repuesto' ? 'R' : 'S') as 'R' | 'S',
          descripcion: l.descripcion,
          observaciones: l.tipo === 'repuesto' ? 'Original o de calidad equivalente, con garantía de seis meses' : 'Con informe del trabajo realizado',
          cantidad: l.cantidad,
          valor: o.precio,
          fechaEntrega: aprobada ? (variante.entregaAtrasada ? hace(24 * 3) : entrega) : undefined,
          recibida: recibida ? l.cantidad : 0,
          ...(recibida && l.tipo !== 'repuesto' ? { servicioHecho: true, soporteServicio: [archivo(`informe-servicio-${idOrden}-${i + 1}.pdf`, 'application/pdf', horas - 26, 'pedro')] } : {}),
          novedades: [],
        }
      })
      // Una línea de repuesto de la primera orden recibida deja una novedad, para ver el historial del proveedor.
      if (estado === 'recibida' && recibidas === 0) {
        const j = lineasOrden.findIndex((l) => l.tipo === 'R')
        if (j >= 0) lineasOrden[j] = { ...lineasOrden[j], novedades: [{ motivo: 'defectuoso', nota: 'Una unidad llegó con el empaque roto, se cambió al día siguiente', fecha: hace(horas - 26), usuarioId: 'pedro' }] }
      }
      const total = lineasOrden.reduce((s, l) => s + l.cantidad * l.valor, 0)
      const hayCorreo = (proveedor.correos ?? []).length > 0
      const envios: OrdenCompra['envios'] = aprobada
        ? [{ id: `env-${idOrden}`, medio: 'correo', fecha: fechaAprobacion, usuarioId: 'hernan', destinatarios: proveedor.correos ?? [], resultado: hayCorreo ? 'enviada' : 'sin_correo' }]
        : []
      const pagoDe = variante.pago ?? (estado === 'recibida' ? 'total' : 'ninguno')
      const pagos: OrdenCompra['pagos'] =
        pagoDe === 'ninguno' ? [] : [{ id: `pago-${idOrden}`, fecha: hace(horas - 18), valor: pagoDe === 'total' ? total : Math.round(total / 2), soporte: [archivo(`soporte-pago-${idOrden}.pdf`, 'application/pdf', horas - 18, 'hernan')], usuarioId: 'hernan' }]
      const numero = aprobada ? ++numeroAprobada : undefined
      const texto = numero ? `OC-${String(numero).padStart(4, '0')}` : ''
      ordenesCompra.push({
        id: idOrden, numero, procesoId: p.id, proveedorId, estado, fecha, solicitadoPor: 'rosa', condicionPago, diasCredito: condicionPago === 'Crédito' ? diasCredito : undefined, lineas: lineasOrden, solicitudId,
        ...(aprobada ? { aprobada: { usuarioId: 'hernan', fecha: fechaAprobacion } } : {}),
        ...(estado === 'anulada' ? { anulada: { usuarioId: 'rosa', fecha: hace(horas - 12), motivo: 'El proveedor no tenía el repuesto en existencia' } } : {}),
        envios,
        llegadas: estado === 'recibida' ? [{ id: `lleg-${idOrden}`, fecha: hace(horas - 26), usuarioId: 'rosa', recibeId: 'pedro', lineas: lineasOrden.map((l) => ({ id: l.id, cantidad: l.cantidad })) }] : [],
        pagos,
        ...(variante.factura || (estado === 'recibida' && pagoDe === 'total') ? { factura: [archivo(`factura-${idOrden}.pdf`, 'application/pdf', horas - 22, 'rosa')] } : {}),
        historial: [
          { fecha, usuarioId: 'rosa', texto: 'Borrador creado' },
          ...(estado === 'borrador' ? [] : estado === 'anulada' ? [{ fecha: hace(horas - 12), usuarioId: 'rosa', texto: 'Anulada', motivo: 'El proveedor no tenía el repuesto en existencia' }] : [{ fecha: hace(horas - 10), usuarioId: 'rosa', texto: 'Enviada a aprobación' }]),
          ...(aprobada ? [{ fecha: fechaAprobacion, usuarioId: 'hernan', texto: `Aprobada con el número ${texto}` }] : []),
          ...(aprobada ? [{ fecha: fechaAprobacion, usuarioId: 'hernan', texto: hayCorreo ? `Correo enviado a ${proveedor.correos!.length} ${proveedor.correos!.length === 1 ? 'destinatario' : 'destinatarios'}` : 'El proveedor no tiene correos registrados' }] : []),
          ...(pagos.length > 0 ? [{ fecha: hace(horas - 18), usuarioId: 'hernan', texto: 'Pago registrado' }] : []),
          ...(estado === 'recibida' ? [{ fecha: hace(horas - 26), usuarioId: 'rosa', texto: 'Llegada completa registrada' }] : []),
        ],
      })
      return idOrden
    }

    // Una orden de compra por proveedor y por situación de la compra.
    const grupos = new Map<string, LineaOrden[]>()
    for (const l of conOrden) {
      const clave = `${l.compra}|${preferida(l).proveedorId}`
      grupos.set(clave, [...(grupos.get(clave) ?? []), l])
    }
    for (const [clave, grupo] of grupos) {
      const [situacion, proveedorId] = clave.split('|')
      if (situacion === 'oc_aprobacion') {
        crearOrden(grupo, proveedorId, 'en_aprobacion', solicitudCotizada)
      } else if (situacion === 'oc_aprobada') {
        // Para ver cada caso: crédito con un pago, crédito por vencer con entrega atrasada y contra entrega.
        const k = aprobadas++
        crearOrden(grupo, proveedorId, 'aprobada', solicitudCotizada, k === 0 ? { condicion: 'Crédito', dias: 30, pago: 'mitad' } : k === 1 ? { condicion: 'Crédito', dias: 8, aprobadaHaceDias: 6, entregaAtrasada: true } : { condicion: 'Contra entrega' })
      } else {
        // Recibidas: pagada con factura, por pagar y con el crédito vencido.
        const r = recibidas++
        crearOrden(grupo, proveedorId, 'recibida', solicitudCotizada, r % 4 === 1 ? { pago: 'ninguno', condicion: 'Crédito', dias: 30, aprobadaHaceDias: 8 } : r % 4 === 2 ? { pago: 'ninguno', condicion: 'Crédito', dias: 30, aprobadaHaceDias: 40 } : { pago: 'total', factura: true })
      }
    }

    // De lo cotizado: la batería queda en borrador y el rotor del alternador tuvo una orden anulada. Lo demás espera que se generen las órdenes.
    const borrador = cotizadas.filter((l) => l.descripcion === 'BATERÍA 12V 1100')
    if (borrador.length > 0) crearOrden(borrador, preferida(borrador[0]).proveedorId, 'borrador', solicitudPorGenerar)
    const anulada = cotizadas.filter((l) => l.descripcion === 'ROTOR ALTERNADOR')
    if (anulada.length > 0) crearOrden(anulada, preferida(anulada[0]).proveedorId, 'anulada', solicitudPorGenerar)
  })

  return { proveedores: PROVEEDORES, solicitudes, ordenesCompra }
}
