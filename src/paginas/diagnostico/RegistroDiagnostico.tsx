import type { Archivo } from '../../datos/tipos'
import { FotosDiagnostico } from './FotosDiagnostico'

export interface RegistroEditable {
  fotos: Archivo[]
}

const TITULO = 'text-lg font-semibold'
const AYUDA = 'text-sm font-medium text-texto-sec'

interface PropiedadesRegistro {
  registro: RegistroEditable
  usuarioId: string
  errores: { fotos?: string }
  alCambiar: (cambio: Partial<RegistroEditable>) => void
}

// DIA-01 (20/11/2026): la coordinación administrativa sube o toma la foto de la hoja del mecánico; una sola tarjeta de fotos, sin nota de voz.
export function RegistroDiagnostico({ registro, usuarioId, errores, alCambiar }: PropiedadesRegistro) {
  return (
    <section aria-label="Fotos del diagnóstico" className="flex flex-col gap-3 rounded-xl border border-linea bg-superficie px-5 py-4">
      <div className="flex items-baseline justify-between gap-3">
        <h2 className={TITULO}>
          Fotos del diagnóstico<span aria-hidden="true"> *</span>
        </h2>
        <span className={AYUDA}>Foto de la hoja del mecánico, al menos una</span>
      </div>
      <FotosDiagnostico fotos={registro.fotos} usuarioId={usuarioId} error={errores.fotos} alCambiar={(fotos) => alCambiar({ fotos })} />
    </section>
  )
}
