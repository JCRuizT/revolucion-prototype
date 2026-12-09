import { useEffect, useMemo, useState } from 'react'
import { Info } from 'lucide-react'
import { Link, Navigate, useNavigate, useSearchParams } from 'react-router'
import { Tab, TabList, TabPanel, Tabs } from 'react-aria-components'
import { mostrarAviso } from '../../componentes/Avisos'
import { Boton } from '../../componentes/Boton'
import { FilaClicable } from '../../componentes/FilaClicable'
import { Indicador } from '../../componentes/Indicador'
import { Seleccion } from '../../componentes/Seleccion'
import { VentanaMotivo } from '../../componentes/VentanaMotivo'
import { useAlmacen, useUsuarioActual } from '../../datos/almacen'
import { alertasDeOrden, aprobarOrdenesDeProceso, cuadroDe, devolverOrdenesDeProceso, etiquetaOrden, lineaDe, lineasRecibidas, ofertaElegida, ofertaMasEconomica, pagadoDe, textoAlertas, textoEnvio, TEXTO_ESTADO_OC, totalOrden } from '../../datos/compras'
import { puede } from '../../datos/permisos'
import type { Datos, OrdenCompra, Proceso, Usuario } from '../../datos/tipos'
import { fechaHora, moneda, nombreCompleto } from '../../utiles/formato'
import { useEscritorio } from '../../utiles/useEscritorio'
import { VentanaAutorizar } from './VentanaAutorizar'
import { PESTANA } from '../../componentes/estilos'
import { EstadoVacio } from '../../componentes/EstadoVacio'

type Seccion = 'en-aprobacion' | 'historial'

const porcentaje = (valor: number | null) => (valor === null ? '' : `${valor.toLocaleString('es-CO', { minimumFractionDigits: 1, maximumFractionDigits: 1 })} %`)

// El cuadro de control de la orden de trabajo es el de la solicitud de la que salieron sus órdenes de compra.
// Una orden de trabajo puede tener varias solicitudes: el cuadro junta los trabajos y repuestos de todas.
function cuadroDeProceso(datos: Datos, procesoId: string) {
  const solicitudes = datos.solicitudes.filter((s) => s.procesoId === procesoId && datos.ordenesCompra.some((o) => o.solicitudId === s.id))
  return solicitudes.length > 0 ? cuadroDe(datos, { ...solicitudes[0], lineas: solicitudes.flatMap((s) => s.lineas) }) : null
}

interface FilaOt {
  proceso: Proceso
  ordenes: OrdenCompra[]
  total: number
}

function filasDe(datos: Datos): FilaOt[] {
  const ids = [...new Set(datos.ordenesCompra.filter((o) => o.estado === 'en_aprobacion').map((o) => o.procesoId))]
  return ids
    .map((id) => {
      const ordenes = datos.ordenesCompra.filter((o) => o.procesoId === id && o.estado === 'en_aprobacion')
      return { proceso: datos.procesos.find((p) => p.id === id)!, ordenes, total: ordenes.reduce((s, o) => s + totalOrden(o), 0) }
    })
    .sort((a, b) => (b.proceso.ot?.numero ?? 0) - (a.proceso.ot?.numero ?? 0))
}

// Líneas de alerta de las órdenes de una OT (COM-12): entrega atrasada y crédito por vencer.
function alertasDeOt(datos: Datos, procesoId: string) {
  const ahora = new Date().toISOString()
  return [...new Set(datos.ordenesCompra.filter((o) => o.procesoId === procesoId).flatMap((o) => textoAlertas(alertasDeOrden(o, ahora))))]
}

