import { useEffect, useState } from 'react'

// Hora actual que se refresca cada minuto, para los tiempos en el estado y las alertas de tiempo.
export function useAhora(): number {
  const [ahora, setAhora] = useState(() => Date.now())
  useEffect(() => {
    const intervalo = window.setInterval(() => setAhora(Date.now()), 60_000)
    return () => window.clearInterval(intervalo)
  }, [])
  return ahora
}
