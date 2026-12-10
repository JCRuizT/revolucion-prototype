import { create } from 'zustand'
import { createJSONStorage, persist } from 'zustand/middleware'
import type { Contexto } from './acciones'
import { crearDatosDeDemostracion } from './demo'
import type { Datos, Usuario } from './types'

// DIS-03: los datos de texto se guardan en el almacenamiento local del navegador.
const VERSION_DE_DATOS = 40

interface Sesion {
  usuarioId: string
}

interface EstadoAlmacen {
  datos: Datos
  sesion: Sesion | null
  menuContraido: boolean
  iniciarSesion: (correo: string, contrasena: string) => boolean
  cerrarSesion: () => void
  verComo: (usuarioId: string) => void
  restablecerDemostracion: () => void
  marcarNotificacionLeida: (id: string) => void
  marcarTodasLeidas: () => void
  alternarMenu: () => void
  ejecutar: (accion: (datos: Datos, ctx: Contexto) => Datos) => void
  cambiarContrasena: (correo: string, contrasena: string) => void
}

function normalizarCorreo(correo: string): string {
  return correo.trim().toLowerCase()
}

export const useAlmacen = create<EstadoAlmacen>()(
  persist(
    (set, get) => ({
      datos: crearDatosDeDemostracion(),
      sesion: null,
      menuContraido: false,

      iniciarSesion: (correo, contrasena) => {
        const usuario = get().datos.usuarios.find(
          (u) => normalizarCorreo(u.correo) === normalizarCorreo(correo) && u.activo,
        )
        if (!usuario || usuario.contrasena !== contrasena) return false
        set({ sesion: { usuarioId: usuario.id }, menuContraido: false })
        return true
      },

      cerrarSesion: () => set({ sesion: null, menuContraido: false }),

      verComo: (usuarioId) => {
        if (get().datos.usuarios.some((u) => u.id === usuarioId && u.activo)) {
          set({ sesion: { usuarioId } })
        }
      },

      restablecerDemostracion: () => {
        const sesion = get().sesion
        const datos = crearDatosDeDemostracion()
        const sigueActivo = sesion && datos.usuarios.some((u) => u.id === sesion.usuarioId)
        set({ datos, sesion: sigueActivo ? sesion : null })
      },

      marcarNotificacionLeida: (id) =>
        set((estado) => ({
          datos: {
            ...estado.datos,
            notificaciones: estado.datos.notificaciones.map((n) => (n.id === id ? { ...n, leida: true } : n)),
          },
        })),

      marcarTodasLeidas: () =>
        set((estado) => {
          const usuarioId = estado.sesion?.usuarioId
          return {
            datos: {
              ...estado.datos,
              notificaciones: estado.datos.notificaciones.map((n) =>
                n.usuarioId === usuarioId ? { ...n, leida: true } : n,
              ),
            },
          }
        }),

      alternarMenu: () => set((estado) => ({ menuContraido: !estado.menuContraido })),

      // ACC-09: la contraseña nueva cierra las sesiones del usuario.
      cambiarContrasena: (correo, contrasena) =>
        set((estado) => {
          const usuario = estado.datos.usuarios.find((u) => normalizarCorreo(u.correo) === normalizarCorreo(correo) && u.activo)
          if (!usuario) return estado
          return {
            datos: { ...estado.datos, usuarios: estado.datos.usuarios.map((u) => (u.id === usuario.id ? { ...u, contrasena } : u)) },
            sesion: estado.sesion?.usuarioId === usuario.id ? null : estado.sesion,
          }
        }),

      ejecutar: (accion) =>
        set((estado) => {
          if (!estado.sesion) return estado
          return { datos: accion(estado.datos, { usuarioId: estado.sesion.usuarioId, ahora: new Date().toISOString() }) }
        }),
    }),
    {
      name: 'revolucion-motors-prototipo',
      version: VERSION_DE_DATOS,
      storage: createJSONStorage(() => localStorage),
      partialize: (estado) => ({ datos: estado.datos, sesion: estado.sesion, menuContraido: estado.menuContraido }),
      migrate: () => ({ datos: crearDatosDeDemostracion(), sesion: null, menuContraido: false }),
    },
  ),
)

// Lo que cambia en otra pestaña (por ejemplo, la orden que se responde aparte) se ve en esta y no se sobrescribe.
if (typeof window !== 'undefined') {
  window.addEventListener('storage', (evento) => {
    if (evento.key === useAlmacen.persist.getOptions().name) void useAlmacen.persist.rehydrate()
  })
}

export function useUsuarioActual(): Usuario | undefined {
  return useAlmacen((estado) => estado.datos.usuarios.find((u) => u.id === estado.sesion?.usuarioId))
}
