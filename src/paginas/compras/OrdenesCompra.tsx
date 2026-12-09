import { useEffect, useMemo, useState } from 'react'
import { Pencil } from 'lucide-react'
import { Link, Navigate, useParams } from 'react-router'
import { EnlaceArchivo, ZonaAdjuntar } from '../../componentes/Archivos'
import { mostrarAviso } from '../../componentes/Avisos'
import { Atras } from '../../componentes/Atras'
import { Boton } from '../../componentes/Boton'
import { BotonDescarga } from '../../componentes/BotonDescarga'
import { BotonIcono } from '../../componentes/BotonIcono'
import { MenuFila } from '../../componentes/PanelFicha'
import { Segmentado } from '../../componentes/Segmentado'
import { Seleccion } from '../../componentes/Seleccion'
import { useConfirmar } from '../../componentes/VentanaConfirmar'
import { Ventana } from '../../componentes/Ventana'
import { VentanaMotivo } from '../../componentes/VentanaMotivo'
import { useAlmacen, useUsuarioActual } from '../../datos/almacen'
import {
  adjuntarFactura,
  alertasDeOrden,
  aprobarOrden,
  CONDICIONES_PAGO,
  devolverOrden,
  enviarAAprobacion,
  envioPendiente,
  estadoPagoDe,
  guardarOrden,
  lineasRecibidas,
  numeroOrdenCompra,
  ordenAnulable,
  ordenEditable,
  pagadoDe,
  pendienteDeOrden,
  quitarLineaDeOrden,
  reenviarPorCorreo,
  saldoDe,
  TEXTO_ENVIO,
  TEXTO_ESTADO_OC,
  TEXTO_NOVEDAD,
  textoAlertas,
  textoEnvio,
  totalLinea,
  totalOrden,
  ultimoEnvio,
  vencimientoDe,
} from '../../datos/compras'
import { puede } from '../../datos/permisos'
import type { Archivo, CondicionPago, Datos, LineaOrdenCompra, OrdenCompra } from '../../datos/tipos'
import { descargarOrdenCompra } from '../../documentos/formatos'
import { fecha, fechaHora, moneda, nombreCompleto } from '../../utiles/formato'
import { CampoNumero } from './CampoNumero'
import { ListaCompras } from './ListaCompras'
import { VentanaAutorizar } from './VentanaAutorizar'
import { deInput, VentanaAnular, VentanaEnvioOtroMedio, VentanaFechaEntrega, VentanaHistorial, VentanaLlegada, VentanaPago, VentanaQuitarPago } from './VentanasOrden'
import { EncabezadoDeFicha } from '../../componentes/EncabezadoDeFicha'
import { CAMPO } from '../../componentes/estilos'
import { LineaDeAcciones, type Accion } from '../../componentes/LineaDeAcciones'
import { useConsulta } from '../../utiles/useEscritorio'

const nombreUsuario = (datos: Datos, id: string) => {
  const u = datos.usuarios.find((x) => x.id === id)
  return u ? nombreCompleto(u) : ''
}

function infoOrden(datos: Datos, o: OrdenCompra) {
  const proceso = datos.procesos.find((p) => p.id === o.procesoId)!
  const contrato = datos.contratos.find((c) => c.id === proceso.ot?.contratoId)
  const entidad = datos.entidades.find((e) => e.id === proceso.entidadId)
  const dependencia = datos.dependencias.find((d) => d.id === proceso.ot?.dependenciaId)
  return { proceso, contrato, entidad, dependencia, placa: proceso.ingreso.vehiculo.placa, proveedor: datos.proveedores.find((p) => p.id === o.proveedorId) }
}

const textoCondicion = (o: OrdenCompra) => (o.condicionPago === 'Crédito' && o.diasCredito ? `Crédito, ${o.diasCredito} días` : (o.condicionPago ?? ''))
// La orden recibe su número al aprobarse. Mientras tanto el título no repite ningún estado: el estado real va aparte, en texto.
const tituloOrden = (o: OrdenCompra) => (o.numero ? numeroOrdenCompra(o.numero) : 'Orden de compra sin número')
const nombrarOrden = (o: OrdenCompra) => (o.numero ? numeroOrdenCompra(o.numero) : 'la orden de compra')

type Filtro = 'todas' | OrdenCompra['estado']

const SECCIONES: Filtro[] = ['todas', 'borrador', 'en_aprobacion', 'aprobada', 'recibida', 'anulada']

