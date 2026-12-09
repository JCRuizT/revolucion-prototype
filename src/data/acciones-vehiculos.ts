import { agregarEvento, nuevoId, type Contexto } from './acciones'
import { esActivo, nombreEstado } from './estados'
import { normalizarPlaca } from './procesos'
import type { Datos, EventoVehiculo, RegistroKilometraje, Vehiculo, Vinculacion } from './types'

// Acciones de la gestión de vehículos (VEH-01 y VEH-02). Funciones puras, como las del proceso.

function registrar(datos: Datos, ctx: Contexto, evento: Omit<EventoVehiculo, 'id' | 'fecha' | 'usuarioId'>): Datos {
  return { ...datos, historialVehiculos: [...datos.historialVehiculos, { id: nuevoId('hv'), fecha: ctx.ahora, usuarioId: ctx.usuarioId, ...evento }] }
}

const limpiar = (texto?: string) => texto?.trim().toUpperCase() || undefined

export type DatosVehiculo = Omit<Vehiculo, 'id' | 'activo' | 'inactivacion'>

// Placa, sigla, marca y línea en mayúsculas y sin espacios al inicio ni al final.
export function normalizarVehiculo(v: DatosVehiculo): DatosVehiculo {
  return { ...v, placa: limpiar(v.placa)!, sigla: limpiar(v.sigla), marca: limpiar(v.marca)!, linea: limpiar(v.linea)!, vin: limpiar(v.vin), motor: limpiar(v.motor), clase: v.clase.trim(), color: v.color.trim() }
}

// "Ya existe un vehículo con la <placa / sigla / VIN> <valor>".
export function duplicado(datos: Datos, v: DatosVehiculo, excepto?: string): { campo: string; valor: string; vehiculoId: string } | undefined {
  const otros = datos.vehiculos.filter((x) => x.id !== excepto)
  const placa = otros.find((x) => normalizarPlaca(x.placa) === normalizarPlaca(v.placa))
  if (placa) return { campo: 'placa', valor: v.placa, vehiculoId: placa.id }
  if (v.sigla) {
    const sigla = otros.find((x) => x.sigla && normalizarPlaca(x.sigla) === normalizarPlaca(v.sigla!))
    if (sigla) return { campo: 'sigla', valor: v.sigla, vehiculoId: sigla.id }
  }
  if (v.vin) {
    const vin = otros.find((x) => x.vin && x.vin === v.vin)
    if (vin) return { campo: 'VIN', valor: v.vin, vehiculoId: vin.id }
  }
  return undefined
}

// Crear el vehículo con su primera vinculación; los ingresos de un vehículo no registrado con la misma placa
// o sigla quedan asociados al vehículo creado.
export function crearVehiculo(datos: Datos, ctx: Contexto, datosVehiculo: DatosVehiculo, vinculacion: Pick<Vinculacion, 'contratoId' | 'categoria' | 'dependenciaId'>): { datos: Datos; vehiculoId: string } {
  const v = normalizarVehiculo(datosVehiculo)
  const vehiculoId = nuevoId('v')
  let nuevos: Datos = {
    ...datos,
    vehiculos: [...datos.vehiculos, { ...v, id: vehiculoId, activo: true }],
    vinculaciones: [...datos.vinculaciones, { id: nuevoId('vi'), vehiculoId, ...vinculacion, activa: true, fecha: ctx.ahora }],
  }
  const contrato = datos.contratos.find((c) => c.id === vinculacion.contratoId)
  nuevos = registrar(nuevos, ctx, { vehiculoId, descripcion: `Vehículo creado y vinculado al contrato ${contrato?.numero ?? ''}` })
  const coincide = (placa?: string, sigla?: string) =>
    (placa && normalizarPlaca(placa) === normalizarPlaca(v.placa)) || Boolean(v.sigla && sigla && normalizarPlaca(sigla) === normalizarPlaca(v.sigla))
  const pendientes = nuevos.procesos.filter((p) => !p.vehiculoId && coincide(p.ingreso.vehiculo.placa, p.ingreso.vehiculo.sigla))
  for (const proceso of pendientes) {
    nuevos = { ...nuevos, procesos: nuevos.procesos.map((p) => (p.id === proceso.id ? { ...p, vehiculoId } : p)) }
    if (proceso.ingreso.kilometraje !== undefined) {
      const registro: RegistroKilometraje = { id: nuevoId('km'), vehiculoId, procesoId: proceso.id, fecha: proceso.fechaIngreso, origen: 'ingreso', kilometraje: proceso.ingreso.kilometraje, inferior: false }
      nuevos = { ...nuevos, kilometrajes: [...nuevos.kilometrajes, registro] }
    }
    nuevos = agregarEvento(nuevos, ctx, { procesoId: proceso.id, tipo: 'orden', descripcion: 'Vehículo registrado y asociado al ingreso' })
  }
  return { datos: nuevos, vehiculoId }
}

