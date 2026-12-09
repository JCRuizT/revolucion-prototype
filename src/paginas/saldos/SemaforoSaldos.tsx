import { useEffect, useState } from 'react'
import { ArrowDownWideNarrow, ArrowUpNarrowWide, Search } from 'lucide-react'
import { useNavigate } from 'react-router'
import { Button, Input, SearchField } from 'react-aria-components'
import { BarraSaldo } from '../../componentes/BarraSaldo'
import { ENCABEZADO_FIJO, FILA_ELEGIDA, MarcoTabla, PaginaListado } from '../../componentes/Listado'
import { normalizarTexto } from '../../datos/acciones-oferta'
import { useAlmacen, useUsuarioActual } from '../../datos/almacen'
import type { ColorSemaforo } from '../../datos/procesos'
import { capasContrato, enAlerta } from '../../datos/saldos'
import { monedaAbreviada } from '../../utiles/formato'
import { useEscritorio } from '../../utiles/useEscritorio'
import { useFiltrosBandeja } from '../bandeja/filtros'
import { contratosDelUsuario, DetalleContrato, FilaContratoRiel, nombreContrato, PanelSaldos, TextoAlerta } from './PanelSaldos'
import { CAMPO } from '../../componentes/estilos'
import { EstadoVacio } from '../../componentes/EstadoVacio'

const CLAVE = 'revolucion-motors-ultimo-semaforo'

function leerUltimo(): string | null {
  try {
    return localStorage.getItem(CLAVE)
  } catch {
    return null
  }
}