// Compras, Órdenes de compra (COM-04): selector de estados y siete columnas. "Pendiente" dice la siguiente acción y, debajo, la alerta.
export function OrdenesCompra() {
  const datos = useAlmacen((estado) => estado.datos)
  const usuario = useUsuarioActual()
  const [estado, setEstado] = useState<Filtro>('todas')
  useEffect(() => {
    document.title = 'Órdenes de compra'
  }, [])
  const filas = useMemo(() => [...datos.ordenesCompra].sort((a, b) => b.fecha.localeCompare(a.fecha)), [datos.ordenesCompra])
  if (!usuario) return null
  const jefe = puede(usuario, 'oc_aprobar')
  const ahora = new Date().toISOString()
  const cuenta = (f: Filtro) => (f === 'todas' ? filas.length : filas.filter((o) => o.estado === f).length)
  const secciones = SECCIONES.map((f) => ({ id: f, nombre: `${f === 'todas' ? 'Todas' : TEXTO_ESTADO_OC[f]} ${cuenta(f)}` }))
  const pendiente = (o: OrdenCompra) => {
    const alertas = textoAlertas(alertasDeOrden(o, ahora))
    return (
      <span className="flex flex-col">
        <span>{o.estado === 'anulada' ? 'Sin pendientes' : pendienteDeOrden(o, jefe)}</span>
        {alertas.map((a) => (
          <span key={a} className="text-sm text-texto-sec">
            {a}
          </span>
        ))}
      </span>
    )
  }
  return (
    <ListaCompras<OrdenCompra>
      titulo="Órdenes de compra"
      filas={filas}
      textoBusqueda={(o) => `${o.numero ? numeroOrdenCompra(o.numero) : ''} ${infoOrden(datos, o).placa} ${infoOrden(datos, o).proveedor?.nombre ?? ''}`}
      marcador="Buscar por orden, placa o proveedor"
      filtros={<Segmentado<Filtro> etiqueta="Estado" opciones={secciones} valor={estado} alCambiar={setEstado} />}
      filtrar={(o) => estado === 'todas' || o.estado === estado}
      ruta={(o) => `/ordenes-de-compra/${o.id}`}
      vacio="No hay órdenes de compra con estos filtros"
      columnas={[
        { titulo: 'Orden de compra', valor: (o) => (o.numero ? numeroOrdenCompra(o.numero) : 'Sin número') },
        { titulo: 'Fecha', valor: (o) => fecha(o.fecha) },
        {
          titulo: 'Vehículo',
          valor: (o) => (
            <span className="flex flex-col">
              <span>{infoOrden(datos, o).placa}</span>
              <span className="text-sm text-texto-sec">{`OT ${infoOrden(datos, o).proceso.ot?.numero ?? ''}`}</span>
            </span>
          ),
        },
        { titulo: 'Proveedor', valor: (o) => infoOrden(datos, o).proveedor?.nombre ?? '' },
        { titulo: 'Total', valor: (o) => moneda(totalOrden(o)), derecha: true },
        { titulo: 'Estado', valor: (o) => <span className={o.estado === 'anulada' ? 'text-texto-sec' : ''}>{TEXTO_ESTADO_OC[o.estado]}</span> },
        { titulo: 'Pendiente', valor: pendiente },
      ]}
      tarjeta={(o) => ({ titulo: `${o.numero ? numeroOrdenCompra(o.numero) : 'Sin número'}, ${infoOrden(datos, o).placa}`, lineas: [infoOrden(datos, o).proveedor?.nombre ?? '', `${moneda(totalOrden(o))}, ${TEXTO_ESTADO_OC[o.estado]}`, o.estado === 'anulada' ? 'Sin pendientes' : pendienteDeOrden(o, jefe), ...textoAlertas(alertasDeOrden(o, ahora))] })}
    />
  )
}

// Fila de rótulo a la izquierda y valor a la derecha, dentro de un recuadro.
function Fila({ etiqueta, children }: { etiqueta: string; children: React.ReactNode }) {
  return (
    <div className="grid grid-cols-[minmax(0,42%)_minmax(0,1fr)] gap-3 border-t border-linea py-2 first:border-t-0">
      <dt className="text-sm text-texto-sec">{etiqueta}</dt>
      <dd className="font-medium break-words">{children === undefined || children === '' ? 'Pendiente' : children}</dd>
    </div>
  )
}

type Paso = 'aprobacion' | 'envio' | 'llegada' | 'pago'

// Al abrir queda elegido el paso que tiene la acción pendiente.
function pasoInicial(o: OrdenCompra): Paso {
  if (o.estado === 'aprobada') {
    if (envioPendiente(o)) return 'envio'
    if (lineasRecibidas(o) < o.lineas.length) return 'llegada'
    return saldoDe(o) > 0 ? 'pago' : 'aprobacion'
  }
  if (o.estado === 'recibida') return saldoDe(o) > 0 ? 'pago' : 'llegada'
  return 'aprobacion'
}

const CLASE_INPUT = CAMPO

type Ventanas = 'aprobar' | 'devolver' | 'pago' | 'llegada' | 'correccion' | 'otro_medio' | 'anular' | 'historial' | 'factura' | null

