import { buscarVehiculo, entidadesDelVehiculo, ultimoKilometraje } from '../../datos/procesos'
import type { Archivo, Datos, Usuario, ValorInventario, Vehiculo } from '../../datos/tipos'
import { fecha, horasDeUso, kilometraje } from '../../utiles/formato'

export type IdPaso = 'vehiculo' | 'falla' | 'fotos' | 'inventario' | 'firmas'

export const NOMBRE_PASO: Record<IdPaso, string> = {
  vehiculo: 'Vehículo',
  falla: 'Falla y kilometraje',
  fotos: 'Fotos',
  inventario: 'Inventario',
  firmas: 'Firmas',
}

export interface VehiculoNoRegistrado {
  placa: string
  sigla: string
  marca: string
  clase: string
  modelo: string
  color: string
}

export interface Borrador {
  sedeId: string | null
  consulta: string
  consultada: string | null
  vehiculoId: string | null
  noRegistrado: VehiculoNoRegistrado
  entidadId: string | null
  falla: string
  observaciones: string
  kilometraje: string
  kmRevisado: boolean
  noEnciende: boolean
  observacionNoEnciende: string
  kmConfirmado: boolean
  observacionKm: string
  ordenServicio: Archivo[]
  fotos: Archivo[]
  inventario: Record<string, { valor?: ValorInventario; observacion: string }>
  conductor: { nombre: string; documento: string; imagen?: string }
  firmaUsuario?: string
}

export type Errores = Record<string, string>

export function sedesDisponibles(datos: Datos, usuario: Usuario) {
  return datos.sedes.filter((s) => s.activa && (usuario.alcanceGlobal || usuario.sedes.includes(s.id)))
}

export function borradorInicial(datos: Datos, usuario: Usuario): Borrador {
  const sedes = sedesDisponibles(datos, usuario)
  const ultima = datos.ultimaSedeUsada[usuario.id]
  const sedeId = sedes.length === 1 ? sedes[0].id : sedes.some((s) => s.id === ultima) ? ultima : null
  return {
    sedeId,
    consulta: '',
    consultada: null,
    vehiculoId: null,
    noRegistrado: { placa: '', sigla: '', marca: '', clase: '', modelo: '', color: '' },
    entidadId: null,
    falla: '',
    observaciones: '',
    kilometraje: '',
    kmRevisado: false,
    noEnciende: false,
    observacionNoEnciende: '',
    kmConfirmado: false,
    observacionKm: '',
    ordenServicio: [],
    fotos: [],
    inventario: {},
    conductor: { nombre: '', documento: '' },
    firmaUsuario: usuario.firma,
  }
}

// Información derivada del borrador: vehículo consultado, entidades posibles y referencia de kilometraje.
export function contextoDe(datos: Datos, borrador: Borrador) {
  const vehiculo: Vehiculo | undefined = borrador.vehiculoId ? datos.vehiculos.find((v) => v.id === borrador.vehiculoId) : undefined
  const entidadesVinculadas = vehiculo ? entidadesDelVehiculo(datos, vehiculo.id) : []
  const entidadesPosibles = entidadesVinculadas.length > 0 ? entidadesVinculadas : datos.entidades.filter((e) => e.activa).map((e) => e.id)
  const ultimo = vehiculo ? ultimoKilometraje(datos, vehiculo.id) : undefined
  const horometro = Boolean(vehiculo?.horometro)
  const formatoUso = horometro ? horasDeUso : kilometraje
  const valor = borrador.kilometraje.trim() === '' ? undefined : Number(borrador.kilometraje)
  const inferior = !borrador.noEnciende && ultimo !== undefined && valor !== undefined && Number.isInteger(valor) && valor < ultimo.kilometraje
  const entidad = datos.entidades.find((e) => e.id === borrador.entidadId)
  const pasos: IdPaso[] = entidad?.incluyeInventario === false ? ['vehiculo', 'falla', 'fotos', 'firmas'] : ['vehiculo', 'falla', 'fotos', 'inventario', 'firmas']
  return { vehiculo, entidadesPosibles, ultimo, horometro, formatoUso, valor, inferior, entidad, pasos }
}

export function textoUltimo(ultimo: { kilometraje: number; fecha: string; ot?: number }, formatoUso: (n: number) => string, largo = false): string {
  const ot = ultimo.ot ? `, ${largo ? 'orden de trabajo' : 'OT'} ${ultimo.ot}` : ''
  return `${formatoUso(ultimo.kilometraje)} (${fecha(ultimo.fecha)}${ot})`
}

