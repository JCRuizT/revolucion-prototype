import { nuevoId, type Contexto } from './acciones'
import { FUNCIONALIDADES, type Funcionalidad } from './funcionalidades'
import type { Datos, EventoAcceso, PermisoUsuario, TipoUsuario, Usuario } from './tipos'
import { nombreCompleto } from '../utiles/formato'

// Control de acceso (ACC-01 a ACC-10): permisos por usuario y funcionalidad, sin roles.

export const NOMBRE_TIPO: Record<TipoUsuario, string> = { taller: 'Personal del taller', supervisor: 'Supervisor de la entidad' }

// ACC-05: funcionalidad de acceso (la pantalla desde la que se usa) de cada funcionalidad.
const ACCESO: { pantalla: string; requiere: string[]; aplica: (f: Funcionalidad) => boolean }[] = [
  { pantalla: 'la bandeja y el expediente', requiere: ['bandeja', 'expediente'], aplica: (f) => f.grupo === 'procesos' && !['bandeja', 'expediente', 'historial_vehiculo'].includes(f.id) },
  { pantalla: 'Vehículos', requiere: ['vehiculos_consultar'], aplica: (f) => f.grupo === 'vehiculos' && f.id.startsWith('vehiculo') && f.id !== 'vehiculos_consultar' },
  { pantalla: 'Oferta económica', requiere: ['oferta_consultar'], aplica: (f) => f.id.startsWith('oferta_') && f.id !== 'oferta_consultar' },
  { pantalla: 'Entidades', requiere: ['entidades_consultar'], aplica: (f) => f.id.startsWith('entidad') && f.id !== 'entidades_consultar' },
  { pantalla: 'Dependencias', requiere: ['dependencias_consultar'], aplica: (f) => f.id.startsWith('dependencia') && f.id !== 'dependencias_consultar' },
  { pantalla: 'Contratos', requiere: ['contratos_consultar'], aplica: (f) => f.id.startsWith('contrato') && f.id !== 'contratos_consultar' },
  { pantalla: 'Mecánicos', requiere: ['mecanicos_consultar'], aplica: (f) => f.id.startsWith('mecanico') && f.id !== 'mecanicos_consultar' },
  { pantalla: 'Sucursales', requiere: ['sucursales_consultar'], aplica: (f) => f.id.startsWith('sucursal') && f.id !== 'sucursales_consultar' },
  { pantalla: 'Usuarios', requiere: ['usuarios_listar'], aplica: (f) => f.grupo === 'acceso' && f.id !== 'usuarios_listar' },
]

export function accesoDe(funcionalidadId: string) {
  const f = FUNCIONALIDADES.find((x) => x.id === funcionalidadId)
  return f ? ACCESO.find((a) => a.aplica(f)) : undefined
}

export function nombreFuncionalidad(id: string): string {
  return FUNCIONALIDADES.find((f) => f.id === id)?.nombre ?? id
}

// "Se usa desde <pantalla>. También necesita: <funcionalidades>".
export function faltantesDe(permisos: Record<string, PermisoUsuario>, funcionalidadId: string) {
  const acceso = accesoDe(funcionalidadId)
  if (!acceso) return undefined
  const faltan = acceso.requiere.filter((r) => !permisos[r])
  return faltan.length > 0 ? { pantalla: acceso.pantalla, faltan } : undefined
}

// "Sin esta funcionalidad no podrá usar: <las dos primeras> y <n> más".
export function dependientesDe(permisos: Record<string, PermisoUsuario>, funcionalidadId: string): string[] {
  return Object.keys(permisos).filter((id) => accesoDe(id)?.requiere.includes(funcionalidadId))
}

function describir(permiso?: PermisoUsuario, accion?: string): string {
  if (!permiso) return 'Sin permiso'
  if (accion) return permiso.acciones.includes(accion) ? 'Con permiso' : 'Sin permiso'
  return 'Con permiso'
}

