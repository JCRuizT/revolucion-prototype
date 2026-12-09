import { useEffect, useMemo, useState } from 'react'
import { Plus, Search } from 'lucide-react'
import { Tab, TabList, TabPanel, Tabs } from 'react-aria-components'
import { Link, Navigate, useNavigate, useParams, useSearchParams } from 'react-router'
import { EnlaceArchivo, ZonaAdjuntar } from '../../componentes/Archivos'
import { Atras } from '../../componentes/Atras'
import { Boton } from '../../componentes/Boton'
import { FilaClicable } from '../../componentes/FilaClicable'
import { Seleccion } from '../../componentes/Seleccion'
import { useConfirmar } from '../../componentes/VentanaConfirmar'
import { VentanaMotivo } from '../../componentes/VentanaMotivo'
import { Ventana } from '../../componentes/Ventana'
import { useAlmacen, useUsuarioActual } from '../../datos/almacen'
import { normalizarTexto } from '../../datos/acciones-oferta'
import {
  costoOferta,
  etapaSolicitud,
  cotizacionEditable,
  cuadroDe,
  elegirOferta,
  etiquetaOrden,
  finalizarCotizacion,
  guardarCotizacionProveedor,
  lineaConOferta,
  lineaDe,
  lineasPorGenerar,
  numeroSolicitud,
  ofertaElegida,
  ofertaMasEconomica,
  quitarCotizacionProveedor,
  solicitudCompleta,
  TEXTO_ESTADO_OC,
  totalOrden,
  TEXTO_ESTADO_SOLICITUD,
  valorSinIva,
} from '../../datos/compras'
import { puede } from '../../datos/permisos'
import type { Archivo, Datos, LineaSolicitud, Proceso, RespuestaCotizacion, Solicitud } from '../../datos/tipos'
import { fecha, moneda } from '../../utiles/formato'
import { nombreCompleto } from '../../utiles/formato'
import { useEscritorio } from '../../utiles/useEscritorio'
import { CampoNumero } from './CampoNumero'
import { CifrasDelCuadro } from './CuadroControl'
import { AccionSeccion } from '../../componentes/PanelFicha'
import { CAMPO, PESTANA, claseBoton } from '../../componentes/estilos'
import { EstadoVacio } from '../../componentes/EstadoVacio'

function datosDelProceso(datos: Datos, proceso: Proceso) {
  const v = proceso.ingreso.vehiculo
  return {
    placa: v.placa,
    vehiculo: `${v.marca} ${v.linea}`.trim(),
    entidad: datos.entidades.find((e) => e.id === proceso.entidadId)?.nombreCorto ?? '',
    ot: proceso.ot ? `OT ${proceso.ot.numero}` : 'Sin orden de trabajo',
  }
}

// Qué se cotiza en la solicitud: el primer trabajo o repuesto y cuántos más lleva.
function resumenLineas(datos: Datos, s: Solicitud) {
  const proceso = datos.procesos.find((p) => p.id === s.procesoId)!
  const primera = lineaDe(proceso, s.lineas[0]?.lineaId)?.descripcion ?? ''
  return s.lineas.length > 1 ? `${primera} y ${s.lineas.length - 1} más` : primera
}

const conOferta = (s: Solicitud) => s.lineas.filter(lineaConOferta).length

type Pestana = 'por-cotizar' | 'sin-ordenes' | 'con-ordenes'

const PESTANAS: { id: Pestana; nombre: string }[] = [
  { id: 'por-cotizar', nombre: 'Por cotizar' },
  { id: 'sin-ordenes', nombre: 'Sin orden de compra' },
  { id: 'con-ordenes', nombre: 'Con orden de compra' },
]

// Trabajos de la solicitud que están en una orden de compra vigente.
const conOrden = (datos: Datos, s: Solicitud) => s.lineas.filter((l) => datos.ordenesCompra.some((o) => o.estado !== 'anulada' && o.procesoId === s.procesoId && o.lineas.some((x) => x.lineaId === l.lineaId))).length

// Por cotizar: la solicitud todavía no está cotizada. Sin orden de compra y Con orden de compra: cotizada, según tenga o no una orden de compra vigente.
const pestanaDe = (datos: Datos, s: Solicitud): Pestana => (s.estado !== 'cotizada' ? 'por-cotizar' : conOrden(datos, s) > 0 ? 'con-ordenes' : 'sin-ordenes')

// De la más reciente a la más antigua.
const ordenarSolicitudes = (lista: Solicitud[]) => [...lista].sort((a, b) => b.numero - a.numero)

