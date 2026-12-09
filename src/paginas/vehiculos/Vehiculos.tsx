import { useEffect, useMemo, useState } from 'react'
import { History, Plus, Search, TriangleAlert, Upload } from 'lucide-react'
import { Link, useNavigate } from 'react-router'
import { Input, SearchField, ToggleButton } from 'react-aria-components'
import { Boton } from '../../componentes/Boton'
import { FilaClicable } from '../../componentes/FilaClicable'
import { ENCABEZADO_FIJO, MarcoTabla, PaginaListado, Paginador, PieFijo } from '../../componentes/Listado'
import { Segmentado } from '../../componentes/Segmentado'
import { Ventana } from '../../componentes/Ventana'
import { fechaHora, nombreCompleto } from '../../utiles/formato'
import { Seleccion } from '../../componentes/Seleccion'
import { useAlmacen, useUsuarioActual } from '../../datos/almacen'
import { puede } from '../../datos/permisos'
import { categoriasDe, normalizarPlaca, vinculacionConCategoria } from '../../datos/procesos'
import type { Datos, Vehiculo } from '../../datos/tipos'
import { useEscritorio } from '../../utiles/useEscritorio'
import { AccionesDePagina } from '../../componentes/AccionesDePagina'
import { EstadoVacio } from '../../componentes/EstadoVacio'
import { CAJA_BUSQUEDA, CAMPO_BUSQUEDA, ICONO_BUSQUEDA, claseBoton } from '../../componentes/estilos'

const POR_PAGINA = 25
const SIN_CATEGORIA = '__sin__'

export function conAlertaKilometraje(datos: Datos, vehiculoId: string): boolean {
  return datos.kilometrajes.some((k) => k.vehiculoId === vehiculoId && k.inferior && k.estadoAlerta === 'pendiente')
}

function ContratosDelVehiculo({ datos, vehiculo }: { datos: Datos; vehiculo: Vehiculo }) {
  const activas = datos.vinculaciones.filter((v) => v.vehiculoId === vehiculo.id && v.activa)
  if (activas.length === 0) return <span className="text-texto-sec">Sin contrato activo</span>
  return (
    <ul className="flex flex-col gap-0.5">
      {activas.map((v) => {
        const contrato = datos.contratos.find((c) => c.id === v.contratoId)
        const falta = !vinculacionConCategoria(datos, v)
        return (
          <li key={v.id} className="flex flex-wrap items-center gap-x-1.5">
            <span>{contrato?.numero}</span>
            {falta ? (
              <span className="inline-flex items-center gap-1 font-semibold text-alerta-texto">
                <TriangleAlert size={16} aria-hidden="true" />
                Sin categoría
              </span>
            ) : (
              v.categoria && <span className="text-texto-sec">{v.categoria}</span>
            )}
          </li>
        )
      })}
    </ul>
  )
}