const CAMPOS: [keyof DatosVehiculo, string][] = [
  ['placa', 'Placa'],
  ['sigla', 'Sigla'],
  ['marca', 'Marca'],
  ['linea', 'Línea'],
  ['clase', 'Clase'],
  ['modelo', 'Modelo'],
  ['cilindraje', 'Cilindraje'],
  ['color', 'Color'],
  ['combustible', 'Tipo de combustible'],
  ['vin', 'VIN'],
  ['motor', 'Número de motor'],
  ['horometro', 'Usa horómetro'],
]

// Cada cambio queda en el histórico con el valor anterior y el nuevo; el cambio de placa exige justificación.
export function modificarVehiculo(datos: Datos, ctx: Contexto, vehiculoId: string, cambios: DatosVehiculo, justificacion?: string): Datos {
  const anterior = datos.vehiculos.find((v) => v.id === vehiculoId)
  if (!anterior) return datos
  const v = normalizarVehiculo(cambios)
  let nuevos: Datos = { ...datos, vehiculos: datos.vehiculos.map((x) => (x.id === vehiculoId ? { ...x, ...v } : x)) }
  const texto = (valor: unknown) => (valor === undefined || valor === '' ? 'Vacío' : typeof valor === 'boolean' ? (valor ? 'Sí' : 'No') : String(valor))
  for (const [campo, nombre] of CAMPOS) {
    if (texto(anterior[campo]) !== texto(v[campo])) {
      nuevos = registrar(nuevos, ctx, { vehiculoId, descripcion: nombre, anterior: texto(anterior[campo]), nuevo: texto(v[campo]), observacion: campo === 'placa' ? justificacion : undefined })
    }
  }
  return nuevos
}

export function procesoEnCurso(datos: Datos, vehiculoId: string) {
  return datos.procesos.find((p) => p.vehiculoId === vehiculoId && esActivo(p.estado))
}

// "El vehículo tiene un proceso en curso en estado <estado>".
export function motivoNoInactivar(datos: Datos, vehiculoId: string): string | undefined {
  const proceso = procesoEnCurso(datos, vehiculoId)
  return proceso ? `El vehículo tiene un proceso en curso en estado ${nombreEstado(proceso.estado)}` : undefined
}

export function inactivarVehiculo(datos: Datos, ctx: Contexto, vehiculoId: string, motivo: string): Datos {
  let nuevos: Datos = {
    ...datos,
    vehiculos: datos.vehiculos.map((v) => (v.id === vehiculoId ? { ...v, activo: false, inactivacion: { motivo, fecha: ctx.ahora } } : v)),
    vinculaciones: datos.vinculaciones.map((v) => (v.vehiculoId === vehiculoId && v.activa ? { ...v, activa: false, desvinculacion: { fecha: ctx.ahora, motivo: `Vehículo inactivado: ${motivo}` } } : v)),
  }
  nuevos = registrar(nuevos, ctx, { vehiculoId, descripcion: 'Vehículo inactivado', observacion: motivo })
  return nuevos
}