// Lista de las solicitudes de la pestaña, con búsqueda por placa o entidad y el avance en texto.
function ListaSolicitudes({ datos, titulo, solicitudes, seleccionada }: { datos: Datos; titulo: string; solicitudes: Solicitud[]; seleccionada?: string }) {
  const [busqueda, setBusqueda] = useState('')
  const filas = useMemo(() => {
    const buscado = normalizarTexto(busqueda)
    return solicitudes.filter((s) => {
      const info = datosDelProceso(datos, datos.procesos.find((p) => p.id === s.procesoId)!)
      return !buscado || normalizarTexto(`${info.placa} ${info.entidad} ${info.ot}`).includes(buscado)
    })
  }, [datos, solicitudes, busqueda])
  return (
    <div className="flex min-h-0 flex-col overflow-hidden rounded-xl border border-linea bg-superficie">
      <div className="relative border-b border-linea p-3">
        <Search size={16} className="pointer-events-none absolute top-1/2 left-6 -translate-y-1/2 text-texto-sec" aria-hidden="true" />
        <input
          aria-label="Buscar por placa o entidad"
          placeholder="Buscar por placa o entidad"
          value={busqueda}
          onChange={(e) => setBusqueda(e.target.value)}
          className={`${CAMPO} pr-3 pl-9`}
        />
      </div>
      <h3 className="flex items-center justify-between border-b border-linea bg-superficie px-4 py-2 text-sm font-semibold text-texto">
        <span>{titulo}</span>
        <span className="font-medium text-texto-sec">{filas.length}</span>
      </h3>
      {filas.length === 0 ? (
        <p className="p-4 text-texto-sec">{busqueda ? 'No hay solicitudes con esa búsqueda' : 'No hay solicitudes en esta pestaña'}</p>
      ) : (
        <ul className="min-h-0 overflow-y-auto">
          {filas.map((s) => {
            const info = datosDelProceso(datos, datos.procesos.find((p) => p.id === s.procesoId)!)
            const activa = s.id === seleccionada
            const cotizada = s.estado === 'cotizada'
            return (
              <li key={s.id} className="border-b border-linea last:border-b-0">
                <Link to={`/solicitudes-de-compra/${s.id}`} aria-current={activa ? 'page' : undefined} className={`flex items-start gap-3 px-4 py-3 text-texto no-underline hover:bg-superficie-suave ${activa ? 'bg-marca-suave shadow-[inset_3px_0_0_var(--color-marca)]' : ''}`}>
                  <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                    <span className="font-semibold">{info.placa}</span>
                    <span className="truncate text-sm text-texto-sec">{`${info.vehiculo}, ${info.entidad}, ${info.ot}`}</span>
                    <span className="truncate text-sm text-texto-sec">{`Solicitud ${numeroSolicitud(s.numero)}: ${resumenLineas(datos, s)}`}</span>
                    {cotizada && <span className="text-sm text-texto-sec">{`${conOrden(datos, s)} de ${s.lineas.length} con orden de compra`}</span>}
                  </span>
                  {!cotizada && <span className="shrink-0 text-sm text-texto-sec">{`${conOferta(s)} de ${s.lineas.length}`}</span>}
                </Link>
              </li>
            )
          })}
        </ul>
      )}
    </div>
  )
}

interface FilaVentana {
  clave: number
  lineaId: string | null
  valor?: number
  conIva: boolean
  nota: string
}

const CLASE_NOTA = CAMPO
// Con espacio, cada línea de la ventana va en columnas. En angosto se apila y cada campo lleva su rótulo.
const COLUMNAS_VENTANA = '@[44rem]:grid-cols-[minmax(0,1.3fr)_2.5rem_7.5rem_6.75rem_minmax(0,1fr)_3.5rem]'
const ROTULO_ANGOSTO = 'text-sm font-semibold text-texto-sec @[44rem]:hidden'

