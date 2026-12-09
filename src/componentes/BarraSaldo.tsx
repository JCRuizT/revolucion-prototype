import type { Capas } from '../datos/saldos'
import { monedaAbreviada } from '../utiles/formato'

// FIN-06: barra apilada de las capas del saldo (ejecutado, comprometido, por autorizar y lo que queda).
// Con "alerta" (porcentaje de alerta del contrato) dibuja la marca de alerta sobre la barra.
export function BarraSaldo({ capas, alto = 'h-2.5', className = '', alerta }: { capas: Capas; alto?: string; className?: string; alerta?: number }) {
  const total = Math.max(capas.total, capas.ejecutado + capas.comprometido + capas.porAutorizar, 1)
  const ancho = (valor: number) => `${Math.max(0, (valor / total) * 100)}%`
  const etiqueta = `Ejecutado ${monedaAbreviada(capas.ejecutado)}, comprometido ${monedaAbreviada(capas.comprometido)}, por autorizar ${monedaAbreviada(capas.porAutorizar)}, quedan ${monedaAbreviada(capas.quedan)}${alerta !== undefined ? `. La alerta se activa al ${alerta} % usado` : ''}`
  return (
    <div className={`relative w-full ${className}`}>
      <div role="img" aria-label={etiqueta} className={`flex w-full overflow-hidden rounded-full bg-linea ${alto}`}>
        <span className="h-full bg-institucional" style={{ width: ancho(capas.ejecutado) }} />
        <span className="h-full bg-texto-sec" style={{ width: ancho(capas.comprometido) }} />
        <span className="h-full bg-saldo-pendiente" style={{ width: ancho(capas.porAutorizar) }} />
      </div>
      {alerta !== undefined && <span aria-hidden="true" className="absolute -top-[3px] -bottom-[3px] w-0.5 -translate-x-1/2 bg-alerta-texto" style={{ left: `${alerta}%` }} />}
    </div>
  )
}
