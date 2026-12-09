import { useState, type ReactNode } from 'react'
import type { Datos, Proceso } from '../../../datos/tipos'
import type { IdPestana } from '../pestanas'
import { RanuraTitulo } from '../ranuraTitulo'
import { RutaProceso } from './RutaProceso'

interface PropiedadesMarco {
  datos: Datos
  proceso: Proceso
  vista: IdPestana
  // Vistas del expediente que el menú puede abrir y cómo abrirlas.
  disponibles: IdPestana[]
  alIr: (vista: IdPestana) => void
  titulo: string
  subtitulo?: string
  // Botones del proceso, a la derecha del título.
  acciones?: ReactNode
  // Columna derecha de la vista (orden de servicio o resumen del ingreso).
  lateral?: ReactNode
  lateralTitulo?: string
  children: ReactNode
}

// Marco de la ruta del proceso (diseño 2A): la ruta a la izquierda; a la derecha el título con sus botones y, debajo, el contenido de la
// vista con su columna lateral. Sin la cinta de cuatro pasos (se quitó el 20/11/2026, indicación del usuario).
export function MarcoRuta({ datos, proceso, vista, disponibles, alIr, titulo, subtitulo, acciones, lateral, lateralTitulo, children }: PropiedadesMarco) {
  const [ranura, setRanura] = useState<HTMLElement | null>(null)
  return (
    // "overflow-clip" y no "hidden": así el cierre de la orden de trabajo puede quedar fijo abajo.
    <div className="relative flex min-h-0 flex-1 flex-col overflow-clip rounded-xl border border-linea bg-superficie lg:flex-row">
      <RutaProceso datos={datos} proceso={proceso} vista={vista} disponibles={disponibles} alIr={alIr} />
      <section aria-label={titulo} className="flex min-w-0 flex-1 flex-col">
        <div className="@container py-1.5">
          <div className="group/titulo flex flex-wrap items-center justify-between gap-x-4 gap-y-2 px-4 has-[[data-barra-titulo]]:[&>[data-acciones]]:order-3 @[40rem]:has-[[data-barra-titulo]]:[&>[data-acciones]]:order-2 @[74rem]:has-[[data-barra-titulo]]:[&>[data-acciones]]:order-3">
            <div className="flex min-w-0 flex-wrap items-baseline gap-x-3 gap-y-0.5 group-has-[[data-barra-titulo]]/titulo:sr-only">
              <h2 className="text-lg font-semibold">{titulo}</h2>
              {subtitulo && <p className="border-l border-borde pl-3 text-texto-sec">{subtitulo}</p>}
            </div>
            <div ref={setRanura} className="contents" />
            {acciones}
          </div>
        </div>
        <div className="flex min-h-0 flex-1 flex-col border-t border-linea lg:flex-row">
          <div className={`flex min-w-0 flex-1 flex-col ${lateral ? 'lg:border-r lg:border-linea' : ''}`}>
            <RanuraTitulo.Provider value={ranura}>{children}</RanuraTitulo.Provider>
          </div>
          {lateral && (
            <aside aria-label={lateralTitulo} className="w-full shrink-0 border-t border-linea lg:w-[21rem] lg:border-t-0">
              {lateral}
            </aside>
          )}
        </div>
      </section>
    </div>
  )
}
