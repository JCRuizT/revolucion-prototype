import { FieldError, Label, Text, TextArea, TextField } from 'react-aria-components'
import { ConPie, ContenidoPie } from './ConPie'

interface PropiedadesAreaTexto {
  etiqueta: string
  valor: string
  alCambiar: (valor: string) => void
  obligatorio?: boolean
  opcional?: boolean
  error?: string
  maximo?: number
  filas?: number
  descripcion?: string
}

// Campo de texto largo con el mismo manejo de errores de PAT-06.
export function AreaTexto({ etiqueta, valor, alCambiar, obligatorio, opcional, error, maximo = 250, filas = 3, descripcion }: PropiedadesAreaTexto) {
  return (
    <TextField value={valor} onChange={alCambiar} isRequired={obligatorio} isInvalid={Boolean(error)} validationBehavior="aria" className="campo-form flex flex-col gap-1.5">
      <Label className="campo-rotulo font-medium">
        {etiqueta}
        {obligatorio && <span aria-hidden="true"> *</span>}
        {opcional && <span className="font-normal text-texto-sec"> (opcional)</span>}
      </Label>
      <ConPie
        error={error}
        className="campo-control"
        pie={
          <FieldError className="campo-pie">
            <ContenidoPie>{error}</ContenidoPie>
          </FieldError>
        }
      >
        <TextArea
          rows={filas}
          maxLength={maximo}
          className={`campo-control con-pie-control block w-full rounded-lg border bg-superficie px-4 py-3  ${error ? 'border-error' : 'border-borde focus:border-marca'}`}
        />
      </ConPie>
      <div className="campo-mensaje flex justify-between gap-3 text-sm">
        {error ? <span /> : <Text slot="description" className="text-texto-sec">{descripcion}</Text>}
        <span className="shrink-0 text-texto-sec">{`${valor.length} de ${maximo}`}</span>
      </div>
    </TextField>
  )
}
