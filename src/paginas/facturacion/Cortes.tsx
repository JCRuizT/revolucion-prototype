import { useEffect, useMemo, useState } from 'react'
import { Plus, Search } from 'lucide-react'
import { Button, Input, SearchField } from 'react-aria-components'
import { Link, Navigate, useNavigate, useParams } from 'react-router'
import { Atras } from '../../componentes/Atras'
import { mostrarAviso } from '../../componentes/Avisos'
import { Boton } from '../../componentes/Boton'
import { FilaClicable } from '../../componentes/FilaClicable'
import { BotonDescarga } from '../../componentes/BotonDescarga'
import { ENCABEZADO_FIJO, FILA_ELEGIDA, MarcoTabla, PaginaListado, Paginador } from '../../componentes/Listado'
import { Seleccion } from '../../componentes/Seleccion'
import { Ventana } from '../../componentes/Ventana'
import { VentanaMotivo } from '../../componentes/VentanaMotivo'
import { normalizarTexto } from '../../datos/acciones-oferta'
import { useAlmacen, useUsuarioActual } from '../../datos/almacen'
import {
  confirmarPrefactura,
  corteDe,
  crearCorte,
  nombreCorte,
  ordenesDelCorte,
  TEXTO_COBRO,
  TEXTO_ESTADO_CORTE,
  totalesCorte,
  totalesOrden,
} from '../../datos/facturacion'
import { nombreEstado } from '../../datos/estados'
import { puede } from '../../datos/permisos'
import type { Contrato, Corte, Datos, Entidad, EstadoCorte } from '../../datos/tipos'
import { descargarPrefactura } from '../../documentos/prefactura'
import { fecha, fechaHora, moneda } from '../../utiles/formato'
import { useEscritorio } from '../../utiles/useEscritorio'
import { TablaFicha } from '../maestras/Comunes'
import { EtiquetaEstado, Fila, nombreUsuario, Recuadro } from './Piezas'
import { EstadoVacio } from '../../componentes/EstadoVacio'

const contratoDe = (datos: Datos, corte: Corte) => datos.contratos.find((c) => c.id === corte.contratoId)
const entidadDe = (datos: Datos, corte: Corte) => datos.entidades.find((e) => e.id === contratoDe(datos, corte)?.entidadId)

const POR_PAGINA = 25

interface FilaContrato {
  contrato: Contrato
  entidad?: Entidad
  // Cortes del contrato, el más reciente primero.
  cortes: Corte[]
  abiertos: number
}

const textoAbiertos = (n: number) => `${n} ${n === 1 ? 'abierto' : 'abiertos'}`

function PuntoEstado({ estado }: { estado: EstadoCorte }) {
  return <span aria-hidden="true" className={`size-2 shrink-0 rounded-full ${estado === 'abierto' ? 'bg-semaforo-ambar' : 'bg-semaforo-verde'}`} />
}

function EstadoDelCorte({ estado }: { estado: EstadoCorte }) {
  return (
    <span className="flex items-center gap-2">
      <PuntoEstado estado={estado} />
      {TEXTO_ESTADO_CORTE[estado]}
    </span>
  )
}

