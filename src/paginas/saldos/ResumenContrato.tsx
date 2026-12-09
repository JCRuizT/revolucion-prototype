import { Button } from 'react-aria-components'
import { NOMBRE_COLOR, type ColorSemaforo } from '../../datos/procesos'
import { capasContrato, enAlerta } from '../../datos/saldos'
import type { Datos } from '../../datos/tipos'
import { monedaAbreviada } from '../../utiles/formato'
import { conteoPorColor, nombreContrato, ORDEN_COLORES, Punto, TextoAlerta } from './PanelSaldos'

// FIN-06 punto 5: línea de resumen del contrato filtrado en la bandeja; cada color filtra la lista.
export function ResumenContrato({ datos, contratoId, colorActual, alColor, alSemaforo }: { datos: Datos; contratoId: string; colorActual: ColorSemaforo | null; alColor: (color: ColorSemaforo | null) => void; alSemaforo: () => void }) {
  const contrato = datos.contratos.find((c) => c.id === contratoId)
  if (!contrato) return null
  const capas = capasContrato(datos, contratoId)
  const alerta = enAlerta(contrato, capas)
  const conteo = conteoPorColor(datos, contratoId)
  return (
    <div className="flex flex-col gap-2 lg:flex-row lg:flex-wrap lg:items-center lg:gap-x-6">
      <span className="font-semibold">{nombreContrato(datos, contrato)}</span>
      <span title={alerta ? 'En alerta' : undefined} className={`rounded-lg px-2 font-medium ${alerta ? 'bg-alerta-fondo' : ''}`}>
        {`Quedan ${monedaAbreviada(capas.quedan)} (${capas.total > 0 ? Math.round((capas.quedan / capas.total) * 100) : 0} %)`}
        {alerta && <TextoAlerta />}
      </span>
      <span className="flex flex-wrap gap-1.5">
        {ORDEN_COLORES.map((color) => (
          <Button
            key={color}
            aria-pressed={colorActual === color}
            aria-label={`${NOMBRE_COLOR[color]}: ${conteo[color]}`}
            onPress={() => alColor(colorActual === color ? null : color)}
            className={`flex min-h-8 max-sm:min-h-9 cursor-pointer items-center gap-1.5 rounded-lg border px-2.5 text-sm ${colorActual === color ? 'border-marca bg-marca-suave font-semibold' : 'border-linea'}`}
          >
            <Punto color={color} />
            <span className="font-semibold">{conteo[color]}</span>
          </Button>
        ))}
      </span>
      <Button onPress={alSemaforo} className="min-h-8 max-sm:min-h-9 cursor-pointer self-start font-semibold text-marca hover:text-marca-oscuro lg:self-auto">
        Semáforo
      </Button>
    </div>
  )
}
