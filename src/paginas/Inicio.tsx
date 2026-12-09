import { Navigate } from 'react-router'
import { useUsuarioActual } from '../datos/almacen'
import { paginaDeInicio } from '../datos/permisos'

// NAV-02 punto 5: pantalla de inicio según las funcionalidades del usuario.
export function Inicio() {
  const usuario = useUsuarioActual()
  const destino = paginaDeInicio(usuario)
  if (destino) return <Navigate to={destino} replace />
  return <p className="text-texto-sec">Su usuario no tiene opciones disponibles</p>
}
