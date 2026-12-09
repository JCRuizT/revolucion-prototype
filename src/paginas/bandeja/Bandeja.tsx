import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { ChevronDown, ChevronUp, Plus, Search, Wallet, X } from 'lucide-react'
import { Button, Checkbox, Input, SearchField } from 'react-aria-components'
import { Link, useNavigate } from 'react-router'
import { ConAvisos } from '../../componentes/AvisosEnLinea'
import { Boton } from '../../componentes/Boton'
import { ENCABEZADO_FIJO, MarcoTabla, PaginaListado, Paginador } from '../../componentes/Listado'
import { Seleccion } from '../../componentes/Seleccion'
import { capasContrato, enAlerta } from '../../datos/saldos'
import { contratosDelUsuario, PanelSaldos } from '../saldos/PanelSaldos'
import { ResumenContrato } from '../saldos/ResumenContrato'
import { Segmentado } from '../../componentes/Segmentado'
import { useAlmacen, useUsuarioActual } from '../../datos/almacen'
import { puede } from '../../datos/permisos'
import { enVista } from '../../datos/procesos'
import { useAhora } from '../../utiles/useAhora'
import { useEscritorio } from '../../utiles/useEscritorio'
import { filaDe, TEXTO_ALERTA, type Fila } from './fila'
import { aplicarFiltros, filtrosAplicados, useFiltrosBandeja, type ColumnaOrden, type Direccion, type Situacion } from './filtros'
import { TiempoEnEstado } from './Marcas'
import { MasFiltros } from './MasFiltros'
import { AccionesDePagina } from '../../componentes/AccionesDePagina'
import { EstadoVacio } from '../../componentes/EstadoVacio'
import { BOTON_DE_ICONO, CAMPO_BUSQUEDA, ICONO_BUSQUEDA, claseBoton } from '../../componentes/estilos'

const POR_PAGINA = 25

interface Columna {
  id: string
  titulo: string
  orden?: ColumnaOrden
}

function Rotulo({ children }: { children: ReactNode }) {
  return <span className="text-sm text-texto-sec">{children}</span>
}

function CeldaDoble({ arriba, abajo }: { arriba: ReactNode; abajo?: ReactNode }) {
  return (
    <div className="flex flex-col gap-0.5">
      <span>{arriba}</span>
      {abajo !== undefined && <span className="text-sm text-texto-sec">{abajo}</span>}
    </div>
  )
}

