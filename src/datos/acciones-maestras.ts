import { nuevoId, type Contexto } from './acciones'
import { esActivo } from './estados'
import { contratoDe } from './procesos'
import type { Contrato, Datos, Dependencia, Entidad, EventoMaestra, Mecanico, Proveedor, Sede } from './tipos'

// MAE-01: el mismo criterio para las maestras: modificar con histórico, inactivar o reactivar con motivo,
// aviso sin bloqueo cuando hay procesos en curso; "INTERNO" no se inactiva.

export type Maestra = 'entidades' | 'contratos' | 'mecanicos' | 'sedes' | 'dependencias' | 'proveedores'
type Registro = Entidad | Contrato | Mecanico | Sede | Dependencia | Proveedor

export function registrarMaestra(datos: Datos, ctx: Contexto, evento: Omit<EventoMaestra, 'id' | 'fecha' | 'usuarioId'>): Datos {
  return { ...datos, historialMaestras: [...datos.historialMaestras, { id: nuevoId('hm'), fecha: ctx.ahora, usuarioId: ctx.usuarioId, ...evento }] }
}

function coleccion(datos: Datos, maestra: Maestra): Registro[] {
  return datos[maestra] as Registro[]
}

export function estaActivo(registro: Registro): boolean {
  if ('activa' in registro) return registro.activa
  if ('activo' in registro) return registro.activo
  return true
}

export function crearRegistro<T extends Registro>(datos: Datos, ctx: Contexto, maestra: Maestra, registro: Omit<T, 'id'>, nombre: string): { datos: Datos; id: string } {
  const id = nuevoId(maestra.slice(0, 3))
  const nuevos = { ...datos, [maestra]: [...coleccion(datos, maestra), { ...registro, id }] } as Datos
  return { datos: registrarMaestra(nuevos, ctx, { maestra, registroId: id, descripcion: `${nombre} creado` }), id }
}

const texto = (valor: unknown) => (valor === undefined || valor === null || valor === '' ? 'Vacío' : typeof valor === 'boolean' ? (valor ? 'Sí' : 'No') : Array.isArray(valor) ? valor.join(', ') || 'Vacío' : String(valor))

// Cada campo cambiado queda en el histórico con su valor anterior y nuevo (PAT-08).
export function modificarRegistro(datos: Datos, ctx: Contexto, maestra: Maestra, id: string, cambios: Record<string, unknown>, etiquetas: Record<string, string>, formato?: (campo: string, valor: unknown) => string): Datos {
  const anterior = coleccion(datos, maestra).find((r) => r.id === id) as unknown as Record<string, unknown> | undefined
  if (!anterior) return datos
  let nuevos = { ...datos, [maestra]: coleccion(datos, maestra).map((r) => (r.id === id ? { ...r, ...cambios } : r)) } as Datos
  for (const [campo, valor] of Object.entries(cambios)) {
    const antes = formato ? formato(campo, anterior[campo]) : texto(anterior[campo])
    const despues = formato ? formato(campo, valor) : texto(valor)
    if (antes === despues) continue
    nuevos = registrarMaestra(nuevos, ctx, { maestra, registroId: id, descripcion: etiquetas[campo] ?? campo, anterior: antes, nuevo: despues })
  }
  return nuevos
}

export function cambiarEstadoRegistro(datos: Datos, ctx: Contexto, maestra: Maestra, id: string, activo: boolean, motivo: string): Datos {
  const nuevos = {
    ...datos,
    [maestra]: coleccion(datos, maestra).map((r) => (r.id === id ? ('activa' in r ? { ...r, activa: activo } : { ...r, activo }) : r)),
  } as Datos
  return registrarMaestra(nuevos, ctx, { maestra, registroId: id, descripcion: activo ? 'Reactivado' : 'Inactivado', motivo })
}

// "Se usa en <n> procesos en curso; los procesos lo conservan".
export function procesosEnCurso(datos: Datos, maestra: Maestra, id: string): number {
  return datos.procesos.filter((p) => {
    if (!esActivo(p.estado)) return false
    if (maestra === 'entidades') return p.entidadId === id
    if (maestra === 'contratos') return contratoDe(datos, p)?.id === id
    if (maestra === 'sedes') return p.sedeId === id
    if (maestra === 'mecanicos') return p.ot?.lineas.some((l) => l.mecanicoId === id && !l.retirada) ?? false
    if (maestra === 'dependencias') return p.ot?.dependenciaId === id
    if (maestra === 'proveedores') return datos.ordenesCompra.some((o) => o.procesoId === p.id && o.proveedorId === id && !['recibida', 'anulada'].includes(o.estado))
    return false
  }).length
}

// REC-07: lista única de elementos de inventario, mantenida por la gerencia operativa.
export function guardarElementoInventario(datos: Datos, ctx: Contexto, elemento: { id?: string; nombre: string; activo: boolean }): Datos {
  if (!elemento.id) {
    const id = nuevoId('inv')
    const nuevos: Datos = { ...datos, inventario: [...datos.inventario, { id, nombre: elemento.nombre.trim(), activo: true }] }
    return { ...nuevos, historialMaestras: [...nuevos.historialMaestras, { id: nuevoId('hm'), maestra: 'inventario', registroId: id, fecha: ctx.ahora, usuarioId: ctx.usuarioId, descripcion: `Elemento de inventario creado: ${elemento.nombre.trim()}` }] }
  }
  const anterior = datos.inventario.find((e) => e.id === elemento.id)
  const nuevos: Datos = { ...datos, inventario: datos.inventario.map((e) => (e.id === elemento.id ? { ...e, nombre: elemento.nombre.trim(), activo: elemento.activo } : e)) }
  const descripcion = anterior?.activo !== elemento.activo ? `Elemento de inventario ${elemento.activo ? 'reactivado' : 'inactivado'}: ${elemento.nombre}` : `Elemento de inventario renombrado`
  return { ...nuevos, historialMaestras: [...nuevos.historialMaestras, { id: nuevoId('hm'), maestra: 'inventario', registroId: elemento.id, fecha: ctx.ahora, usuarioId: ctx.usuarioId, descripcion, anterior: anterior?.nombre, nuevo: elemento.nombre.trim() }] }
}
