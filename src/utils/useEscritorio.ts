import { useEffect, useState } from 'react'

// Reacciona al ancho de la pantalla con una consulta de medios.
export function useConsulta(consulta: string): boolean {
  const [coincide, setCoincide] = useState(() => window.matchMedia(consulta).matches)
  useEffect(() => {
    const medio = window.matchMedia(consulta)
    const alCambiar = () => setCoincide(medio.matches)
    alCambiar()
    medio.addEventListener('change', alCambiar)
    return () => medio.removeEventListener('change', alCambiar)
  }, [consulta])
  return coincide
}

// DIS-02: presentación de escritorio desde 1024 px de ancho.
export function useEscritorio(): boolean {
  return useConsulta('(min-width: 1024px)')
}

// Escritorio angosto (de 1024 a 1279 px, por ejemplo una tableta horizontal): el menú se muestra contraído para dejar espacio a las tablas.
export function useEscritorioAngosto(): boolean {
  return useConsulta('(min-width: 1024px) and (max-width: 1279px)')
}