export function Bandeja() {
  const usuario = useUsuarioActual()
  const datos = useAlmacen((estado) => estado.datos)
  const { filtros, cambiar } = useFiltrosBandeja()
  const ahora = useAhora()
  const escritorio = useEscritorio()
  const navegar = useNavigate()
  const supervisor = usuario?.tipo === 'supervisor'
  const conColor = puede(usuario, 'saldos_semaforo')
  // BAN-01: quien no tiene ninguna gestión (supervisor, gerencia general) no ve el filtro "Solo mis pendientes".
  const conGestiones = ['autorizar_diagnostico', 'estados_enviar', 'estados_actividades', 'estados_diagnostico', 'estados_reparacion', 'estados_reparado', 'estados_calidad', 'estados_listo', 'ot_crear', 'diagnostico_crear', 'calidad_crear', 'ingreso_firmas'].some((id) => puede(usuario, id))
  const titulo = supervisor ? 'Vehículos de mis contratos' : 'Vehículos en proceso'
  const [panel, setPanel] = useState<{ contratoId: string | null } | null>(null)
  const contratosEnAlerta = useMemo(() => (usuario && conColor ? contratosDelUsuario(datos, usuario).filter((c) => enAlerta(c, capasContrato(datos, c.id))).length : 0), [datos, usuario, conColor])

  useEffect(() => {
    document.title = titulo
  }, [titulo])

  const propios = useMemo(() => (usuario ? datos.procesos.filter((p) => enVista(datos, usuario, p)) : []), [datos, usuario])
  const filas = useMemo(
    () => (usuario ? aplicarFiltros(datos, usuario, propios, filtros).map((p) => filaDe(datos, usuario, p, ahora)) : []),
    [datos, usuario, propios, filtros, ahora],
  )
  const aplicados = filtrosAplicados(datos, filtros)
  const hayFiltros = aplicados.length > 0 || filtros.busqueda.trim() !== '' || filtros.soloMisPendientes || filtros.situacion !== 'activos'

  if (!usuario) return null

  const limpiar = () =>
    cambiar({ busqueda: '', soloMisPendientes: false, estados: [], entidadId: null, contratoId: null, sedeId: null, desde: '', hasta: '', color: null })

  const columnas: Columna[] = supervisor
    ? [
        { id: 'ot', titulo: 'Orden de trabajo', orden: 'ot' },
        { id: 'vehiculo', titulo: 'Vehículo', orden: 'vehiculo' },
        { id: 'marca', titulo: 'Marca / clase' },
        { id: 'contrato', titulo: 'Contrato', orden: 'contrato' },
        { id: 'ingreso', titulo: 'Ingreso', orden: 'ingreso' },
        { id: 'salida', titulo: 'Salida', orden: 'salida' },
        { id: 'estado', titulo: 'Estado', orden: 'estado' },
      ]
    : [
        { id: 'ot', titulo: 'Orden de trabajo', orden: 'ot' },
        { id: 'vehiculo', titulo: 'Vehículo', orden: 'vehiculo' },
        { id: 'entidad', titulo: 'Entidad / Contrato', orden: 'entidad' },
        { id: 'sucursal', titulo: 'Sucursal' },
        { id: 'ingreso', titulo: 'Ingreso', orden: 'ingreso' },
        { id: 'estado', titulo: 'Estado', orden: 'estado' },
      ]

  const ordenarPor = (columna: ColumnaOrden) => {
    const misma = filtros.orden.columna === columna
    cambiar({ orden: { columna, direccion: misma && filtros.orden.direccion === 'asc' ? 'desc' : 'asc' } })
  }

  const abrir = (fila: Fila) => navegar(`/procesos/${fila.proceso.id}`)

  const situaciones: { id: Situacion; nombre: string }[] = supervisor
    ? [
        { id: 'activos', nombre: 'En proceso' },
        { id: 'finalizados', nombre: 'Finalizados' },
      ]
    : [
        { id: 'activos', nombre: 'Activos' },
        { id: 'finalizados', nombre: 'Finalizados' },
        { id: 'todos', nombre: 'Todos' },
      ]

  const total = filas.length
  const paginas = Math.max(1, Math.ceil(total / POR_PAGINA))
  const pagina = Math.min(filtros.pagina, paginas)
  const desde = total === 0 ? 0 : (pagina - 1) * POR_PAGINA + 1
  const hasta = Math.min(total, pagina * POR_PAGINA)

  // El título de la sección va en la barra superior; aquí solo van las acciones de la página.
  const puedeCrear = puede(usuario, 'ingreso_crear')
  const botonNuevo = (clases: string) => (
    <Link to="/ingresos/nuevo" className={`${claseBoton('principal')} shrink-0 whitespace-nowrap ${clases}`}>
      <Plus size={16} aria-hidden="true" />
      Nuevo ingreso
    </Link>
  )
  const botonSaldos = (clases: string) => (
    <Boton variante="secundario" onPress={() => setPanel({ contratoId: null })} className={`shrink-0 ${clases}`}>
      <Wallet size={16} aria-hidden="true" />
      Saldos
      {contratosEnAlerta > 0 && (
        <span className="inline-flex items-center rounded-full bg-alerta-fondo px-2 text-sm font-semibold text-alerta-texto">
          {contratosEnAlerta}
          <span className="sr-only">{contratosEnAlerta === 1 ? 'contrato en alerta' : 'contratos en alerta'}</span>
        </span>
      )}
    </Boton>
  )
  const accionesDeLaPagina = (
    <>
      {conColor && !supervisor && botonSaldos('')}
      {puedeCrear && botonNuevo('')}
    </>
  )

  return (
    <PaginaListado>
      <h1 className="sr-only">{titulo}</h1>

      {conColor && !supervisor && filtros.contratoId && <ResumenContrato datos={datos} contratoId={filtros.contratoId} colorActual={filtros.color} alColor={(color) => cambiar({ color, pagina: 1 })} alSemaforo={() => setPanel({ contratoId: filtros.contratoId })} />}

      {panel && (
        <PanelSaldos
          datos={datos}
          usuario={usuario!}
          abierto
          alCerrar={() => setPanel(null)}
          contratoId={panel.contratoId}
          alVerOrdenes={(contratoId, color) => {
            const contrato = datos.contratos.find((c) => c.id === contratoId)
            cambiar({ contratoId, entidadId: contrato?.entidadId ?? null, color: color ?? null, situacion: 'todos', pagina: 1 })
          }}
        />
      )}

      {/* BAN-05: buscador y filtros rápidos siempre visibles. En celular van en pocas filas: buscador con la acción principal, estado, y filtros. */}
      <div className="flex flex-wrap items-center gap-2 lg:gap-x-3 lg:gap-y-2">
        <div className="flex w-full items-center gap-2 sm:contents">
          <SearchField value={filtros.busqueda} onChange={(busqueda) => cambiar({ busqueda })} aria-label="Buscar placa o sigla" className="group relative min-w-0 flex-1 sm:w-72 sm:flex-none lg:w-60 xl:w-72">
            <Search size={16} className={ICONO_BUSQUEDA} aria-hidden="true" />
            <Input placeholder="Buscar placa o sigla" className={`${CAMPO_BUSQUEDA} pr-11 group-data-[empty]:pr-3 [&::-webkit-search-cancel-button]:hidden`} />
            <Button aria-label="Borrar búsqueda" className={`${BOTON_DE_ICONO} absolute top-0 right-0 group-data-[empty]:hidden`}>
              <X size={16} aria-hidden="true" />
            </Button>
          </SearchField>
          {/* Las acciones de la página: en escritorio van en la barra superior, en celular y tableta junto al buscador. */}
          <AccionesDePagina className="flex items-center gap-2 sm:order-last sm:ml-auto">{accionesDeLaPagina}</AccionesDePagina>
        </div>
        <Segmentado etiqueta="Procesos" opciones={situaciones} valor={filtros.situacion} alCambiar={(situacion) => cambiar({ situacion })} repartido />
        <div className="flex w-full items-center gap-2 sm:contents">
          {!supervisor && conGestiones && (
            <Checkbox
              isSelected={filtros.soloMisPendientes}
              onChange={(soloMisPendientes) => cambiar({ soloMisPendientes })}
              className="group flex min-h-8 max-sm:min-h-9  shrink-0 cursor-pointer items-center justify-center gap-2 rounded-lg border border-borde bg-superficie px-3 font-medium "
            >
              <span className="flex size-4 shrink-0 items-center justify-center rounded-sm border-2 border-borde group-data-[selected]:border-marca group-data-[selected]:bg-marca">
                <svg viewBox="0 0 18 18" aria-hidden="true" className="hidden size-3 fill-none stroke-white stroke-[3] group-data-[selected]:block">
                  <polyline points="3 9 7.5 13.5 15 4.5" />
                </svg>
              </span>
              Solo mis pendientes
            </Checkbox>
          )}
          <MasFiltros datos={datos} usuario={usuario} filtros={filtros} cambiar={cambiar} conColor={conColor} supervisor={supervisor} total={total} claseBoton="justify-center whitespace-nowrap" />
        </div>
      </div>

      {aplicados.length > 0 && (
        <div className="flex flex-wrap items-center gap-2">
          {aplicados.map((filtro) => (
            <span key={filtro.id} className="inline-flex items-center gap-1 rounded-full border border-marca/30 bg-marca-suave py-0.5 pr-0.5 pl-3 text-sm font-medium text-marca">
              {filtro.texto}
              <Button aria-label={`Quitar ${filtro.texto}`} onPress={() => cambiar(filtro.quitar)} className="flex size-8 max-sm:size-9  cursor-pointer items-center justify-center rounded-full hover:bg-marca/10">
                <X size={16} aria-hidden="true" />
              </Button>
            </span>
          ))}
          <Button onPress={limpiar} className={claseBoton('texto')}>
            Limpiar todo
          </Button>
        </div>
      )}

      {total === 0 ? (
        <EstadoVacio
          accion={
            hayFiltros ? (
              <Button
                onPress={() => {
                  limpiar()
                  cambiar({ situacion: 'activos' })
                }}
                className={claseBoton('secundario')}
              >
                Limpiar filtros
              </Button>
            ) : undefined
          }
        >
          {hayFiltros ? 'No hay procesos que coincidan con los filtros aplicados' : 'No tiene procesos en su bandeja'}
        </EstadoVacio>
      ) : escritorio ? (
        <MarcoTabla pie={<Paginador desde={desde} hasta={hasta} total={total} pagina={pagina} paginas={paginas} alCambiar={(p) => cambiar({ pagina: p })} />}>
            <table className="w-full min-w-[820px] border-collapse text-left">
              <caption className="sr-only">{titulo}</caption>
              <thead>
                <tr>
                  {columnas.map((columna) => {
                    const activa = columna.orden && filtros.orden.columna === columna.orden
                    const ariaSort = activa ? (filtros.orden.direccion === 'asc' ? 'ascending' : 'descending') : undefined
                    return (
                      <th key={columna.id} scope="col" aria-sort={ariaSort} className={`${ENCABEZADO_FIJO} px-3 py-1 first:pl-4`}>
                        {columna.orden ? (
                          <Button onPress={() => ordenarPor(columna.orden!)} className="-ml-1 flex min-h-8 max-sm:min-h-9 cursor-pointer items-center gap-1 rounded-lg px-1 hover:text-texto">
                            {columna.titulo}
                            <IconoOrden activa={Boolean(activa)} direccion={filtros.orden.direccion} />
                          </Button>
                        ) : (
                          columna.titulo
                        )}
                      </th>
                    )
                  })}
                </tr>
              </thead>
              <tbody>
                {filas.slice(desde - 1, hasta).map((fila) => (
                  <tr
                    key={fila.proceso.id}
                    onClick={(evento) => {
                      if (!(evento.target as HTMLElement).closest('a,button')) abrir(fila)
                    }}
                    className="cursor-pointer border-b border-linea align-top last:border-b-0 hover:bg-superficie-suave"
                  >
                    {supervisor ? <CeldasSupervisor fila={fila} /> : <CeldasTaller fila={fila} />}
                  </tr>
                ))}
              </tbody>
            </table>
        </MarcoTabla>
      ) : (
        <Tarjetas filas={filas} supervisor={supervisor} orden={filtros.orden}alOrdenar={(orden) => cambiar({ orden })} alAbrir={abrir} />
      )}
    </PaginaListado>
  )
}

