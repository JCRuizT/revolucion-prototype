import { ToggleButton, ToggleButtonGroup } from 'react-aria-components'

interface PropiedadesSegmentado<T extends string> {
  etiqueta: string
  opciones: { id: T; nombre: string }[]
  valor: T
  alCambiar: (valor: T) => void
  // En celular las opciones se reparten todo el ancho disponible.
  repartido?: boolean
  // Opciones con menos relleno, para espacios angostos como un panel lateral.
  compacto?: boolean
}

// Selector de opciones excluyentes que filtra la lista que tiene debajo (por ejemplo, Activos, Finalizados, Todos).
// Para cambiar de vista se usan pestañas.
export function Segmentado<T extends string>({ etiqueta, opciones, valor, alCambiar, repartido = false, compacto = false }: PropiedadesSegmentado<T>) {
  // Con más de tres opciones, en celular es una cuadrícula pareja: dos por renglón con cuatro y tres con cinco o seis.
  const cuadricula = opciones.length > 3 ? `max-sm:grid max-sm:w-full ${opciones.length === 4 ? 'max-sm:grid-cols-2' : 'max-sm:grid-cols-3'}` : ''
  return (
    <ToggleButtonGroup
      aria-label={etiqueta}
      selectionMode="single"
      disallowEmptySelection
      selectedKeys={[valor]}
      onSelectionChange={(claves) => {
        const [primera] = [...claves]
        if (primera) alCambiar(primera as T)
      }}
      className={`inline-flex max-w-full min-w-0 flex-wrap gap-y-0.5 rounded-lg bg-riel p-0.5 ${cuadricula} ${repartido ? 'w-full sm:w-auto' : 'self-start max-sm:self-stretch'}`}
    >
      {opciones.map((opcion) => (
        <ToggleButton
          key={opcion.id}
          id={opcion.id}
          className={`min-h-8 max-sm:min-h-9 lg:min-h-7 cursor-pointer rounded-sm px-3 whitespace-nowrap text-texto-sec ${compacto ? 'lg:px-2' : ''} data-[selected]:bg-superficie data-[selected]:font-semibold data-[selected]:text-texto data-[selected]:ring-1 data-[selected]:ring-linea ${repartido ? 'flex-1 sm:flex-none' : 'max-sm:flex-auto'}`}
        >
          {opcion.nombre}
        </ToggleButton>
      ))}
    </ToggleButtonGroup>
  )
}
