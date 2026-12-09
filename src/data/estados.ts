import type { IdEstado } from './types'

// Estados del proceso del vehículo y su etapa en la barra de avance (EXP-02).
export const ETAPAS = ['Ingreso', 'Diagnóstico', 'Autorización', 'Reparación', 'Calidad', 'Entrega'] as const

export type Etapa = (typeof ETAPAS)[number]

interface DefinicionEstado {
  id: IdEstado
  nombre: string
  etapa: Etapa | null
}

export const ESTADOS: DefinicionEstado[] = [
  { id: 'ingresado', nombre: 'Ingresado', etapa: 'Ingreso' },
  { id: 'habilitado', nombre: 'Habilitado para diagnóstico', etapa: 'Ingreso' },
  { id: 'diagnosticado', nombre: 'Diagnosticado', etapa: 'Diagnóstico' },
  { id: 'pendiente_respuesta', nombre: 'Pendiente de respuesta', etapa: 'Autorización' },
  { id: 'autorizado', nombre: 'Autorizado', etapa: 'Autorización' },
  { id: 'no_autorizado', nombre: 'No autorizado', etapa: 'Autorización' },
  { id: 'autorizado_parcialmente', nombre: 'Autorizado parcialmente', etapa: 'Autorización' },
  { id: 'en_reparacion', nombre: 'En reparación', etapa: 'Reparación' },
  { id: 'reparado', nombre: 'Reparado', etapa: 'Reparación' },
  { id: 'en_control_calidad', nombre: 'En control de calidad', etapa: 'Calidad' },
  { id: 'listo_entrega', nombre: 'Listo para entrega', etapa: 'Entrega' },
  { id: 'entregado', nombre: 'Entregado', etapa: 'Entrega' },
  { id: 'anulado', nombre: 'Anulado', etapa: null },
]

// FLU-01: la respuesta de la entidad deja el proceso en uno de estos tres estados (ocupan el mismo lugar en la ruta).
export const ESTADOS_DE_RESPUESTA: IdEstado[] = ['autorizado', 'no_autorizado', 'autorizado_parcialmente']

// El proceso ya tiene respuesta de la entidad con ítems autorizados (se aprueban las actividades y se puede reparar).
export function conAutorizacion(id: IdEstado): boolean {
  return id === 'autorizado' || id === 'autorizado_parcialmente'
}

export function nombreEstado(id: IdEstado): string {
  return ESTADOS.find((estado) => estado.id === id)?.nombre ?? id
}

export function etapaDe(id: IdEstado): Etapa | null {
  return ESTADOS.find((estado) => estado.id === id)?.etapa ?? null
}

// BAN-05: activos = diferente de "Entregado"; los anulados no aparecen en activos ni finalizados (REC-09).
export function esActivo(id: IdEstado): boolean {
  return id !== 'entregado' && id !== 'anulado'
}