function VentanaFactura({ orden, alCerrar }: { orden: OrdenCompra; alCerrar: () => void }) {
  const ejecutar = useAlmacen((estado) => estado.ejecutar)
  const usuario = useUsuarioActual()!
  const [archivos, setArchivos] = useState<Archivo[]>([])
  return (
    <Ventana
      abierta
      alCerrar={alCerrar}
      titulo="Adjuntar factura"
      acciones={
        <>
          <Boton variante="secundario" onPress={alCerrar}>
            Cancelar
          </Boton>
          <Boton
            isDisabled={archivos.length === 0}
            onPress={() => {
              ejecutar((d, ctx) => adjuntarFactura(d, ctx, orden.id, archivos))
              mostrarAviso('exito', 'Factura adjunta')
              alCerrar()
            }}
          >
            Guardar
          </Boton>
        </>
      }
    >
      <ZonaAdjuntar etiqueta="Factura del proveedor" clase="soporte" obligatorio archivos={archivos} alCambiar={setArchivos} usuarioId={usuario.id} />
    </Ventana>
  )
}

// COM-04 punto 6: el detalle completo de la orden. En "Borrador" se cambian la condición de pago, el tipo, las observaciones y la fecha de entrega, y se quita una línea.
function PasoAprobacion({ datos, orden, editable }: { datos: Datos; orden: OrdenCompra; editable: boolean }) {
  const ejecutar = useAlmacen((estado) => estado.ejecutar)
  const { pedir, ventana } = useConfirmar()
  const cambiarLinea = (id: string, cambio: Partial<LineaOrdenCompra>) => ejecutar((d) => guardarOrden(d, orden.id, { lineas: orden.lineas.map((l) => (l.id === id ? { ...l, ...cambio } : l)) }))
  const devuelta = orden.estado === 'borrador' ? orden.devuelta : undefined
  return (
    <div className="flex flex-col gap-4">
      {devuelta && <p className="text-sm">{`Devuelta por ${nombreUsuario(datos, devuelta.usuarioId)} el ${fecha(devuelta.fecha)}: ${devuelta.motivo}`}</p>}
      {orden.anulada && <p className="text-sm">{`Anulada por ${nombreUsuario(datos, orden.anulada.usuarioId)} el ${fecha(orden.anulada.fecha)}: ${orden.anulada.motivo}`}</p>}
      {editable && (
        <div className="flex flex-wrap items-end gap-3">
          <Seleccion etiqueta="Condición de pago" obligatorio opciones={CONDICIONES_PAGO.map((c) => ({ id: c, nombre: c }))} valor={orden.condicionPago ?? null} alCambiar={(c) => ejecutar((d) => guardarOrden(d, orden.id, { condicionPago: c as CondicionPago }))} className="w-52" />
          {orden.condicionPago === 'Crédito' && (
            <div className="flex w-32 flex-col gap-1.5">
              <span className="font-medium">Días de crédito</span>
              <CampoNumero etiqueta="Días de crédito" maximo={3} valor={orden.diasCredito} alCambiar={(v) => ejecutar((d) => guardarOrden(d, orden.id, { diasCredito: v }))} />
            </div>
          )}
        </div>
      )}
      <div className="@container overflow-x-auto rounded-xl border border-linea">
        <table className={`tabla-en-fichas-ancha w-full ${editable ? 'min-w-[980px]' : 'min-w-[660px]'} text-left`}>
          <thead>
            <tr>
              <th className="px-3 py-2">Descripción</th>
              {editable && <th className="px-3 py-2">Observaciones del repuesto</th>}
              <th className="px-3 py-2">Tipo</th>
              <th className="px-3 py-2 text-right">Cant.</th>
              <th className="px-3 py-2 text-right">Valor unitario</th>
              <th className="px-3 py-2 text-right">Total</th>
              {editable && <th className="px-3 py-2">Fecha de entrega</th>}
              {editable && <th className="w-20 px-3 py-2" />}
            </tr>
          </thead>
          <tbody>
            {orden.lineas.map((l) => (
              <tr key={l.id} className="border-t border-linea align-top">
                <td className="px-3 py-2.5">
                  <span className="font-medium">{l.descripcion}</span>
                  {!editable && l.observaciones && <span className="block text-sm text-texto-sec">{l.observaciones}</span>}
                </td>
                {editable && (
                  <td data-rotulo="Observaciones del repuesto" className="px-3 py-1">
                    <input aria-label={`Observaciones de ${l.descripcion}`} value={l.observaciones ?? ''} maxLength={250} onChange={(e) => cambiarLinea(l.id, { observaciones: e.target.value })} className={CLASE_INPUT} />
                  </td>
                )}
                <td data-rotulo="Tipo" className="px-3 py-1">
                  {editable ? (
                    <Seleccion etiqueta={`Tipo de ${l.descripcion}`} etiquetaVisible={false} opciones={[{ id: 'R', nombre: 'Repuesto' }, { id: 'S', nombre: 'Servicio externo' }]} valor={l.tipo} alCambiar={(t) => cambiarLinea(l.id, { tipo: t as 'R' | 'S' })} className="min-w-40" />
                  ) : (
                    <span className="inline-block py-0.5">{l.tipo === 'R' ? 'Repuesto' : 'Servicio externo'}</span>
                  )}
                </td>
                <td data-rotulo="Cant." className="px-3 py-2.5 text-right">{l.cantidad}</td>
                <td data-rotulo="Valor unitario" className="px-3 py-2.5 text-right whitespace-nowrap">{moneda(l.valor)}</td>
                <td data-rotulo="Total" className="px-3 py-2.5 text-right whitespace-nowrap">{moneda(totalLinea(l))}</td>
                {editable && (
                  <td data-rotulo="Fecha de entrega" className="px-3 py-1">
                    <input type="date" aria-label={`Fecha de entrega de ${l.descripcion}`} value={l.fechaEntrega?.slice(0, 10) ?? ''} onChange={(e) => cambiarLinea(l.id, { fechaEntrega: e.target.value ? deInput(e.target.value) : undefined })} className={CLASE_INPUT} />
                  </td>
                )}
                {editable && (
                  <td className="px-1 py-1">
                    {orden.lineas.length > 1 && (
                      <Boton
                        variante="texto"
                        onPress={() =>
                          pedir({
                            titulo: '¿Quitar la línea?',
                            texto: l.descripcion,
                            textoConfirmar: 'Quitar',
                            alConfirmar: () => ejecutar((d, ctx) => quitarLineaDeOrden(d, ctx, orden.id, l.id)),
                          })
                        }
                      >
                        Quitar
                      </Boton>
                    )}
                  </td>
                )}
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr className="border-t border-linea bg-superficie-suave font-semibold">
              <td className="px-3 py-2.5">Total de la orden</td>
              <td className="px-3 py-2.5" colSpan={editable ? 4 : 3} />
              <td data-rotulo="Total" className="px-3 py-2.5 text-right whitespace-nowrap">{moneda(totalOrden(orden))}</td>
              {editable && <td colSpan={2} />}
            </tr>
          </tfoot>
        </table>
      </div>
      {ventana}
    </div>
  )
}

// COM-09 punto 3: el estado del envío, la fecha y hora, los destinatarios, la copia y los envíos anteriores.
function PasoEnvio({ datos, orden }: { datos: Datos; orden: OrdenCompra }) {
  const ultimo = ultimoEnvio(orden)
  const anteriores = orden.envios.slice(0, -1).reverse()
  const proveedor = datos.proveedores.find((p) => p.id === orden.proveedorId)
  if (!ultimo) return <p className="text-texto-sec">Sin enviar</p>
  const medio = ultimo.medio === 'correo' ? 'Correo' : ultimo.medio === 'whatsapp' ? 'WhatsApp' : 'Otro medio'
  return (
    <div className="flex flex-col gap-4">
      <dl className="max-w-xl">
        <Fila etiqueta="Estado">{textoEnvio(orden)}</Fila>
        <Fila etiqueta="Fecha y hora">{fechaHora(ultimo.fecha)}</Fila>
        <Fila etiqueta="Medio">{medio}</Fila>
        {ultimo.medio === 'correo' && ultimo.destinatarios.length > 0 && <Fila etiqueta="Destinatarios">{ultimo.destinatarios.join(', ')}</Fila>}
        {ultimo.medio === 'correo' && <Fila etiqueta="Copia">{nombreUsuario(datos, orden.solicitadoPor)}</Fila>}
        <Fila etiqueta="Registró">{nombreUsuario(datos, ultimo.usuarioId)}</Fila>
      </dl>
      {ultimo.resultado === 'sin_correo' && (
        <p>
          El proveedor no tiene correos registrados.{' '}
          <Link to={`/proveedores/${proveedor?.id}/modificar`} className="font-medium">
            Agregar correo
          </Link>
        </p>
      )}
      {ultimo.resultado === 'fallo' && <p>El correo no llegó</p>}
      {anteriores.length > 0 && (
        <div className="flex flex-col gap-1">
          <h3 className="font-semibold">Envíos anteriores</h3>
          <ul className="flex flex-col text-sm text-texto-sec">
            {anteriores.map((e) => (
              <li key={e.id}>{`${fechaHora(e.fecha)}, ${e.medio === 'correo' ? 'correo' : e.medio === 'whatsapp' ? 'WhatsApp' : 'otro medio'}, ${TEXTO_ENVIO[e.resultado].toLowerCase()}`}</li>
            ))}
          </ul>
        </div>
      )}
    </div>
  )
}

// COM-10 puntos 7 y 8: una tabla con lo pedido, lo recibido y la fecha de entrega, las novedades bajo la línea y la lista de llegadas.
function PasoLlegada({ datos, orden, puedeEditar }: { datos: Datos; orden: OrdenCompra; puedeEditar: boolean }) {
  const [editando, setEditando] = useState<LineaOrdenCompra | null>(null)
  const cambiable = puedeEditar && (orden.estado === 'aprobada' || orden.estado === 'recibida')
  return (
    <div className="flex flex-col gap-4">
      <div className="@container overflow-x-auto rounded-xl border border-linea">
        <table className="tabla-en-fichas w-full min-w-[560px] text-left">
          <thead>
            <tr>
              <th className="px-3 py-2">Descripción</th>
              <th className="px-3 py-2 text-right">Pedida</th>
              <th className="px-3 py-2 text-right">Recibida</th>
              <th className="px-3 py-2">Entrega</th>
            </tr>
          </thead>
          <tbody>
            {orden.lineas.map((l) => (
              <tr key={l.id} className="border-t border-linea align-top">
                <td className="px-3 py-2.5">
                  <span className="font-medium">{l.descripcion}</span>
                  {l.novedades.map((n, i) => (
                    <span key={i} className="block text-sm text-texto-sec">{`Novedad: ${TEXTO_NOVEDAD[n.motivo].toLowerCase()}${n.nota ? `. ${n.nota}` : ''}`}</span>
                  ))}
                </td>
                <td data-rotulo="Pedida" className="px-3 py-2.5 text-right">{l.cantidad}</td>
                <td data-rotulo="Recibida" className="px-3 py-2.5 text-right">{l.tipo === 'S' ? (l.servicioHecho ? 'Hecho' : 'Pendiente') : l.recibida}</td>
                <td data-rotulo="Entrega" className="px-3 py-1">
                  <span className="flex items-center gap-1">
                    {l.fechaEntrega ? fecha(l.fechaEntrega) : ''}
                    {cambiable && (
                      <BotonIcono texto={`${l.fechaEntrega ? 'Cambiar' : 'Escribir'} la fecha de entrega de ${l.descripcion}`} alPresionar={() => setEditando(l)} className="size-8 max-sm:size-9 rounded-lg ">
                        <Pencil size={16} aria-hidden="true" />
                      </BotonIcono>
                    )}
                  </span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="flex flex-col gap-1">
        <h3 className="font-semibold">Llegadas</h3>
        {orden.llegadas.length === 0 ? (
          <p className="text-texto-sec">Sin llegadas registradas</p>
        ) : (
          <ul className="flex flex-col gap-2">
            {[...orden.llegadas].reverse().map((l) => (
              <li key={l.id} className="text-sm">
                <span className="font-medium">{`${fechaHora(l.fecha)}, ${nombreUsuario(datos, l.usuarioId)} registró. Recibe ${nombreUsuario(datos, l.recibeId)}`}</span>
                <span className="block text-texto-sec">{l.lineas.map((x) => `${orden.lineas.find((o) => o.id === x.id)?.descripcion ?? ''}, ${x.cantidad}`).join('. ')}</span>
              </li>
            ))}
          </ul>
        )}
      </div>
      {editando && <VentanaFechaEntrega orden={orden} linea={editando} alCerrar={() => setEditando(null)} />}
    </div>
  )
}

// COM-11 punto 1: el total, lo pagado, el saldo, la lista de pagos y la factura adjunta.
function PasoPago({ datos, orden, puedeEditar }: { datos: Datos; orden: OrdenCompra; puedeEditar: boolean }) {
  const [quitando, setQuitando] = useState<string | null>(null)
  const ahora = new Date().toISOString()
  const vence = vencimientoDe(orden)
  return (
    <div className="flex flex-col gap-4">
      <dl className="max-w-xl">
        <Fila etiqueta="Total">{moneda(totalOrden(orden))}</Fila>
        <Fila etiqueta="Pagado">{moneda(pagadoDe(orden))}</Fila>
        <Fila etiqueta="Saldo por pagar">{moneda(saldoDe(orden))}</Fila>
        <Fila etiqueta="Estado del pago">{estadoPagoDe(orden, ahora)}</Fila>
        {vence && <Fila etiqueta="Vence">{fecha(vence)}</Fila>}
      </dl>
      <div className="flex flex-col gap-1">
        <h3 className="font-semibold">Pagos</h3>
        {orden.pagos.length === 0 ? (
          <p className="text-texto-sec">Sin pagos registrados</p>
        ) : (
          <ul className="flex flex-col divide-y divide-linea">
            {orden.pagos.map((p) => (
              <li key={p.id} className="flex flex-wrap items-center gap-x-4 gap-y-1 py-2">
                <span className="font-medium">{`${fecha(p.fecha)}, ${moneda(p.valor)}`}</span>
                <span className="text-sm text-texto-sec">{nombreUsuario(datos, p.usuarioId)}</span>
                <span className="flex flex-wrap gap-x-4">
                  {p.soporte.map((a) => (
                    <EnlaceArchivo key={a.id} archivo={a} />
                  ))}
                </span>
                {puedeEditar && (
                  <Boton variante="texto" className="ml-auto" onPress={() => setQuitando(p.id)}>
                    Quitar pago
                  </Boton>
                )}
              </li>
            ))}
          </ul>
        )}
      </div>
      <div className="flex flex-col gap-1">
        <h3 className="font-semibold">Factura del proveedor</h3>
        {orden.factura && orden.factura.length > 0 ? (
          <span className="flex flex-wrap gap-x-4">
            {orden.factura.map((a) => (
              <EnlaceArchivo key={a.id} archivo={a} />
            ))}
          </span>
        ) : (
          <p className="text-texto-sec">Sin factura adjunta</p>
        )}
      </div>
      {quitando && <VentanaQuitarPago orden={orden} pagoId={quitando} alCerrar={() => setQuitando(null)} />}
    </div>
  )
}

// COM-04: página de la orden de compra. La ruta de cuatro pasos es el único menú y el recuadro "Orden" va al lado.
export function OrdenCompraPagina() {
  const { id } = useParams()
  const datos = useAlmacen((estado) => estado.datos)
  const ejecutar = useAlmacen((estado) => estado.ejecutar)
  const usuario = useUsuarioActual()
  const [ventana, setVentana] = useState<Ventanas>(null)
  const orden = datos.ordenesCompra.find((o) => o.id === id)
  const [paso, setPaso] = useState<Paso>(orden ? pasoInicial(orden) : 'aprobacion')
  useEffect(() => {
    if (orden) setPaso(pasoInicial(orden))
    // Solo cuando cambia la orden o su estado: las ediciones dentro de un paso no deben moverlo.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [orden?.id, orden?.estado])
  useEffect(() => {
    if (orden) document.title = orden.numero ? `Orden de compra ${tituloOrden(orden)}` : tituloOrden(orden)
  }, [orden])
  const estrecho = useConsulta('(max-width: 639px)')
  if (!usuario) return null
  const almacenista = puede(usuario, 'oc_gestionar')
  const jefe = puede(usuario, 'oc_aprobar')
  if (!orden || !(almacenista || jefe)) return <Navigate to={jefe && !almacenista ? '/autorizaciones' : '/ordenes-de-compra'} replace />
  const { proceso, contrato, entidad, dependencia, proveedor, placa } = infoOrden(datos, orden)
  const volver = almacenista ? { to: '/ordenes-de-compra', texto: 'Órdenes de compra' } : { to: '/autorizaciones', texto: 'Autorizaciones' }
  const editable = almacenista && ordenEditable(orden)
  const ahora = new Date().toISOString()
  const aprobada = orden.estado === 'aprobada' || orden.estado === 'recibida'
  const puedeDecidir = jefe && orden.estado === 'en_aprobacion' && orden.solicitadoPor !== usuario.id
  const listaParaEnviar = Boolean(orden.condicionPago) && (orden.condicionPago !== 'Crédito' || Boolean(orden.diasCredito))
  const ultimaLlegada = orden.llegadas[orden.llegadas.length - 1]

  const estadoAprobacion = orden.estado === 'borrador' || orden.estado === 'en_aprobacion' ? TEXTO_ESTADO_OC[orden.estado] : orden.estado === 'anulada' ? 'Anulada' : `Aprobada, ${orden.aprobada ? fecha(orden.aprobada.fecha) : ''}`
  const pasos: { id: Paso; nombre: string; estado: string }[] = [
    { id: 'aprobacion', nombre: 'Aprobación', estado: estadoAprobacion },
    { id: 'envio', nombre: 'Envío', estado: orden.aprobada ? textoEnvio(orden) : 'Sin enviar' },
    { id: 'llegada', nombre: 'Llegada', estado: `${lineasRecibidas(orden)} de ${orden.lineas.length} líneas` },
    { id: 'pago', nombre: 'Pago', estado: !aprobada ? 'Sin pagos' : saldoDe(orden) <= 0 ? 'Pagada' : estadoPagoDe(orden, ahora) === 'Vencida' ? 'Vencida' : `Por pagar, saldo ${moneda(saldoDe(orden))}` },
  ]

  const acciones = [
    ...(almacenista && aprobada ? [{ id: 'reenviar', texto: 'Reenviar por correo', alElegir: () => ejecutar((d, ctx) => reenviarPorCorreo(d, ctx, orden.id)) }] : []),
    ...(almacenista && aprobada ? [{ id: 'otro', texto: 'Registrar envío por otro medio', alElegir: () => setVentana('otro_medio') }] : []),
    ...(almacenista && aprobada ? [{ id: 'factura', texto: 'Adjuntar factura', alElegir: () => setVentana('factura') }] : []),
    ...(almacenista && orden.estado === 'recibida' ? [{ id: 'corregir', texto: 'Corregir llegada', alElegir: () => setVentana('correccion') }] : []),
    ...(almacenista && ordenAnulable(orden) && orden.estado !== 'borrador' ? [{ id: 'anular', texto: 'Anular', peligro: true, alElegir: () => setVentana('anular') }] : []),
  ]

  // En celular: una sola línea con la acción que toca ahora y las demás en el menú.
  const enCelular: Accion[] = [
    ...(almacenista && orden.estado === 'aprobada' ? [{ id: 'llegada', texto: 'Registrar llegada', alPresionar: () => setVentana('llegada') }] : []),
    ...(almacenista && aprobada && saldoDe(orden) > 0 ? [{ id: 'pago', texto: 'Registrar pago', alPresionar: () => setVentana('pago') }] : []),
    ...(almacenista && orden.estado === 'borrador' && listaParaEnviar
      ? [
          {
            id: 'enviar',
            texto: 'Enviar a aprobación',
            alPresionar: () => {
              ejecutar((d, ctx) => enviarAAprobacion(d, ctx, orden.id))
              mostrarAviso('exito', 'Orden de compra enviada a aprobación')
            },
          },
        ]
      : []),
    ...(puedeDecidir ? [{ id: 'aprobar', texto: 'Aprobar', alPresionar: () => setVentana('aprobar') }, { id: 'devolver', texto: 'Devolver', alPresionar: () => setVentana('devolver') }] : []),
    { id: 'descargar', texto: 'Descargar', generar: () => descargarOrdenCompra(datos, orden) },
    ...(almacenista && orden.estado === 'borrador' ? [{ id: 'anular-borrador', texto: 'Anular', peligro: true, alPresionar: () => setVentana('anular') }] : []),
    ...acciones.map((x) => ({ id: x.id, texto: x.texto, peligro: 'peligro' in x && Boolean(x.peligro), alPresionar: x.alElegir })),
  ]
  const [primera, ...otras] = enCelular
  // Si lo único que hay es la descarga, se muestra como botón secundario.
  const aLaVista: Accion = primera.id === 'descargar' ? { ...primera, boton: <BotonDescarga texto="Descargar" generar={() => descargarOrdenCompra(datos, orden)} /> } : primera

  return (
    <div className="@container mx-auto flex w-full max-w-[80rem] flex-col gap-4">
      <Atras to={volver.to} texto={volver.texto} />
      <EncabezadoDeFicha
        titulo={tituloOrden(orden)}
        estado={TEXTO_ESTADO_OC[orden.estado]}
        subtitulo={`${(proveedor?.nombre ?? '').replace(/\.$/, '')}. OT ${proceso.ot?.numero ?? ''}, ${placa}. Total ${moneda(totalOrden(orden))}`}
        acciones={
          estrecho ? (
          <LineaDeAcciones visible={aLaVista} resto={otras} />
          ) : (
          /* Los botones van a la derecha del título. */
          <div className="flex flex-wrap items-center justify-end gap-2 empty:hidden">
            <BotonDescarga texto="Descargar" generar={() => descargarOrdenCompra(datos, orden)} />
            {almacenista && orden.estado === 'borrador' && (
              <>
                <Boton variante="secundario" onPress={() => setVentana('anular')}>
                  Anular
                </Boton>
                <Boton
                  isDisabled={!listaParaEnviar}
                  ocultarSiInactivo
                  onPress={() => {
                    ejecutar((d, ctx) => enviarAAprobacion(d, ctx, orden.id))
                    mostrarAviso('exito', 'Orden de compra enviada a aprobación')
                  }}
                >
                  Enviar a aprobación
                </Boton>
              </>
            )}
            {puedeDecidir && (
              <>
                <Boton variante="secundario" onPress={() => setVentana('devolver')}>
                  Devolver
                </Boton>
                <Boton onPress={() => setVentana('aprobar')}>Aprobar</Boton>
              </>
            )}
            {almacenista && aprobada && saldoDe(orden) > 0 && <Boton onPress={() => setVentana('pago')}>Registrar pago</Boton>}
            {almacenista && orden.estado === 'aprobada' && <Boton onPress={() => setVentana('llegada')}>Registrar llegada</Boton>}
            {acciones.length > 0 && (
              <span className="flex-none!">
                <MenuFila etiqueta="Más acciones" acciones={acciones} />
              </span>
            )}
          </div>
          )
        }
      />

      <div className="grid items-start gap-4 @[900px]:grid-cols-[minmax(0,1fr)_20rem]">
        <div className="flex min-w-0 flex-col gap-4">
          <nav aria-label="Pasos de la orden" className="grid grid-cols-2 border-b border-linea @[640px]:grid-cols-4">
            {pasos.map((p) => (
              <button
                key={p.id}
                type="button"
                aria-current={paso === p.id ? 'step' : undefined}
                onClick={() => setPaso(p.id)}
                className={`flex cursor-pointer flex-col items-start gap-0.5 border-b-2 px-3 py-2 text-left   ${paso === p.id ? 'border-marca' : 'border-transparent hover:bg-superficie-suave'}`}
              >
                <span className={paso === p.id ? 'font-semibold text-marca' : 'font-medium'}>{p.nombre}</span>
                <span className="text-sm text-texto-sec">{p.estado}</span>
              </button>
            ))}
          </nav>
          {paso === 'aprobacion' && <PasoAprobacion datos={datos} orden={orden} editable={editable} />}
          {paso === 'envio' && <PasoEnvio datos={datos} orden={orden} />}
          {paso === 'llegada' && <PasoLlegada datos={datos} orden={orden} puedeEditar={almacenista} />}
          {paso === 'pago' && <PasoPago datos={datos} orden={orden} puedeEditar={almacenista} />}
        </div>

        <section className="min-w-0 rounded-xl border border-linea px-4 py-3">
          <h2 className="mb-1 text-lg font-semibold">Orden de compra</h2>
          <dl>
            <Fila etiqueta="Proveedor">{proveedor?.nombre}</Fila>
            <Fila etiqueta="Condición de pago">{textoCondicion(orden)}</Fila>
            <Fila etiqueta="Entidad">{entidad?.nombre}</Fila>
            <Fila etiqueta="Contrato">{contrato?.numero}</Fila>
            <Fila etiqueta="Subcentro de costo">{dependencia?.nombre}</Fila>
            <Fila etiqueta="Solicitado por">{nombreUsuario(datos, orden.solicitadoPor)}</Fila>
            <Fila etiqueta="Autorizado por">{orden.aprobada ? `${nombreUsuario(datos, orden.aprobada.usuarioId)}, ${fechaHora(orden.aprobada.fecha)}` : ''}</Fila>
            <Fila etiqueta="Recibido por">{orden.estado === 'recibida' && ultimaLlegada ? nombreUsuario(datos, ultimaLlegada.recibeId) : ''}</Fila>
          </dl>
          <Boton variante="texto" className="mt-1 -ml-2" onPress={() => setVentana('historial')}>
            Ver historial
          </Boton>
        </section>
      </div>

      {ventana === 'aprobar' && (
        <VentanaAutorizar
          titulo={`Aprobar ${nombrarOrden(orden)}`}
          ordenes={[orden]}
          proveedor={() => proveedor?.nombre ?? ''}
          alCerrar={() => setVentana(null)}
          alConfirmar={({ observacion }) => {
            ejecutar((d, ctx) => aprobarOrden(d, ctx, orden.id, observacion || undefined))
            mostrarAviso('exito', 'Orden de compra aprobada')
            setVentana(null)
          }}
        />
      )}
      {ventana === 'devolver' && (
        <VentanaMotivo
          abierta
          alCerrar={() => setVentana(null)}
          titulo={`Devolver ${nombrarOrden(orden)}`}
          etiquetaMotivo="Motivo"
          usuarioId={usuario.id}
          textoConfirmar="Devolver"
          alConfirmar={({ motivo }) => {
            ejecutar((d, ctx) => devolverOrden(d, ctx, orden.id, motivo))
            mostrarAviso('exito', 'Orden de compra devuelta')
            setVentana(null)
          }}
        />
      )}
      {ventana === 'pago' && <VentanaPago orden={orden} alCerrar={() => setVentana(null)} />}
      {ventana === 'llegada' && <VentanaLlegada orden={orden} correccion={false} alCerrar={() => setVentana(null)} />}
      {ventana === 'correccion' && <VentanaLlegada orden={orden} correccion alCerrar={() => setVentana(null)} />}
      {ventana === 'otro_medio' && <VentanaEnvioOtroMedio orden={orden} alCerrar={() => setVentana(null)} />}
      {ventana === 'anular' && <VentanaAnular orden={orden} alCerrar={() => setVentana(null)} />}
      {ventana === 'historial' && <VentanaHistorial orden={orden} alCerrar={() => setVentana(null)} />}
      {ventana === 'factura' && <VentanaFactura orden={orden} alCerrar={() => setVentana(null)} />}
    </div>
  )
}
