// Copia con un campo oculto seleccionado. Sirve donde el navegador no ofrece su portapapeles, como al abrir la aplicación por la dirección
// de red de un equipo, sin conexión segura.
function copiarConSeleccion(texto: string): boolean {
  const anterior = document.activeElement as HTMLElement | null
  const campo = document.createElement('textarea')
  campo.value = texto
  campo.readOnly = true
  campo.setAttribute('aria-hidden', 'true')
  campo.style.cssText = 'position:fixed;top:0;left:0;opacity:0;pointer-events:none;font-size:16px'
  document.body.appendChild(campo)
  campo.focus({ preventScroll: true })
  // En iPhone y iPad la selección se marca por posiciones.
  campo.setSelectionRange(0, texto.length)
  let copiado = false
  try {
    copiado = document.execCommand('copy')
  } catch {
    copiado = false
  }
  campo.remove()
  anterior?.focus({ preventScroll: true })
  return copiado
}

// Devuelve true solo si el texto quedó en el portapapeles.
export async function copiarAlPortapapeles(texto: string): Promise<boolean> {
  if (navigator.clipboard) {
    try {
      await navigator.clipboard.writeText(texto)
      return true
    } catch {
      // El navegador negó el permiso: se intenta de la otra forma.
    }
  }
  return copiarConSeleccion(texto)
}