// FIN-06 punto 9: tabla de los contratos del alcance, ordenable por % usado; recuerda el último consultado.
export function SemaforoSaldos() {
  const datos = useAlmacen((estado) => estado.datos)
  const usuario = useUsuarioActual()
  const escritorio = useEscritorio()
  const navegar = useNavigate()
  const [busqueda, setBusqueda] = useState('')
  const [descendente, setDescendente] = useState(true)
  const [elegido, setElegido] = useState<string | null>(leerUltimo)
  const [panel, setPanel] = useState(false)

  useEffect(() => {
    document.title = 'Control de saldos'
  }, [])

  if (!usuario) return null
  const filas = contratosDelUsuario(datos, usuario)
    .map((c) => ({ contrato: c, capas: capasContrato(datos, c.id) }))
    .filter(({ contrato }) => !busqueda.trim() || normalizarTexto(nombreContrato(datos, contrato)).includes(normalizarTexto(busqueda)))
    .sort((a, b) => (descendente ? b.capas.usado - a.capas.usado : a.capas.usado - b.capas.usado))
  const seleccionado = datos.contratos.find((c) => c.id === elegido && filas.some((f) => f.contrato.id === c.id))

  const elegir = (id: string) => {
    setElegido(id)
    try {
      localStorage.setItem(CLAVE, id)
    } catch {
      // Sin almacenamiento local no se recuerda el último consultado.
    }
    if (!escritorio) setPanel(true)
  }

  const verOrdenes = (contratoId: string, color?: ColorSemaforo) => {
    const contrato = datos.contratos.find((c) => c.id === contratoId)
    useFiltrosBandeja.getState().cambiar({
      contratoId,
      entidadId: contrato?.entidadId ?? null,
      color: color ?? null,
      situacion: 'todos',
      pagina: 1,
    })
    navegar('/vehiculos-en-proceso')
  }

  return (
    <PaginaListado>
      <h1 className="sr-only">Control de saldos</h1>
      {escritorio ? (
        // Tablero "N. Cuenta en una sola línea": lista de contratos como riel y el detalle con todo el ancho restante.
        // Un solo desplazamiento: el de la pantalla. Ni la lista ni el detalle tienen el suyo.
        <div className="grid shrink-0 grid-cols-[340px_minmax(0,1fr)] gap-6">
          <aside aria-label="Contratos" className="flex flex-col gap-3 border-r border-linea pr-5">
            <SearchField value={busqueda} onChange={setBusqueda} aria-label="Buscar contrato" className="relative">
              <Search size={16} className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-texto-sec" aria-hidden="true" />
              <Input placeholder="Buscar contrato o entidad" className={`${CAMPO} pr-3 pl-9`} />
            </SearchField>
            <Button onPress={() => setDescendente((d) => !d)} aria-label={`% usado, orden ${descendente ? 'de mayor a menor' : 'de menor a mayor'}`} className="flex min-h-8 max-sm:min-h-9 w-fit cursor-pointer items-center gap-1 text-sm text-texto-sec">
              {descendente ? 'Del más usado al menos usado' : 'Del menos usado al más usado'}
              {descendente ? <ArrowDownWideNarrow size={16} aria-hidden="true" /> : <ArrowUpNarrowWide size={16} aria-hidden="true" />}
            </Button>
            <ul className="flex flex-col gap-0.5">
              {filas.map(({ contrato, capas }) => (
                <li key={contrato.id}>
                  <FilaContratoRiel datos={datos} contrato={contrato} capas={capas} activo={seleccionado?.id === contrato.id} alAbrir={() => elegir(contrato.id)} />
                </li>
              ))}
            </ul>
            {filas.length === 0 && <p className="text-texto-sec">No hay contratos que coincidan.</p>}
          </aside>
          <div className="min-w-0">
            {seleccionado ? <DetalleContrato datos={datos} contrato={seleccionado} alVerOrdenes={(color) => verOrdenes(seleccionado.id, color)} /> : <EstadoVacio>Elija un contrato para ver su semáforo.</EstadoVacio>}
          </div>
        </div>
      ) : (
      <div className="grid min-h-0 flex-1 grid-cols-1 items-start gap-5">
        <div className="@container flex min-h-0 min-w-0 flex-col gap-3 lg:max-h-full">
          <SearchField value={busqueda} onChange={setBusqueda} aria-label="Buscar contrato" className="relative lg:w-[300px]">
            <Search size={16} className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-texto-sec" aria-hidden="true" />
            <Input placeholder="Buscar contrato o entidad" className={`${CAMPO} pr-3 pl-9`} />
          </SearchField>
          {/* Celular: una tarjeta por contrato con lo esencial; desde tableta, la tabla. */}
          <div className="flex items-center justify-between @[35rem]:hidden">
            <span className="text-sm text-texto-sec">{`${filas.length} ${filas.length === 1 ? 'contrato' : 'contratos'}`}</span>
            <Button onPress={() => setDescendente((d) => !d)} className="flex min-h-9 max-sm:min-h-9 cursor-pointer items-center gap-1 rounded-lg px-2 text-sm font-semibold text-marca" aria-label={`% usado, orden ${descendente ? 'de mayor a menor' : 'de menor a mayor'}`}>
              % usado
              {descendente ? <ArrowDownWideNarrow size={16} aria-hidden="true" /> : <ArrowUpNarrowWide size={16} aria-hidden="true" />}
            </Button>
          </div>
          <ul className="flex flex-col gap-2 @[35rem]:hidden">
            {filas.map(({ contrato, capas }) => {
              const alerta = enAlerta(contrato, capas)
              const activo = seleccionado?.id === contrato.id
              return (
                <li key={contrato.id}>
                  <Button onPress={() => elegir(contrato.id)} className={`flex w-full cursor-pointer flex-col gap-2 rounded-xl border border-linea px-4 py-3 text-left ${activo ? FILA_ELEGIDA : 'bg-superficie'}`}>
                    <span className="flex items-start justify-between gap-3">
                      <span className="flex min-w-0 flex-col">
                        <span className="font-semibold text-texto">
                          {datos.entidades.find((e) => e.id === contrato.entidadId)?.nombreCorto}
                          {alerta && <TextoAlerta />}
                        </span>
                        <span className="text-sm text-texto-sec">{contrato.numero}</span>
                      </span>
                      <span className="shrink-0 font-semibold tabular-nums">{`${capas.usado} %`}</span>
                    </span>
                    <BarraSaldo capas={capas} alto="h-1.5" />
                    <span className="flex justify-between gap-3 text-sm tabular-nums">
                      <span>
                        <span className="text-texto-sec">Presupuesto </span>
                        {monedaAbreviada(capas.total)}
                      </span>
                      <span className={capas.quedan < 0 ? 'text-error' : ''}>
                        <span className="text-texto-sec">Quedan </span>
                        <span className="font-medium">{monedaAbreviada(capas.quedan)}</span>
                      </span>
                    </span>
                  </Button>
                </li>
              )
            })}
          </ul>
          {filas.length === 0 && <p className="text-texto-sec @[35rem]:hidden">No hay contratos que coincidan.</p>}
          <div className="hidden min-h-0 flex-col @[35rem]:flex">
            <MarcoTabla>
              <table className="w-full min-w-[560px] text-left text-sm">
                <thead>
                  <tr>
                    <th className={`${ENCABEZADO_FIJO} px-4 py-2`}>Contrato</th>
                    <th className={`${ENCABEZADO_FIJO} px-3 py-2 text-right`}>Presupuesto</th>
                    <th className={`${ENCABEZADO_FIJO} px-3 py-2 text-right`}>Quedan</th>
                    <th className={`${ENCABEZADO_FIJO} w-[148px] px-3 py-2`}>
                      <Button onPress={() => setDescendente((d) => !d)} className="ml-auto flex max-sm:min-h-9 cursor-pointer items-center gap-1 font-semibold" aria-label={`% usado, orden ${descendente ? 'de mayor a menor' : 'de menor a mayor'}`}>
                        % usado
                        {descendente ? <ArrowDownWideNarrow size={16} aria-hidden="true" /> : <ArrowUpNarrowWide size={16} aria-hidden="true" />}
                      </Button>
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {filas.map(({ contrato, capas }) => {
                    const alerta = enAlerta(contrato, capas)
                    const activo = seleccionado?.id === contrato.id
                    // Sin resaltado de alerta por ahora (pendiente de definir con el cliente). La barra de la fila elegida va en la primera celda.
                    const fondo = activo ? 'bg-marca-suave [&>td:first-child]:shadow-[inset_3px_0_0_var(--color-marca)]' : 'hover:bg-superficie-suave'
                    return (
                      <tr key={contrato.id} onClick={() => elegir(contrato.id)} title={alerta ? 'En alerta' : undefined} className={`h-[52px] cursor-pointer border-t border-linea ${fondo}`}>
                        <td className="px-4">
                          <Button onPress={() => elegir(contrato.id)} className="flex max-sm:min-h-9 cursor-pointer flex-col justify-center text-left">
                            <span className="font-semibold text-texto">
                              {datos.entidades.find((e) => e.id === contrato.entidadId)?.nombreCorto}
                              {alerta && <TextoAlerta />}
                            </span>
                            <span className="text-sm leading-4 text-texto-sec">{contrato.numero}</span>
                          </Button>
                        </td>
                        <td className="px-3 text-right whitespace-nowrap tabular-nums">{monedaAbreviada(capas.total)}</td>
                        <td className={`px-3 text-right font-medium whitespace-nowrap tabular-nums ${capas.quedan < 0 ? 'text-error' : ''}`}>{monedaAbreviada(capas.quedan)}</td>
                        <td className="px-3">
                          <span className="mb-1 block text-right leading-4 font-semibold">{`${capas.usado} %`}</span>
                          <BarraSaldo capas={capas} alto="h-1.5" />
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
              {filas.length === 0 && <p className="px-4 py-6 text-texto-sec">No hay contratos que coincidan.</p>}
            </MarcoTabla>
          </div>
        </div>
      </div>
      )}
      {!escritorio && panel && seleccionado && <PanelSaldos datos={datos} usuario={usuario} abierto alCerrar={() => setPanel(false)} contratoId={seleccionado.id} alVerOrdenes={(id, color) => verOrdenes(id, color)} />}
    </PaginaListado>
  )
}
