import type { ReactNode } from 'react'
import { Info, TriangleAlert } from 'lucide-react'

// PAT-06: avisos que no bloquean, dentro de la pantalla. Dos formas, según cuántos haya:
// un solo aviso va como etiqueta sobre el borde del recuadro que lo contiene;
// varios avisos (o un aviso con casilla o campos propios) van como panel de filas.

export type TonoAviso = 'alerta' | 'info'

export interface AvisoEnLinea {
  texto: ReactNode
  // Líneas que van debajo del texto (por ejemplo, un proceso por línea).
  detalles?: ReactNode[]
}

export type EntradaAviso = ReactNode | AvisoEnLinea

const TONOS = {
  // La alerta lleva fondo propio para no confundirse con el blanco de la pantalla; la etiqueta, un tono más fuerte.
  alerta: { borde: 'border-alerta-borde', linea: 'border-alerta-linea', texto: 'text-alerta-texto', icono: 'text-alerta-icono', fondo: 'bg-alerta-fondo', fondoEtiqueta: 'bg-alerta-fondo-fuerte', Icono: TriangleAlert },
  info: { borde: 'border-info-borde', linea: 'border-info-borde', texto: 'text-marca-oscuro', icono: 'text-marca', fondo: 'bg-superficie', fondoEtiqueta: 'bg-superficie', Icono: Info },
} as const

function comoAviso(entrada: EntradaAviso): AvisoEnLinea {
  if (entrada !== null && typeof entrada === 'object' && 'texto' in entrada) return entrada as AvisoEnLinea
  return { texto: entrada }
}

interface PropiedadesEtiqueta {
  aviso: ReactNode
  tono?: TonoAviso
  // Marca el aviso como alerta para los lectores de pantalla.
  alerta?: boolean
  children: ReactNode
  className?: string
}

// Un solo aviso: etiqueta sobre el borde superior del recuadro. Con texto largo salta de línea
// con las líneas del mismo largo y esquinas suaves, sin deformarse.
export function AvisoEtiqueta({ aviso, tono = 'alerta', alerta = false, children, className = '' }: PropiedadesEtiqueta) {
  const t = TONOS[tono]
  return (
    // "isolate": el z-10 de la etiqueta queda dentro de este recuadro y no compite con la barra superior ni con otras capas de la página.
    <div role={alerta ? 'alert' : undefined} className={`relative isolate pt-3 ${className}`}>
      <div className={`rounded-lg border px-4 pb-4 ${t.fondo} ${t.borde}`}>
        {/* La etiqueta va en el flujo, subida 12 px para montarse sobre el borde: su alto (una o varias líneas) empuja el contenido y nunca lo tapa. */}
        <p className={`relative z-10 -mt-[13px] mb-3 flex w-fit max-w-full items-start gap-2 rounded-lg border py-1 pr-3 pl-2.5 text-sm leading-snug font-semibold text-balance ${t.fondoEtiqueta} ${t.borde} ${t.texto}`}>
          <t.Icono size={15} className="mt-0.5 shrink-0" aria-hidden="true" />
          <span>{aviso}</span>
        </p>
        {children}
      </div>
    </div>
  )
}

interface PropiedadesPanel {
  avisos: EntradaAviso[]
  // Filas sin ícono que van después de los avisos (casilla, observación, motivo).
  filas?: ReactNode[]
  // Campo original al que pertenece el aviso: cuando el aviso trae casillas o campos complementarios,
  // el panel lo envuelve y el campo queda como su primera fila.
  encabezado?: ReactNode
  // Con encabezado, el panel solo se dibuja cuando está activo; el campo no se vuelve a montar al cambiar,
  // así no pierde el foco mientras se escribe.
  activo?: boolean
  tono?: TonoAviso
  alerta?: boolean
  className?: string
}

// Varios avisos: panel con una fila por aviso y líneas finas entre filas.
export function PanelAvisos({ avisos, filas = [], encabezado, activo = true, tono = 'alerta', alerta = false, className = '' }: PropiedadesPanel) {
  const t = TONOS[tono]
  return (
    <div role={activo && alerta ? 'alert' : undefined} className={activo ? `rounded-lg border ${t.fondo} ${t.borde} ${className}` : className}>
      {encabezado !== undefined && <div className={activo ? 'px-4 py-3' : ''}>{encabezado}</div>}
      {activo &&
        avisos.map(comoAviso).map((aviso, i) => (
          <div key={i} className={`px-4 py-3 ${i > 0 || encabezado !== undefined ? `border-t ${t.linea}` : ''}`}>
            <div className="flex items-start gap-2.5">
              <t.Icono size={16} className={`mt-0.5 shrink-0 ${t.icono}`} aria-hidden="true" />
              <div className="min-w-0 flex-1">
                <p>{aviso.texto}</p>
                {aviso.detalles && aviso.detalles.length > 0 && (
                  <ul className="mt-1.5 flex flex-col gap-1">
                    {aviso.detalles.map((detalle, j) => (
                      <li key={j}>{detalle}</li>
                    ))}
                  </ul>
                )}
              </div>
            </div>
          </div>
        ))}
      {activo &&
        filas.map((fila, i) => (
          <div key={`fila-${i}`} className={`px-4 py-3 ${i > 0 || avisos.length > 0 || encabezado !== undefined ? `border-t ${t.linea}` : ''}`}>
            {fila}
          </div>
        ))}
    </div>
  )
}

interface PropiedadesConAvisos {
  avisos: EntradaAviso[]
  tono?: TonoAviso
  alerta?: boolean
  // Si hay varios avisos, el contenido va dentro del panel como última fila; si no, antes del panel.
  contenidoDentro?: boolean
  children?: ReactNode
  className?: string
}

// Elige la forma: uno solo con contenido, etiqueta sobre el recuadro; varios, panel de filas.
export function ConAvisos({ avisos, tono = 'alerta', alerta = false, contenidoDentro = false, children, className = '' }: PropiedadesConAvisos) {
  if (avisos.length === 0) return <>{children}</>
  const unico = avisos.length === 1 && !comoAviso(avisos[0]).detalles?.length
  if (unico && children) {
    return (
      <AvisoEtiqueta aviso={comoAviso(avisos[0]).texto} tono={tono} alerta={alerta} className={className}>
        {children}
      </AvisoEtiqueta>
    )
  }
  if (contenidoDentro && children) return <PanelAvisos avisos={avisos} filas={[children]} tono={tono} alerta={alerta} className={className} />
  return (
    <div className={`flex flex-col gap-3 ${className}`}>
      {children}
      <PanelAvisos avisos={avisos} tono={tono} alerta={alerta} />
    </div>
  )
}