// COM-02 puntos 8 y 10: una cotización de proveedor, con un soporte y las líneas de lo que cotizó.
// Las líneas empiezan en una y crecen con "Agregar otro repuesto". Con un proveedor ya cotizado se modifica o se quita entera.
function VentanaCotizacion({ datos, solicitud, proveedorId, alCerrar }: { datos: Datos; solicitud: Solicitud; proveedorId: string | null; alCerrar: () => void }) {
  const ejecutar = useAlmacen((estado) => estado.ejecutar)
  const usuario = useUsuarioActual()!
  const { pedir, ventana } = useConfirmar()
  const proceso = datos.procesos.find((p) => p.id === solicitud.procesoId)!
  const previa = proveedorId ? solicitud.cotizaciones.find((c) => c.proveedorId === proveedorId) : undefined
  const [proveedor, setProveedor] = useState<string | null>(proveedorId)
  const [soporte, setSoporte] = useState<Archivo[]>(previa?.soporte ?? [])
  const [filas, setFilas] = useState<FilaVentana[]>(() => {
    const propias = proveedorId ? solicitud.lineas.flatMap((l) => l.respuestas.filter((r) => r.proveedorId === proveedorId).map((r) => ({ lineaId: l.lineaId, valor: r.valorEscrito, conIva: r.conIva, nota: r.nota ?? '' }))) : []
    return (propias.length > 0 ? propias : [{ lineaId: null, valor: undefined, conIva: true, nota: '' }]).map((f, i) => ({ clave: i, ...f }))
  })
  const [siguiente, setSiguiente] = useState(100)
  const nombreProveedor = (id: string) => datos.proveedores.find((p) => p.id === id)?.nombre ?? ''
  const usadas = new Set(filas.map((f) => f.lineaId).filter(Boolean))
  const sinUsar = solicitud.lineas.filter((l) => !usadas.has(l.lineaId))
  const cambiar = (clave: number, cambio: Partial<FilaVentana>) => setFilas((fs) => fs.map((f) => (f.clave === clave ? { ...f, ...cambio } : f)))
  const proveedoresDisponibles = datos.proveedores.filter((p) => p.activo && !solicitud.cotizaciones.some((c) => c.proveedorId === p.id)).sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'))
  const completas = filas.filter((f) => f.lineaId && f.valor)
  const puedeGuardar = Boolean(proveedor) && completas.length > 0
  const elegidasDelProveedor = proveedorId ? solicitud.lineas.filter((l) => ofertaElegida(datos, solicitud, l)?.proveedorId === proveedorId).length : 0

  const guardar = () => {
    if (!proveedor) return
    ejecutar((d, ctx) =>
      guardarCotizacionProveedor(d, ctx, solicitud.id, {
        proveedorId: proveedor,
        soporte,
        lineas: completas.map((f) => ({ lineaId: f.lineaId!, valor: f.valor!, conIva: f.conIva, nota: f.nota })),
      }),
    )
    alCerrar()
  }

  return (
    <Ventana
      abierta
      alCerrar={alCerrar}
      titulo={proveedorId ? `Cotización de ${nombreProveedor(proveedorId)}` : 'Registrar cotización'}
      ancho="grande"
      acciones={
        <>
          {proveedorId && (
            <Boton
              variante="secundario"
              className="mr-auto"
              onPress={() =>
                pedir({
                  titulo: '¿Quitar la cotización?',
                  texto: `${nombreProveedor(proveedorId)}.${elegidasDelProveedor > 0 ? ` Era la oferta elegida de ${elegidasDelProveedor} ${elegidasDelProveedor === 1 ? 'trabajo' : 'trabajos'}.` : ''}`,
                  textoConfirmar: 'Quitar',
                  alConfirmar: () => {
                    ejecutar((d, ctx) => quitarCotizacionProveedor(d, ctx, solicitud.id, proveedorId))
                    alCerrar()
                  },
                })
              }
            >
              Quitar cotización
            </Boton>
          )}
          <Boton variante="secundario" onPress={alCerrar}>
            Cancelar
          </Boton>
          <Boton isDisabled={!puedeGuardar} onPress={guardar}>
            Guardar
          </Boton>
        </>
      }
    >
      <div className="flex flex-col gap-4">
        {!proveedorId && (
          <div className="flex flex-col gap-1.5">
            <Seleccion etiqueta="Proveedor" obligatorio opciones={proveedoresDisponibles.map((p) => ({ id: p.id, nombre: p.nombre }))} valor={proveedor} alCambiar={setProveedor} marcador="Elegir proveedor" />
            <Link to="/proveedores/nuevo" className={`${claseBoton('texto')} self-start px-2!`}>
              <Plus size={16} aria-hidden="true" />
              Crear proveedor
            </Link>
          </div>
        )}
        <ZonaAdjuntar etiqueta="Soporte" clase="soporte" archivos={soporte} alCambiar={setSoporte} usuarioId={usuario.id} multiple={false} />
        <div className="flex flex-col gap-2">
          <p className="font-medium">Trabajos y repuestos que cotizó</p>
          <div className="@container flex flex-col gap-3 @[44rem]:gap-2">
            <div className={`${COLUMNAS_VENTANA} hidden items-center gap-x-2 text-sm font-semibold text-texto-sec @[44rem]:grid`}>
              <span>Trabajo o repuesto</span>
              <span className="text-right">Cant.</span>
              <span className="text-right">Valor unitario</span>
              <span>IVA</span>
              <span>Nota (opcional)</span>
              <span />
            </div>
            {filas.map((f) => {
              const l = f.lineaId ? lineaDe(proceso, f.lineaId) : undefined
              const opciones = [...(f.lineaId ? solicitud.lineas.filter((x) => x.lineaId === f.lineaId) : []), ...sinUsar]
              return (
                <div key={f.clave} className={`${COLUMNAS_VENTANA} grid grid-cols-2 items-start gap-x-2 gap-y-2 border-t border-linea pt-3 @[44rem]:gap-y-0 @[44rem]:border-t-0 @[44rem]:pt-0`}>
                    <div className="col-span-2 min-w-0 @[44rem]:col-span-1">
                      <Seleccion
                        etiqueta="Trabajo o repuesto"
                        etiquetaVisible={false}
                        opciones={opciones.map((x) => ({ id: x.lineaId, nombre: lineaDe(proceso, x.lineaId)?.descripcion ?? '' }))}
                        valor={f.lineaId}
                        alCambiar={(id) => cambiar(f.clave, { lineaId: id })}
                        marcador="Elegir"
                      />
                    </div>
                    <span className={`col-span-2 text-sm text-texto-sec @[44rem]:col-span-1 @[44rem]:py-1.5 @[44rem]:text-right @[44rem]:text-base @[44rem]:text-texto ${l ? '' : 'hidden @[44rem]:block'}`}>
                      {l && <span className="@[44rem]:hidden">Cantidad </span>}
                      {l?.cantidad ?? ''}
                    </span>
                    <span className="flex min-w-0 flex-col gap-1">
                      <span className={ROTULO_ANGOSTO} aria-hidden="true">Valor unitario</span>
                      <CampoNumero etiqueta="Valor unitario" valor={f.valor} alCambiar={(v) => cambiar(f.clave, { valor: v })} />
                      {f.conIva && f.valor ? <span className="text-right text-sm whitespace-nowrap text-texto-sec">{`Sin IVA ${moneda(valorSinIva(f.valor, true))}`}</span> : null}
                    </span>
                    <span className="flex min-w-0 flex-col gap-1">
                      <span className={ROTULO_ANGOSTO} aria-hidden="true">IVA</span>
                      <Seleccion etiqueta="IVA del valor" etiquetaVisible={false} opciones={[{ id: 'con', nombre: 'Con IVA' }, { id: 'sin', nombre: 'Sin IVA' }]} valor={f.conIva ? 'con' : 'sin'} alCambiar={(v) => cambiar(f.clave, { conIva: v === 'con' })} />
                    </span>
                    <span className="col-span-2 flex min-w-0 flex-col gap-1 @[44rem]:col-span-1">
                      <span className={ROTULO_ANGOSTO} aria-hidden="true">Nota (opcional)</span>
                      <input aria-label="Nota" value={f.nota} maxLength={250} onChange={(e) => cambiar(f.clave, { nota: e.target.value })} className={CLASE_NOTA} />
                    </span>
                    {filas.length > 1 && (
                      <Boton variante="texto" className="col-span-2 justify-self-start @[44rem]:col-span-1" onPress={() => setFilas((fs) => fs.filter((x) => x.clave !== f.clave))}>
                        Quitar
                      </Boton>
                    )}
                </div>
              )
            })}
          </div>
          {sinUsar.length > 0 && (
            <div className="self-start">
              <AccionSeccion
                texto="Agregar otro trabajo o repuesto"
                alPresionar={() => {
                  setFilas((fs) => [...fs, { clave: siguiente, lineaId: null, conIva: true, nota: '' }])
                  setSiguiente((n) => n + 1)
                }}
              />
            </div>
          )}
        </div>
      </div>
      {ventana}
    </Ventana>
  )
}

