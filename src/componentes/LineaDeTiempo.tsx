import type { ReactNode } from 'react'
import { fecha, hora } from '../utiles/formato'

export interface EventoLinea {
  id: string
  fecha: string
  contenido: ReactNode
}

// Línea de tiempo: la fecha a la izquierda (una vez por día), un riel con puntos y cada evento en su recuadro.
// En una caja angosta la fecha pasa encima del recuadro. Los eventos llegan del más reciente al más antiguo.
export function LineaDeTiempo({ eventos, etiqueta }: { eventos: EventoLinea[]; etiqueta: string }) {
  return (
    <ol aria-label={etiqueta} className="@container flex flex-col">
      {eventos.map((e, i) => {
        const dia = fecha(e.fecha)
        const nuevoDia = i === 0 || fecha(eventos[i - 1].fecha) !== dia
        const ultimo = i === eventos.length - 1
        return (
          <li key={e.id} className="grid grid-cols-[1.25rem_minmax(0,1fr)] gap-x-3 @xl:grid-cols-[7rem_1.25rem_minmax(0,1fr)] @xl:gap-x-4">
            <div className="col-start-2 row-start-1 flex items-baseline gap-2 pb-1.5 @xl:col-start-1 @xl:flex-col @xl:items-end @xl:gap-0 @xl:pt-2.5 @xl:pb-0">
              {nuevoDia && <span className="font-semibold">{dia}</span>}
              <span className={nuevoDia ? 'text-sm text-texto-sec' : 'text-sm text-texto-sec @xl:mt-0'}>{hora(e.fecha)}</span>
            </div>
            <div aria-hidden="true" className="col-start-1 row-span-2 row-start-1 flex flex-col items-center @xl:col-start-2 @xl:row-span-1">
              <span className={`mt-2 size-[9px] shrink-0 rounded-full border-2 bg-superficie @xl:mt-3.5 ${nuevoDia ? 'border-marca' : 'border-borde'}`} />
              {!ultimo && <span className="mt-1 w-px flex-1 bg-linea" />}
            </div>
            <div className="col-start-2 row-start-2 mb-2.5 min-w-0 rounded-xl border border-linea px-4 py-2.5 @xl:col-start-3 @xl:row-start-1">{e.contenido}</div>
          </li>
        )
      })}
    </ol>
  )
}
