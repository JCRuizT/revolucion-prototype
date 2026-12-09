import type { ReactNode } from 'react'
import { Button } from 'react-aria-components'
import { Miniatura } from '../../componentes/Archivos'
import type { Diagnostico } from '../../datos/tipos'
import { fecha } from '../../utiles/formato'

const ROTULO = 'text-sm font-medium text-texto-sec'

export const ACCION_PRINCIPAL =
  'inline-flex min-h-8 max-sm:min-h-9  items-center rounded-lg bg-marca px-3.5 font-medium text-white no-underline hover:bg-marca-oscuro'
export const ACCION_SECUNDARIA =
  'inline-flex min-h-8 max-sm:min-h-9  items-center rounded-lg border border-borde px-3.5 font-medium text-texto no-underline hover:bg-superficie-suave'

export function Dato({ rotulo, children, className = '' }: { rotulo: string; children: ReactNode; className?: string }) {
  return (
    <div className={`flex flex-col gap-px ${className}`}>
      <dt className={ROTULO}>{rotulo}</dt>
      <dd className="font-medium">{children}</dd>
    </div>
  )
}

interface PropiedadesPanel {
  diagnostico: Diagnostico
  // Quien autorizó, ya resuelto; sin él (supervisor de la entidad) no se muestran los datos del diagnóstico.
  datos?: { autorizadoPor: string; mecanico?: string }
  // El supervisor de la entidad titula con la fecha.
  soloConsulta: boolean
  // "Cargar diagnóstico" o "Editar diagnóstico", solo para la coordinación administrativa.
  accion?: { texto: string; alPresionar: () => void; principal: boolean }
}

// Un diagnóstico (DIA-01): sus datos en una columna al costado (una banda bajo el título en el celular) y, al lado,
// sus fotos (20/11/2026: sin nota de voz ni transcripción). Sin datos (supervisor de la entidad) el contenido ocupa todo el ancho.
// El diseño responde al ancho de la tarjeta, no al de la pantalla, porque el menú lateral le quita espacio.
export function PanelDiagnostico({ diagnostico, datos, soloConsulta, accion }: PropiedadesPanel) {
  const registrado = diagnostico.estado === 'registrado'
  const titulo = soloConsulta
    ? `Diagnóstico ${diagnostico.numero}, ${fecha(diagnostico.fechaRegistro ?? diagnostico.fechaAutorizacion)}`
    : `Diagnóstico ${diagnostico.numero}`

  return (
    <section aria-label={titulo} className="@container overflow-hidden rounded-xl border border-linea bg-superficie">
      {/* La cuadrícula va en un hijo: un contenedor no puede responder a su propio ancho. */}
      <div className={`grid ${datos ? '@[640px]:grid-cols-[13.75rem_minmax(0,1fr)]' : ''}`}>
        <div className={`flex flex-wrap items-center justify-between gap-3 px-4 pt-3 pb-2.5 ${datos ? '@[640px]:col-start-2 @[640px]:row-start-1' : ''}`}>
          <h2 className="text-lg font-semibold">{titulo}</h2>
          {accion && (
            <Button onPress={accion.alPresionar} className={`${accion.principal ? ACCION_PRINCIPAL : ACCION_SECUNDARIA} cursor-pointer`}>
              {accion.texto}
            </Button>
          )}
        </div>

        {datos && (
          <dl className="flex flex-wrap gap-x-8 gap-y-2 border-y border-linea bg-superficie-suave px-4 py-2.5 @[640px]:col-start-1 @[640px]:row-span-2 @[640px]:row-start-1 @[640px]:flex-col @[640px]:flex-nowrap @[640px]:gap-y-4 @[640px]:border-y-0 @[640px]:border-r @[640px]:p-4">
            <Dato rotulo="Autorizado por" className="order-last @[640px]:order-none">
              {`${datos.autorizadoPor}, ${fecha(diagnostico.fechaAutorizacion)}`}
            </Dato>
            {datos.mecanico && <Dato rotulo="Mecánico">{datos.mecanico}</Dato>}
            <Dato rotulo="Situación">
              <span className={registrado ? 'text-exito' : 'text-alerta-texto'}>{registrado ? 'Registrado' : 'Por registrar'}</span>
            </Dato>
          </dl>
        )}

        {!registrado ? (
          <p className={`px-4 py-3 text-texto-sec ${datos ? '@[640px]:col-start-2' : 'border-t border-linea'}`}>
            Falta registrar las fotos del diagnóstico
          </p>
        ) : (
          <div
            className={`flex flex-col gap-3 px-4 pt-3 pb-3.5 @[640px]:gap-4 @[640px]:pt-3.5 @[640px]:pb-4 ${datos ? '@[640px]:col-start-2' : 'border-t border-linea'}`}
          >
            <div className="flex flex-wrap gap-x-5 gap-y-3 @[640px]:gap-x-7 @[640px]:gap-y-4">
              <div>
                <p className={`${ROTULO} mb-1`}>Fotos</p>
                <div className="flex flex-wrap gap-1.5">
                  {diagnostico.fotos.map((foto, indice) => (
                    <Miniatura key={foto.id} archivo={foto} etiqueta={`Foto ${indice + 1} del diagnóstico`} tamano="size-11 @[640px]:size-14" />
                  ))}
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </section>
  )
}