function IconoOrden({ activa, direccion }: { activa: boolean; direccion: Direccion }) {
  if (!activa) return <ChevronDown size={16} className="opacity-0" aria-hidden="true" />
  return direccion === 'asc' ? <ChevronUp size={16} className="text-marca" aria-hidden="true" /> : <ChevronDown size={16} className="text-marca" aria-hidden="true" />
}

// Enlace al expediente desde la primera columna: el número de la orden de trabajo, o el aviso de que no la tiene.
function EnlaceOrden({ fila }: { fila: Fila }) {
  return (
    <Link
      to={`/procesos/${fila.proceso.id}`}
      className={fila.ot ? 'whitespace-nowrap text-texto no-underline' : 'whitespace-nowrap text-texto-sec no-underline'}
    >
      {fila.ot ?? 'Sin orden de trabajo'}
    </Link>
  )
}

function CeldasTaller({ fila }: { fila: Fila }) {
  return (
    <>
      <td className="px-3 py-2.5 first:pl-4">
        <EnlaceOrden fila={fila} />
      </td>
      <td className="px-3 py-2.5">
        <CeldaDoble arriba={<span className="font-semibold tracking-wide">{fila.placa}</span>} abajo={fila.sigla} />
      </td>
      <td className="px-3 py-2.5">
        <CeldaDoble
          arriba={<span className="font-medium">{fila.entidad}</span>}
          abajo={fila.contrato ? <span className="flex items-baseline gap-1.5"><Rotulo>Contrato</Rotulo>{fila.contrato}</span> : 'Sin contrato asignado'}
        />
      </td>
      <td className="px-3 py-2.5">{fila.sucursal}</td>
      <td className="px-3 py-2.5">
        <CeldaDoble arriba={fila.fecha} abajo={fila.hora} />
      </td>
      <td className="px-3 py-2.5">
        <div className="flex flex-col items-start gap-1">
          <span className="font-medium">{fila.estado}</span>
          {fila.notaEstado && <span className="text-sm text-texto-sec">{fila.notaEstado}</span>}
          {fila.proceso.estado !== 'anulado' && fila.proceso.estado !== 'entregado' && <TiempoEnEstado tiempo={fila.tiempo} alerta={fila.alertaTiempo} />}
        </div>
      </td>
    </>
  )
}

