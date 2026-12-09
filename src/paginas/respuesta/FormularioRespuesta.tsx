import { useState } from 'react'
import { Input, Label, Radio, RadioGroup, TextField } from 'react-aria-components'
import { Boton } from '../../componentes/Boton'
import { ConPie } from '../../componentes/ConPie'
import { resultadoDe } from '../../datos/acciones'
import type { Diagnostico, LineaOrden } from '../../datos/tipos'
import { moneda } from '../../utiles/formato'
import { SoportesDeLinea } from './SoportesDeLinea'

interface Borrador {
  decision?: 'aprobado' | 'rechazado'
  cantidad: string
}

type Decision = 'aprobado' | 'rechazado'

// Las dos opciones de decisión; se usan en cada línea y sobre la tabla (deciden todas las líneas, sin tocar las cantidades).
function OpcionesDecision({ etiqueta, valor, alCambiar }: { etiqueta: string; valor: Decision | null; alCambiar: (valor: Decision) => void }) {
  return (
    <RadioGroup aria-label={etiqueta} orientation="horizontal" value={valor} onChange={(v) => alCambiar(v as Decision)} className="flex gap-4">
      {[
        ['aprobado', 'Autorizar'],
        ['rechazado', 'No autorizar'],
      ].map(([id, nombre]) => (
        <Radio key={id} value={id} className="group flex min-h-8 max-sm:min-h-9  cursor-pointer items-center gap-2">
          <span className="flex size-5 items-center justify-center rounded-full border-2 border-borde bg-superficie group-data-[selected]:border-marca">
            <span className="hidden size-2.5 rounded-full bg-marca group-data-[selected]:block" />
          </span>
          {nombre}
        </Radio>
      ))}
    </RadioGroup>
  )
}

// Lo que describe cada trabajo o repuesto, igual al responder y al consultar la respuesta.
export function DatosDeLinea({ linea }: { linea: LineaOrden }) {
  return (
    <div className="min-w-0">
      <p className="font-medium">
        {linea.descripcion}
        {' '}
        {linea.origen === 'no_contemplado' && <span className="inline-block rounded-lg bg-marca-suave px-1.5 py-0.5 text-sm font-semibold whitespace-nowrap text-marca">No contemplado</span>}
      </p>
      <p className="text-sm text-texto-sec">{`${linea.cantidad} x ${moneda(linea.valorUnitario)} sin IVA, IVA ${linea.iva} %`}</p>
      {linea.noContemplado && <p className="text-sm text-texto-sec">{linea.noContemplado.justificacion}</p>}
    </div>
  )
}

export interface DecisionEnviada {
  lineaId: string
  decision: Decision
  cantidad: number
}

