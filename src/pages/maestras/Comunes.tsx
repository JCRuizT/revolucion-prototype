import { Fragment, useEffect, useMemo, useState, type CSSProperties, type ReactNode } from 'react'
import { ChevronDown, ChevronRight, ChevronUp, Plus, Search, TriangleAlert } from 'lucide-react'
import { Link, useNavigate, useSearchParams } from 'react-router'
import { Button, Input, SearchField, Tab, TabList, TabPanel, Tabs } from 'react-aria-components'
import { CajaAlAlto } from '../../components/CajaAlAlto'
import { AreaTexto } from '../../components/AreaTexto'
import { mostrarAviso } from '../../components/Avisos'
import { Boton } from '../../components/Boton'
import { ConPie, irAlPrimerError } from '../../components/ConPie'
import { Campo } from '../../components/Campo'
import { Casilla } from '../../components/Casilla'
import { FilaClicable } from '../../components/FilaClicable'
import { ENCABEZADO_FIJO, MarcoTabla, PaginaListado, Paginador, PieFijo } from '../../components/Listado'
import { Segmentado } from '../../components/Segmentado'
import { Seleccion, type Opcion } from '../../components/Seleccion'
import { VentanaMotivo } from '../../components/VentanaMotivo'
import { Atras } from '../../components/Atras'
import { useAjusteTabla } from '../../components/useAjusteTabla'
import { normalizarTexto } from '../../data/acciones-oferta'
import { cambiarEstadoRegistro, procesosEnCurso, type Maestra } from '../../data/acciones-maestras'
import { useAlmacen } from '../../data/almacen'
import type { Datos, EventoMaestra, Usuario } from '../../data/types'
import { fechaHora, nombreCompleto } from '../../utils/formato'
import { useEscritorio } from '../../utils/useEscritorio'
import { AccionesDePagina } from '../../components/AccionesDePagina'
import { BarraDeAcciones } from '../../components/BarraDeAcciones'
import { EncabezadoDeFicha } from '../../components/EncabezadoDeFicha'
import { EstadoVacio } from '../../components/EstadoVacio'
import { CAJA_BUSQUEDA, CAMPO_BUSQUEDA, CONTADOR_PESTANA, ICONO_BUSQUEDA, LISTA_PESTANAS, PESTANA, claseBoton } from '../../components/styles'

// PAT-07: listados a pantalla completa, fichas en página propia con pestañas y formularios por especificación de campos.

const POR_PAGINA = 25

export interface Columna<T> {
  titulo: string
  valor: (fila: T) => ReactNode
  ordenar?: (fila: T) => string
  derecha?: boolean
  // Columna con botones: casi sin margen vertical, para que no agranden la fila.
  acciones?: boolean
}

