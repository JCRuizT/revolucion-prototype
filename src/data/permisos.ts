import { FUNCIONALIDADES_DE_BANDEJA, GRUPOS, type IdGrupo } from './funcionalidades'
import { OPCIONES_MENU, type OpcionMenu } from './menu'
import type { Usuario } from './types'

// Sin roles: permisos por usuario y funcionalidad (sección 15 de la especificación).
export function puede(usuario: Usuario | undefined, funcionalidad: string, accion?: string): boolean {
  if (!usuario || !usuario.activo) return false
  const permiso = usuario.permisos[funcionalidad]
  if (!permiso) return false
  if (!accion) return true
  return permiso.acciones.includes(accion)
}

export interface GrupoDeMenu {
  id: IdGrupo
  nombre: string
  opciones: OpcionMenu[]
}

function habilitada(usuario: Usuario | undefined, opcion: OpcionMenu): boolean {
  if (opcion.soloSupervisor && usuario?.tipo !== 'supervisor') return false
  return opcion.requiere.some((id) => puede(usuario, id))
}

// NAV-02: solo opciones habilitadas y grupos con al menos una opción.
export function menuDelUsuario(usuario: Usuario | undefined): GrupoDeMenu[] {
  return GRUPOS.map((grupo) => ({
    id: grupo.id,
    nombre: grupo.nombre,
    opciones: OPCIONES_MENU.filter((opcion) => opcion.grupo === grupo.id && habilitada(usuario, opcion)),
  })).filter((grupo) => grupo.opciones.length > 0)
}

export function tieneVistaDeBandeja(usuario: Usuario | undefined): boolean {
  return puede(usuario, 'bandeja') && FUNCIONALIDADES_DE_BANDEJA.some((id) => puede(usuario, id))
}

// NAV-02 punto 5: el supervisor entra a sus solicitudes de aprobación. Los demás, a la bandeja si tienen alguna funcionalidad de la
// bandeja y, si no, a la primera opción del menú.
export function paginaDeInicio(usuario: Usuario | undefined): string | null {
  if (puedeAbrirRuta(usuario, '/solicitudes-de-aprobacion')) return '/solicitudes-de-aprobacion'
  if (tieneVistaDeBandeja(usuario)) return '/vehiculos-en-proceso'
  const primera = menuDelUsuario(usuario)[0]?.opciones[0]
  return primera?.ruta ?? null
}

export function puedeAbrirRuta(usuario: Usuario | undefined, ruta: string): boolean {
  const opcion = OPCIONES_MENU.find((item) => item.ruta === ruta)
  if (!opcion) return true
  return habilitada(usuario, opcion)
}
