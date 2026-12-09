import { useEffect } from 'react'

// Página de una opción del menú cuyo bloque aún no se construye: solo su título,
// como el tablero vacío aprobado por el cliente.
export function PaginaOpcion({ titulo }: { titulo: string }) {
  useEffect(() => {
    document.title = titulo
  }, [titulo])

  // En la presentación compacta el título ya está en la barra superior.
  return <h1 className="sr-only">{titulo}</h1>
}