function DetalleOt({ datos, fila, seccion, usuario }: { datos: Datos; fila: FilaOt; seccion: Seccion; usuario: Usuario }) {
  const ejecutar = useAlmacen((estado) => estado.ejecutar)
  const [ventana, setVentana] = useState<'aprobar' | 'devolver' | null>(null)
  const navegar = useNavigate()
  const { proceso, ordenes } = fila
  const v = proceso.ingreso.vehiculo
  const entidad = datos.entidades.find((e) => e.id === proceso.entidadId)?.nombreCorto ?? ''
  const cuadro = cuadroDeProceso(datos, proceso.id)
  const proveedor = (id: string) => datos.proveedores.find((p) => p.id === id)?.nombre ?? ''
  const decide = seccion === 'en-aprobacion' && puede(usuario, 'oc_aprobar') && ordenes.some((o) => o.solicitadoPor !== usuario.id)
  const numeroOt = proceso.ot?.numero ?? ''
  const contrato = datos.contratos.find((c) => c.id === proceso.ot?.contratoId)
  const subcentro = datos.dependencias.find((d) => d.id === proceso.ot?.dependenciaId)
  // Cuando la oferta elegida no es la más económica, la justificación se ve en un texto emergente.
  const justificacionDe = (lineaId: string) => {
    for (const s of datos.solicitudes.filter((x) => x.procesoId === proceso.id)) {
      const l = s.lineas.find((x) => x.lineaId === lineaId)
      const cantidad = lineaDe(proceso, lineaId)?.cantidad ?? 1
      if (l?.justificacion && ofertaElegida(datos, s, l)?.proveedorId !== ofertaMasEconomica(cantidad, l)?.proveedorId) return l.justificacion.texto
    }
    return undefined
  }
  const ordenDeLinea = (lineaId: string) => datos.ordenesCompra.find((o) => o.procesoId === proceso.id && o.lineas.some((l) => l.lineaId === lineaId))
  return (
    <div className="flex min-w-0 flex-col overflow-hidden rounded-xl border border-linea bg-superficie">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2 border-b border-linea px-4 py-3">
        <h2 className="titulo-pagina">{`OT ${numeroOt}`}</h2>
        <span className="font-semibold">{v.placa}</span>
        <span className="text-texto-sec">{`${v.marca} ${v.linea}`.trim() + `, ${entidad}`}</span>
        {decide && (
          <div className="flex flex-wrap gap-2 sm:ml-auto">
            <Boton variante="secundario" onPress={() => setVentana('devolver')}>
              Devolver
            </Boton>
            <Boton onPress={() => setVentana('aprobar')}>Aprobar</Boton>
          </div>
        )}
      </div>

      {cuadro && cuadro.margen !== null && <p className="border-b border-linea px-4 py-2.5 text-texto-sec">{`Margen ${porcentaje(cuadro.margen)}. Esperado del contrato ${cuadro.esperado} %`}</p>}

      {cuadro ? (
        <div className="@container overflow-x-auto">
          <table className="tabla-en-fichas w-full min-w-[720px] text-left">
            <thead>
              <tr>
                <th className="px-3 py-2">Trabajo o repuesto</th>
                <th className="px-3 py-2">Proveedor y orden de compra</th>
                <th className="px-3 py-2 text-right">Se cobra, sin IVA</th>
                <th className="px-3 py-2 text-right">Cuesta</th>
                <th className="px-3 py-2 text-right">Ganancia</th>
              </tr>
            </thead>
            <tbody>
              {cuadro.filas.map((f) => {
                const orden = ordenDeLinea(f.lineaId)
                const justificacion = justificacionDe(f.lineaId)
                return (
                  <FilaClicable key={f.lineaId} alAbrir={orden ? () => navegar(`/ordenes-de-compra/${orden.id}`) : undefined} className="border-t border-linea align-top">
                    <td className="px-3 py-2.5">
                      <span className="flex items-center gap-1.5 font-semibold">
                        {lineaDe(proceso, f.lineaId)?.descripcion ?? f.descripcion}
                        {justificacion && (
                          <Indicador texto={`Justificación: ${justificacion}`}>
                            <Info size={16} aria-hidden="true" />
                          </Indicador>
                        )}
                      </span>
                      <span className="block text-sm text-texto-sec">{`${f.cantidad} ${f.cantidad === 1 ? 'unidad' : 'unidades'}${f.tipo === 'mano_obra' ? ', servicio' : ''}`}</span>
                    </td>
                    <td data-rotulo="Proveedor y orden de compra" className="px-3 py-2.5">
                      {orden ? (
                        <>
                          <Link to={`/ordenes-de-compra/${orden.id}`} className="text-texto no-underline">
                            {proveedor(orden.proveedorId)}
                          </Link>
                          <span className="block text-sm text-texto-sec">{`${etiquetaOrden(orden)}, ${TEXTO_ESTADO_OC[orden.estado].toLowerCase()}`}</span>
                        </>
                      ) : (
                        <span className="text-texto-sec">{f.propio ? 'Trabajo propio' : 'Sin orden de compra'}</span>
                      )}
                    </td>
                    <td data-rotulo="Se cobra, sin IVA" className="px-3 py-2.5 text-right whitespace-nowrap">{moneda(f.seCobra)}</td>
                    <td data-rotulo="Cuesta" className="px-3 py-2.5 text-right whitespace-nowrap">{f.cuesta !== undefined ? moneda(f.cuesta) : ''}</td>
                    <td data-rotulo="Ganancia" className="px-3 py-2.5 text-right whitespace-nowrap">{f.ganancia !== undefined ? moneda(f.ganancia) : ''}</td>
                  </FilaClicable>
                )
              })}
            </tbody>
            <tfoot className="bg-superficie-suave font-semibold">
              <tr className="border-t border-linea">
                <td className="px-3 py-2.5">Total de la OT</td>
                <td className="px-3 py-2.5" />
                <td data-rotulo="Se cobra, sin IVA" className="px-3 py-2.5 text-right whitespace-nowrap">{moneda(cuadro.seCobra)}</td>
                <td data-rotulo="Cuesta" className="px-3 py-2.5 text-right whitespace-nowrap">{moneda(cuadro.cuesta)}</td>
                <td data-rotulo="Ganancia" className="px-3 py-2.5 text-right whitespace-nowrap">{moneda(cuadro.ganancia)}</td>
              </tr>
              <tr className="border-t border-linea">
                <td className="px-3 py-2.5">Margen sobre lo que se cobra</td>
                <td className="px-3 py-2.5 font-normal text-texto-sec" colSpan={3}>{`Esperado del contrato ${cuadro.esperado} %`}</td>
                <td data-rotulo="Margen" className="px-3 py-2.5 text-right text-base">{porcentaje(cuadro.margen)}</td>
              </tr>
            </tfoot>
          </table>
        </div>
      ) : (
        <div className="@container overflow-x-auto">
          <table className="tabla-en-fichas w-full min-w-[560px] text-left">
            <thead>
              <tr>
                <th className="px-3 py-2">Proveedor</th>
                <th className="px-3 py-2">Qué se compra</th>
                <th className="px-3 py-2">Estado</th>
                <th className="px-3 py-2 text-right">Total</th>
              </tr>
            </thead>
            <tbody>
              {ordenes.map((o) => (
                <FilaClicable key={o.id} alAbrir={() => navegar(`/ordenes-de-compra/${o.id}`)} className="border-t border-linea align-top">
                  <td className="px-3 py-2.5">
                    <Link to={`/ordenes-de-compra/${o.id}`} className="font-semibold text-texto no-underline">
                      {proveedor(o.proveedorId)}
                    </Link>
                    <span className="block text-sm text-texto-sec">{etiquetaOrden(o)}</span>
                  </td>
                  <td data-rotulo="Qué se compra" className="px-3 py-2.5">{o.lineas.map((l) => `${l.descripcion}, ${l.cantidad}`).join('. ')}</td>
                  <td data-rotulo="Estado" className="px-3 py-2.5">{TEXTO_ESTADO_OC[o.estado]}</td>
                  <td data-rotulo="Total" className="px-3 py-2.5 text-right">{moneda(totalOrden(o))}</td>
                </FilaClicable>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <p className="border-t border-linea px-4 py-3 text-sm text-texto-sec">{`${contrato ? `Contrato ${contrato.numero}` : ''}${subcentro ? `, subcentro ${subcentro.nombre}` : ''}. La decisión cubre ${ordenes.length === 1 ? 'la orden de compra' : `las ${ordenes.length} órdenes de compra`} de esta OT.`}</p>

      {ventana === 'aprobar' && (
        <VentanaAutorizar
          titulo="Aprobar órdenes de compra"
          ordenes={ordenes.filter((o) => o.solicitadoPor !== usuario.id)}
          proveedor={proveedor}
          alCerrar={() => setVentana(null)}
          alConfirmar={({ observacion, ordenes: elegidas }) => {
            ejecutar((d, ctx) => aprobarOrdenesDeProceso(d, ctx, proceso.id, elegidas, observacion || undefined))
            mostrarAviso('exito', elegidas.length === 1 ? 'Orden de compra aprobada' : 'Órdenes de compra aprobadas')
            setVentana(null)
          }}
        />
      )}
      {ventana === 'devolver' && (
        <VentanaMotivo
          abierta
          alCerrar={() => setVentana(null)}
          titulo={`Devolver las compras de la OT ${numeroOt}`}
          etiquetaMotivo="Motivo"
          usuarioId={usuario.id}
          textoConfirmar="Devolver"
          alConfirmar={({ motivo }) => {
            ejecutar((d, ctx) => devolverOrdenesDeProceso(d, ctx, proceso.id, motivo))
            mostrarAviso('exito', ordenes.length === 1 ? 'Orden de compra devuelta' : 'Órdenes de compra devueltas')
            setVentana(null)
          }}
        />
      )}
    </div>
  )
}

// COM-08 punto 8: quién aprobó o devolvió y cuándo, el estado, el envío, la llegada, los pagos con su soporte y la anulación con su motivo.
function Historial({ datos }: { datos: Datos }) {
  const navegar = useNavigate()
  const nombre = (id: string) => {
    const u = datos.usuarios.find((x) => x.id === id)
    return u ? nombreCompleto(u) : ''
  }
  const decision = (o: OrdenCompra) => {
    const devuelta = [...o.historial].reverse().find((e) => e.texto === 'Devuelta')
    if (o.aprobada && (!devuelta || o.aprobada.fecha >= devuelta.fecha)) return { texto: 'Aprobada', fecha: o.aprobada.fecha, usuarioId: o.aprobada.usuarioId, motivo: undefined as string | undefined }
    return devuelta ? { texto: 'Devuelta', fecha: devuelta.fecha, usuarioId: devuelta.usuarioId, motivo: devuelta.motivo } : null
  }
  const filas = datos.ordenesCompra.filter((o) => decision(o) || o.estado === 'anulada').sort((a, b) => (decision(b)?.fecha ?? b.anulada?.fecha ?? '').localeCompare(decision(a)?.fecha ?? a.anulada?.fecha ?? ''))
  if (filas.length === 0) return <EstadoVacio>Todavía no hay órdenes de compra con decisión</EstadoVacio>
  return (
    <div className="@container overflow-x-auto rounded-xl border border-linea">
      <table className="tabla-en-fichas-ancha w-full min-w-[980px] text-left">
        <thead>
          <tr>
            <th className="px-3 py-2">Orden de compra</th>
            <th className="px-3 py-2">OT</th>
            <th className="px-3 py-2">Proveedor</th>
            <th className="px-3 py-2">Decisión</th>
            <th className="px-3 py-2">Estado</th>
            <th className="px-3 py-2">Envío</th>
            <th className="px-3 py-2">Llegada</th>
            <th className="px-3 py-2">Pagos</th>
          </tr>
        </thead>
        <tbody>
          {filas.map((o) => {
            const d = decision(o)
            const novedades = o.lineas.reduce((s, l) => s + l.novedades.length, 0)
            return (
              <FilaClicable key={o.id} alAbrir={() => navegar(`/ordenes-de-compra/${o.id}`)} className="border-t border-linea align-top">
                <td className="px-3 py-2.5">
                  <Link to={`/ordenes-de-compra/${o.id}`} className="font-semibold text-texto no-underline">
                    {etiquetaOrden(o)}
                  </Link>
                </td>
                <td data-rotulo="OT" className="px-3 py-2.5">{datos.procesos.find((p) => p.id === o.procesoId)?.ot?.numero ?? ''}</td>
                <td data-rotulo="Proveedor" className="px-3 py-2.5">{datos.proveedores.find((p) => p.id === o.proveedorId)?.nombre ?? ''}</td>
                <td data-rotulo="Decisión" className="px-3 py-2.5">
                  {d ? `${d.texto}, ${nombre(d.usuarioId)}, ${fechaHora(d.fecha)}` : ''}
                  {d?.motivo && <span className="block text-sm text-texto-sec">{d.motivo}</span>}
                  {o.anulada && <span className="block text-sm text-texto-sec">{`Anulada, ${nombre(o.anulada.usuarioId)}, ${fechaHora(o.anulada.fecha)}. ${o.anulada.motivo}`}</span>}
                </td>
                <td data-rotulo="Estado" className="px-3 py-2.5">{TEXTO_ESTADO_OC[o.estado]}</td>
                <td data-rotulo="Envío" className="px-3 py-2.5">{o.estado === 'anulada' || !o.aprobada ? '' : textoEnvio(o)}</td>
                <td data-rotulo="Llegada" className="px-3 py-2.5">
                  {o.aprobada ? `${lineasRecibidas(o)} de ${o.lineas.length} líneas` : ''}
                  {novedades > 0 && <span className="block text-sm text-texto-sec">{`${novedades} ${novedades === 1 ? 'novedad' : 'novedades'}`}</span>}
                </td>
                <td data-rotulo="Pagos" className="px-3 py-2.5">
                  {o.pagos.length > 0 ? `${moneda(pagadoDe(o))} de ${moneda(totalOrden(o))}` : ''}
                  {o.pagos
                    .flatMap((p) => p.soporte)
                    .map((a) => (
                      <span key={a.id} className="block text-sm text-texto-sec">
                        {a.nombre}
                      </span>
                    ))}
                  {o.factura?.map((a) => (
                    <span key={a.id} className="block text-sm text-texto-sec">{`Factura: ${a.nombre}`}</span>
                  ))}
                </td>
              </FilaClicable>
            )
          })}
        </tbody>
      </table>
    </div>
  )
}

// COM-08: autorizaciones del jefe de compras, por orden de trabajo.
export function Autorizaciones() {
  const datos = useAlmacen((estado) => estado.datos)
  const usuario = useUsuarioActual()
  const escritorio = useEscritorio()
  const [params, setParams] = useSearchParams()
  const seccion = (params.get('seccion') as Seccion | null) ?? 'en-aprobacion'
  const otElegida = params.get('ot')
  useEffect(() => {
    document.title = 'Autorizaciones'
  }, [])
  const todas = useMemo(() => filasDe(datos), [datos])
  const [contrato, setContrato] = useState('todos')
  const [proveedorFiltro, setProveedorFiltro] = useState('todos')
  const contratoDe = (f: FilaOt) => f.proceso.ot?.contratoId
  const porAutorizar = todas.filter((f) => (contrato === 'todos' || contratoDe(f) === contrato) && (proveedorFiltro === 'todos' || f.ordenes.some((o) => o.proveedorId === proveedorFiltro)))
  if (!usuario) return null
  if (!puede(usuario, 'oc_aprobar')) return <Navigate to="/" replace />
  const filas = seccion === 'en-aprobacion' ? porAutorizar : []
  const elegida = filas.find((f) => f.proceso.id === otElegida) ?? (escritorio ? filas[0] : undefined)
  const ir = (nueva: Seccion, ot?: string) => setParams(ot ? { seccion: nueva, ot } : { seccion: nueva })

  return (
    <div className="mx-auto flex w-full max-w-[80rem] flex-col gap-4">
      <h1 className="sr-only">Autorizaciones</h1>
      <Tabs selectedKey={seccion} onSelectionChange={(clave) => ir(clave as Seccion)} className="flex flex-col gap-4">
        <TabList aria-label="Secciones de autorizaciones" className="pestanas-desplazables pestanas-repartidas -mx-4 flex overflow-x-auto border-b border-linea px-4 lg:mx-0 lg:px-0">
          {[
            ['en-aprobacion', `En aprobación ${todas.length}`],
            ['historial', 'Historial'],
          ].map(([idPestana, nombre]) => (
            <Tab
              key={idPestana}
              id={idPestana}
              className={PESTANA}
            >
              {nombre}
            </Tab>
          ))}
        </TabList>
        <TabPanel id={seccion} className="outline-none">
      {seccion === 'historial' ? (
        <Historial datos={datos} />
      ) : todas.length === 0 ? (
        <EstadoVacio>No hay órdenes de compra en aprobación</EstadoVacio>
      ) : (
        <div className="flex flex-col gap-4">
          <div className="flex flex-wrap items-center gap-2 lg:gap-3">
            <Seleccion etiqueta="Contrato" etiquetaVisible={false} opciones={[{ id: 'todos', nombre: 'Todos los contratos' }, ...datos.contratos.filter((c) => todas.some((f) => contratoDe(f) === c.id)).map((c) => ({ id: c.id, nombre: c.numero }))]} valor={contrato} alCambiar={setContrato} className="w-full sm:w-56" />
            <Seleccion etiqueta="Proveedor" etiquetaVisible={false} opciones={[{ id: 'todos', nombre: 'Todos los proveedores' }, ...datos.proveedores.filter((p) => todas.some((f) => f.ordenes.some((o) => o.proveedorId === p.id))).map((p) => ({ id: p.id, nombre: p.nombre }))]} valor={proveedorFiltro} alCambiar={setProveedorFiltro} className="w-full sm:w-56" />
          </div>
          {filas.length === 0 && <EstadoVacio>No hay órdenes de compra con esos filtros</EstadoVacio>}
        <div className="grid gap-4 lg:grid-cols-[20rem_minmax(0,1fr)] lg:items-start">
          {(escritorio || !elegida) && (
            <div className="overflow-hidden rounded-xl border border-linea bg-superficie">
            <h3 className="flex items-center justify-between border-b border-linea bg-superficie px-4 py-2 text-sm font-semibold text-texto">
              <span>En aprobación</span>
              <span className="font-medium text-texto-sec">{filas.length}</span>
            </h3>
            <ul>
              {filas.map((f) => {
                const cuadro = cuadroDeProceso(datos, f.proceso.id)
                const activa = f.proceso.id === elegida?.proceso.id
                return (
                  <li key={f.proceso.id} className="border-b border-linea last:border-b-0">
                    <button type="button" onClick={() => ir(seccion, f.proceso.id)} aria-current={activa ? 'true' : undefined} className={`flex w-full cursor-pointer flex-col gap-0.5 px-4 py-3 text-left hover:bg-superficie-suave ${activa ? 'bg-marca-suave shadow-[inset_3px_0_0_var(--color-marca)]' : ''}`}>
                      <span className="flex items-center justify-between gap-2">
                        <span className="font-semibold">{`OT ${f.proceso.ot?.numero ?? ''}`}</span>
                        <span>{moneda(f.total)}</span>
                      </span>
                      <span className="text-sm text-texto-sec">{`${f.proceso.ingreso.vehiculo.placa}, ${datos.entidades.find((e) => e.id === f.proceso.entidadId)?.nombreCorto ?? ''}`}</span>
                      {cuadro && cuadro.margen !== null && <span className="text-sm text-texto-sec">{`Margen ${porcentaje(cuadro.margen)}`}</span>}
                      {alertasDeOt(datos, f.proceso.id).map((l) => (
                        <span key={l} className="text-sm text-texto-sec">
                          {l}
                        </span>
                      ))}
                    </button>
                  </li>
                )
              })}
            </ul>
            </div>
          )}
          {elegida && <DetalleOt datos={datos} fila={elegida} seccion={seccion} usuario={usuario} />}
        </div>
        </div>
      )}
        </TabPanel>
      </Tabs>
    </div>
  )
}