// ACC-06: un registro por cada funcionalidad, acción o marca de notificación que cambió.
export function guardarPermisos(datos: Datos, ctx: Contexto, usuarioId: string, nuevos: Record<string, PermisoUsuario>, origen: string): Datos {
  const usuario = datos.usuarios.find((u) => u.id === usuarioId)
  if (!usuario) return datos
  const eventos: EventoAcceso[] = []
  const registrar = (elemento: string, anterior: string, nuevo: string, accion?: string) =>
    eventos.push({ id: nuevoId('ha'), usuarioId, fecha: ctx.ahora, autorId: ctx.usuarioId, elemento, accion, anterior, nuevo, origen })
  for (const f of FUNCIONALIDADES) {
    const antes = usuario.permisos[f.id]
    const despues = nuevos[f.id]
    if (f.acciones) {
      for (const a of f.acciones) {
        const x = describir(antes, a.id)
        const y = describir(despues, a.id)
        if (x !== y) registrar(f.nombre, x, y, a.nombre)
      }
    } else if (Boolean(antes) !== Boolean(despues)) {
      registrar(f.nombre, describir(antes), describir(despues))
    }
    if (antes && despues && antes.recibeNotificaciones !== despues.recibeNotificaciones) {
      registrar(f.nombre, antes.recibeNotificaciones ? 'Recibe notificaciones' : 'No recibe notificaciones', despues.recibeNotificaciones ? 'Recibe notificaciones' : 'No recibe notificaciones', 'Notificaciones')
    } else if (!antes && despues?.recibeNotificaciones) {
      registrar(f.nombre, 'No recibe notificaciones', 'Recibe notificaciones', 'Notificaciones')
    }
  }
  const limpios = Object.fromEntries(Object.entries(nuevos).filter(([id, p]) => {
    const f = FUNCIONALIDADES.find((x) => x.id === id)
    return f && (!f.acciones || p.acciones.length > 0)
  }))
  return {
    ...datos,
    usuarios: datos.usuarios.map((u) => (u.id === usuarioId ? { ...u, permisos: limpios } : u)),
    historialAccesos: [...datos.historialAccesos, ...eventos],
  }
}

export function contarCambios(antes: Record<string, PermisoUsuario>, despues: Record<string, PermisoUsuario>): number {
  let cambios = 0
  for (const f of FUNCIONALIDADES) {
    const a = antes[f.id]
    const b = despues[f.id]
    if (f.acciones) cambios += f.acciones.filter((x) => Boolean(a?.acciones.includes(x.id)) !== Boolean(b?.acciones.includes(x.id))).length
    else if (Boolean(a) !== Boolean(b)) cambios++
    if (a && b && a.recibeNotificaciones !== b.recibeNotificaciones) cambios++
  }
  return cambios
}

export type DatosUsuario = Pick<Usuario, 'nombres' | 'apellidos' | 'correo' | 'documento' | 'cargo' | 'tipo' | 'sedes' | 'alcanceGlobal' | 'contratos'>

export function correoRepetido(datos: Datos, correo: string, excepto?: string): Usuario | undefined {
  const limpio = correo.trim().toLowerCase()
  return datos.usuarios.find((u) => u.id !== excepto && u.correo.trim().toLowerCase() === limpio)
}

function textoAlcance(datos: Datos, u: DatosUsuario): string {
  if (u.tipo === 'supervisor') return u.contratos.map((c) => datos.contratos.find((x) => x.id === c)?.numero).join(', ') || 'Sin contratos'
  return u.alcanceGlobal ? 'Alcance global' : u.sedes.map((s) => datos.sedes.find((x) => x.id === s)?.nombre).join(', ') || 'Sin sedes'
}