function CeldasSupervisor({ fila }: { fila: Fila }) {
  return (
    <>
      <td className="px-3 py-2.5 pl-4">
        <EnlaceOrden fila={fila} />
      </td>
      <td className="px-3 py-2.5">
        <CeldaDoble arriba={<span className="font-semibold tracking-wide">{fila.placa}</span>} abajo={fila.sigla} />
      </td>
      <td className="px-3 py-2.5">
        <CeldaDoble arriba={fila.marcaClase} abajo={fila.proceso.ingreso.vehiculo.clase} />
      </td>
      <td className="px-3 py-2.5">{fila.contrato ?? 'Sin contrato asignado'}</td>
      <td className="px-3 py-2.5">{fila.fecha}</td>
      <td className="px-3 py-2.5">{fila.salida ?? <span className="sr-only">Sin salida</span>}</td>
      <td className="px-3 py-2.5 font-medium">{fila.estado}</td>
    </>
  )
}

const OPCIONES_ORDEN_TALLER: { columna: ColumnaOrden; nombre: string }[] = [
  { columna: 'ingreso', nombre: 'Ingreso' },
  { columna: 'ot', nombre: 'Orden de trabajo' },
  { columna: 'vehiculo', nombre: 'Vehículo' },
  { columna: 'entidad', nombre: 'Entidad' },
  { columna: 'estado', nombre: 'Estado' },
]

