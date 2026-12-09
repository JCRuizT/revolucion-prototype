import { useEffect, useState } from 'react'
import { Search } from 'lucide-react'
import { Link, useNavigate } from 'react-router'
import { Input, SearchField } from 'react-aria-components'
import { FilaClicable } from '../../componentes/FilaClicable'
import { ENCABEZADO_FIJO, MarcoTabla, PaginaListado } from '../../componentes/Listado'
import { useAlmacen, useUsuarioActual } from '../../datos/almacen'
import { normalizarTexto } from '../../datos/acciones-oferta'
import { fecha } from '../../utiles/formato'
import { useEscritorio } from '../../utiles/useEscritorio'
import { CAMPO } from '../../componentes/estilos'
import { EstadoVacio } from '../../componentes/EstadoVacio'

// VEH-03 punto 1: tabla de contratos con buscador, ítems activos y fecha del último cargue.
export function OfertaEconomica() {
  const datos = useAlmacen((estado) => estado.datos)
  const usuario = useUsuarioActual()
  const escritorio = useEscritorio()
  const navegar = useNavigate()
  const [busqueda, setBusqueda] = useState('')

  useEffect(() => {
    document.title = 'Oferta económica'
  }, [])

  if (!usuario) return null
  const filas = datos.contratos
    .map((c) => {
      const entidad = datos.entidades.find((e) => e.id === c.entidadId)
      const ultimo = datos.cargues.filter((x) => x.tipo === 'oferta' && x.contratoId === c.id).sort((a, b) => b.fecha.localeCompare(a.fecha))[0]
      return { contrato: c, entidad, activos: datos.oferta.filter((i) => i.contratoId === c.id && i.activo).length, ultimo }
    })
    .filter((f) => !busqueda.trim() || normalizarTexto(`${f.contrato.numero} ${f.entidad?.nombre} ${f.entidad?.nombreCorto} ${f.contrato.objeto}`).includes(normalizarTexto(busqueda)))

  return (
    <PaginaListado>
      <h1 className="sr-only">Oferta económica</h1>
      <SearchField value={busqueda} onChange={setBusqueda} aria-label="Buscar contrato" className="relative lg:w-80">
        <Search size={16} className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-texto-sec" aria-hidden="true" />
        <Input placeholder="Buscar contrato o entidad" className={`${CAMPO} pr-3 pl-9`} />
      </SearchField>
      {filas.length === 0 ? (
        <EstadoVacio>No hay contratos que coincidan con la búsqueda.</EstadoVacio>
      ) : escritorio ? (
        <MarcoTabla>
          <table className="w-full text-left">
            <thead>
              <tr>
                <th className={`${ENCABEZADO_FIJO} px-4 py-2`}>Contrato</th>
                <th className={`${ENCABEZADO_FIJO} px-3 py-2`}>Entidad</th>
                <th className={`${ENCABEZADO_FIJO} px-3 py-2 text-right`}>Conceptos activos</th>
                <th className={`${ENCABEZADO_FIJO} px-4 py-2`}>Último cargue</th>
              </tr>
            </thead>
            <tbody>
              {filas.map((f) => (
                <FilaClicable key={f.contrato.id} alAbrir={() => navegar(`/oferta-economica/${f.contrato.id}`)} className="border-t border-linea">
                  <td className="px-4 py-2.5">
                    <Link to={`/oferta-economica/${f.contrato.id}`} className="font-semibold text-texto no-underline">
                      {f.contrato.numero}
                    </Link>
                    <span className="block text-sm text-texto-sec">{f.contrato.objeto}</span>
                  </td>
                  <td className="px-3 py-2.5">{f.entidad?.nombre}</td>
                  <td className="px-3 py-2.5 text-right font-medium">{f.activos}</td>
                  <td className="px-4 py-2.5 text-texto-sec">{f.ultimo ? fecha(f.ultimo.fecha) : 'Sin cargues'}</td>
                </FilaClicable>
              ))}
            </tbody>
          </table>
        </MarcoTabla>
      ) : (
        <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          {filas.map((f) => (
            <li key={f.contrato.id}>
              <Link to={`/oferta-economica/${f.contrato.id}`} className="flex flex-col gap-1 rounded-xl border border-linea bg-superficie px-4 py-3 text-texto no-underline">
                <span className="font-semibold text-texto">{f.contrato.numero}</span>
                <span>{f.entidad?.nombre}</span>
                <span className="text-sm text-texto-sec">{`${f.activos} conceptos activos, último cargue ${f.ultimo ? fecha(f.ultimo.fecha) : 'sin cargues'}`}</span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </PaginaListado>
  )
}