// ACC-07 y ACC-08: datos del usuario con su tipo y un solo dato de alcance; cada cambio queda en el historial.
export function guardarUsuario(datos: Datos, ctx: Contexto, usuarioId: string | null, valores: DatosUsuario): { datos: Datos; id: string } {
  const limpio: DatosUsuario = {
    ...valores,
    correo: valores.correo.trim().toLowerCase(),
    sedes: valores.tipo === 'taller' && !valores.alcanceGlobal ? valores.sedes : [],
    alcanceGlobal: valores.tipo === 'taller' ? valores.alcanceGlobal : false,
    contratos: valores.tipo === 'supervisor' ? valores.contratos : [],
  }
  if (!usuarioId) {
    const id = nuevoId('u')
    const nuevo: Usuario = { id, ...limpio, activo: true, contrasena: 'Temporal2026', permisos: {} }
    const evento: EventoAcceso = { id: nuevoId('ha'), usuarioId: id, fecha: ctx.ahora, autorId: ctx.usuarioId, elemento: 'Usuario creado', anterior: 'Sin registro', nuevo: `${NOMBRE_TIPO[limpio.tipo]}, ${textoAlcance(datos, limpio)}`, origen: 'Datos del usuario' }
    return { datos: { ...datos, usuarios: [...datos.usuarios, nuevo], historialAccesos: [...datos.historialAccesos, evento] }, id }
  }
  const anterior = datos.usuarios.find((u) => u.id === usuarioId)!
  const eventos: EventoAcceso[] = []
  const campos: [keyof DatosUsuario, string][] = [
    ['nombres', 'Nombres'],
    ['apellidos', 'Apellidos'],
    ['correo', 'Correo electrónico'],
    ['documento', 'Número de documento'],
    ['cargo', 'Cargo o área'],
  ]
  for (const [campo, nombre] of campos) {
    if (String(anterior[campo] ?? '') !== String(limpio[campo] ?? '')) eventos.push({ id: nuevoId('ha'), usuarioId, fecha: ctx.ahora, autorId: ctx.usuarioId, elemento: nombre, anterior: String(anterior[campo] ?? '') || 'Vacío', nuevo: String(limpio[campo] ?? '') || 'Vacío', origen: 'Datos del usuario' })
  }
  if (anterior.tipo !== limpio.tipo) eventos.push({ id: nuevoId('ha'), usuarioId, fecha: ctx.ahora, autorId: ctx.usuarioId, elemento: 'Tipo de usuario', anterior: NOMBRE_TIPO[anterior.tipo], nuevo: NOMBRE_TIPO[limpio.tipo], origen: 'Datos del usuario' })
  const alcanceAntes = textoAlcance(datos, anterior)
  const alcanceDespues = textoAlcance(datos, limpio)
  if (alcanceAntes !== alcanceDespues) eventos.push({ id: nuevoId('ha'), usuarioId, fecha: ctx.ahora, autorId: ctx.usuarioId, elemento: 'Alcance de datos', anterior: alcanceAntes, nuevo: alcanceDespues, origen: 'Datos del usuario' })
  return { datos: { ...datos, usuarios: datos.usuarios.map((u) => (u.id === usuarioId ? { ...u, ...limpio } : u)), historialAccesos: [...datos.historialAccesos, ...eventos] }, id: usuarioId }
}

export function cambiarEstadoUsuario(datos: Datos, ctx: Contexto, usuarioId: string, activo: boolean, motivo: string): Datos {
  const usuario = datos.usuarios.find((u) => u.id === usuarioId)
  const evento: EventoAcceso = { id: nuevoId('ha'), usuarioId, fecha: ctx.ahora, autorId: ctx.usuarioId, elemento: 'Estado', anterior: activo ? 'Inactivo' : 'Activo', nuevo: activo ? 'Activo' : 'Inactivo', origen: `Datos del usuario: ${motivo}` }
  const notificacion = activo && usuario ? [{ id: nuevoId('n'), usuarioId, fecha: ctx.ahora, evento: 'Se le envió una contraseña temporal', leida: false, correo: true }] : []
  return {
    ...datos,
    usuarios: datos.usuarios.map((u) => (u.id === usuarioId ? { ...u, activo, inactivacion: activo ? undefined : { motivo, fecha: ctx.ahora } } : u)),
    historialAccesos: [...datos.historialAccesos, evento],
    notificaciones: [...datos.notificaciones, ...notificacion],
  }
}

// ACC-09 punto 5: contraseña temporal enviada al correo; se cierran sus sesiones.
export function restablecerContrasena(datos: Datos, ctx: Contexto, usuarioId: string): Datos {
  const evento: EventoAcceso = { id: nuevoId('ha'), usuarioId, fecha: ctx.ahora, autorId: ctx.usuarioId, elemento: 'Contraseña', anterior: 'Contraseña anterior', nuevo: 'Contraseña temporal enviada al correo', origen: 'Datos del usuario' }
  return { ...datos, historialAccesos: [...datos.historialAccesos, evento] }
}

export function resumenAlcance(datos: Datos, usuario: Usuario): string {
  if (usuario.tipo === 'supervisor') {
    const contratos = usuario.contratos.map((c) => datos.contratos.find((x) => x.id === c)?.numero ?? '')
    return contratos.length > 2 ? `${contratos.slice(0, 2).join(', ')} +${contratos.length - 2}` : contratos.join(', ') || 'Sin contratos'
  }
  if (usuario.alcanceGlobal) return 'Alcance global'
  const sedes = usuario.sedes.map((s) => datos.sedes.find((x) => x.id === s)?.nombre ?? '')
  return sedes.length > 2 ? `${sedes.slice(0, 2).join(', ')} +${sedes.length - 2}` : sedes.join(', ') || 'Sin sedes'
}

export function nombreUsuario(datos: Datos, id: string): string {
  const u = datos.usuarios.find((x) => x.id === id)
  return u ? nombreCompleto(u) : ''
}