// Facturación, Cortes y prefactura: los contratos a la izquierda y los cortes del contrato elegido a la derecha.
// En celular y tableta hay una tarjeta por contrato y sus cortes se abren en una ventana.
export function Cortes() {
  const datos = useAlmacen((estado) => estado.datos)
  const usuario = useUsuarioActual()
  const ejecutar = useAlmacen((estado) => estado.ejecutar)
  const navegar = useNavigate()
  const escritorio = useEscritorio()
  const [busqueda, setBusqueda] = useState('')
  const [estado, setEstado] = useState('todos')
  const [elegido, setElegido] = useState<string | null>(null)
  const [panel, setPanel] = useState(false)
  const [nuevo, setNuevo] = useState<{ contratoId: string | null } | null>(null)
  useEffect(() => {
    document.title = 'Cortes y prefactura'
  }, [])

  const filas = useMemo(() => {
    const ultimo = (f: FilaContrato) => Math.max(0, ...f.cortes.map((c) => new Date(c.creadoEn).getTime()))
    return datos.contratos
      .map((contrato): FilaContrato => {
        const cortes = datos.cortes.filter((c) => c.contratoId === contrato.id).sort((a, b) => new Date(b.creadoEn).getTime() - new Date(a.creadoEn).getTime())
        return { contrato, entidad: datos.entidades.find((e) => e.id === contrato.entidadId), cortes, abiertos: cortes.filter((c) => c.estado === 'abierto').length }
      })
      .filter((f) => f.contrato.activo || f.cortes.length > 0)
      .filter((f) => !busqueda.trim() || normalizarTexto(`${f.entidad?.nombre ?? ''} ${f.entidad?.nombreCorto ?? ''} ${f.contrato.numero} ${f.cortes.map(nombreCorte).join(' ')}`).includes(normalizarTexto(busqueda)))
      .sort((a, b) => Number(b.abiertos > 0) - Number(a.abiertos > 0) || ultimo(b) - ultimo(a) || (a.entidad?.nombreCorto ?? '').localeCompare(b.entidad?.nombreCorto ?? '', 'es'))
  }, [datos, busqueda])

  const seleccionado = filas.find((f) => f.contrato.id === elegido) ?? (escritorio ? filas[0] : undefined)
  const crear = puede(usuario, 'cortes_gestionar', 'crear')
  const abrirNuevo = (contratoId: string | null) => setNuevo({ contratoId })

  const buscador = (
    <SearchField value={busqueda} onChange={setBusqueda} aria-label="Buscar por corte, contrato o entidad" className="group relative w-full">
      <Search size={16} className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-texto-sec" aria-hidden="true" />
      <Input placeholder="Buscar por corte, contrato o entidad" className="h-8 max-sm:h-9  w-full rounded-lg border border-borde bg-superficie pr-3 pl-9 [&::-webkit-search-cancel-button]:hidden " />
    </SearchField>
  )

  return (
    <>
      <PaginaListado>
        <h1 className="sr-only">Cortes y prefactura</h1>
        {escritorio ? (
          <div className="grid min-h-0 flex-1 grid-cols-[340px_minmax(0,1fr)] gap-6">
            <aside aria-label="Contratos" className="flex min-h-0 flex-col gap-3 border-r border-linea pr-5">
              {buscador}
              {filas.length === 0 ? (
                <p className="text-texto-sec">No hay contratos que coincidan</p>
              ) : (
                <ul className="-mr-2 min-h-0 overflow-y-auto pr-2">
                  {filas.map((f) => (
                    <li key={f.contrato.id} className="border-t border-linea first:border-t-0">
                      <Button
                        onPress={() => setElegido(f.contrato.id)}
                        aria-current={seleccionado?.contrato.id === f.contrato.id ? 'true' : undefined}
                        className={`flex min-h-14 w-full cursor-pointer items-center justify-between gap-3 rounded-lg px-3 py-2 text-left ${seleccionado?.contrato.id === f.contrato.id ? FILA_ELEGIDA : 'hover:bg-superficie-suave'}`}
                      >
                        <span className="flex min-w-0 flex-col">
                          <span className="font-semibold text-texto">{f.entidad?.nombreCorto}</span>
                          <span className="text-sm text-texto-sec">{f.contrato.numero}</span>
                        </span>
                        {f.abiertos > 0 && (
                          <span className="flex shrink-0 items-center gap-2 text-sm text-texto-sec">
                            <PuntoEstado estado="abierto" />
                            {textoAbiertos(f.abiertos)}
                          </span>
                        )}
                      </Button>
                    </li>
                  ))}
                </ul>
              )}
            </aside>
            {seleccionado ? (
              <CortesDelContrato
                key={seleccionado.contrato.id}
                datos={datos}
                fila={seleccionado}
                estado={estado}
                alCambiarEstado={setEstado}
                alNuevo={crear ? () => abrirNuevo(seleccionado.contrato.id) : undefined}
                alAbrir={(c) => navegar(`/cortes-y-prefactura/${c.id}`)}
              />
            ) : (
              <EstadoVacio>Elija un contrato para ver sus cortes</EstadoVacio>
            )}
          </div>
        ) : (
          <>
            {buscador}
            {crear && (
              <Boton onPress={() => abrirNuevo(null)} className="w-fit self-end sm:self-start">
                <Plus size={18} aria-hidden="true" />
                Nuevo corte
              </Boton>
            )}
            <p className="text-sm text-texto-sec">{`${filas.length} ${filas.length === 1 ? 'contrato' : 'contratos'}`}</p>
            {filas.length === 0 ? (
              <p className="text-texto-sec">No hay contratos que coincidan</p>
            ) : (
              <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                {filas.map((f) => (
                  <li key={f.contrato.id}>
                    <Button
                      onPress={() => {
                        setElegido(f.contrato.id)
                        setPanel(true)
                      }}
                      className="flex w-full cursor-pointer flex-col gap-1 rounded-xl border border-linea bg-superficie px-4 py-3 text-left"
                    >
                      <span className="font-semibold text-texto">{f.entidad?.nombreCorto}</span>
                      <span className="text-sm text-texto-sec">{f.contrato.numero}</span>
                      <span className="flex items-center gap-2 text-sm text-texto-sec">
                        {f.abiertos > 0 && <PuntoEstado estado="abierto" />}
                        {f.abiertos > 0 ? textoAbiertos(f.abiertos) : 'Sin cortes abiertos'}
                      </span>
                    </Button>
                  </li>
                ))}
              </ul>
            )}
          </>
        )}
      </PaginaListado>
      {!escritorio && panel && seleccionado && (
        <Ventana
          abierta
          alCerrar={() => setPanel(false)}
          titulo={`${seleccionado.entidad?.nombreCorto ?? ''}, ${seleccionado.contrato.numero}`}
          acciones={
            crear && (
              <Boton onPress={() => abrirNuevo(seleccionado.contrato.id)}>
                <Plus size={18} aria-hidden="true" />
                Nuevo corte
              </Boton>
            )
          }
        >
          <div className="flex flex-col gap-3">
            <FiltroEstado estado={estado} alCambiar={setEstado} className="w-full" />
            <TablaFicha
              marco
              filas={seleccionado.cortes.filter((c) => estado === 'todos' || c.estado === estado)}
              clave={(c) => c.id}
              vacio={seleccionado.cortes.length === 0 ? 'Este contrato no tiene cortes' : 'No hay cortes con este estado'}
              columnas={columnasCortes(datos)}
              enlace={(c) => ({ a: `/cortes-y-prefactura/${c.id}`, etiqueta: `Abrir ${nombreCorte(c)}` })}
            />
          </div>
        </Ventana>
      )}
      {nuevo && (
        <VentanaNuevoCorte
          contratoInicial={nuevo.contratoId}
          alCerrar={() => setNuevo(null)}
          alCrear={(contratoId) => {
            let id = ''
            ejecutar((d, ctx) => {
              const r = crearCorte(d, ctx, contratoId)
              id = r.id
              return r.datos
            })
            mostrarAviso('exito', 'Corte creado')
            setNuevo(null)
            navegar(`/cortes-y-prefactura/${id}`)
          }}
        />
      )}
    </>
  )
}

