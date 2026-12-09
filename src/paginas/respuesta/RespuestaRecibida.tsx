import { CircleX } from 'lucide-react'
import type { Diagnostico, LineaOrden, RespuestaEntidad } from '../../datos/tipos'
import { DatosDeLinea } from './FormularioRespuesta'
import { SoportesDeLinea } from './SoportesDeLinea'

const COLUMNAS = 'lg:grid-cols-[minmax(0,1fr)_12rem]'

// ENT-01: el enlace ya respondido muestra, en solo lectura, solo lo que la entidad no autorizó: los trabajos y repuestos rechazados y las
// unidades que no autorizó de los que redujo. Con autorización total no hay lista. La cantidad y el valor son los que se enviaron.
export function RespuestaRecibida({ respuesta, lineas, diagnosticos }: { respuesta: RespuestaEntidad; lineas: LineaOrden[]; diagnosticos: Diagnostico[] }) {
  const rechazados = respuesta.decisiones.flatMap((d) => {
    const linea = lineas.find((l) => l.id === d.lineaId)
    const cantidad = d.decision === 'rechazado' ? d.propuestoCantidad : d.propuestoCantidad - d.cantidad
    return linea && cantidad > 0 ? [{ linea, decision: d, cantidad }] : []
  })
  if (rechazados.length === 0) return null

  return (
    <section aria-label="Trabajos y repuestos no autorizados" className="overflow-hidden rounded-lg border border-linea bg-superficie">
      <div className={`hidden lg:grid gap-4 border-b border-linea bg-superficie-suave px-4 py-2 text-sm font-medium text-texto-sec ${COLUMNAS}`}>
        <span>Trabajo o repuesto</span>
        <span className="text-right">Cantidad no autorizada</span>
      </div>
      <ul className="flex flex-col divide-y divide-linea">
        {rechazados.map(({ linea, decision, cantidad }) => (
          <li key={linea.id} className={`grid items-center gap-x-4 gap-y-2 px-4 py-3 ${COLUMNAS}`}>
            <DatosDeLinea linea={{ ...linea, cantidad: decision.propuestoCantidad, valorUnitario: decision.propuestoValor }} />
            <p className="flex items-center gap-2 font-medium tabular-nums max-lg:order-2 lg:justify-end">
              <CircleX size={16} className="shrink-0 text-error" aria-hidden="true" />
              <span className="font-normal text-texto-sec lg:hidden">Cantidad no autorizada</span>
              {`${cantidad.toLocaleString('es-CO')} de ${decision.propuestoCantidad.toLocaleString('es-CO')}`}
            </p>
            {linea.noContemplado && (
              <SoportesDeLinea
                descripcion={linea.descripcion}
                cotizaciones={linea.noContemplado.cotizaciones}
                fotos={diagnosticos.find((x) => x.id === linea.diagnosticoId)?.fotos ?? []}
                className="max-lg:order-1 lg:col-span-full"
              />
            )}
          </li>
        ))}
      </ul>
    </section>
  )
}