export function ListadoMaestra<T extends { id: string }>({
  titulo,
  filas,
  textoBusqueda,
  activo,
  columnas,
  ruta,
  nuevo,
  acciones,
  accionesPagina,
  filtros,
  marcador = 'Buscar por nombre',
  tarjeta,
}: {
  titulo: string
  filas: T[]
  textoBusqueda: (fila: T) => string
  activo: (fila: T) => boolean
  columnas: Columna<T>[]
  ruta?: (fila: T) => string
  nuevo?: { texto: string; ruta?: string; alPresionar?: () => void }
  // "acciones" son filtros propios de la lista. "accionesPagina" son botones de toda la página y van arriba con "+ Nuevo".
  acciones?: ReactNode
  accionesPagina?: ReactNode
  filtros?: (fila: T) => boolean
  filtrosVisibles?: ReactNode
  marcador?: string
  tarjeta: (fila: T) => { titulo: ReactNode; lineas: ReactNode[] }
}) {
  const escritorio = useEscritorio()
  const navegar = useNavigate()
  const [busqueda, setBusqueda] = useState('')
  const [estado, setEstado] = useState<'activos' | 'inactivos' | 'todos'>('activos')
  const [orden, setOrden] = useState<{ columna: number; asc: boolean }>({
    columna: 0,
    asc: true,
  })
  const [pagina, setPagina] = useState(0)

  useEffect(() => {
    document.title = titulo
  }, [titulo])
  useEffect(() => setPagina(0), [busqueda, estado])

  const visibles = useMemo(() => {
    const lista = filas
      .filter((f) => !busqueda.trim() || normalizarTexto(textoBusqueda(f)).includes(normalizarTexto(busqueda)))
      .filter((f) => (estado === 'todos' ? true : estado === 'activos' ? activo(f) : !activo(f)))
      .filter((f) => (filtros ? filtros(f) : true))
    const criterio = columnas[orden.columna]?.ordenar
    return criterio ? [...lista].sort((a, b) => criterio(a).localeCompare(criterio(b), 'es', { numeric: true }) * (orden.asc ? 1 : -1)) : lista
  }, [filas, busqueda, estado, filtros, textoBusqueda, activo, columnas, orden])

  const paginas = Math.max(1, Math.ceil(visibles.length / POR_PAGINA))
  const pagina_ = visibles.slice(pagina * POR_PAGINA, (pagina + 1) * POR_PAGINA)

  const hasta = Math.min((pagina + 1) * POR_PAGINA, visibles.length)

  const botonNuevo = nuevo ? (
    nuevo.ruta ? (
      <Link to={nuevo.ruta} className={`${claseBoton('principal')} whitespace-nowrap`}>
        <Plus size={16} aria-hidden="true" />
        {nuevo.texto}
      </Link>
    ) : (
      <Boton onPress={nuevo.alPresionar} className="whitespace-nowrap">
        <Plus size={16} aria-hidden="true" />
        {nuevo.texto}
      </Boton>
    )
  ) : null

  return (
    <PaginaListado>
      <h1 className="sr-only">{titulo}</h1>
      <div className="flex flex-wrap items-center gap-2">
        <SearchField value={busqueda} onChange={setBusqueda} aria-label={marcador} className={CAJA_BUSQUEDA}>
          <Search size={16} className={ICONO_BUSQUEDA} aria-hidden="true" />
          <Input placeholder={marcador} className={CAMPO_BUSQUEDA} />
        </SearchField>
        <Segmentado
          etiqueta="Estado"
          opciones={[
            { id: 'activos', nombre: 'Activos' },
            { id: 'inactivos', nombre: 'Inactivos' },
            { id: 'todos', nombre: 'Todos' },
          ]}
          valor={estado}
          alCambiar={setEstado}
          repartido
        />
        {acciones && <div className="flex w-full gap-2 sm:contents [&>*]:min-w-0 [&>*]:flex-1 sm:[&>*]:flex-none">{acciones}</div>}
        {(botonNuevo || accionesPagina) && (
          <AccionesDePagina>
            {accionesPagina}
            {botonNuevo}
          </AccionesDePagina>
        )}
      </div>
      {!escritorio && <p className="text-sm text-texto-sec">{`${visibles.length} ${visibles.length === 1 ? 'registro' : 'registros'}`}</p>}
      {visibles.length === 0 ? (
        <EstadoVacio>No hay registros con estos filtros.</EstadoVacio>
      ) : escritorio ? (
        <MarcoTabla pie={<Paginador desde={pagina * POR_PAGINA + 1} hasta={hasta} total={visibles.length} pagina={pagina + 1} paginas={paginas} alCambiar={(p) => setPagina(p - 1)} />}>
          <table className="w-full text-left">
            <thead>
              <tr>
                {columnas.map((c, i) => (
                  <th key={c.titulo} className={`${ENCABEZADO_FIJO} px-3 py-2 first:pl-4 ${c.derecha ? 'text-right' : ''}`} aria-sort={orden.columna === i ? (orden.asc ? 'ascending' : 'descending') : undefined}>
                    {c.ordenar ? (
                      <Button
                        onPress={() =>
                          setOrden((o) => ({
                            columna: i,
                            asc: o.columna === i ? !o.asc : true,
                          }))
                        }
                        className="inline-flex max-sm:min-h-9 cursor-pointer items-center gap-1 font-semibold"
                      >
                        {c.titulo}
                        {orden.columna === i && (orden.asc ? <ChevronUp size={16} aria-hidden="true" /> : <ChevronDown size={16} aria-hidden="true" />)}
                      </Button>
                    ) : (
                      c.titulo
                    )}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {pagina_.map((f) => (
                <FilaClicable key={f.id} alAbrir={ruta ? () => navegar(ruta(f)) : undefined} className={`border-t border-linea align-middle ${activo(f) ? '' : 'text-texto-sec'}`}>
                  {columnas.map((c, i) => (
                    <td key={c.titulo} className={`px-3 first:pl-4 ${c.acciones ? 'py-1' : 'py-2.5'} ${c.derecha ? 'text-right' : ''}`}>
                      {i === 0 && ruta ? (
                        <Link to={ruta(f)} className="font-semibold text-texto no-underline">
                          {c.valor(f)}
                        </Link>
                      ) : (
                        c.valor(f)
                      )}
                    </td>
                  ))}
                </FilaClicable>
              ))}
            </tbody>
          </table>
        </MarcoTabla>
      ) : (
        <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          {pagina_.map((f) => {
            const t = tarjeta(f)
            const contenido = (
              <>
                <span className="font-semibold text-texto">{t.titulo}</span>
                {t.lineas.map((l, i) => (
                  <span key={i} className="text-sm text-texto-sec">
                    {l}
                  </span>
                ))}
              </>
            )
            return (
              <li key={f.id}>
                {ruta ? (
                  <Link to={ruta(f)} className="flex flex-col gap-1 rounded-xl border border-linea bg-superficie px-4 py-3 text-texto no-underline">
                    {contenido}
                  </Link>
                ) : (
                  <div className="flex flex-col gap-1 rounded-xl border border-linea bg-superficie px-4 py-3">{contenido}</div>
                )}
              </li>
            )
          })}
        </ul>
      )}
      {!escritorio && paginas > 1 && (
        <PieFijo>
          <Paginador desde={pagina * POR_PAGINA + 1} hasta={hasta} total={visibles.length} pagina={pagina + 1} paginas={paginas} alCambiar={(p) => setPagina(p - 1)} />
        </PieFijo>
      )}
    </PaginaListado>
  )
}

// ---------- Formularios ----------

export type Valores = Record<string, string | boolean>

export interface CampoSpec {
  id: string
  etiqueta: string
  tipo: 'texto' | 'area' | 'seleccion' | 'si_no' | 'numero'
  obligatorio?: boolean
  opciones?: Opcion[]
  descripcion?: string
  maximo?: number
  visible?: (valores: Valores) => boolean
  validar?: (valor: string | boolean, valores: Valores) => string | undefined
  ancho?: 'completo'
}

export function validarCampos(campos: CampoSpec[], valores: Valores): Record<string, string> {
  const errores: Record<string, string> = {}
  for (const c of campos) {
    if (c.visible && !c.visible(valores)) continue
    const v = valores[c.id]
    if (c.obligatorio && c.tipo !== 'si_no' && (v === undefined || String(v).trim() === '')) errores[c.id] = `Complete ${c.etiqueta.toLowerCase()}`
    else if (c.validar) {
      const e = c.validar(v, valores)
      if (e) errores[c.id] = e
    }
  }
  return errores
}

export function CamposMaestra({ campos, valores, alCambiar, errores }: { campos: CampoSpec[]; valores: Valores; alCambiar: (id: string, valor: string | boolean) => void; errores: Record<string, string> }) {
  return (
    <div className="fila-campos sm:grid-cols-2">
      {campos
        .filter((c) => !c.visible || c.visible(valores))
        .map((c) => {
          const clase = c.ancho === 'completo' || c.tipo === 'area' || c.tipo === 'si_no' ? 'sm:col-span-2' : ''
          if (c.tipo === 'area') {
            return (
              <div key={c.id} className={`campo-envoltura ${clase}`}>
                <AreaTexto etiqueta={c.etiqueta} obligatorio={c.obligatorio} opcional={!c.obligatorio} valor={String(valores[c.id] ?? '')} alCambiar={(v) => alCambiar(c.id, v)} error={errores[c.id]} maximo={c.maximo ?? 250} descripcion={c.descripcion} />
              </div>
            )
          }
          if (c.tipo === 'seleccion') {
            return (
              <div key={c.id} className={`campo-envoltura ${clase}`}>
                <Seleccion etiqueta={c.etiqueta} obligatorio={c.obligatorio} opciones={c.opciones ?? []} valor={(valores[c.id] as string) || null} alCambiar={(v) => alCambiar(c.id, v)} error={errores[c.id]} />
              </div>
            )
          }
          if (c.tipo === 'si_no') {
            return (
              <div key={c.id} className={`campo-envoltura ${clase}`}>
                <ConPie error={errores[c.id]} suelto alerta>
                  <div>
                    <Casilla marcada={Boolean(valores[c.id])} alCambiar={(v) => alCambiar(c.id, v)}>
                      {c.etiqueta}
                    </Casilla>
                  </div>
                </ConPie>
                {c.descripcion && <p className="pl-8 text-sm text-texto-sec">{c.descripcion}</p>}
              </div>
            )
          }
          return (
            <div key={c.id} className={`campo-envoltura ${clase}`}>
              <Campo
                nombre={c.id}
                etiqueta={c.etiqueta}
                obligatorio={c.obligatorio}
                valor={String(valores[c.id] ?? '')}
                alCambiar={(v) => alCambiar(c.id, c.tipo === 'numero' ? v.replace(/[^\d]/g, '') : v)}
                error={errores[c.id]}
                maximo={c.maximo ?? 120}
                modoTeclado={c.tipo === 'numero' ? 'numeric' : undefined}
                descripcion={c.descripcion}
              />
            </div>
          )
        })}
    </div>
  )
}

// Formulario de un registro grande en página propia ("+ Nuevo" y "Modificar", PAT-07).
export function PaginaFormulario({ titulo, volver, campos, inicial, alGuardar, textoVolver }: { titulo: string; volver: string; textoVolver: string; campos: CampoSpec[]; inicial: Valores; alGuardar: (valores: Valores) => string | void }) {
  const navegar = useNavigate()
  const [valores, setValores] = useState<Valores>(inicial)
  const [errores, setErrores] = useState<Record<string, string>>({})
  useEffect(() => {
    document.title = titulo
  }, [titulo])
  const guardar = () => {
    const encontrados = validarCampos(campos, valores)
    setErrores(encontrados)
    if (Object.keys(encontrados).length > 0) return irAlPrimerError()
    const destino = alGuardar(valores)
    navegar(destino ?? volver)
  }
  return (
    <div className="mx-auto flex w-full max-w-[60rem] flex-1 flex-col gap-4">
      <div className="flex flex-col gap-1">
        <Atras to={volver} texto={textoVolver} />
        <h1 className="titulo-pagina">{titulo}</h1>
      </div>
      <section>
        <CamposMaestra campos={campos} valores={valores} alCambiar={(id, v) => setValores((x) => ({ ...x, [id]: v }))} errores={errores} />
      </section>
      <BarraDeAcciones className="mt-auto">
        <Link to={volver} className={claseBoton('secundario')}>
          Cancelar
        </Link>
        <Boton onPress={guardar}>Guardar</Boton>
      </BarraDeAcciones>
    </div>
  )
}

// ---------- Fichas ----------

export function FichaMaestra({
  volver,
  textoVolver,
  titulo,
  subtitulo,
  activo,
  pestanas,
  femenino = false,
  banda,
  acciones,
  pestanaActual,
  alCambiarPestana,
}: {
  volver: string
  textoVolver: string
  titulo: string
  subtitulo?: string
  activo: boolean
  pestanas: {
    id: string
    nombre: string
    contenido: ReactNode
    contador?: number
    // Acción de la pestaña: va a la derecha de la línea de pestañas y solo se ve con esa pestaña abierta.
    accion?: ReactNode
    // La pestaña es una tabla: en escritorio la ficha cabe en la pantalla y se desplazan sus filas.
    soloTablas?: boolean
  }[]
  femenino?: boolean
  // Con banda, la ficha usa la disposición de dos paneles: encabezado con los datos y las cifras en una banda, y las pestañas debajo con su contador.
  banda?: ReactNode
  acciones?: ReactNode
  // Para quien controla la pestaña abierta (por ejemplo, para avisar de cambios sin guardar antes de salir de ella).
  pestanaActual?: string
  alCambiarPestana?: (id: string) => void
}) {
  const [parametros, setParametros] = useSearchParams()
  const pedida = pestanaActual ?? parametros.get('pestana')
  const pestana = pestanas.some((p) => p.id === pedida) ? pedida! : pestanas[0].id
  const cambiarPestana = (clave: string) => (alCambiarPestana ? alCambiarPestana(clave) : setParametros({ pestana: clave }, { replace: true }))
  useEffect(() => {
    document.title = titulo
  }, [titulo])
  const estado = activo ? (femenino ? 'Activa' : 'Activo') : femenino ? 'Inactiva' : 'Inactivo'
  const listaTabs = (clase: string) => (
    <TabList aria-label={`Secciones de ${titulo}`} className={clase}>
      {pestanas.map((p) => (
        <Tab key={p.id} id={p.id} className={PESTANA}>
          {p.nombre}
          {p.contador !== undefined && <span className={CONTADOR_PESTANA}>{p.contador}</span>}
        </Tab>
      ))}
    </TabList>
  )
  if (banda !== undefined) {
    const soloTablas = Boolean(pestanas.find((p) => p.id === pestana)?.soloTablas)
    return (
      <div className="mx-auto flex w-full max-w-[80rem] flex-1 flex-col gap-3">
        <Atras to={volver} texto={textoVolver} />
        <EncabezadoDeFicha titulo={titulo} estado={estado} subtitulo={subtitulo} acciones={acciones}>
          {banda}
        </EncabezadoDeFicha>
        <CajaAlAlto activa={soloTablas} minimo="lg:min-h-[13rem]">
        {pestanas.length === 1 ? (
          // Con una sola sección no hay pestañas: el panel lleva su título.
          <section aria-label={pestanas[0].nombre} className="flex min-h-0 flex-col overflow-clip rounded-xl border border-linea bg-superficie">
            <div className="flex min-h-10 shrink-0 flex-wrap items-center justify-between gap-2 border-b border-linea px-4 py-1 lg:px-6">
              <h2 className="text-lg font-semibold">
                {pestanas[0].nombre}
                {pestanas[0].contador !== undefined && <span className="ml-1.5 text-sm font-medium text-texto-sec">{pestanas[0].contador}</span>}
              </h2>
              {pestanas[0].accion}
            </div>
            <div data-desplaza={soloTablas || undefined} className={soloTablas ? 'min-h-0 lg:overflow-y-auto' : ''}>{pestanas[0].contenido}</div>
          </section>
        ) : (
          <Tabs selectedKey={pestana} onSelectionChange={(clave) => cambiarPestana(String(clave))} className="flex min-h-0 flex-col overflow-clip rounded-xl border border-linea bg-superficie">
            <div className="flex shrink-0 flex-col border-b border-linea sm:flex-row sm:items-end sm:justify-between sm:gap-3 sm:pr-4 sm:pl-2 lg:pr-6 lg:pl-4">
              {listaTabs(`${LISTA_PESTANAS} max-sm:px-1`)}
              {pestanas.find((p) => p.id === pestana)?.accion && <div className="flex shrink-0 items-center justify-end border-linea px-4 py-1 max-sm:border-t sm:p-0 sm:pb-1">{pestanas.find((p) => p.id === pestana)?.accion}</div>}
            </div>
            {pestanas.map((p) => (
              <TabPanel key={p.id} id={p.id} data-desplaza={p.soloTablas || undefined} className={`outline-none ${p.soloTablas ? 'min-h-0 lg:overflow-y-auto' : ''}`}>
                {p.contenido}
              </TabPanel>
            ))}
          </Tabs>
        )}
        </CajaAlAlto>
      </div>
    )
  }
  return (
    <div className="mx-auto flex w-full max-w-[80rem] flex-col gap-3">
      <Atras to={volver} texto={textoVolver} />
      <EncabezadoDeFicha titulo={titulo} estado={estado} subtitulo={subtitulo} acciones={acciones} />
      <Tabs selectedKey={pestana} onSelectionChange={(clave) => setParametros({ pestana: String(clave) }, { replace: true })} className="flex flex-col gap-4">
        {listaTabs(`${LISTA_PESTANAS} -mx-4 border-b border-linea px-4 lg:mx-0 lg:px-0`)}
        {pestanas.map((p) => (
          <TabPanel key={p.id} id={p.id} className="flex flex-col gap-4 outline-none">
            {p.contenido}
          </TabPanel>
        ))}
      </Tabs>
    </div>
  )
}

// Un correo largo pasa de renglón en la arroba o antes de un punto, no a mitad de palabra.
function partirCorreos(texto: string): ReactNode {
  return texto.split(/(?<=@)|(?=\.)/).map((trozo, i) => (
    <Fragment key={i}>
      {i > 0 && <wbr />}
      {trozo}
    </Fragment>
  ))
}

// Banda del encabezado de la ficha: los datos de la sede a la izquierda y las cifras de monitoreo a la derecha.
export function BandaFicha({ datos, cifras = [] }: { datos: [string, ReactNode][]; cifras?: [string, ReactNode][] }) {
  const columnas = Math.min(4, Math.max(2, datos.length))
  return (
    <div className="flex flex-col lg:flex-row">
      <dl className="rejilla-datos min-w-0 gap-y-1.5! px-4 py-2 lg:flex-[3] lg:px-6" style={{ '--cols': columnas } as CSSProperties}>
        {datos.map(([e, v]) => (
          <div key={e} className={`flex min-w-0 flex-col ${typeof v === 'string' && v.includes('@') ? 'max-sm:col-span-full' : ''}`}>
            <dt className="text-sm text-texto-sec">{e}</dt>
            <dd className="font-medium break-words">{v === undefined || v === '' ? 'Sin registrar' : typeof v === 'string' && v.includes('@') ? partirCorreos(v) : v}</dd>
          </div>
        ))}
      </dl>
      {cifras.length > 0 && (
        <dl className="grid min-w-0 grid-cols-3 gap-x-6 gap-y-3 border-t border-linea bg-superficie-suave px-4 py-2 lg:flex-[2] lg:border-t-0 lg:border-l lg:px-6">
          {cifras.map(([e, n]) => (
            <div key={e} className="flex min-w-0 flex-col">
              <dt className="text-sm text-texto-sec">{e}</dt>
              <dd className="text-xl font-semibold">{n}</dd>
            </div>
          ))}
        </dl>
      )}
    </div>
  )
}

export interface ColumnaFicha<T> {
  titulo: string
  celda: (fila: T) => ReactNode
  // Por defecto el texto no se parte; con "ajustar" la celda puede ocupar varias líneas.
  ajustar?: boolean
  // Columna de acciones de la fila: su encabezado no se ve, va alineada a la derecha y en celular queda debajo de los datos.
  acciones?: boolean
}

// Tabla de una pestaña de la ficha: se desplaza por dentro y deja fijo el encabezado de las columnas.
// Con "marco" lleva borde y encabezado suave (tabla suelta, fuera de un panel); con "enlace" cada fila termina en un chevron que abre su ficha.
export function TablaFicha<T>({
  columnas,
  filas,
  clave,
  vacio,
  marco = false,
  enlace,
  ruta,
  nuevaPestana = false,
  claseFila,
}: {
  columnas: ColumnaFicha<T>[]
  filas: T[]
  clave: (fila: T) => string
  vacio: string
  marco?: boolean
  enlace?: (fila: T) => { a: string; etiqueta: string }
  // Destino al hacer clic en la fila, sin chevron. Con "enlace" no hace falta.
  ruta?: (fila: T) => string | undefined
  // El clic en la fila abre el destino en otra pestaña.
  nuevaPestana?: boolean
  claseFila?: (fila: T) => string
}) {
  const navegar = useNavigate()
  const abrirFila = (f: T) => {
    const a = enlace?.(f).a ?? ruta?.(f)
    if (!a) return undefined
    return () => {
      if (nuevaPestana) window.open(a, '_blank', 'noreferrer')
      else navegar(a)
    }
  }
  const datos = columnas.filter((c) => !c.acciones)
  const acciones = columnas.find((c) => c.acciones)
  const { caja, ajuste } = useAjusteTabla(`${columnas.length}-${filas.length}`)
  // Ajustada: los textos largos y los encabezados pasan a dos líneas; las cifras y los textos cortos siguen en una.
  const seParte = (valor: ReactNode) => ajuste === 'ajustada' && (typeof valor !== 'string' || valor.length > 14)
  return (
    <div ref={caja} className={`@container ${marco ? 'overflow-clip rounded-xl border border-linea' : ''}`}>      {filas.length === 0 ? (
        <EstadoVacio sinCaja>{vacio}</EstadoVacio>
      ) : (
        <>
          {/* Caja angosta (celular): cada fila es un bloque con su primer dato como título y los demás con su rótulo. */}
          <ul className={ajuste === 'fichas' ? '' : '@[40rem]:hidden'}>
            {filas.map((f) => (
              <FilaClicable como="li" key={clave(f)} alAbrir={abrirFila(f)} className={`flex flex-col gap-1.5 border-b border-linea px-4 py-3 last:border-b-0 ${claseFila?.(f) ?? ''}`}>
                <span className="font-semibold">{datos[0].celda(f)}</span>
                <dl className="grid grid-cols-2 gap-x-4 gap-y-1.5 @[30rem]:grid-cols-4">
                  {datos.slice(1).map((c) => {
                    const valor = c.celda(f)
                    if (valor === '' || valor === null || valor === undefined || valor === false) return null
                    return (
                      <div key={c.titulo} className={`flex min-w-0 flex-col ${c.ajustar ? 'col-span-2' : ''}`}>
                        <dt className="text-sm text-texto-sec">{c.titulo}</dt>
                        <dd className="break-words">{valor}</dd>
                      </div>
                    )
                  })}
                </dl>
                {acciones && <div className="flex items-center gap-2 pt-1">{acciones.celda(f)}</div>}
              </FilaClicable>
            ))}
          </ul>
          <div className={`hidden overflow-x-auto lg:[[data-desplaza]_&]:overflow-x-clip ${ajuste === 'fichas' ? '' : '@[40rem]:block'}`}>
            <table className="w-full text-left">
              <thead>
                <tr>
                  {datos.map((c) => (
                    <th key={c.titulo} scope="col" className={`sticky top-0 z-10 px-3 py-2 shadow-[inset_0_-1px_0_var(--color-linea)] first:pl-4 lg:first:pl-6 ${ajuste === 'ajustada' ? 'px-2! align-bottom' : 'whitespace-nowrap'}`}>
                      {c.titulo}
                    </th>
                  ))}
                  {acciones && (
                    <th scope="col" className={`sticky top-0 z-10 px-3 py-2 shadow-[inset_0_-1px_0_var(--color-linea)] last:pr-4 lg:last:pr-6`}>
                      <span className="sr-only">{acciones.titulo}</span>
                    </th>
                  )}
                  {enlace && (
                    <th scope="col" className={`sticky top-0 z-10 w-10 px-3 py-2 shadow-[inset_0_-1px_0_var(--color-linea)] last:pr-4 lg:last:pr-6`}>
                      <span className="sr-only">Abrir</span>
                    </th>
                  )}
                </tr>
              </thead>
              <tbody>
                {filas.map((f) => {
                  const destino = enlace?.(f)
                  return (
                    <FilaClicable key={clave(f)} alAbrir={abrirFila(f)} className={`border-b border-linea last:border-b-0 ${claseFila?.(f) ?? ''}`}>
                      {datos.map((c) => {
                        const valor = c.celda(f)
                        return (
                          <td key={c.titulo} className={`px-3 py-2.5 align-middle first:pl-4 lg:first:pl-6 ${ajuste === 'ajustada' ? 'px-2!' : ''} ${c.ajustar ? (ajuste === 'ajustada' ? 'min-w-28' : 'min-w-40') : seParte(valor) ? '' : 'whitespace-nowrap'}`}>
                            {valor}
                          </td>
                        )
                      })}
                      {acciones && (
                        <td className="px-3 py-1 text-right align-middle whitespace-nowrap last:pr-4 lg:last:pr-6">
                          <div className="flex items-center justify-end gap-1.5">{acciones.celda(f)}</div>
                        </td>
                      )}
                      {destino && (
                        <td className="px-3 py-1 text-right align-middle last:pr-4 lg:last:pr-6">
                          <Link to={destino.a} aria-label={destino.etiqueta} className="inline-flex size-8 max-sm:size-9 items-center justify-center rounded-lg text-texto-sec hover:text-texto">
                            <ChevronRight size={16} aria-hidden="true" />
                          </Link>
                        </td>
                      )}
                    </FilaClicable>
                  )
                })}
              </tbody>
            </table>
          </div>
        </>
      )}
    </div>
  )
}

// Histórico de una maestra: una tabla con fecha, usuario, cambio, valor anterior, valor nuevo y, si hay, motivo. Suelta en la página lleva marco.
export function HistoricoMaestra({ datos, maestra, registroId, marco = false }: { datos: Datos; maestra: Maestra; registroId: string; marco?: boolean }) {
  const eventos = datos.historialMaestras.filter((e) => e.maestra === maestra && e.registroId === registroId).sort((a, b) => b.fecha.localeCompare(a.fecha))
  const conMotivo = eventos.some((e) => e.motivo)
  const columnas: ColumnaFicha<EventoMaestra>[] = [
    { titulo: 'Fecha', celda: (e) => fechaHora(e.fecha) },
    {
      titulo: 'Usuario',
      celda: (e) => {
        const autor = datos.usuarios.find((u) => u.id === e.usuarioId)
        return autor ? nombreCompleto(autor) : ''
      },
    },
    {
      titulo: 'Cambio',
      celda: (e) => <span className="font-medium">{e.descripcion}</span>,
      ajustar: true,
    },
    { titulo: 'Anterior', celda: (e) => e.anterior ?? '', ajustar: true },
    { titulo: 'Nuevo', celda: (e) => e.nuevo ?? '', ajustar: true },
    ...(conMotivo
      ? [
          {
            titulo: 'Motivo',
            celda: (e: EventoMaestra) => e.motivo ?? '',
            ajustar: true,
          },
        ]
      : []),
  ]
  return <TablaFicha columnas={columnas} filas={eventos} clave={(e) => e.id} vacio="Sin cambios registrados." marco={marco} />
}

// MAE-01 puntos 1, 2 y 5: acciones Modificar e Inactivar o Reactivar, con motivo y aviso de procesos en curso.
export function AccionesRegistro({
  datos,
  usuario,
  maestra,
  id,
  activo,
  nombre,
  rutaModificar,
  puedeModificar,
  noInactivable,
}: {
  datos: Datos
  usuario: Usuario
  maestra: Maestra
  id: string
  activo: boolean
  nombre: string
  rutaModificar?: string
  puedeModificar: boolean
  noInactivable?: boolean
}) {
  const ejecutar = useAlmacen((estado) => estado.ejecutar)
  const [abierta, setAbierta] = useState(false)
  if (!puedeModificar) return null
  const enCurso = procesosEnCurso(datos, maestra, id)
  return (
    <>
      <div className="flex flex-wrap gap-2">
        {rutaModificar && (
          <Link to={rutaModificar} className={claseBoton('secundario')}>
            Modificar
          </Link>
        )}
        {!noInactivable && (
          <Boton variante="secundario" onPress={() => setAbierta(true)}>
            {activo ? 'Inactivar' : 'Reactivar'}
          </Boton>
        )}
      </div>
      <VentanaMotivo
        abierta={abierta}
        alCerrar={() => setAbierta(false)}
        titulo={`${activo ? 'Inactivar' : 'Reactivar'} ${nombre}`}
        alertas={activo && enCurso > 0 ? [`Se usa en ${enCurso} ${enCurso === 1 ? 'proceso en curso' : 'procesos en curso'}`] : []}
        usuarioId={usuario.id}
        peligro={activo}
        textoConfirmar={activo ? 'Inactivar' : 'Reactivar'}
        alConfirmar={({ motivo }) => {
          ejecutar((d, ctx) => cambiarEstadoRegistro(d, ctx, maestra, id, !activo, motivo))
          mostrarAviso('exito', activo ? `${nombre} inactivado` : `${nombre} reactivado`)
          setAbierta(false)
        }}
      />
    </>
  )
}

export function AvisoNoInactivable({ texto }: { texto: string }) {
  return (
    <p className="flex items-center gap-2 text-sm text-texto-sec">
      <TriangleAlert size={16} aria-hidden="true" />
      {texto}
    </p>
  )
}
