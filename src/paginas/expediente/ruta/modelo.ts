import { ESTADOS, nombreEstado } from '../../../datos/estados'
import { puede } from '../../../datos/permisos'
import { faltaPasarActividades } from '../../../datos/procesos'
import type { Datos, IdEstado, Proceso, Usuario } from '../../../datos/tipos'
import { soloCuadro, type IdPestana } from '../pestanas'

// FLU-01: la respuesta de la entidad ocupa un solo lugar en la ruta ("Autorizado", "No autorizado" o "Autorizado parcialmente").
const ORDEN_RUTA = ESTADOS.filter((e) => e.id !== 'anulado' && e.id !== 'no_autorizado' && e.id !== 'autorizado_parcialmente').map((e) => e.id)
const ESTADOS_RESPUESTA: IdEstado[] = ['autorizado', 'no_autorizado', 'autorizado_parcialmente']

function lugarEnRuta(estado: IdEstado): IdEstado {
  return ESTADOS_RESPUESTA.includes(estado) ? 'autorizado' : estado
}

// Respuesta que recibió el proceso, tomada del historial de estados.
function estadoDeRespuesta(datos: Datos, proceso: Proceso): IdEstado | undefined {
  if (ESTADOS_RESPUESTA.includes(proceso.estado)) return proceso.estado
  return datos.historial
    .filter((h) => h.procesoId === proceso.id && h.tipo === 'estado' && h.estadoNuevo && ESTADOS_RESPUESTA.includes(h.estadoNuevo))
    .sort((a, b) => b.fecha.localeCompare(a.fecha))[0]?.estadoNuevo
}

// EXP-01 a EXP-04: ruta del proceso con cinta, diseño "2A" del lienzo de la coordinación administrativa. Aplica a todos los estados del
// recorrido; el proceso anulado queda fuera de la ruta.
export function usaRuta(usuario: Usuario, proceso: Proceso): boolean {
  return usuario.tipo === 'taller' && (puede(usuario, 'autorizar_diagnostico') || esJefeDeTaller(usuario)) && proceso.estado !== 'anulado'
}

// 23/11/2026: el jefe de taller usa la misma ruta, más corta (diseño "A Ruta corta"): Ingreso, Diagnóstico, Reparación y Control de calidad.
// Quien ve solo el cuadro de actividades autorizadas y registra el control de calidad es el jefe de taller.
export function esJefeDeTaller(usuario: Usuario): boolean {
  return usuario.tipo === 'taller' && !puede(usuario, 'autorizar_diagnostico') && puede(usuario, 'cuadro_consultar') && soloCuadro(usuario)
}

// Vistas del expediente en la ruta: cada una aparece cuando el proceso llega al estado en que empieza a servir.
export function pestanasDeRuta(proceso: Proceso, usuario?: Usuario): IdPestana[] {
  const desde = (estado: IdEstado) => ORDEN_RUTA.indexOf(lugarEnRuta(proceso.estado)) >= ORDEN_RUTA.indexOf(estado)
  // El jefe de taller ve las actividades autorizadas desde que la coordinación las pasa al taller y el control de calidad cuando llega.
  if (usuario && esJefeDeTaller(usuario)) {
    return [
      'ingreso',
      ...(desde('habilitado') ? (['diagnosticos'] as IdPestana[]) : []),
      ...(proceso.ot && !faltaPasarActividades(proceso) && ['autorizado', 'autorizado_parcialmente', 'en_reparacion', 'reparado', 'en_control_calidad', 'listo_entrega', 'entregado'].includes(proceso.estado) ? (['orden'] as IdPestana[]) : []),
      ...(desde('en_control_calidad') || proceso.controles.length > 0 ? (['calidad'] as IdPestana[]) : []),
      'historial',
    ]
  }
  return [
    'ingreso',
    ...(desde('habilitado') ? (['diagnosticos'] as IdPestana[]) : []),
    ...(desde('diagnosticado') ? (['orden'] as IdPestana[]) : []),
    ...(desde('autorizado') ? (['compras'] as IdPestana[]) : []),
    ...(desde('en_control_calidad') || proceso.controles.length > 0 ? (['calidad'] as IdPestana[]) : []),
    ...(desde('listo_entrega') ? (['salida'] as IdPestana[]) : []),
    'historial',
  ]
}

export interface PasoRuta {
  id: IdEstado
  nombre: string
  situacion: 'hecho' | 'actual' | 'pendiente'
  fecha?: string
}

// Fecha en que el proceso llegó a un estado, tomada del historial.
export function llegadaA(datos: Datos, proceso: Proceso, id: IdEstado): string | undefined {
  const cambio = datos.historial.filter((h) => h.procesoId === proceso.id && h.tipo === 'estado' && h.estadoNuevo === id).sort((a, b) => b.fecha.localeCompare(a.fecha))[0]
  return cambio?.fecha ?? (id === 'ingresado' ? proceso.fechaIngreso : id === proceso.estado ? proceso.fechaEstado : undefined)
}

// Los estados del recorrido, con la fecha en que el proceso llegó a cada uno que ya alcanzó.
export function pasosDeRuta(datos: Datos, proceso: Proceso): PasoRuta[] {
  const actual = ORDEN_RUTA.indexOf(lugarEnRuta(proceso.estado))
  const respuesta = estadoDeRespuesta(datos, proceso)
  return ORDEN_RUTA.map((id, indice) => {
    const real = id === 'autorizado' ? (respuesta ?? 'autorizado') : id
    return {
      id: real,
      nombre: id === 'autorizado' && !respuesta ? 'Respuesta de la entidad' : nombreEstado(real),
      situacion: indice < actual ? 'hecho' : indice === actual ? 'actual' : 'pendiente',
      fecha: indice <= actual ? llegadaA(datos, proceso, real) : undefined,
    }
  })
}