// En celular cada trabajo se apila: el nombre y debajo el proveedor con el costo. La última columna es la de "Elegir".
const COLUMNAS_TABLA = 'grid grid-cols-[minmax(0,1fr)_auto] items-baseline gap-x-3 gap-y-0.5 sm:grid-cols-[minmax(0,2.2fr)_minmax(0,2fr)_7.5rem_5rem]'

interface OtraOferta {
  linea: LineaSolicitud
  oferta: RespuestaCotizacion
}

// COM-02 punto 5 y 6: una fila por trabajo con su oferta elegida y, plegadas, las otras ofertas.
function FilaTrabajo({ datos, proceso, solicitud, linea, editable, alElegir }: { datos: Datos; proceso: Proceso; solicitud: Solicitud; linea: LineaSolicitud; editable: boolean; alElegir: (o: OtraOferta) => void }) {
  const [abiertas, setAbiertas] = useState(false)
  const l = lineaDe(proceso, linea.lineaId)
  const cantidad = l?.cantidad ?? 1
  const nombre = (id: string) => datos.proveedores.find((p) => p.id === id)?.nombre ?? ''
  const elegida = ofertaElegida(datos, solicitud, linea)
  const otras = linea.respuestas.filter((r) => r.precio && r.proveedorId !== elegida?.proveedorId)
  const unidades = `${cantidad} ${cantidad === 1 ? 'unidad' : 'unidades'}`
  return (
    <div className="border-t border-linea first:border-t-0">
      <div className={`${COLUMNAS_TABLA} px-4 py-2.5`}>
        <span className="col-span-2 flex flex-col sm:col-span-1">
          <span>{l?.descripcion ?? ''}</span>
          <span className="text-sm text-texto-sec">{l?.tipo === 'mano_obra' ? `Servicio, ${unidades}` : unidades}</span>
        </span>
        {elegida ? (
          <>
            <span className="flex min-w-0 flex-col">
              <span className="font-semibold">{nombre(elegida.proveedorId)}</span>
              {elegida.nota && <span className="text-sm break-words text-texto-sec">{elegida.nota}</span>}
            </span>
            <span className="text-right font-semibold whitespace-nowrap">{moneda(costoOferta(cantidad, elegida))}</span>
            <span className="hidden sm:block" />
          </>
        ) : (
          <span className="col-span-2 text-texto-sec sm:col-span-3">Sin ofertas</span>
        )}
      </div>
      {linea.justificacion && elegida && <p className="px-4 pb-2 text-sm text-texto-sec">{`Justificación: ${linea.justificacion.texto}`}</p>}
      {otras.length > 0 && (
        <div className="px-4 pb-2">
          <Boton variante="texto" onPress={() => setAbiertas((a) => !a)}>
            {abiertas ? 'Ocultar otras ofertas' : otras.length === 1 ? 'Ver la otra oferta' : `Ver las otras ${otras.length} ofertas`}
          </Boton>
        </div>
      )}
      {abiertas &&
        otras.map((r) => (
          <div key={r.proveedorId} className={`${COLUMNAS_TABLA} items-center bg-superficie-suave px-4 py-1.5 text-texto-sec`}>
            <span className="hidden sm:block" />
            <span className="flex min-w-0 flex-col">
              <span>{nombre(r.proveedorId)}</span>
              {r.nota && <span className="text-sm break-words">{r.nota}</span>}
            </span>
            <span className="text-right whitespace-nowrap">{moneda(costoOferta(cantidad, r))}</span>
            <span className="col-span-2 sm:col-span-1 sm:text-right">{editable && <Boton variante="texto" onPress={() => alElegir({ linea, oferta: r })}>Elegir</Boton>}</span>
          </div>
        ))}
    </div>
  )
}

