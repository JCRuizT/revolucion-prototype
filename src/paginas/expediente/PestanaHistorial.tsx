import { useContext, useState } from 'react'
import { createPortal } from 'react-dom'
import { CajaAlAlto } from '../../componentes/CajaAlAlto'
import { RanuraTitulo } from './ranuraTitulo'
import { Segmentado } from '../../componentes/Segmentado'
import { EnlaceArchivo } from '../../componentes/Archivos'
import { USUARIO_ENTIDAD } from '../../datos/acciones'
import { nombreEstado } from '../../datos/estados'
import type { Datos, EventoHistorial, Proceso, Usuario } from '../../datos/tipos'
import { fecha, hora, nombreCompleto } from '../../utiles/formato'
import { EstadoVacio } from '../../componentes/EstadoVacio'

type FiltroEvento = 'todos' | 'estado' | 'asignacion' | 'aprobacion'

// PAT-08: línea de tiempo vertical, del más reciente al más antiguo, con filtro por tipo de evento.
// SUP-02: el supervisor ve cambios de estado sin motivo, respuestas de la entidad y cambios de dependencia.
export function PestanaHistorial({ datos, usuario, proceso }: { datos: Datos; usuario: Usuario; proceso: Proceso }) {
  const supervisor = usuario.tipo === 'supervisor'
  const [filtro, setFiltro] = useState<FiltroEvento>('todos')
  const ranuraTitulo = useContext(RanuraTitulo)
  const eventos = datos.historial
    .filter((h) => h.procesoId === proceso.id)
    .filter((h) => !supervisor || ['estado', 'aprobacion', 'dependencia'].includes(h.tipo))
    .filter((h) => filtro === 'todos' || h.tipo === filtro)
    .sort((a, b) => b.fecha.localeCompare(a.fecha))

  const opciones: { id: FiltroEvento; nombre: string }[] = [
    { id: 'todos', nombre: 'Todos' },
    { id: 'estado', nombre: 'Estados' },
    ...(supervisor ? [] : [{ id: 'asignacion' as const, nombre: 'Asignaciones' }]),
    { id: 'aprobacion', nombre: 'Aprobaciones' },
  ]

  const selector = (
    <div className="mr-auto flex max-sm:w-full max-sm:flex-col">
      <Segmentado etiqueta="Tipo de evento" opciones={opciones} valor={filtro} alCambiar={setFiltro} />
    </div>
  )

  return (
    <CajaAlAlto minimo="lg:min-h-[18rem]">
      {/* En la ruta del proceso el filtro va junto al título, en su mismo renglón. */}
      {ranuraTitulo ? createPortal(selector, ranuraTitulo) : <div className="mb-3 flex shrink-0">{selector}</div>}
      {/* El relleno de la izquierda deja a la vista los puntos de la línea de tiempo. */}
      <div className="min-h-0 pl-1.5 lg:overflow-y-auto">
      {eventos.length === 0 ? (
        <EstadoVacio>No hay eventos de este tipo</EstadoVacio>
      ) : (
        <ol className="relative flex flex-col gap-0 border-l-2 border-linea pl-6">
          {eventos.map((evento) => (
            <EventoLinea key={evento.id} evento={evento} datos={datos} supervisor={supervisor} />
          ))}
        </ol>
      )}
      </div>
    </CajaAlAlto>
  )
}

function EventoLinea({ evento, datos, supervisor }: { evento: EventoHistorial; datos: Datos; supervisor: boolean }) {
  const autor = datos.usuarios.find((u) => u.id === evento.usuarioId)
  return (
    <li className="relative pb-4 last:pb-0">
      <span aria-hidden="true" className="absolute top-1.5 -left-[31px] size-3 rounded-full border-2 border-superficie bg-marca ring-2 ring-marca/30" />
      <div className="flex flex-wrap items-baseline gap-x-3 text-sm text-texto-sec">
        <span>{`${fecha(evento.fecha)} ${hora(evento.fecha)}`}</span>
        {autor && !supervisor && <span>{nombreCompleto(autor)}</span>}
        {evento.usuarioId === USUARIO_ENTIDAD && <span>La entidad</span>}
      </div>
      <div className="mt-1">
        <Descripcion evento={evento} />
      </div>
      {evento.observacion && !(supervisor && evento.tipo === 'estado') && <p className="mt-1 text-texto-sec">{evento.observacion}</p>}
      {evento.soporte && evento.soporte.length > 0 && (
        <div className="mt-1 flex flex-wrap gap-x-4">
          {evento.soporte.map((archivo) => (
            <EnlaceArchivo key={archivo.id} archivo={archivo} />
          ))}
        </div>
      )}
    </li>
  )
}

function Descripcion({ evento }: { evento: EventoHistorial }) {
  if (evento.tipo === 'estado') {
    if (!evento.estadoAnterior) return <p className="font-semibold">{`Ingreso registrado en ${nombreEstado(evento.estadoNuevo!)}`}</p>
    return (
      <p>
        <span className="font-semibold">Cambio de estado</span>
        <span className="mt-0.5 flex flex-wrap gap-x-4 text-sm">
          <span>
            <span className="text-texto-sec">Anterior </span>
            {nombreEstado(evento.estadoAnterior)}
          </span>
          <span>
            <span className="text-texto-sec">Nuevo </span>
            <span className="font-semibold">{nombreEstado(evento.estadoNuevo!)}</span>
          </span>
        </span>
      </p>
    )
  }
  if (evento.anterior !== undefined || evento.nuevo !== undefined) {
    return (
      <p>
        <span className="font-semibold">{evento.descripcion}</span>
        <span className="mt-0.5 flex flex-wrap gap-x-4 text-sm">
          <span>
            <span className="text-texto-sec">Anterior </span>
            {evento.anterior ?? 'Sin asignar'}
          </span>
          <span>
            <span className="text-texto-sec">Nuevo </span>
            <span className="font-semibold">{evento.nuevo}</span>
          </span>
        </span>
      </p>
    )
  }
  return <p className="font-semibold">{evento.descripcion}</p>
}
