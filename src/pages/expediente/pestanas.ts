import { etapaDe } from '../../data/estados'
import { puede } from '../../data/permisos'
import { faltaPasarActividades, gestionesPendientes, type IdGestion } from '../../data/procesos'
import type { Proceso, Usuario } from '../../data/types'

export type IdPestana = 'ingreso' | 'diagnosticos' | 'orden' | 'compras' | 'calidad' | 'salida' | 'historial'

// EXP-01: pestañas en este orden; las que el usuario no tiene permitido ver no se muestran.
export const PESTANAS: { id: IdPestana; nombre: string; requiere: string[] }[] = [
  { id: 'ingreso', nombre: 'Ingreso', requiere: ['expediente'] },
  { id: 'diagnosticos', nombre: 'Diagnósticos', requiere: ['diagnosticos_consultar', 'diagnostico_crear', 'supervisor_trabajos', 'calidad_crear'] },
  { id: 'orden', nombre: 'Orden de trabajo', requiere: ['ot_consultar', 'ot_crear', 'cuadro_consultar', 'supervisor_trabajos'] },
  { id: 'compras', nombre: 'Compras', requiere: ['compras_solicitud', 'compras_cotizar', 'oc_gestionar'] },
  { id: 'calidad', nombre: 'Control de calidad', requiere: ['calidad_crear', 'estados_listo', 'supervisor_trabajos', 'cuadro_consultar'] },
  { id: 'salida', nombre: 'Salida', requiere: ['ingreso_firmas', 'estados_listo', 'supervisor_trabajos'] },
  { id: 'historial', nombre: 'Historial', requiere: ['estados_historial', 'supervisor_historial', 'ingreso_jefe_consultar', 'ingreso_firmas', 'monitoreo'] },
]

export function pestanasVisibles(usuario: Usuario) {
  return PESTANAS.filter((p) => p.requiere.some((id) => puede(usuario, id)))
}

// Quien no gestiona ni supervisa la orden (el jefe de taller) solo ve el cuadro de actividades autorizadas: para ellos la pestaña se llama así (EJE-02).
export function soloCuadro(usuario: Usuario): boolean {
  return !puede(usuario, 'ot_consultar') && usuario.tipo !== 'supervisor'
}

export function nombreDePestana(usuario: Usuario, pestana: { id: IdPestana; nombre: string }): string {
  return pestana.id === 'orden' && soloCuadro(usuario) ? 'Actividades autorizadas' : pestana.nombre
}

export const PESTANA_DE_GESTION: Partial<Record<IdGestion, IdPestana>> = {
  autorizar_diagnostico: 'ingreso',
  enviar_entidad: 'orden',
  aprobar_actividades: 'orden',
  iniciar_reparacion: 'orden',
  terminar_reparacion: 'orden',
  pasar_calidad: 'orden',
  hacer_control_calidad: 'calidad',
  marcar_listo: 'calidad',
  regresar_reparacion: 'calidad',
  hacer_diagnostico: 'diagnosticos',
  entregar_vehiculo: 'salida',
}

// "Enviar al supervisor" y "Pasar actividades al taller" solo se ofrecen junto a la hoja de la orden, donde se ve lo que se envía o se pasa
// (27/11/2026). En otra vista, como Compras, parecen una acción de esa vista. Las demás gestiones, en cualquier vista.
const SOLO_EN_LA_ORDEN: IdGestion[] = ['enviar_entidad', 'aprobar_actividades']

export function seOfreceEn(gestion: IdGestion, vista: string | undefined): boolean {
  return !SOLO_EN_LA_ORDEN.includes(gestion) || vista === 'orden'
}

// Decisión de construcción: abre en la pestaña de la gestión pendiente del usuario; si no tiene, en la de la etapa
// actual. El jefe de taller abre en el cuadro de actividades desde "Autorizado" (EJE-02).
export function pestanaInicial(usuario: Usuario, proceso: Proceso): IdPestana {
  const visibles = pestanasVisibles(usuario).map((p) => p.id)
  const elegir = (id: IdPestana | undefined) => (id && visibles.includes(id) ? id : undefined)
  const [gestion] = gestionesPendientes(usuario, proceso)
  const porGestion = elegir(gestion ? PESTANA_DE_GESTION[gestion] : undefined)
  if (porGestion) return porGestion
  const conCuadro = puede(usuario, 'cuadro_consultar')
  // Sin actividades en el taller todavía no hay cuadro: el jefe de taller abre en la etapa que tiene a la vista (EJE-02).
  if (conCuadro && soloCuadro(usuario) && faltaPasarActividades(proceso)) return elegir('diagnosticos') ?? 'ingreso'
  if (conCuadro &&['autorizado', 'autorizado_parcialmente', 'en_reparacion', 'reparado'].includes(proceso.estado)) {
    const orden = elegir('orden')
    if (orden) return orden
  }
  const porEtapa: Record<string, IdPestana> = {
    Ingreso: 'ingreso',
    Diagnóstico: 'diagnosticos',
    Autorización: 'orden',
    Reparación: 'orden',
    Calidad: 'calidad',
    Entrega: 'salida',
  }
  const etapa = etapaDe(proceso.estado)
  return elegir(etapa ? porEtapa[etapa] : undefined) ?? visibles[0] ?? 'ingreso'
}
