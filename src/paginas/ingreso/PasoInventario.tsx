import { Input, Label, Radio, RadioGroup, TextField } from 'react-aria-components'
import { ConPie } from '../../componentes/ConPie'
import type { Datos, RegistroInventario, ValorInventario } from '../../datos/tipos'
import { CAMPO } from '../../componentes/estilos'

export type InventarioEditable = Record<string, { valor?: ValorInventario; observacion: string }>

const OPCIONES: { id: ValorInventario; nombre: string }[] = [
  { id: 'si', nombre: 'Sí' },
  { id: 'no', nombre: 'No' },
  { id: 'na', nombre: 'No aplica' },
]

interface PropiedadesPaso {
  datos: Datos
  inventario: InventarioEditable
  alCambiar: (inventario: InventarioEditable) => void
  errores: Record<string, string>
  ingreso?: RegistroInventario[]
}

const NOMBRE_VALOR: Record<ValorInventario, string> = { si: 'Sí', no: 'No', na: 'No aplica' }

// REC-07 puntos 3 a 5: elementos activos con Sí, No o No aplica (obligatorio) y observación opcional; en la salida,
// lo registrado al ingreso al lado de cada elemento.
export function PasoInventario({ datos, inventario, alCambiar, errores, ingreso }: PropiedadesPaso) {
  const elementos = datos.inventario.filter((e) => e.activo)
  const cambiarElemento = (id: string, cambio: Partial<{ valor: ValorInventario; observacion: string }>) =>
    alCambiar({ ...inventario, [id]: { ...(inventario[id] ?? { observacion: '' }), ...cambio } })

  return (
    <div className="flex flex-col gap-3">
      <div className="hidden grid-cols-[minmax(160px,1fr)_13.5rem_minmax(200px,1fr)] gap-x-6 border-b border-linea pb-2 text-sm font-semibold text-texto-sec lg:grid">
        <span>Elemento</span>
        <span>Estado</span>
        <span>Observación</span>
      </div>
      <ul className="flex flex-col gap-3 lg:gap-0">
        {elementos.map((elemento) => {
          const registro = inventario[elemento.id]
          const alIngreso = ingreso?.find((r) => r.elementoId === elemento.id)
          const error = errores[`inv-${elemento.id}`]
          return (
            <li key={elemento.id} className={error ? undefined : 'lg:[&:last-child>div]:border-b-0'}>
              <ConPie error={error} idPie={`inv-${elemento.id}-error`}>
              <div className={`con-pie-control grid gap-x-6 gap-y-2.5 rounded-lg border border-linea px-3.5 py-3 lg:grid-cols-[minmax(160px,1fr)_13.5rem_minmax(200px,1fr)] lg:items-center lg:rounded-none lg:border-0 lg:border-b lg:border-linea lg:px-0 lg:py-0`}>
              <RadioGroup
                value={registro?.valor ?? null}
                onChange={(valor) => cambiarElemento(elemento.id, { valor: valor as ValorInventario })}
                isRequired
                isInvalid={Boolean(error)}
                orientation="horizontal"
                aria-label={elemento.nombre}
                aria-describedby={error ? `inv-${elemento.id}-error` : undefined}
                className="contents"
              >
                <Label className="font-medium">
                  {elemento.nombre}
                  {ingreso && <span className="block text-sm font-normal text-texto-sec">{`Ingreso: ${alIngreso ? NOMBRE_VALOR[alIngreso.valor] : 'Sin registro'}${alIngreso?.observacion ? `, ${alIngreso.observacion}` : ''}`}</span>}
                </Label>
                <div className="flex flex-wrap gap-x-5">
                  {OPCIONES.map((opcion) => (
                    <Radio key={opcion.id} value={opcion.id} className="group flex min-h-8 max-sm:min-h-9  cursor-pointer items-center gap-2">
                      <span className="flex size-5 items-center justify-center rounded-full border-2 border-borde bg-superficie group-data-[selected]:border-marca group-data-[focus-visible]:outline-2 group-data-[focus-visible]:outline-offset-2 group-data-[focus-visible]:outline-marca">
                        <span className="hidden size-2.5 rounded-full bg-marca group-data-[selected]:block" />
                      </span>
                      {opcion.nombre}
                    </Radio>
                  ))}
                </div>
              </RadioGroup>
              <TextField value={registro?.observacion ?? ''} onChange={(observacion) => cambiarElemento(elemento.id, { observacion })} aria-label={`Observación de ${elemento.nombre}`}>
                <Input maxLength={150} placeholder="Observación (opcional)" className={CAMPO} />
              </TextField>
              </div>
              </ConPie>
            </li>
          )
        })}
      </ul>
    </div>
  )
}