function FiltroEstado({ estado, alCambiar, className }: { estado: string; alCambiar: (estado: string) => void; className: string }) {
  return <Seleccion etiqueta="Estado" etiquetaVisible={false} opciones={[{ id: 'todos', nombre: 'Todos los estados' }, ...Object.entries(TEXTO_ESTADO_CORTE).map(([id, nombre]) => ({ id, nombre }))]} valor={estado} alCambiar={alCambiar} className={className} />
}

function columnasCortes(datos: Datos) {
  return [
    {
      titulo: 'Corte',
      celda: (c: Corte) => (
        <Link to={`/cortes-y-prefactura/${c.id}`} className="font-semibold text-texto no-underline">
          {nombreCorte(c)}
        </Link>
      ),
    },
    { titulo: 'Fecha de creación', celda: (c: Corte) => fecha(c.creadoEn) },
    { titulo: 'Usuario', celda: (c: Corte) => nombreUsuario(datos, c.usuarioId) },
    { titulo: 'Órdenes de trabajo', celda: (c: Corte) => String(ordenesDelCorte(datos, c).length) },
    { titulo: 'Estado', celda: (c: Corte) => <EstadoDelCorte estado={c.estado} /> },
  ]
}

// Cortes del contrato elegido (escritorio): encabezado con el filtro de estado y el botón para crear, y la tabla con su paginador.
function CortesDelContrato({ datos, fila, estado, alCambiarEstado, alNuevo, alAbrir }: { datos: Datos; fila: FilaContrato; estado: string; alCambiarEstado: (estado: string) => void; alNuevo?: () => void; alAbrir: (corte: Corte) => void }) {
  const [pagina, setPagina] = useState(1)
  useEffect(() => setPagina(1), [estado])
  const visibles = fila.cortes.filter((c) => estado === 'todos' || c.estado === estado)
  const paginas = Math.max(1, Math.ceil(visibles.length / POR_PAGINA))
  const actual = visibles.slice((pagina - 1) * POR_PAGINA, pagina * POR_PAGINA)
  const columnas = columnasCortes(datos)
  return (
    <section aria-label={`Cortes de ${fila.entidad?.nombreCorto ?? ''}`} className="flex min-h-0 min-w-0 flex-col gap-3">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
        <h2 className="text-lg font-semibold">{fila.entidad?.nombreCorto}</h2>
        <span className="text-texto-sec">{fila.contrato.numero}</span>
        <div className="ml-auto flex items-center gap-2">
          <FiltroEstado estado={estado} alCambiar={alCambiarEstado} className="w-52" />
          {alNuevo && (
            <Boton onPress={alNuevo}>
              <Plus size={18} aria-hidden="true" />
              Nuevo corte
            </Boton>
          )}
        </div>
      </div>
      {visibles.length === 0 ? (
        <p className="text-texto-sec">{fila.cortes.length === 0 ? 'Este contrato no tiene cortes' : 'No hay cortes con este estado'}</p>
      ) : (
        <MarcoTabla pie={<Paginador desde={(pagina - 1) * POR_PAGINA + 1} hasta={Math.min(pagina * POR_PAGINA, visibles.length)} total={visibles.length} pagina={pagina} paginas={paginas} alCambiar={setPagina} />}>
          <table className="w-full text-left">
            <thead>
              <tr>
                {columnas.map((c) => (
                  <th key={c.titulo} className={`${ENCABEZADO_FIJO} px-3 py-2 first:pl-4 ${c.titulo === 'Órdenes de trabajo' ? 'text-right' : ''}`}>
                    {c.titulo}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {actual.map((corte) => (
                <FilaClicable key={corte.id} alAbrir={() => alAbrir(corte)} className="border-t border-linea">
                  {columnas.map((c) => (
                    <td key={c.titulo} className={`px-3 py-3 first:pl-4 ${c.titulo === 'Órdenes de trabajo' ? 'text-right' : ''}`}>
                      {c.celda(corte)}
                    </td>
                  ))}
                </FilaClicable>
              ))}
            </tbody>
          </table>
        </MarcoTabla>
      )}
    </section>
  )
}

// PRF-03 punto 1: se elige el contrato y el sistema asigna el siguiente número. Si se abre desde un contrato, ya viene elegido.
function VentanaNuevoCorte({ contratoInicial, alCerrar, alCrear }: { contratoInicial: string | null; alCerrar: () => void; alCrear: (contratoId: string) => void }) {
  const datos = useAlmacen((estado) => estado.datos)
  const [contratoId, setContratoId] = useState<string | null>(contratoInicial)
  const contrato = datos.contratos.find((c) => c.id === contratoId)
  const numero = contratoId ? Math.max(0, ...datos.cortes.filter((c) => c.contratoId === contratoId).map((c) => c.numero)) + 1 : null
  return (
    <Ventana
      abierta
      alCerrar={alCerrar}
      titulo="Nuevo corte"
      acciones={
        <>
          <Boton variante="secundario" onPress={alCerrar}>
            Cancelar
          </Boton>
          <Boton isDisabled={!contratoId} onPress={() => contratoId && alCrear(contratoId)}>
            Crear corte
          </Boton>
        </>
      }
    >
      <div className="flex flex-col gap-4">
        <Seleccion etiqueta="Contrato" obligatorio opciones={datos.contratos.filter((c) => c.activo).map((c) => ({ id: c.id, nombre: `${c.numero}, ${datos.entidades.find((e) => e.id === c.entidadId)?.nombreCorto ?? ''}` }))} valor={contratoId} alCambiar={setContratoId} />
        {contrato && numero && <p className="font-semibold">{`Corte ${numero}`}</p>}
      </div>
    </Ventana>
  )
}

type VentanaCorte = 'prefactura' | null

// Página de un corte: encabezado, órdenes de trabajo, avance con su historial y descarga de la prefactura.
export function CortePagina() {
  const { id } = useParams()
  const datos = useAlmacen((estado) => estado.datos)
  const usuario = useUsuarioActual()
  const ejecutar = useAlmacen((estado) => estado.ejecutar)
  const [ventana, setVentana] = useState<VentanaCorte>(null)
  const corte = corteDe(datos, id)
  useEffect(() => {
    if (corte) document.title = nombreCorte(corte)
  }, [corte])
  if (!usuario) return null
  if (!corte || !(puede(usuario, 'cortes_consultar') || puede(usuario, 'cortes_gestionar'))) return <Navigate to="/cortes-y-prefactura" replace />

  const contrato = contratoDe(datos, corte)
  const entidad = entidadDe(datos, corte)
  const ordenes = ordenesDelCorte(datos, corte)
  const totales = totalesCorte(datos, corte)
  const gestiona = puede(usuario, 'cortes_gestionar')
  const prefactura = gestiona && puede(usuario, 'cortes_gestionar', 'prefacturar')
  const descarga = (gestiona && puede(usuario, 'cortes_gestionar', 'descargar')) || puede(usuario, 'cortes_consultar')

  return (
    <div className="@container mx-auto flex w-full max-w-[80rem] flex-col gap-4">
      <div className="flex flex-col gap-1">
        <Atras to="/cortes-y-prefactura" texto="Cortes y prefactura" />
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-3">
            <h1 className="titulo-pagina">{nombreCorte(corte)}</h1>
            <EtiquetaEstado texto={TEXTO_ESTADO_CORTE[corte.estado]} />
          </div>
          <div className="flex flex-wrap justify-end gap-2 empty:hidden">
            {prefactura && corte.estado === 'abierto' && (
              <Boton isDisabled={ordenes.length === 0} ocultarSiInactivo onPress={() => setVentana('prefactura')}>
                Confirmar prefactura
              </Boton>
            )}
            {descarga && ordenes.length > 0 && <BotonDescarga texto="Descargar prefactura" generar={() => descargarPrefactura(datos, corte)} />}
          </div>
        </div>
      </div>

      <div className="grid items-start gap-4 @[720px]:grid-cols-2">
        <Recuadro titulo="Datos del corte">
          <dl>
            <Fila etiqueta="Entidad">{entidad?.nombre}</Fila>
            <Fila etiqueta="Contrato">{contrato?.numero}</Fila>
            <Fila etiqueta="Fecha de creación">{fecha(corte.creadoEn)}</Fila>
            <Fila etiqueta="Creado por">{nombreUsuario(datos, corte.usuarioId)}</Fila>
          </dl>
        </Recuadro>
        <Recuadro titulo="Totales">
          <dl>
            <Fila etiqueta="Órdenes de trabajo">{String(ordenes.length)}</Fila>
            <Fila etiqueta="Subtotal sin IVA">{moneda(totales.subtotal)}</Fila>
            <Fila etiqueta="IVA">{moneda(totales.iva)}</Fila>
            <Fila etiqueta="Total con IVA">{moneda(totales.total)}</Fila>
          </dl>
        </Recuadro>
      </div>

      <Recuadro titulo="Órdenes de trabajo">
        {ordenes.length === 0 ? (
          <EstadoVacio>Este corte no tiene órdenes de trabajo</EstadoVacio>
        ) : (
          <TablaFicha
            marco
            filas={ordenes}
            clave={(p) => p.id}
            vacio=""
            ruta={(p) => `/procesos/${p.id}`}
            columnas={[
              {
                titulo: 'Orden de trabajo',
                celda: (p) => (
                  <Link to={`/procesos/${p.id}`} className="font-semibold text-texto no-underline">
                    {String(p.ot?.numero)}
                  </Link>
                ),
              },
              { titulo: 'Vehículo', celda: (p) => p.ingreso.vehiculo.placa },
              { titulo: 'Dependencia', celda: (p) => datos.dependencias.find((d) => d.id === p.ot?.dependenciaId)?.nombre ?? '' },
              { titulo: 'Estado del proceso', celda: (p) => nombreEstado(p.estado) },
              { titulo: 'Situación de cobro', celda: (p) => (p.ot ? TEXTO_COBRO[p.ot.situacionCobro] : '') },
              { titulo: 'Valor con IVA', celda: (p) => moneda(totalesOrden(p).total) },
            ]}
          />
        )}
      </Recuadro>

      <Recuadro titulo="Historial">
        <ol className="flex flex-col divide-y divide-linea">
          {[...corte.historial].reverse().map((e, i) => (
            <li key={i} className="flex flex-col gap-0.5 py-2 first:pt-0">
              <span className="font-medium">{e.texto}</span>
              <span className="text-sm text-texto-sec">{`${fechaHora(e.fecha)}, ${nombreUsuario(datos, e.usuarioId)}`}</span>
            </li>
          ))}
        </ol>
      </Recuadro>

      {ventana === 'prefactura' && (
        <VentanaMotivo
          abierta
          alCerrar={() => setVentana(null)}
          titulo={`Confirmar la prefactura del ${nombreCorte(corte).toLowerCase()}`}
          sinMotivo
          usuarioId={usuario.id}
          textoConfirmar="Confirmar prefactura"
          alConfirmar={() => {
            ejecutar((d, ctx) => confirmarPrefactura(d, ctx, corte.id))
            mostrarAviso('exito', `${nombreCorte(corte)} prefacturado`)
            setVentana(null)
          }}
        />
      )}
    </div>
  )
}
