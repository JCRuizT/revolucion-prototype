import { useState } from 'react'
import { Search } from 'lucide-react'
import { Input, SearchField } from 'react-aria-components'
import { Casilla } from './Casilla'
import { ConPie } from './ConPie'
import type { Opcion } from './Seleccion'
import { CAMPO } from './estilos'

const sinTildes = (t: string) => t.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()

// Selector múltiple con búsqueda (ACC-01, ACC-04, ACC-07): casillas sobre una lista filtrable.
export function SeleccionMultiple({ etiqueta, opciones, valores, alCambiar, obligatorio, error, alto = 'max-h-56' }: { etiqueta: string; opciones: (Opcion & { detalle?: string })[]; valores: string[]; alCambiar: (valores: string[]) => void; obligatorio?: boolean; error?: string; alto?: string }) {
  const [busqueda, setBusqueda] = useState('')
  const visibles = opciones.filter((o) => !busqueda.trim() || sinTildes(`${o.nombre} ${o.detalle ?? ''}`).includes(sinTildes(busqueda)))
  return (
    <fieldset className="flex flex-col gap-1.5">
      <legend className="mb-1.5 font-medium">
        {etiqueta}
        {obligatorio && <span aria-hidden="true"> *</span>}
      </legend>
      <ConPie error={error} alerta>
      <div className={`con-pie-control flex flex-col gap-2 rounded-lg border px-3 py-2 ${error ? 'border-error' : 'border-borde'}`}>
        {opciones.length > 6 && (
          <SearchField value={busqueda} onChange={setBusqueda} aria-label={`Buscar en ${etiqueta.toLowerCase()}`} className="relative">
            <Search size={16} className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-texto-sec" aria-hidden="true" />
            <Input placeholder="Buscar" className={`${CAMPO} border-linea pr-2 pl-9`} />
          </SearchField>
        )}
        <div className={`flex flex-col overflow-y-auto ${alto}`}>
          {visibles.map((o) => (
            <Casilla key={o.id} marcada={valores.includes(o.id)} alCambiar={(marcada) => alCambiar(marcada ? [...valores, o.id] : valores.filter((v) => v !== o.id))}>
              <span>
                {o.nombre}
                {o.detalle && <span className="ml-1.5 text-sm text-texto-sec">{o.detalle}</span>}
              </span>
            </Casilla>
          ))}
          {visibles.length === 0 && <p className="py-2 text-sm text-texto-sec">Sin resultados</p>}
        </div>
        <span className="text-sm text-texto-sec">{`${valores.length} ${valores.length === 1 ? 'seleccionado' : 'seleccionados'}`}</span>
      </div>
      </ConPie>
    </fieldset>
  )
}
