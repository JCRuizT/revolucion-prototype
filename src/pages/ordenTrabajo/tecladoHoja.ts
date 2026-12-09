import type { KeyboardEvent } from 'react'

// La hoja se recorre como una hoja de cálculo: las flechas pasan de celda y, en un campo, Enter baja a la fila siguiente.
// Cada fila lleva data-nav-fila y cada celda que recibe el foco, data-celda.
const PASOS: Record<string, { fila: number; columna: number }> = {
  ArrowUp: { fila: -1, columna: 0 },
  ArrowDown: { fila: 1, columna: 0 },
  ArrowLeft: { fila: 0, columna: -1 },
  ArrowRight: { fila: 0, columna: 1 },
}

function celdasDe(fila: HTMLElement): HTMLElement[] {
  return fila.matches('[data-celda]') ? [fila] : [...fila.querySelectorAll<HTMLElement>('[data-celda]')]
}

// Se usa en la fase de captura: así las flechas no cambian el valor de una lista cerrada antes de pasar de celda.
export function moverEnHoja(evento: KeyboardEvent<HTMLElement>) {
  // Con Alt y flecha abajo se sigue abriendo la lista de la celda.
  if (evento.altKey || evento.ctrlKey || evento.metaKey || evento.shiftKey) return
  const origen = evento.target as HTMLElement
  const celda = origen.closest<HTMLElement>('[data-celda]')
  // Fuera de una celda (listas, menús y ventanas) o con la lista abierta, las teclas son del propio control.
  if (!celda || !evento.currentTarget.contains(celda) || origen.getAttribute('aria-expanded') === 'true') return
  const campo = origen instanceof HTMLInputElement ? origen : null
  const esEnter = evento.key === 'Enter' && campo !== null
  const paso = esEnter ? PASOS.ArrowDown : PASOS[evento.key]
  if (!paso) return
  // Mientras se está escribiendo (el texto no está todo seleccionado), las flechas de los lados mueven el cursor.
  if (campo && paso.columna !== 0 && !(campo.selectionStart === 0 && campo.selectionEnd === campo.value.length)) return

  evento.preventDefault()
  evento.stopPropagation()

  const filas = [...evento.currentTarget.querySelectorAll<HTMLElement>('[data-nav-fila]')].map(celdasDe).filter((celdas) => celdas.length > 0)
  const i = filas.findIndex((celdas) => celdas.includes(celda))
  if (i < 0) return
  let destino: HTMLElement | undefined
  if (paso.columna !== 0) {
    destino = filas[i][filas[i].indexOf(celda) + paso.columna]
  } else {
    // En la fila de arriba o de abajo, la celda que queda justo ahí o, si no hay, la que empieza más cerca de la actual.
    const izquierda = celda.getBoundingClientRect().left
    const distancia = (otra: HTMLElement) => {
      const caja = otra.getBoundingClientRect()
      return izquierda >= caja.left - 1 && izquierda < caja.right - 1 ? 0 : Math.abs(caja.left - izquierda)
    }
    destino = filas[i + paso.fila]?.reduce((mejor, otra) => (distancia(otra) < distancia(mejor) ? otra : mejor))
  }
  if (!destino) {
    // Sin fila siguiente, Enter igual guarda lo escrito.
    if (esEnter) campo.blur()
    return
  }
  const control = destino.matches('input, button') ? destino : destino.querySelector<HTMLElement>('input, button')
  control?.focus()
}