// En un espacio angosto cada cotización se apila, con "Modificar" a la derecha del proveedor. Con espacio, va en columnas.
const COLUMNAS_COTIZACIONES = '@xl:grid-cols-[minmax(0,1.6fr)_minmax(0,1.8fr)_5.5rem_minmax(0,1.6fr)_6rem]'

// COM-02: una fila por proveedor con lo que cotizó y su costo, su soporte y "Modificar". Es el único sitio donde se abre la cotización.
function CotizacionesRegistradas({ datos, proceso, solicitud, editable, alModificar }: { datos: Datos; proceso: Proceso; solicitud: Solicitud; editable: boolean; alModificar: (proveedorId: string) => void }) {
  return (
    <section className="@container border-b border-linea">
      <h2 className="px-4 pt-3 pb-1 text-lg font-semibold">Lo que cotizó cada proveedor</h2>
      <div className={`${COLUMNAS_COTIZACIONES} hidden gap-x-3 border-b border-linea px-4 py-1.5 text-sm font-semibold text-texto-sec @xl:grid`}>
        <span>Proveedor</span>
        <span>Trabajo o repuesto</span>
        <span className="text-right">Costo</span>
        <span>Soporte</span>
        <span />
      </div>
      <ul>
        {solicitud.cotizaciones.map((c) => {
          const proveedor = datos.proveedores.find((p) => p.id === c.proveedorId)?.nombre ?? ''
          const ofertas = solicitud.lineas.flatMap((l) => {
            const oferta = l.respuestas.find((r) => r.proveedorId === c.proveedorId && r.precio)
            const trabajo = lineaDe(proceso, l.lineaId)
            return oferta ? [{ id: l.lineaId, nombre: trabajo?.descripcion ?? '', nota: oferta.nota, costo: costoOferta(trabajo?.cantidad ?? 1, oferta) }] : []
          })
          return (
            <li key={c.proveedorId} className={`${COLUMNAS_COTIZACIONES} grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-1 border-t border-linea px-4 py-2.5 first:border-t-0 @xl:py-2`}>
              <span className="flex min-w-0 flex-col">
                <span>{proveedor}</span>
              </span>
              <ul className="col-span-2 flex min-w-0 flex-col gap-1">
                {ofertas.map((o) => (
                  <li key={o.id} className="grid grid-cols-[minmax(0,1fr)_auto] items-baseline gap-x-3 @xl:grid-cols-[minmax(0,1fr)_5.5rem]">
                    <span className="flex min-w-0 flex-col">
                      <span>{o.nombre}</span>
                      {o.nota && <span className="text-sm break-words text-texto-sec">{o.nota}</span>}
                    </span>
                    <span className="text-right whitespace-nowrap">{moneda(o.costo)}</span>
                  </li>
                ))}
              </ul>
              <span className="col-span-2 flex min-w-0 flex-col items-start text-sm @xl:col-span-1">
                {c.soporte?.map((a) => (
                  <EnlaceArchivo key={a.id} archivo={a} sinIcono />
                ))}
              </span>
              {editable && (
                <Boton variante="secundario" className="col-start-2 row-start-1 shrink-0 justify-self-end @xl:col-start-auto @xl:row-start-auto" aria-label={`Modificar cotización de ${proveedor}`} onPress={() => alModificar(c.proveedorId)}>
                  Modificar
                </Boton>
              )}
            </li>
          )
        })}
      </ul>
    </section>
  )
}

