import { useState, type ReactNode } from 'react'
import { Eye, EyeOff } from 'lucide-react'
import { Button, FieldError, Input, Label, Text, TextField } from 'react-aria-components'
import { ConPie, ContenidoPie } from './ConPie'

interface PropiedadesCampo {
  nombre: string
  etiqueta: string
  valor: string
  alCambiar: (valor: string) => void
  alSalir?: () => void
  tipo?: 'text' | 'email' | 'password'
  obligatorio?: boolean
  error?: string
  // Acción que resuelve el error (por ejemplo, ver el registro repetido). Va dentro del pie, a la derecha.
  accionError?: ReactNode
  descripcion?: ReactNode
  marcador?: string
  autoComplete?: string
  accionEtiqueta?: ReactNode
  modoTeclado?: 'numeric' | 'text'
  maximo?: number
  // Estado breve a la derecha, dentro del campo (por ejemplo, "Buscando" o "Encontrado").
  adorno?: ReactNode
}

// PAT-06: el error va en el pie de la misma caja del campo (ConPie); obligatorios con *.
export function Campo({
  nombre,
  etiqueta,
  valor,
  alCambiar,
  alSalir,
  tipo = 'text',
  obligatorio = false,
  error,
  accionError,
  descripcion,
  marcador,
  autoComplete,
  accionEtiqueta,
  modoTeclado,
  maximo,
  adorno,
}: PropiedadesCampo) {
  const [mostrar, setMostrar] = useState(false)
  const esContrasena = tipo === 'password'
  const tipoReal = esContrasena && mostrar ? 'text' : tipo

  return (
    <TextField
      name={nombre}
      value={valor}
      onChange={alCambiar}
      onBlur={alSalir}
      type={tipoReal}
      isRequired={obligatorio}
      isInvalid={Boolean(error)}
      autoComplete={autoComplete}
      validationBehavior="aria"
      className="campo-form flex flex-col gap-1.5"
    >
      <div className="campo-rotulo flex items-end justify-between gap-3">
        <Label className="font-medium text-texto">
          {etiqueta}
          {obligatorio && <span aria-hidden="true"> *</span>}
        </Label>
        {accionEtiqueta}
      </div>
      <ConPie
        error={error}
        amplio
        className="campo-control"
        pie={
          <FieldError className="campo-pie">
            <ContenidoPie accion={accionError}>{error}</ContenidoPie>
          </FieldError>
        }
      >
        <div className="campo-control con-pie-capa relative">
          <Input
            placeholder={marcador}
            inputMode={modoTeclado}
            maxLength={maximo}
            className={`con-pie-control block h-8 max-sm:h-9  w-full rounded-lg border bg-superficie px-3 text-base text-texto placeholder:text-texto-sec  ${
              error ? 'border-error' : 'border-borde focus:border-marca'
            } ${esContrasena ? 'pr-12' : ''} ${adorno ? 'pr-32' : ''}`}
          />
          {adorno && <div className="pointer-events-none absolute inset-y-0 right-3 flex items-center">{adorno}</div>}
          {esContrasena && (
            <Button
              aria-label={mostrar ? 'Ocultar contraseña' : 'Mostrar contraseña'}
              onPress={() => setMostrar((actual) => !actual)}
              className="absolute top-0 right-0 flex h-full w-12 cursor-pointer items-center justify-center rounded-r-lg text-texto-sec hover:text-texto"
            >
              {mostrar ? <EyeOff size={20} aria-hidden="true" /> : <Eye size={20} aria-hidden="true" />}
            </Button>
          )}
        </div>
      </ConPie>
      {descripcion && !error && (
        <Text slot="description" className="campo-mensaje text-sm text-texto-sec">
          {descripcion}
        </Text>
      )}
    </TextField>
  )
}
