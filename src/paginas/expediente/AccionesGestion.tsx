import { Fragment } from 'react'
import { BotonDeAccion, LineaDeAcciones, type Accion } from '../../componentes/LineaDeAcciones'
import type { VarianteBoton } from '../../componentes/estilos'
import { TEXTO_GESTION, type IdGestion } from '../../datos/procesos'
import { useEscritorio } from '../../utiles/useEscritorio'

// Acción propia de la vista (por ejemplo, "Autorizar otro diagnóstico").
export interface AccionExtra extends Accion {
  // Es lo que toca hacer ahora: queda a la vista antes que la gestión del proceso.
  destacada?: boolean
}

interface PropiedadesAcciones {
  principal?: IdGestion
  segunda?: IdGestion
  secundarias: IdGestion[]
  // La gestión principal queda deshabilitada mientras falte una condición (EXP-04).
  principalDeshabilitada?: boolean
  segundaDeshabilitada?: boolean
  alGestionar: (gestion: IdGestion) => void
  extras?: AccionExtra[]
}

// EXP-03. En escritorio todas las acciones quedan a la vista, con la principal a la derecha. En celular y tableta es una sola línea
// (LineaDeAcciones). Las usan el encabezado del expediente y el marco de la ruta del proceso.
export function AccionesGestion({ principal, segunda, secundarias, principalDeshabilitada, segundaDeshabilitada, alGestionar, extras = [] }: PropiedadesAcciones) {
  const escritorio = useEscritorio()
  const gestion = (id: IdGestion, variante: VarianteBoton): AccionExtra => ({ id, texto: TEXTO_GESTION[id], variante, alPresionar: () => alGestionar(id), peligro: /anular/i.test(TEXTO_GESTION[id]) })

  // Un botón de proceso que todavía no se puede usar no se muestra (regla 17).
  const deAhora = principal && !principalDeshabilitada ? gestion(principal, 'principal') : undefined
  const siguiente = segunda && !segundaDeshabilitada ? gestion(segunda, 'secundario') : undefined
  const demas = secundarias.map((id) => gestion(id, 'secundario'))
  const destacada = extras.find((a) => a.destacada)
  const propias = extras.filter((a) => a !== destacada)
  const hay = (a: AccionExtra | undefined): a is AccionExtra => Boolean(a)

  if (!escritorio) {
    const visible = destacada ?? deAhora ?? propias[0]
    const resto = [deAhora, siguiente, ...propias, ...demas].filter(hay).filter((a) => a !== visible)
    return <LineaDeAcciones visible={visible} resto={resto} />
  }

  // La fila se invierte: la primera de la lista queda a la derecha. Cada botón baja por su cuenta cuando no caben, sin salirse de su
  // espacio hacia el menú de etapas.
  const gestiones = [deAhora, siguiente, ...[...demas].reverse()].filter(hay)
  const alReves = [...propias].reverse()
  const enOrden = destacada ? [destacada, ...alReves, ...gestiones] : [...gestiones, ...alReves]
  return (
    <div data-acciones className="ml-auto flex max-w-full flex-row-reverse flex-wrap items-center justify-start gap-2">
      {enOrden.map((accion) => (
        <Fragment key={accion.id}>
          <BotonDeAccion accion={accion} />
        </Fragment>
      ))}
    </div>
  )
}