function HojaSolicitud({ datos, solicitud }: { datos: Datos; solicitud: Solicitud }) {
  const usuario = useUsuarioActual()!
  const ejecutar = useAlmacen((estado) => estado.ejecutar)
  const navegar = useNavigate()
  const proceso = datos.procesos.find((p) => p.id === solicitud.procesoId)!
  const info = datosDelProceso(datos, proceso)
  const vin = datos.vehiculos.find((x) => x.placa === info.placa)?.vin
  const cotizador = puede(usuario, 'compras_cotizar')
  const editable = cotizador && cotizacionEditable(datos, solicitud)
  const estado = solicitud.estado === 'cotizada' ? etapaSolicitud(datos, solicitud) : TEXTO_ESTADO_SOLICITUD[solicitud.estado]
  const [ventana, setVentana] = useState<{ proveedorId: string | null } | null>(null)
  const [justificando, setJustificando] = useState<OtraOferta | null>(null)
  const completa = solicitudCompleta(solicitud)
  const faltantes = solicitud.lineas.filter((l) => !lineaConOferta(l)).map((l) => lineaDe(proceso, l.lineaId)?.descripcion ?? '')
  const porGenerar = lineasPorGenerar(datos, solicitud).length > 0
  const puedeFinalizar = editable && solicitud.estado === 'en_cotizacion' && completa
  // La acción principal es registrar, salvo que ya se pueda finalizar o generar las órdenes.
  const hayOtraPrincipal = puedeFinalizar || (puede(usuario, 'oc_gestionar') && porGenerar)
  const conCotizaciones = solicitud.cotizaciones.length > 0
  const conElegida = solicitud.lineas.filter(lineaConOferta).length
  const devuelta = solicitud.devuelta
  const devueltaPor = devuelta ? datos.usuarios.find((u) => u.id === devuelta.usuarioId) : undefined
  const nombre = (id: string) => datos.proveedores.find((p) => p.id === id)?.nombre ?? ''
  // Las órdenes de compra que salieron de esta solicitud, con su estado.
  const idsLineas = new Set(solicitud.lineas.map((l) => l.lineaId))
  const ordenes = puede(usuario, 'oc_gestionar') ? datos.ordenesCompra.filter((o) => o.procesoId === solicitud.procesoId && o.lineas.some((l) => idsLineas.has(l.lineaId))) : []

  const elegir = (o: OtraOferta) => {
    const cantidad = lineaDe(proceso, o.linea.lineaId)?.cantidad ?? 1
    if (ofertaMasEconomica(cantidad, o.linea)?.proveedorId === o.oferta.proveedorId) ejecutar((d, ctx) => elegirOferta(d, ctx, solicitud.id, o.linea.lineaId, o.oferta.proveedorId))
    else setJustificando(o)
  }

  const cantidadJust = justificando ? (lineaDe(proceso, justificando.linea.lineaId)?.cantidad ?? 1) : 1
  const masBarata = justificando ? ofertaMasEconomica(cantidadJust, justificando.linea) : undefined

  return (
    <div className="flex min-w-0 flex-col overflow-hidden rounded-xl border border-linea bg-superficie">
      <div className="flex flex-wrap items-start gap-x-3 gap-y-2 border-b border-linea px-4 py-3">
        <div className="flex min-w-0 flex-col">
          <h1 className="titulo-pagina ">{info.placa}</h1>
          <span className="text-texto-sec">
            {`Solicitud ${numeroSolicitud(solicitud.numero)} del ${fecha(solicitud.fecha)}, ${info.vehiculo} ${proceso.ingreso.vehiculo.modelo}${vin ? `, VIN ${vin}` : ''}, ${info.entidad}, `}
            <Link to={`/procesos/${proceso.id}?pestana=compras`} className="text-texto-sec no-underline">
              {info.ot}
            </Link>
            {estado && `. ${estado}`}
          </span>
        </div>
        <div className="flex w-full flex-col gap-2 empty:hidden sm:ml-auto sm:w-auto sm:flex-row sm:flex-wrap sm:items-center">
          {editable && (
            <Boton variante={hayOtraPrincipal ? 'secundario' : 'principal'} onPress={() => setVentana({ proveedorId: null })}>
              Registrar cotización
            </Boton>
          )}
          {puedeFinalizar && <Boton onPress={() => ejecutar((d, ctx) => finalizarCotizacion(d, ctx, solicitud.id))}>Finalizar cotización</Boton>}
          {solicitud.estado === 'cotizada' && (
            <Boton variante="secundario" onPress={() => navegar(`/solicitudes-de-compra/${solicitud.id}/cuadro`)}>
              Ver cuadro de control
            </Boton>
          )}
          {puede(usuario, 'oc_gestionar') && (
            <Boton isDisabled={!porGenerar} ocultarSiInactivo onPress={() => navegar(`/solicitudes-de-compra/${solicitud.id}/generar-ordenes`)}>
              Generar órdenes de compra
            </Boton>
          )}
        </div>
      </div>
      {editable && solicitud.estado === 'en_cotizacion' && !completa && faltantes.length > 0 && conElegida > 0 && <p className="border-b border-linea px-4 py-2 text-sm text-texto-sec">{`Para finalizar la cotización falta: ${faltantes.join(', ')}`}</p>}
      {devuelta && solicitud.estado !== 'cotizada' && <p className="border-b border-linea px-4 py-2 text-sm">{`Devuelta por ${devueltaPor ? nombreCompleto(devueltaPor) : ''} el ${fecha(devuelta.fecha)}: ${devuelta.motivo}`}</p>}
      {solicitud.observacion && <p className="border-b border-linea px-4 py-2 text-sm">{`Observación de la coordinación: ${solicitud.observacion}`}</p>}
      {cotizador && conElegida > 0 && (
        <div className="border-b border-linea">
          <CifrasDelCuadro cuadro={cuadroDe(datos, solicitud, true)} titulo={conElegida === solicitud.lineas.length ? 'Margen con las ofertas elegidas' : `Margen con ${conElegida} de ${solicitud.lineas.length} ofertas elegidas`} />
        </div>
      )}
      {conCotizaciones && <CotizacionesRegistradas datos={datos} proceso={proceso} solicitud={solicitud} editable={editable} alModificar={(proveedorId) => setVentana({ proveedorId })} />}
      <div>
        {conCotizaciones && <h2 className="border-b border-linea px-4 pt-3 pb-2 text-lg font-semibold sm:border-b-0 sm:pb-1">Oferta elegida por trabajo o repuesto</h2>}
        <div>
          <div className={`${COLUMNAS_TABLA} hidden border-b border-linea px-4 py-2 text-sm font-semibold text-texto-sec sm:grid`}>
            <span>Trabajo o repuesto</span>
            <span>Proveedor</span>
            <span className="text-right">Costo</span>
            <span />
          </div>
          {solicitud.lineas.map((l) => (
            <FilaTrabajo key={l.lineaId} datos={datos} proceso={proceso} solicitud={solicitud} linea={l} editable={editable} alElegir={elegir} />
          ))}
        </div>
      </div>
      {ordenes.length > 0 && (
        <div className="border-t border-linea">
          <h2 className="px-4 pt-3 pb-1 text-lg font-semibold">Órdenes de compra</h2>
          <ul>
            {ordenes.map((o) => (
              <FilaClicable como="li" key={o.id} alAbrir={() => navegar(`/ordenes-de-compra/${o.id}`)} className="grid grid-cols-2 items-baseline gap-x-3 gap-y-0.5 border-t border-linea px-4 py-2.5 first:border-t-0 sm:grid-cols-[6rem_minmax(0,1fr)_8rem_8rem]">
                <Link to={`/ordenes-de-compra/${o.id}`} className="font-semibold text-texto no-underline">
                  {etiquetaOrden(o)}
                </Link>
                <span className="truncate">{nombre(o.proveedorId)}</span>
                <span className="sm:text-right">{moneda(totalOrden(o))}</span>
                <span className={`text-right ${o.estado === 'anulada' ? 'text-texto-sec' : ''}`}>{TEXTO_ESTADO_OC[o.estado]}</span>
              </FilaClicable>
            ))}
          </ul>
        </div>
      )}
      {ventana && <VentanaCotizacion datos={datos} solicitud={solicitud} proveedorId={ventana.proveedorId} alCerrar={() => setVentana(null)} />}
      {justificando && masBarata && (
        <VentanaMotivo
          abierta
          alCerrar={() => setJustificando(null)}
          titulo="Justificar la oferta elegida"
          etiquetaMotivo="Justificación"
          contenido={
            <div className="flex flex-col gap-1 text-sm">
              <p className="font-medium">{nombre(justificando.oferta.proveedorId)}</p>
              <p className="text-texto-sec">{lineaDe(proceso, justificando.linea.lineaId)?.descripcion ?? ''}</p>
              <p>{`La más económica es ${nombre(masBarata.proveedorId)}, ${moneda(costoOferta(cantidadJust, masBarata))}. Esta oferta cuesta ${moneda(costoOferta(cantidadJust, justificando.oferta))}`}</p>
            </div>
          }
          usuarioId={usuario.id}
          textoConfirmar="Guardar"
          alConfirmar={({ motivo }) => {
            ejecutar((d, ctx) => elegirOferta(d, ctx, solicitud.id, justificando.linea.lineaId, justificando.oferta.proveedorId, motivo))
            setJustificando(null)
          }}
        />
      )}
    </div>
  )
}