export function reactivarVehiculo(datos: Datos, ctx: Contexto, vehiculoId: string, motivo: string): Datos {
  const nuevos: Datos = { ...datos, vehiculos: datos.vehiculos.map((v) => (v.id === vehiculoId ? { ...v, activo: true, inactivacion: undefined } : v)) }
  return registrar(nuevos, ctx, { vehiculoId, descripcion: 'Vehículo reactivado', observacion: motivo })
}

// "El vehículo tiene recepciones registradas; solo se puede inactivar" (adaptado a "ingresos").
export function motivoNoEliminar(datos: Datos, vehiculoId: string): string | undefined {
  return datos.procesos.some((p) => p.vehiculoId === vehiculoId) ? 'El vehículo tiene ingresos registrados. Solo se puede inactivar' : undefined
}

export function eliminarVehiculo(datos: Datos, ctx: Contexto, vehiculoId: string, motivo: string): Datos {
  const vehiculo = datos.vehiculos.find((v) => v.id === vehiculoId)
  const nuevos: Datos = {
    ...datos,
    vehiculos: datos.vehiculos.filter((v) => v.id !== vehiculoId),
    vinculaciones: datos.vinculaciones.filter((v) => v.vehiculoId !== vehiculoId),
  }
  return registrar(nuevos, ctx, { vehiculoId, descripcion: `Vehículo ${vehiculo?.placa ?? ''} eliminado`, observacion: motivo })
}

// Vincular a otro contrato: si existe una vinculación inactiva con ese contrato, se reactiva y conserva su histórico.
export function vincularContrato(datos: Datos, ctx: Contexto, vehiculoId: string, vinculacion: Pick<Vinculacion, 'contratoId' | 'categoria' | 'dependenciaId'>): Datos {
  const existente = datos.vinculaciones.find((v) => v.vehiculoId === vehiculoId && v.contratoId === vinculacion.contratoId)
  const contrato = datos.contratos.find((c) => c.id === vinculacion.contratoId)
  const nuevos: Datos = existente
    ? { ...datos, vinculaciones: datos.vinculaciones.map((v) => (v.id === existente.id ? { ...v, ...vinculacion, activa: true, desvinculacion: undefined, fecha: ctx.ahora } : v)) }
    : { ...datos, vinculaciones: [...datos.vinculaciones, { id: nuevoId('vi'), vehiculoId, ...vinculacion, activa: true, fecha: ctx.ahora }] }
  return registrar(nuevos, ctx, { vehiculoId, descripcion: existente ? `Vinculación con el contrato ${contrato?.numero} reactivada` : `Vinculado al contrato ${contrato?.numero}` })
}

export function modificarVinculacion(datos: Datos, ctx: Contexto, vinculacionId: string, cambio: Pick<Vinculacion, 'categoria' | 'dependenciaId'>, justificacion: string): Datos {
  const vinculacion = datos.vinculaciones.find((v) => v.id === vinculacionId)
  if (!vinculacion) return datos
  const contrato = datos.contratos.find((c) => c.id === vinculacion.contratoId)
  const dependencia = (id?: string) => datos.dependencias.find((d) => d.id === id)?.nombre ?? 'Sin dependencia'
  let nuevos: Datos = { ...datos, vinculaciones: datos.vinculaciones.map((v) => (v.id === vinculacionId ? { ...v, ...cambio } : v)) }
  if ((vinculacion.categoria ?? '') !== (cambio.categoria ?? '')) {
    nuevos = registrar(nuevos, ctx, { vehiculoId: vinculacion.vehiculoId, descripcion: `Categoría en el contrato ${contrato?.numero}`, anterior: vinculacion.categoria ?? 'Sin categoría', nuevo: cambio.categoria ?? 'Sin categoría', observacion: justificacion })
  }
  if (vinculacion.dependenciaId !== cambio.dependenciaId) {
    nuevos = registrar(nuevos, ctx, { vehiculoId: vinculacion.vehiculoId, descripcion: `Dependencia en el contrato ${contrato?.numero}`, anterior: dependencia(vinculacion.dependenciaId), nuevo: dependencia(cambio.dependenciaId), observacion: justificacion })
  }
  return nuevos
}