// VEH-01 y VEH-02: listado de vehículos con buscador por placa, sigla o VIN, filtros y 25 por página.
export function Vehiculos() {
  const datos = useAlmacen((estado) => estado.datos)
  const usuario = useUsuarioActual()
  const escritorio = useEscritorio()
  const navegar = useNavigate()
  const [busqueda, setBusqueda] = useState('')
  const [contrato, setContrato] = useState('todos')
  const [categoria, setCategoria] = useState('todas')
  const [estado, setEstado] = useState<'activos' | 'inactivos' | 'todos'>('activos')
  const [soloAlertas, setSoloAlertas] = useState(false)
  const [pagina, setPagina] = useState(0)
  const [cargues, setCargues] = useState(false)

  useEffect(() => {
    document.title = 'Vehículos'
  }, [])

  const conAlerta = useMemo(() => new Set(datos.vehiculos.filter((v) => conAlertaKilometraje(datos, v.id)).map((v) => v.id)), [datos])
  const categorias = contrato === 'todos' ? [...new Set(datos.categorias.filter((c) => c.activa).map((c) => c.nombre))] : categoriasDe(datos, contrato).map((c) => c.nombre)

  const filtrados = useMemo(() => {
    const texto = normalizarPlaca(busqueda)
    return datos.vehiculos
      .filter((v) => {
        if (texto && ![v.placa, v.sigla, v.vin].some((x) => x && normalizarPlaca(x).includes(texto))) return false
        if (estado === 'activos' && !v.activo) return false
        if (estado === 'inactivos' && v.activo) return false
        if (soloAlertas && !conAlerta.has(v.id)) return false
        const vinculaciones = datos.vinculaciones.filter((x) => x.vehiculoId === v.id && x.activa && (contrato === 'todos' || x.contratoId === contrato))
        if (contrato !== 'todos' && vinculaciones.length === 0) return false
        if (categoria === SIN_CATEGORIA && !vinculaciones.some((x) => !vinculacionConCategoria(datos, x))) return false
        if (categoria !== 'todas' && categoria !== SIN_CATEGORIA && !vinculaciones.some((x) => x.categoria === categoria)) return false
        return true
      })
      .sort((a, b) => a.placa.localeCompare(b.placa))
  }, [datos, busqueda, estado, soloAlertas, conAlerta, contrato, categoria])

  useEffect(() => setPagina(0), [busqueda, contrato, categoria, estado, soloAlertas])

  if (!usuario) return null
  const paginas = Math.max(1, Math.ceil(filtrados.length / POR_PAGINA))
  const visibles = filtrados.slice(pagina * POR_PAGINA, (pagina + 1) * POR_PAGINA)

  const hasta = Math.min((pagina + 1) * POR_PAGINA, filtrados.length)

  const botonNuevo = (
    <Link to="/vehiculos/nuevo" className={`${claseBoton('principal')} whitespace-nowrap`}>
      <Plus size={16} aria-hidden="true" />
      Nuevo vehículo
    </Link>
  )

  return (
    <PaginaListado>
      <h1 className="sr-only">Vehículos</h1>
      <div className="flex flex-wrap items-center gap-2">
        <SearchField value={busqueda} onChange={setBusqueda} aria-label="Buscar por placa, sigla o VIN" className={`${CAJA_BUSQUEDA} lg:w-56`}>
          <Search size={16} className={ICONO_BUSQUEDA} aria-hidden="true" />
          <Input placeholder="Buscar placa, sigla o VIN" className={CAMPO_BUSQUEDA} />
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
        <div className="flex w-full flex-wrap gap-2 sm:contents">
          <Seleccion
            etiqueta="Contrato"
            etiquetaVisible={false}
            opciones={[{ id: 'todos', nombre: 'Todos los contratos' }, ...datos.contratos.map((c) => ({ id: c.id, nombre: c.numero }))]}
            valor={contrato}
            alCambiar={(id) => {
              setContrato(id)
              setCategoria('todas')
            }}
            className="min-w-44 flex-1 sm:w-52 sm:flex-none"
          />
          <Seleccion
            etiqueta="Categoría"
            etiquetaVisible={false}
            opciones={[{ id: 'todas', nombre: 'Todas las categorías' }, { id: SIN_CATEGORIA, nombre: 'Sin categoría' }, ...categorias.map((c) => ({ id: c, nombre: c }))]}
            valor={categoria}
            alCambiar={setCategoria}
            className="min-w-44 flex-1 sm:w-52 sm:flex-none"
          />
        </div>
        <ToggleButton
          isSelected={soloAlertas}
          onChange={setSoloAlertas}
          className="inline-flex min-h-8 max-sm:min-h-9  cursor-pointer items-center gap-2 rounded-lg border border-borde bg-superficie px-3 font-medium whitespace-nowrap data-[selected]:border-alerta-texto data-[selected]:bg-alerta-fondo data-[selected]:text-alerta-texto"
        >
          <TriangleAlert size={16} className="text-alerta-texto" aria-hidden="true" />
          Kilometraje por revisar
          <span className="rounded-full bg-alerta-texto px-2 text-sm font-semibold text-white">{conAlerta.size}</span>
        </ToggleButton>
        <AccionesDePagina>
          {puede(usuario, 'vehiculos_cargue') && datos.cargues.some((c) => c.tipo === 'vehiculos') && (
            <Boton variante="texto" onPress={() => setCargues(true)}>
              <History size={16} aria-hidden="true" />
              Historial de cargues
            </Boton>
          )}
          {puede(usuario, 'vehiculos_cargue') && (
            <Link to="/vehiculos/cargue" className={`${claseBoton('secundario')} whitespace-nowrap`}>
              <Upload size={16} aria-hidden="true" />
              Cargue masivo
            </Link>
          )}
          {puede(usuario, 'vehiculo_crear') && botonNuevo}
        </AccionesDePagina>
      </div>

      {!escritorio && <p className="text-sm text-texto-sec">{`${filtrados.length} ${filtrados.length === 1 ? 'vehículo' : 'vehículos'}`}</p>}

      {filtrados.length === 0 ? (
        <EstadoVacio>No hay vehículos con estos filtros.</EstadoVacio>
      ) : escritorio ? (
        <MarcoTabla pie={<Paginador desde={pagina * POR_PAGINA + 1} hasta={hasta} total={filtrados.length} pagina={pagina + 1} paginas={paginas} alCambiar={(p) => setPagina(p - 1)} />}>
          <table className="w-full text-left">
            <thead>
              <tr>
                <th className={`${ENCABEZADO_FIJO} px-4 py-2`}>Placa</th>
                <th className={`${ENCABEZADO_FIJO} px-3 py-2`}>Sigla</th>
                <th className={`${ENCABEZADO_FIJO} px-3 py-2`}>Marca y línea</th>
                <th className={`${ENCABEZADO_FIJO} px-3 py-2`}>Contratos y categoría</th>
                <th className={`${ENCABEZADO_FIJO} px-4 py-2`}>Estado</th>
              </tr>
            </thead>
            <tbody>
              {visibles.map((v) => (
                <FilaClicable key={v.id} alAbrir={() => navegar(`/vehiculos/${v.id}`)} className="border-t border-linea align-top">
                  <td className="px-4 py-2.5">
                    <Link to={`/vehiculos/${v.id}`} className="font-semibold text-texto no-underline">
                      {v.placa}
                    </Link>
                    {conAlerta.has(v.id) && (
                      <span className="mt-1 flex items-center gap-1 text-sm font-semibold text-alerta-texto">
                        <TriangleAlert size={16} aria-hidden="true" />
                        Kilometraje por revisar
                      </span>
                    )}
                  </td>
                  <td className="px-3 py-2.5 whitespace-nowrap">{v.sigla ?? <span className="sr-only">Sin sigla</span>}</td>
                  <td className="px-3 py-2.5">{`${v.marca} ${v.linea}`}</td>
                  <td className="px-3 py-2.5 text-sm">
                    <ContratosDelVehiculo datos={datos} vehiculo={v} />
                  </td>
                  <td className="px-4 py-2.5">{v.activo ? 'Activo' : <span className="font-medium text-texto-sec">Inactivo</span>}</td>
                </FilaClicable>
              ))}
            </tbody>
          </table>
        </MarcoTabla>
      ) : (
        <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          {visibles.map((v) => (
            <li key={v.id}>
              <Link to={`/vehiculos/${v.id}`} className="flex flex-col gap-1.5 rounded-xl border border-linea bg-superficie px-4 py-3 text-texto no-underline">
                <span className="flex items-baseline justify-between gap-2">
                  <span className="text-lg font-semibold">
                    {v.placa}
                    {v.sigla && <span className="ml-2 text-sm font-normal text-texto-sec">{v.sigla}</span>}
                  </span>
                  <span className="text-sm text-texto-sec">{v.activo ? 'Activo' : 'Inactivo'}</span>
                </span>
                <span>{`${v.marca} ${v.linea}`}</span>
                <span className="text-sm">
                  <ContratosDelVehiculo datos={datos} vehiculo={v} />
                </span>
                {conAlerta.has(v.id) && (
                  <span className="flex items-center gap-1 text-sm font-semibold text-alerta-texto">
                    <TriangleAlert size={16} aria-hidden="true" />
                    Kilometraje por revisar
                  </span>
                )}
              </Link>
            </li>
          ))}
        </ul>
      )}

      <Ventana abierta={cargues} alCerrar={() => setCargues(false)} titulo="Historial de cargues de vehículos" ancho="mediana" acciones={<Boton onPress={() => setCargues(false)}>Cerrar</Boton>}>
        <ul className="flex flex-col divide-y divide-linea">
          {datos.cargues
            .filter((c) => c.tipo === 'vehiculos')
            .sort((a, b) => b.fecha.localeCompare(a.fecha))
            .map((c) => {
              const autor = datos.usuarios.find((u) => u.id === c.usuarioId)
              return (
                <li key={c.id} className="flex flex-col gap-0.5 py-3">
                  <span className="font-semibold">{`${c.archivo}, contrato ${datos.contratos.find((x) => x.id === c.contratoId)?.numero ?? ''}`}</span>
                  <span className="text-sm text-texto-sec">{`${fechaHora(c.fecha)}${autor ? `, ${nombreCompleto(autor)}` : ''}`}</span>
                  <span className="text-sm">{`${c.totales.creados ?? 0} creados, ${c.totales.vinculados ?? 0} vinculados, ${c.totales.actualizados ?? 0} actualizados, ${c.totales.sinCambios ?? 0} sin cambios`}</span>
                </li>
              )
            })}
        </ul>
      </Ventana>

      {!escritorio && paginas > 1 && (
        <PieFijo>
          <Paginador desde={pagina * POR_PAGINA + 1} hasta={hasta} total={filtrados.length} pagina={pagina + 1} paginas={paginas} alCambiar={(p) => setPagina(p - 1)} />
        </PieFijo>
      )}
    </PaginaListado>
  )
}