// Compras, Cotizaciones (COM-01 punto 7 y COM-02): pestañas Por cotizar, Sin orden de compra y Con orden de compra, lista de la pestaña y hoja de la elegida.
export function Cotizaciones() {
  const { id } = useParams()
  const navegar = useNavigate()
  const [params] = useSearchParams()
  const datos = useAlmacen((estado) => estado.datos)
  const usuario = useUsuarioActual()
  const escritorio = useEscritorio()
  const solicitud = datos.solicitudes.find((s) => s.id === id)
  useEffect(() => {
    document.title = solicitud ? `Cotización ${numeroSolicitud(solicitud.numero)}` : 'Cotizaciones'
  }, [solicitud])
  if (!usuario) return null
  const cotizador = puede(usuario, 'compras_cotizar')
  if (!cotizador && !(id && puede(usuario, 'compras_solicitud'))) return <Navigate to="/" replace />
  if (id && !solicitud) return <Navigate to="/solicitudes-de-compra" replace />

  const porPestana = (p: Pestana) => ordenarSolicitudes(datos.solicitudes.filter((s) => pestanaDe(datos, s) === p))
  const pedida = params.get('pestana') as Pestana | null
  // La pestaña es la de la solicitud abierta. Sin solicitud abierta, la pedida o la primera que tenga solicitudes.
  const pestana: Pestana = solicitud ? pestanaDe(datos, solicitud) : PESTANAS.some((x) => x.id === pedida) ? pedida! : (PESTANAS.find((x) => porPestana(x.id).length > 0)?.id ?? 'por-cotizar')
  const solicitudes = porPestana(pestana)
  const primera = escritorio && !id && cotizador ? solicitudes[0] : undefined
  const elegida = solicitud ?? primera
  const conLista = cotizador && (escritorio || !elegida)
  const cambiar = (nueva: Pestana) => {
    const primeraDeNueva = porPestana(nueva)[0]
    navegar(primeraDeNueva && escritorio ? `/solicitudes-de-compra/${primeraDeNueva.id}` : `/solicitudes-de-compra?pestana=${nueva}`)
  }

  const contenido = (
    <div className="flex min-h-0 flex-1 flex-col gap-4 lg:flex-row lg:items-start">
      {conLista && (
        <div className="lg:sticky lg:top-0 lg:flex lg:max-h-full lg:w-80 lg:shrink-0 lg:flex-col">
          <h2 className="sr-only">Solicitudes de compra</h2>
          <ListaSolicitudes datos={datos} titulo={PESTANAS.find((x) => x.id === pestana)!.nombre} solicitudes={solicitudes} seleccionada={elegida?.id} />
        </div>
      )}
      {elegida ? (
        <div className="min-w-0 flex-1">
          {cotizador && id && <Atras to="/solicitudes-de-compra" texto="Cotizaciones" />}
          <HojaSolicitud datos={datos} solicitud={elegida} />
        </div>
      ) : escritorio ? (
        <EstadoVacio>No hay solicitudes de compra</EstadoVacio>
      ) : null}
    </div>
  )

  if (!conLista) return <div className="mx-auto flex h-full w-full max-w-7xl flex-col gap-4">{contenido}</div>
  return (
    <Tabs selectedKey={pestana} onSelectionChange={(clave) => cambiar(clave as Pestana)} className="mx-auto flex h-full w-full max-w-7xl flex-col gap-4">
      <TabList aria-label="Etapas de las solicitudes" className="pestanas-desplazables pestanas-repartidas -mx-4 flex overflow-x-auto border-b border-linea px-4 lg:mx-0 lg:px-0">
        {PESTANAS.map((x) => (
          <Tab key={x.id} id={x.id} className={PESTANA}>
            {`${x.nombre} ${porPestana(x.id).length}`}
          </Tab>
        ))}
      </TabList>
      <TabPanel id={pestana} className="flex min-h-0 flex-1 flex-col outline-none">
        {contenido}
      </TabPanel>
    </Tabs>
  )
}
