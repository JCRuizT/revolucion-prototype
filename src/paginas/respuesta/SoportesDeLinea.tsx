import { useId, useState } from 'react'
import { FileText } from 'lucide-react'
import { Button } from 'react-aria-components'
import { Miniatura, Visor } from '../../componentes/Archivos'
import { Boton } from '../../componentes/Boton'
import type { Archivo } from '../../datos/tipos'

const cuantas = (n: number, una: string, varias: string) => `${n} ${n === 1 ? una : varias}`

// ENT-01: lo que respalda lo no contemplado: las cotizaciones adjuntas a la línea (no las de Compras, que son costos internos) y las fotos del
// diagnóstico que la origina. Se despliegan bajo el trabajo o repuesto y cada archivo se abre en el visor.
export function SoportesDeLinea({ descripcion, cotizaciones, fotos, className = '' }: { descripcion: string; cotizaciones: Archivo[]; fotos: Archivo[]; className?: string }) {
  const [abierto, setAbierto] = useState(false)
  const [viendo, setViendo] = useState<Archivo | null>(null)
  const id = useId()
  const hay = [cotizaciones.length > 0 && cuantas(cotizaciones.length, 'cotización', 'cotizaciones'), fotos.length > 0 && cuantas(fotos.length, 'foto', 'fotos')].filter(Boolean)
  const nombres = [cotizaciones.length > 0 && (cotizaciones.length === 1 ? 'cotización' : 'cotizaciones'), fotos.length > 0 && (fotos.length === 1 ? 'foto' : 'fotos')].filter(Boolean)

  return (
    <div className={`flex min-w-0 flex-col gap-2.5 ${className}`}>
      <Button
        aria-expanded={abierto}
        aria-controls={abierto ? id : undefined}
        onPress={() => setAbierto((actual) => !actual)}
        className="inline-flex min-h-8 max-sm:min-h-9 w-full cursor-pointer items-center justify-center gap-2 rounded-lg border border-marca bg-superficie px-3.5 font-semibold text-marca hover:bg-marca-suave sm:w-auto sm:self-start"
      >
        <FileText size={16} aria-hidden="true" />
        {abierto ? `Ocultar ${nombres.join(' y ')}` : `Ver ${hay.join(' y ')}`}
      </Button>
      {abierto && (
        <div id={id} className={`grid gap-x-5 gap-y-3 rounded-lg border border-info-borde bg-superficie-suave p-3 ${cotizaciones.length > 0 && fotos.length > 0 ? 'md:grid-cols-[1.35fr_1fr]' : ''}`}>
          {cotizaciones.length > 0 && (
            <div className="flex min-w-0 flex-col gap-1.5">
              <p className="font-semibold">{cotizaciones.length === 1 ? 'Cotización' : 'Cotizaciones'}</p>
              <ul className="flex flex-col gap-1.5">
                {cotizaciones.map((archivo, i) => (
                  <li key={archivo.id} className="flex items-center gap-2.5 rounded-lg border border-linea bg-superficie py-1.5 pr-2 pl-2.5">
                    <FileText size={18} className="shrink-0 text-marca" aria-hidden="true" />
                    <span className="flex min-w-0 flex-1 flex-col">
                      <span className="font-medium">{`Cotización ${i + 1}`}</span>
                      <span className="text-sm break-words text-texto-sec">{archivo.nombre}</span>
                    </span>
                    <Boton variante="secundario" aria-label={`Ver la cotización ${i + 1} de ${descripcion}`} onPress={() => setViendo(archivo)} className="min-w-16">
                      Ver
                    </Boton>
                  </li>
                ))}
              </ul>
            </div>
          )}
          {fotos.length > 0 && (
            <div className="flex min-w-0 flex-col gap-1.5">
              <p className="font-semibold">Fotos del diagnóstico</p>
              <div className="grid grid-cols-3 gap-2">
                {fotos.map((foto, i) => (
                  <Miniatura key={foto.id} archivo={foto} etiqueta={`Foto ${i + 1} del diagnóstico`} tamano="h-20 w-full" />
                ))}
              </div>
            </div>
          )}
        </div>
      )}
      {viendo && <Visor archivo={viendo} abierto alCerrar={() => setViendo(null)} />}
    </div>
  )
}