// "El vehículo tiene la orden de trabajo <número> en proceso con este contrato".
export function motivoNoDesvincular(datos: Datos, vinculacion: Vinculacion): string | undefined {
  const proceso = datos.procesos.find((p) => p.vehiculoId === vinculacion.vehiculoId && esActivo(p.estado) && p.ot?.contratoId === vinculacion.contratoId)
  return proceso ? `El vehículo tiene la orden de trabajo ${proceso.ot!.numero} en proceso con este contrato` : undefined
}

export function desvincular(datos: Datos, ctx: Contexto, vinculacionId: string, motivo: string): Datos {
  const vinculacion = datos.vinculaciones.find((v) => v.id === vinculacionId)
  if (!vinculacion) return datos
  const contrato = datos.contratos.find((c) => c.id === vinculacion.contratoId)
  const nuevos: Datos = { ...datos, vinculaciones: datos.vinculaciones.map((v) => (v.id === vinculacionId ? { ...v, activa: false, desvinculacion: { fecha: ctx.ahora, motivo } } : v)) }
  return registrar(nuevos, ctx, { vehiculoId: vinculacion.vehiculoId, descripcion: `Desvinculado del contrato ${contrato?.numero}`, observacion: motivo })
}

// VEH-02: corregir un kilometraje registrado por error recalcula la marca de este registro y del siguiente.
export function corregirKilometraje(datos: Datos, ctx: Contexto, registroId: string, nuevo: number, justificacion: string): Datos {
  const registro = datos.kilometrajes.find((k) => k.id === registroId)
  if (!registro) return datos
  const anulados = new Set(datos.procesos.filter((p) => p.estado === 'anulado').map((p) => p.id))
  let kilometrajes = datos.kilometrajes.map((k) =>
    k.id === registroId ? { ...k, kilometraje: nuevo, correcciones: [...(k.correcciones ?? []), { fecha: ctx.ahora, usuarioId: ctx.usuarioId, anterior: k.kilometraje, nuevo, justificacion }] } : k,
  )
  const delVehiculo = kilometrajes
    .filter((k) => k.vehiculoId === registro.vehiculoId && !(k.procesoId && anulados.has(k.procesoId)))
    .sort((a, b) => a.fecha.localeCompare(b.fecha))
  const posicion = delVehiculo.findIndex((k) => k.id === registroId)
  for (const indice of [posicion, posicion + 1]) {
    const actual = delVehiculo[indice]
    const previo = delVehiculo[indice - 1]
    if (!actual || !previo) continue
    if (actual.inferior && actual.kilometraje >= previo.kilometraje) {
      kilometrajes = kilometrajes.map((k) => (k.id === actual.id ? { ...k, inferior: false, estadoAlerta: undefined } : k))
    }
  }
  const nuevos: Datos = { ...datos, kilometrajes }
  return registrar(nuevos, ctx, { vehiculoId: registro.vehiculoId, descripcion: 'Kilometraje corregido', anterior: String(registro.kilometraje), nuevo: String(nuevo), observacion: justificacion })
}

export function revisarAlertaKilometraje(datos: Datos, ctx: Contexto, registroId: string, observacion: string): Datos {
  const registro = datos.kilometrajes.find((k) => k.id === registroId)
  if (!registro) return datos
  const nuevos: Datos = {
    ...datos,
    kilometrajes: datos.kilometrajes.map((k) => (k.id === registroId ? { ...k, estadoAlerta: 'revisada', revision: { fecha: ctx.ahora, usuarioId: ctx.usuarioId, observacion } } : k)),
  }
  return registrar(nuevos, ctx, { vehiculoId: registro.vehiculoId, descripcion: 'Alerta de kilometraje revisada', observacion })
}
