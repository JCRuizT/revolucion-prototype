import { Bell } from 'lucide-react'
import { Button, Dialog, DialogTrigger, Heading, Popover } from 'react-aria-components'
import { useNavigate } from 'react-router'
import { useAlmacen, useUsuarioActual } from '../data/almacen'
import { fecha, hora } from '../utils/formato'
import { claseBoton } from '../components/styles'

const LIMITE = 20

function cuandoFue(iso: string): string {
  const momento = new Date(iso)
  const hoy = new Date()
  const esHoy = momento.toDateString() === hoy.toDateString()
  return esHoy ? hora(iso) : fecha(iso)
}

// PAT-05: campana con número de no leídas y lista de la más reciente a la más antigua.
export function Notificaciones({ compacto = false }: { compacto?: boolean }) {
  const usuario = useUsuarioActual()
  const datos = useAlmacen((estado) => estado.datos)
  const marcarLeida = useAlmacen((estado) => estado.marcarNotificacionLeida)
  const marcarTodas = useAlmacen((estado) => estado.marcarTodasLeidas)
  const navegar = useNavigate()

  const propias = datos.notificaciones
    .filter((n) => n.usuarioId === usuario?.id)
    .sort((a, b) => b.fecha.localeCompare(a.fecha))
    .slice(0, LIMITE)
  const sinLeer = propias.filter((n) => !n.leida).length

  return (
    <DialogTrigger>
      <Button
        aria-label={sinLeer > 0 ? `Notificaciones, ${sinLeer} sin leer` : 'Notificaciones'}
        className="relative flex size-8 max-sm:size-9  cursor-pointer items-center justify-center rounded-lg text-current hover:bg-black/5 "
      >
        <Bell size={20} aria-hidden="true" />
        {sinLeer > 0 && (
          <span
            className={`absolute top-1 right-0.5 flex h-[18px] min-w-[18px] items-center justify-center rounded-full px-1 text-sm leading-none font-semibold ring-2 ${
              compacto ? 'bg-white text-marca ring-marca' : 'bg-marca text-white ring-fondo'
            }`}
          >
            {sinLeer}
          </span>
        )}
      </Button>
      <Popover placement="bottom end" offset={8} className="w-[min(92vw,400px)] rounded-xl border border-linea bg-superficie text-texto shadow-flota">
        <Dialog aria-label="Notificaciones" className="outline-none">
          {({ close }) => (
            <>
              <div className="flex items-center justify-between gap-3 border-b border-linea px-4 py-3">
                <Heading slot="title" className="text-lg font-semibold">
                  Notificaciones
                </Heading>
                <Button
                  isDisabled={sinLeer === 0}
                  onPress={marcarTodas}
                  className={`${claseBoton('texto')} text-sm disabled:cursor-default disabled:opacity-40`}
                >
                  Marcar todas como leídas
                </Button>
              </div>
              {propias.length === 0 ? (
                <p className="px-4 py-6 text-texto-sec">No tiene notificaciones</p>
              ) : (
                <ul className="max-h-[60vh] overflow-y-auto py-1">
                  {propias.map((notificacion) => {
                    const proceso = datos.procesos.find((p) => p.id === notificacion.procesoId)
                    const vehiculo = datos.vehiculos.find((v) => v.id === proceso?.vehiculoId)
                    const entidad = datos.entidades.find((e) => e.id === proceso?.entidadId)
                    return (
                      <li key={notificacion.id}>
                        <Button
                          onPress={() => {
                            marcarLeida(notificacion.id)
                            close()
                            const destino = notificacion.ruta ?? (proceso && `/procesos/${proceso.id}`)
                            if (destino) navegar(destino)
                          }}
                          className="flex w-full cursor-pointer items-start gap-3 px-4 py-3 text-left hover:bg-superficie-suave"
                        >
                          <span className="mt-1.5 flex size-2.5 shrink-0 items-center justify-center">
                            {!notificacion.leida && (
                              <span className="size-2.5 rounded-full bg-marca">
                                <span className="sr-only">No leída</span>
                              </span>
                            )}
                          </span>
                          <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                            <span className="flex items-baseline justify-between gap-3">
                              <span className={notificacion.leida ? 'font-medium' : 'font-semibold'}>{notificacion.evento}</span>
                              <span className="shrink-0 text-sm text-texto-sec">{cuandoFue(notificacion.fecha)}</span>
                            </span>
                            {proceso && (
                              <span className="flex flex-wrap gap-x-3 text-sm text-texto-sec">
                                <span className="font-semibold text-texto">{vehiculo?.placa}</span>
                                <span>{entidad?.nombreCorto}</span>
                              </span>
                            )}
                          </span>
                        </Button>
                      </li>
                    )
                  })}
                </ul>
              )}
            </>
          )}
        </Dialog>
      </Popover>
    </DialogTrigger>
  )
}
