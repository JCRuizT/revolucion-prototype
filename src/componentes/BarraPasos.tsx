import { Check } from 'lucide-react'

// Barra de pasos de los asistentes (REC-02, SAL-02); en celular, "Paso <n> de <total>".
export function BarraPasos({ etiqueta, pasos, actual }: { etiqueta: string; pasos: string[]; actual: number }) {
  return (
    <nav aria-label={etiqueta}>
      <ol className="hidden items-center gap-2 lg:flex">
        {pasos.map((nombre, i) => {
          const hecho = i < actual
          const esActual = i === actual
          return (
            <li key={nombre} className="flex flex-1 items-center gap-2 last:flex-none" aria-current={esActual ? 'step' : undefined}>
              <span
                className={`flex size-8 shrink-0 items-center justify-center rounded-full text-sm font-semibold ${
                  hecho ? 'bg-marca text-white' : esActual ? 'border-2 border-marca bg-superficie text-marca' : 'border-2 border-borde bg-superficie text-texto-sec'
                }`}
              >
                {hecho ? <Check size={16} aria-hidden="true" /> : i + 1}
              </span>
              <span className={`whitespace-nowrap ${esActual ? 'font-semibold text-texto' : 'text-texto-sec'}`}>
                {nombre}
                {hecho && <span className="sr-only"> (completado)</span>}
              </span>
              {i < pasos.length - 1 && <span className={`h-0.5 flex-1 rounded-lg ${hecho ? 'bg-marca' : 'bg-linea'}`} aria-hidden="true" />}
            </li>
          )
        })}
      </ol>
      <div className="flex flex-col gap-2 lg:hidden">
        <p className="text-sm font-medium text-texto-sec">{`Paso ${actual + 1} de ${pasos.length}`}</p>
        <div className="flex gap-1.5" aria-hidden="true">
          {pasos.map((nombre, i) => (
            <span key={nombre} className={`h-1.5 flex-1 rounded-full ${i <= actual ? 'bg-marca' : 'bg-linea'}`} />
          ))}
        </div>
      </div>
    </nav>
  )
}