const OPCIONES_ORDEN_SUPERVISOR: { columna: ColumnaOrden; nombre: string }[] = [
  { columna: 'ingreso', nombre: 'Ingreso' },
  { columna: 'ot', nombre: 'Orden de trabajo' },
  { columna: 'vehiculo', nombre: 'Vehículo' },
  { columna: 'contrato', nombre: 'Contrato' },
  { columna: 'salida', nombre: 'Salida' },
  { columna: 'estado', nombre: 'Estado' },
]

interface PropiedadesTarjetas {
  filas: Fila[]
  supervisor: boolean
  orden: { columna: ColumnaOrden; direccion: Direccion }
  alOrdenar: (orden: { columna: ColumnaOrden; direccion: Direccion }) => void
  alAbrir: (fila: Fila) => void
}

// BAN-04: tarjetas en tablet y celular, con "Ordenar por" y carga de 25 más al llegar al final (BAN-06).
function Tarjetas({ filas, supervisor, orden, alOrdenar, alAbrir }: PropiedadesTarjetas) {
  const [visibles, setVisibles] = useState(POR_PAGINA)
  const centinela = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const elemento = centinela.current
    if (!elemento) return
    const observador = new IntersectionObserver(([entrada]) => {
      if (entrada.isIntersecting) setVisibles((actual) => actual + POR_PAGINA)
    })
    observador.observe(elemento)
    return () => observador.disconnect()
  }, [])

  const opciones = (supervisor ? OPCIONES_ORDEN_SUPERVISOR : OPCIONES_ORDEN_TALLER).flatMap((o) => [
    { id: `${o.columna}-desc`, nombre: o.columna === 'ingreso' || o.columna === 'salida' ? `${o.nombre}, más reciente primero` : `${o.nombre}, descendente` },
    { id: `${o.columna}-asc`, nombre: o.columna === 'ingreso' || o.columna === 'salida' ? `${o.nombre}, más antiguo primero` : `${o.nombre}, ascendente` },
  ])

  return (
    <div className="flex flex-col gap-3">
      <Seleccion
        etiqueta="Ordenar por"
        enLinea
        opciones={opciones}
        valor={`${orden.columna}-${orden.direccion}`}
        alCambiar={(valor) => {
          const [columna, direccion] = valor.split('-') as [ColumnaOrden, Direccion]
          alOrdenar({ columna, direccion })
        }}
        className="sm:max-w-md"
      />
      <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        {filas.slice(0, visibles).map((fila) => {
          // PAT-06: un solo aviso va como etiqueta sobre la tarjeta; varios, como panel de filas dentro de ella.
          const avisos = [...(fila.alertaTiempo ? [fila.alertaTiempo] : []), ...fila.alertas.map((id) => TEXTO_ALERTA[id])]
          return (
            <li
              key={fila.proceso.id}
              onClick={(evento) => {
                if (!(evento.target as HTMLElement).closest('a,button')) alAbrir(fila)
              }}
              className={`cursor-pointer ${avisos.length === 1 ? '' : 'rounded-xl border border-linea bg-superficie p-4'}`}
            >
              <ConAvisos avisos={avisos}>
                <div className="flex flex-col gap-1.5">
                <div className="flex items-baseline justify-between gap-3">
                  <span className="flex shrink-0 items-center gap-x-2">
                    <Link to={`/procesos/${fila.proceso.id}`} className="text-lg font-semibold tracking-wide text-texto no-underline">
                      {fila.placa}
                    </Link>
                    {fila.sigla && <span className="text-sm whitespace-nowrap text-texto-sec">{fila.sigla}</span>}
                  </span>
                  <span className="min-w-0 text-right font-semibold">{fila.estado}</span>
                </div>
                {fila.notaEstado && <span className="text-right text-sm text-texto-sec">{fila.notaEstado}</span>}
                {supervisor ? (
                  <>
                    <span className="text-sm">{fila.marcaClase}</span>
                    <span className="flex flex-wrap gap-x-3 text-sm">
                      <span>{fila.contrato ?? 'Sin contrato asignado'}</span>
                      <span className="text-texto-sec">{fila.ot ? `OT ${fila.ot}` : 'Sin orden de trabajo'}</span>
                    </span>
                    <span className="flex flex-wrap gap-x-3 text-sm text-texto-sec">
                      <span>Ingreso {fila.fecha}</span>
                      {fila.salida && <span>Salida {fila.salida}</span>}
                    </span>
                  </>
                ) : (
                  <>
                    <div className="flex items-center justify-between gap-3 text-sm">
                      <span className="flex flex-wrap gap-x-2">
                        <span className="font-medium">{fila.entidad}</span>
                        <span className="text-texto-sec">{fila.contrato ? `Contrato ${fila.contrato}` : 'Sin contrato asignado'}</span>
                      </span>
                      {fila.proceso.estado !== 'entregado' && fila.proceso.estado !== 'anulado' && <span className="whitespace-nowrap text-texto-sec">{fila.tiempo}</span>}
                    </div>
                    <span className="flex flex-wrap gap-x-3 text-sm">
                      {fila.ot ? (
                        <span>
                          <Rotulo>OT</Rotulo> <span className="font-medium">{fila.ot}</span>
                        </span>
                      ) : (
                        <span className="text-texto-sec">Sin orden de trabajo</span>
                      )}
                    </span>
                    <span className="flex flex-wrap gap-x-3 text-sm text-texto-sec">
                      <span>{fila.sucursal}</span>
                      <span>{`${fila.fecha} ${fila.hora}`}</span>
                    </span>
                  </>
                )}
                </div>
              </ConAvisos>
            </li>
          )
        })}
      </ul>
      {visibles < filas.length && <div ref={centinela} className="h-8" aria-hidden="true" />}
    </div>
  )
}