// ENT-01: decisión por línea, "Marcar todos como", cantidad que autoriza y resultado calculado. La entidad no propone valores.
// Es el formulario de respuesta que antes registraba la coordinación; ahora lo responde la entidad por el enlace.
export function FormularioRespuesta({ lineas, diagnosticos, alEnviar }: { lineas: LineaOrden[]; diagnosticos: Diagnostico[]; alEnviar: (decisiones: DecisionEnviada[]) => void }) {
  const [decisiones, setDecisiones] = useState<Record<string, Borrador>>(() => Object.fromEntries(lineas.map((l) => [l.id, { cantidad: String(l.cantidad) }])))
  const columnas = 'lg:grid-cols-[minmax(0,1fr)_13rem_9rem]'
  const resultado = resultadoDe(lineas.map((l) => ({ decision: decisiones[l.id]?.decision })))
  const autorizadas = lineas.filter((l) => decisiones[l.id]?.decision === 'aprobado').length
  const cantidadValida = (l: LineaOrden) => {
    const d = decisiones[l.id]
    if (d?.decision !== 'aprobado') return true
    const cantidad = Number(d.cantidad.replace(',', '.'))
    return cantidad > 0 && cantidad <= l.cantidad
  }
  const completo = Boolean(resultado) && lineas.every(cantidadValida)
  const cambiar = (id: string, cambio: Partial<Borrador>) => setDecisiones((actual) => ({ ...actual, [id]: { ...actual[id], ...cambio } }))
  const decisionComun = lineas.length > 0 && lineas.every((l) => decisiones[l.id]?.decision === decisiones[lineas[0].id]?.decision) ? decisiones[lineas[0].id]?.decision ?? null : null
  const todos = (decision: Decision) => setDecisiones((actual) => Object.fromEntries(Object.entries(actual).map(([id, d]) => [id, { ...d, decision }])))
  const nombreResultado = resultado === 'total' ? 'Autorización total' : resultado === 'parcial' ? `Autorización parcial (${autorizadas} de ${lineas.length})` : resultado === 'rechazo' ? 'No autorización total' : ''

  const enviar = () =>
    alEnviar(
      lineas.map((l) => {
        const d = decisiones[l.id]
        return { lineaId: l.id, decision: d.decision!, cantidad: d.decision === 'aprobado' ? Number(d.cantidad.replace(',', '.')) : 0 }
      }),
    )

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-col gap-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="font-medium">{`${lineas.length} ${lineas.length === 1 ? 'trabajo o repuesto' : 'trabajos y repuestos'} por responder`}</p>
          <div className="flex items-center gap-3">
            <span className="text-sm text-texto-sec">Marcar todos como</span>
            <OpcionesDecision etiqueta="Decisión de todos los trabajos y repuestos" valor={decisionComun} alCambiar={todos} />
          </div>
        </div>
        <div className="overflow-hidden rounded-lg border border-linea">
          <div className={`hidden lg:grid gap-4 border-b border-linea bg-superficie-suave px-4 py-2 text-sm font-medium text-texto-sec ${columnas}`}>
            <span>Trabajo o repuesto</span>
            <span>Decisión</span>
            <span className="text-right">Cantidad</span>
          </div>
          <ul className="flex flex-col divide-y divide-linea">
            {lineas.map((l) => {
              const d = decisiones[l.id]
              const autoriza = d?.decision === 'aprobado'
              return (
                <li key={l.id} className={`grid items-center gap-x-4 gap-y-2 px-4 py-3 ${columnas}`}>
                  <DatosDeLinea linea={l} />
                  <div className="max-lg:order-2">
                    <OpcionesDecision etiqueta={`Decisión de ${l.descripcion}`} valor={d?.decision ?? null} alCambiar={(decision) => cambiar(l.id, { decision })} />
                  </div>
                  {autoriza ? (
                    <TextField value={d.cantidad} onChange={(v) => cambiar(l.id, { cantidad: v.replace(/[^\d,.]/g, '') })} isInvalid={!cantidadValida(l)} className="flex flex-col gap-1 max-lg:order-3">
                      <Label className="text-sm text-texto-sec lg:sr-only">Cantidad que autoriza</Label>
                      <ConPie error={cantidadValida(l) ? undefined : `Máximo ${l.cantidad}`} suelto alerta>
                      <div className="flex items-center justify-end gap-2">
                        <Input
                          inputMode="numeric"
                          maxLength={6}
                          onFocus={(evento) => evento.target.select()}
                          className={`h-8 w-16 rounded-lg border px-2 text-right tabular-nums outline-none focus:ring-1 ${cantidadValida(l) ? 'border-borde bg-superficie-suave focus:border-marca focus:bg-superficie focus:ring-marca' : 'border-error bg-error-fondo text-error focus:ring-error-linea'}`}
                        />
                        <span className="w-10 text-sm whitespace-nowrap text-texto-sec">{`de ${l.cantidad}`}</span>
                      </div>
                      </ConPie>
                    </TextField>
                  ) : (
                    <span className="hidden lg:block" />
                  )}
                  {/* En computador va bajo toda la fila. En celular y tableta, entre el trabajo o repuesto y la decisión. */}
                  {l.noContemplado && (
                    <SoportesDeLinea
                      descripcion={l.descripcion}
                      cotizaciones={l.noContemplado.cotizaciones}
                      fotos={diagnosticos.find((x) => x.id === l.diagnosticoId)?.fotos ?? []}
                      className="max-lg:order-1 lg:col-span-full"
                    />
                  )}
                </li>
              )
            })}
          </ul>
        </div>
      </div>

      {resultado && (
        <div className="text-marca-oscuro">
          <p className="font-semibold">{`Resultado: ${nombreResultado}`}</p>
          <p>Una vez enviada, la respuesta no se puede modificar.</p>
        </div>
      )}

      <div className="flex justify-end">
        <Boton isDisabled={!completo} onPress={enviar}>
          Enviar respuesta
        </Boton>
      </div>
    </div>
  )
}
