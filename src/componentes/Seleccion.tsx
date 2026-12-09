import { Check, ChevronDown } from 'lucide-react'
import { Button, FieldError, Label, ListBox, ListBoxItem, Popover, Select, SelectValue } from 'react-aria-components'
import { ConPie, ContenidoPie } from './ConPie'
import { CAJA_FLOTANTE, OPCION_DE_MENU } from './estilos'

export interface Opcion {
  id: string
  nombre: string
}

interface PropiedadesSeleccion {
  etiqueta: string
  opciones: Opcion[]
  valor: string | null
  alCambiar: (valor: string) => void
  marcador?: string
  etiquetaVisible?: boolean
  // La etiqueta va a la izquierda del selector, en una sola línea.
  enLinea?: boolean
  obligatorio?: boolean
  error?: string
  className?: string
  // Clases extra del botón (por ejemplo, para que se vea como una celda de tabla).
  claseBoton?: string
}

export function Seleccion({ etiqueta, opciones, valor, alCambiar, marcador = 'Seleccione', etiquetaVisible = true, enLinea = false, obligatorio, error, className = '', claseBoton = '' }: PropiedadesSeleccion) {
  return (
    <Select
      selectedKey={valor}
      onSelectionChange={(clave) => clave !== null && alCambiar(String(clave))}
      placeholder={marcador}
      aria-label={etiquetaVisible ? undefined : etiqueta}
      isRequired={obligatorio}
      isInvalid={Boolean(error)}
      className={`flex gap-1.5 ${enLinea ? 'flex-row flex-wrap items-center gap-x-3' : 'campo-form flex-col'} ${className}`}
    >
      {etiquetaVisible && (
        // Junto a otros campos, la fila usa "fila-campos" para que las cajas queden alineadas.
        <Label className={`font-medium ${enLinea ? 'shrink-0 text-texto-sec' : 'campo-rotulo flex items-end'}`}>
          <span>
            {etiqueta}
            {obligatorio && <span aria-hidden="true"> *</span>}
          </span>
        </Label>
      )}
      <ConPie
        error={error}
        amplio={!enLinea}
        className={`campo-control ${enLinea ? 'flex-1' : 'w-full'}`}
        pie={
          <FieldError className="campo-pie">
            <ContenidoPie>{error}</ContenidoPie>
          </FieldError>
        }
      >
      <Button
        className={`campo-control con-pie-control flex h-8 max-sm:h-9  cursor-pointer items-center justify-between gap-2 rounded-lg border bg-superficie px-3 text-left  ${enLinea ? 'min-w-0 flex-1' : 'w-full'} ${error ? 'border-error' : 'border-borde'} ${claseBoton}`}
      >
        <SelectValue className="truncate data-[placeholder]:text-texto-sec" />
        <ChevronDown size={18} className="shrink-0 text-texto-sec" aria-hidden="true" />
      </Button>
      </ConPie>
      <Popover className={`min-w-[var(--trigger-width)] ${CAJA_FLOTANTE}`}>
        <ListBox className="max-h-72 overflow-y-auto outline-none">
          {opciones.map((opcion) => (
            <ListBoxItem
              key={opcion.id}
              id={opcion.id}
              textValue={opcion.nombre}
              className={`${OPCION_DE_MENU} justify-between gap-3! data-[selected]:font-semibold`}
            >
              {({ isSelected }) => (
                <>
                  <span>{opcion.nombre}</span>
                  {isSelected && <Check size={16} className="text-marca" aria-hidden="true" />}
                </>
              )}
            </ListBoxItem>
          ))}
        </ListBox>
      </Popover>
    </Select>
  )
}
