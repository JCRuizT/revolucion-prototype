import { useEffect, useMemo, useState, type ReactNode } from 'react'
import { Search, X } from 'lucide-react'
import { Button, Input, SearchField } from 'react-aria-components'
import { Link, useNavigate } from 'react-router'
import { FilaClicable } from '../../componentes/FilaClicable'
import { ENCABEZADO_FIJO, MarcoTabla, PaginaListado, Paginador, PieFijo } from '../../componentes/Listado'
import { normalizarTexto } from '../../datos/acciones-oferta'
import { useEscritorio } from '../../utiles/useEscritorio'
import { AccionesDePagina } from '../../componentes/AccionesDePagina'
import { EstadoVacio } from '../../componentes/EstadoVacio'
import { BOTON_DE_ICONO, CAJA_BUSQUEDA, CAMPO_BUSQUEDA, ICONO_BUSQUEDA } from '../../componentes/estilos'

const POR_PAGINA = 25

export interface ColumnaCompras<T> {
  titulo: string
  valor: (fila: T) => ReactNode
  derecha?: boolean
}

interface PropiedadesLista<T> {
  titulo: string
  filas: T[]
  textoBusqueda: (fila: T) => string
  marcador: string
  // Filtros propios de la lista (listas de selección) y su efecto sobre las filas.
  filtros?: ReactNode
  filtrar?: (fila: T) => boolean
  acciones?: ReactNode
  columnas: ColumnaCompras<T>[]
  ruta: (fila: T) => string
  tarjeta: (fila: T) => { titulo: ReactNode; lineas: ReactNode[] }
  vacio?: string
}

// Listado de Compras: buscador, filtros, tabla con su propio desplazamiento y paginador fijo (tarjetas en celular y tableta).
export function ListaCompras<T extends { id: string }>({ titulo, filas, textoBusqueda, marcador, filtros, filtrar, acciones, columnas, ruta, tarjeta, vacio = 'No hay registros con estos filtros' }: PropiedadesLista<T>) {
  const escritorio = useEscritorio()
  const navegar = useNavigate()
  const [busqueda, setBusqueda] = useState('')
  const [pagina, setPagina] = useState(0)
  const visibles = useMemo(
    () => filas.filter((f) => (!busqueda.trim() || normalizarTexto(textoBusqueda(f)).includes(normalizarTexto(busqueda))) && (!filtrar || filtrar(f))),
    [filas, busqueda, filtrar, textoBusqueda],
  )
  useEffect(() => setPagina(0), [busqueda, visibles.length])
  const paginas = Math.max(1, Math.ceil(visibles.length / POR_PAGINA))
  const actual = visibles.slice(pagina * POR_PAGINA, (pagina + 1) * POR_PAGINA)
  const hasta = Math.min((pagina + 1) * POR_PAGINA, visibles.length)
  const pie = <Paginador desde={pagina * POR_PAGINA + 1} hasta={hasta} total={visibles.length} pagina={pagina + 1} paginas={paginas} alCambiar={(p) => setPagina(p - 1)} />

  return (
    <PaginaListado>
      <h1 className="sr-only">{titulo}</h1>
      <div className="flex flex-wrap items-center gap-2 ">
        <SearchField value={busqueda} onChange={setBusqueda} aria-label={marcador} className={`group ${CAJA_BUSQUEDA} lg:w-80`}>
          <Search size={16} className={ICONO_BUSQUEDA} aria-hidden="true" />
          <Input placeholder={marcador} className={`${CAMPO_BUSQUEDA} pr-11 group-data-[empty]:pr-3 [&::-webkit-search-cancel-button]:hidden`} />
          <Button aria-label="Borrar búsqueda" className={`${BOTON_DE_ICONO} absolute top-0 right-0 group-data-[empty]:hidden`}>
            <X size={16} aria-hidden="true" />
          </Button>
        </SearchField>
        {filtros}
        {acciones && <AccionesDePagina>{acciones}</AccionesDePagina>}
      </div>
      {!escritorio && <p className="text-sm text-texto-sec">{`${visibles.length} ${visibles.length === 1 ? 'registro' : 'registros'}`}</p>}
      {visibles.length === 0 ? (
        <EstadoVacio>{vacio}</EstadoVacio>
      ) : escritorio ? (
        <MarcoTabla pie={pie}>
          <table className="w-full text-left">
            <thead>
              <tr>
                {columnas.map((c) => (
                  <th key={c.titulo} className={`${ENCABEZADO_FIJO} px-3 py-2 first:pl-4 ${c.derecha ? 'text-right' : ''}`}>
                    {c.titulo}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {actual.map((f) => (
                <FilaClicable key={f.id} alAbrir={() => navegar(ruta(f))} className="border-t border-linea align-top">
                  {columnas.map((c, i) => (
                    <td key={c.titulo} className={`px-3 py-2.5 first:pl-4 ${c.derecha ? 'text-right' : ''}`}>
                      {i === 0 ? (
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
          {actual.map((f) => {
            const t = tarjeta(f)
            return (
              <li key={f.id}>
                <Link to={ruta(f)} className="flex flex-col gap-1 rounded-xl border border-linea bg-superficie px-4 py-3 text-texto no-underline">
                  <span className="font-semibold text-texto">{t.titulo}</span>
                  {t.lineas.map((l, i) => (
                    <span key={i} className="text-sm text-texto-sec">
                      {l}
                    </span>
                  ))}
                </Link>
              </li>
            )
          })}
        </ul>
      )}
      {!escritorio && paginas > 1 && <PieFijo>{pie}</PieFijo>}
    </PaginaListado>
  )
}
