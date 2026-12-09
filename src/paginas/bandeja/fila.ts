import { nombreEstado } from '../../datos/estados'
import {
  alertaDeTiempo,
  alertasDe,
  contratoDe,
  faltaPasarActividades,
  tiempoEnEstado,
  tiempoEnProceso,
  vehiculoDe,
  veAlertaDeTiempo,
  veAlertasInternas,
} from '../../datos/procesos'
import type { Datos, Proceso, Usuario } from '../../datos/tipos'
import { duracion, duracionDesdeHoras, fecha, hora } from '../../utiles/formato'
import { esJefeDeTaller } from '../expediente/ruta/modelo'

export type IdAlerta = 'sinOrdenServicio' | 'vehiculoNoRegistrado' | 'kilometrajeInferior' | 'pendientesRespuesta' | 'comprasSinAprobar'

// Textos de las alertas 2 a 6 (BAN-03); la 5 con el vocabulario de PAT-10.
export const TEXTO_ALERTA: Record<IdAlerta, string> = {
  sinOrdenServicio: 'Sin orden de servicio',
  vehiculoNoRegistrado: 'Vehículo no registrado',
  kilometrajeInferior: 'Kilometraje inferior al último registrado',
  pendientesRespuesta: 'Trabajos y repuestos pendientes de respuesta de la entidad',
  comprasSinAprobar: 'Orden de compra sin aprobar',
}

export interface Fila {
  proceso: Proceso
  ot: string | null
  placa: string
  sigla: string
  marcaClase: string
  entidad: string
  contrato: string | null
  sucursal: string
  fecha: string
  hora: string
  salida: string | null
  estado: string
  // Línea bajo el estado: solo el jefe de taller, mientras no le pasan actividades (EJE-03).
  notaEstado: string | null
  tiempo: string
  alertaTiempo: string | null
  alertas: IdAlerta[]
}

export function filaDe(datos: Datos, usuario: Usuario, proceso: Proceso, ahora: number): Fila {
  const vehiculo = vehiculoDe(datos, proceso)
  const contrato = contratoDe(datos, proceso)
  const alertas = alertasDe(datos, proceso)
  const tiempo = duracion(tiempoEnEstado(proceso, ahora))
  const alertaTiempo = alertaDeTiempo(datos, proceso, ahora)
  const nombre = nombreEstado(proceso.estado)
  return {
    proceso,
    ot: proceso.ot ? String(proceso.ot.numero) : null,
    placa: vehiculo?.placa ?? proceso.ingreso.vehiculo.placa,
    sigla: vehiculo?.sigla ?? proceso.ingreso.vehiculo.sigla ?? '',
    marcaClase: `${vehiculo?.marca ?? proceso.ingreso.vehiculo.marca} ${vehiculo?.linea ?? ''}`.trim(),
    entidad: datos.entidades.find((e) => e.id === proceso.entidadId)?.nombreCorto ?? '',
    contrato: contrato?.numero ?? null,
    sucursal: datos.sedes.find((s) => s.id === proceso.sedeId)?.nombre ?? '',
    fecha: fecha(proceso.fechaIngreso),
    hora: hora(proceso.fechaIngreso),
    salida: proceso.salida ? fecha(proceso.salida.fecha) : null,
    estado: nombre,
    notaEstado: esJefeDeTaller(usuario) && faltaPasarActividades(proceso) ? 'Sin actividades para el taller' : null,
    tiempo,
    alertaTiempo:
      alertaTiempo && veAlertaDeTiempo(usuario)
        ? `Lleva ${tiempo} en ${nombre} (máximo ${duracionDesdeHoras(alertaTiempo.maximoHoras)}), ${duracion(tiempoEnProceso(proceso, ahora))} en el proceso`
        : null,
    alertas: veAlertasInternas(usuario)
      ? (Object.keys(TEXTO_ALERTA) as IdAlerta[]).filter((id) => Boolean(alertas[id]))
      : [],
  }
}