export function consultar(datos: Datos, borrador: Borrador): Borrador {
  const vehiculo = buscarVehiculo(datos, borrador.consulta)
  const texto = borrador.consulta.trim().toUpperCase()
  if (!vehiculo) {
    return {
      ...borrador,
      consultada: texto,
      vehiculoId: null,
      entidadId: null,
      noRegistrado: { ...borrador.noRegistrado, placa: /^\d/.test(texto) ? '' : texto.replace(/\s+/g, ''), sigla: /^\d/.test(texto) ? texto : '' },
      kmConfirmado: false,
    }
  }
  const activas = entidadesDelVehiculo(datos, vehiculo.id)
  // Sin vinculaciones activas (por ejemplo, vehículo inactivo), se sugiere la entidad de sus vinculaciones anteriores.
  const anteriores = [
    ...new Set(datos.vinculaciones.filter((v) => v.vehiculoId === vehiculo.id).map((v) => datos.contratos.find((c) => c.id === v.contratoId)?.entidadId)),
  ].filter((id): id is string => Boolean(id))
  const entidades = activas.length > 0 ? activas : anteriores
  return { ...borrador, consultada: texto, vehiculoId: vehiculo.id, entidadId: entidades.length === 1 ? entidades[0] : null, kmConfirmado: false }
}

// REC-02 punto 3: la consulta se hace sola; si el texto cambia, el resultado anterior deja de valer.
export function consultaPendiente(borrador: Borrador): boolean {
  const texto = borrador.consulta.trim().toUpperCase()
  return texto !== '' && texto !== borrador.consultada
}

export function reiniciarConsulta(): Partial<Borrador> {
  return {
    consultada: null,
    vehiculoId: null,
    entidadId: null,
    kmConfirmado: false,
    noRegistrado: { placa: '', sigla: '', marca: '', clase: '', modelo: '', color: '' },
  }
}

export function validarPaso(datos: Datos, borrador: Borrador, paso: IdPaso): Errores {
  const errores: Errores = {}
  const ctx = contextoDe(datos, borrador)
  if (paso === 'vehiculo') {
    if (!borrador.sedeId) errores.sede = 'Elija la sede de atención'
    if (!borrador.consultada) errores.consulta = 'Escriba la placa o sigla del vehículo'
    if (borrador.consultada && !borrador.vehiculoId) {
      const n = borrador.noRegistrado
      if (!n.placa.trim()) errores.placa = 'Escriba la placa'
      if (!n.marca.trim()) errores.marca = 'Escriba la marca'
      if (!n.clase.trim()) errores.clase = 'Escriba la clase'
      if (!/^\d{4}$/.test(n.modelo.trim())) errores.modelo = 'Escriba el modelo con cuatro dígitos, por ejemplo 2022'
      if (!n.color.trim()) errores.color = 'Escriba el color'
    }
    if (borrador.consultada && !borrador.entidadId) errores.entidad = 'Elija la entidad'
  }
  if (paso === 'falla') {
    if (!borrador.falla.trim()) errores.falla = 'Describa la falla'
    if (borrador.noEnciende) {
      if (!borrador.observacionNoEnciende.trim()) errores.observacionNoEnciende = 'Escriba la observación'
    } else if (borrador.kilometraje.trim() === '') {
      errores.kilometraje = ctx.horometro ? 'Escriba las horas de uso' : 'Escriba el kilometraje'
    } else if (!/^\d+$/.test(borrador.kilometraje.trim())) {
      errores.kilometraje = 'Escriba un número entero, sin puntos ni comas'
    } else if (ctx.inferior && !borrador.kmConfirmado) {
      errores.kilometraje = ctx.horometro ? 'Confirme las horas de uso o corríjalas' : 'Confirme el kilometraje o corríjalo'
    }
  }
  if (paso === 'fotos') {
    const fotos = borrador.fotos.filter((f) => f.tipo.startsWith('image/'))
    if (fotos.length < 5) {
      errores.fotos = 'Registre al menos cinco fotografías del estado de ingreso'
    }
  }
  if (paso === 'inventario') {
    const faltan = datos.inventario.filter((e) => e.activo && !borrador.inventario[e.id]?.valor)
    for (const elemento of faltan) errores[`inv-${elemento.id}`] = 'Elija Sí, No o No aplica'
    if (faltan.length > 0) errores.inventario = `Elija una opción en ${faltan.length === 1 ? '1 elemento' : `${faltan.length} elementos`}`
  }
  if (paso === 'firmas') {
    if (!borrador.conductor.nombre.trim()) errores.conductorNombre = 'Escriba el nombre del conductor'
    if (!borrador.conductor.documento.trim()) errores.conductorDocumento = 'Escriba el documento del conductor'
    if (!borrador.conductor.imagen) errores.firmaConductor = 'Falta la firma del conductor'
    if (!borrador.firmaUsuario) errores.firmaUsuario = 'Falta su firma'
  }
  return errores
}

export function hayDatos(borrador: Borrador): boolean {
  return Boolean(
    borrador.consultada ||
      borrador.falla ||
      borrador.observaciones ||
      borrador.kilometraje ||
      borrador.fotos.length > 0 ||
      borrador.ordenServicio.length > 0 ||
      borrador.conductor.imagen,
  )
}
