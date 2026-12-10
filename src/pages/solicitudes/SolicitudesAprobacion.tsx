import { useState } from 'react'
import { Link } from 'react-router'
import { claseBoton } from '../../components/styles'
import { Segmentado } from '../../components/Segmentado'
import { useAlmacen, useUsuarioActual } from '../../data/almacen'
import { totalesDe } from '../../data/procesos'
import { lineasDeSolicitud, solicitudesDeAprobacion, type Solicitud } from '../../data/solicitudes'
import { fecha, moneda } from '../../utils/formato'
import { TablaFicha, type ColumnaFicha } from '../maestras/Comunes'

type Filtro = 'por_responder' | 'respondidas'

const RESULTADOS = {
  total: { texto: 'Autorizada', clase: 'bg-exito-fondo text-exito' },
  parcial: { texto: 'Autorizada en parte', clase: 'bg-alerta-fondo text-alerta-texto' },
  rechazo: { texto: 'No autorizada', clase: 'bg-error-fondo text-error' },
}

const MARCA = 'inline-block rounded-sm px-1.5 text-sm font-semibold whitespace-nowrap'

function antiguedad(iso: string): string {
  const dias = Math.floor((Date.now() - Date.parse(iso)) / 86_400_000)
  if (dias < 1) return 'Hoy'
  return dias === 1 ? 'Hace 1 día' : `Hace ${dias} días`
}

const rutaDe = (s: Solicitud) => `/respuesta/${s.envio.codigo}`

// SUP-05: las órdenes de trabajo que la coordinación envió al supervisor, para responderlas sin depender del enlace.
export function SolicitudesAprobacion() {
  const datos = useAlmacen((estado) => estado.datos)
  const usuario = useUsuarioActual()
  const [filtro, setFiltro] = useState<Filtro>('por_responder')
  const { porResponder, respondidas } = solicitudesDeAprobacion(datos, usuario)
  const pendientes = filtro === 'por_responder'

  const columnas: ColumnaFicha<Solicitud>[] = [
    {
      titulo: 'Vehículo',
      ajustar: true,
      celda: ({ proceso }) => (
        <span className="flex flex-col">
          <span className="font-semibold">{proceso.ingreso.vehiculo.placa}</span>
          <span className="text-sm font-normal text-texto-sec">{`${proceso.ingreso.vehiculo.marca} ${proceso.ingreso.vehiculo.linea}`}</span>
        </span>
      ),
    },
    { titulo: 'Orden de trabajo', celda: ({ proceso }) => String(proceso.ot?.numero ?? '') },
    pendientes
      ? { titulo: 'Enviada', celda: ({ envio }) => antiguedad(envio.enviadoEn!) }
      : {
          titulo: 'Respuesta',
          celda: ({ proceso, envio }) => {
            const resultado = proceso.ot?.respuestas.find((r) => r.envioId === envio.id)?.resultado
            return (
              <span className="flex flex-col items-start">
                {resultado && <span className={`${MARCA} ${RESULTADOS[resultado].clase}`}>{RESULTADOS[resultado].texto}</span>}
                <span className="text-sm text-texto-sec">{fecha(envio.respondidoEn!)}</span>
              </span>
            )
          },
        },
    { titulo: 'Total con IVA', celda: (s) => moneda(totalesDe(lineasDeSolicitud(s)).total) },
    {
      titulo: 'Acciones',
      acciones: true,
      celda: (s) => (
        <Link to={rutaDe(s)} target={pendientes ? '_blank' : undefined} rel={pendientes ? 'noreferrer' : undefined} aria-label={`${pendientes ? 'Revisar' : 'Ver'} la orden de trabajo ${s.proceso.ot?.numero}`} className={claseBoton(pendientes ? 'principal' : 'secundario')}>
          {pendientes ? 'Revisar' : 'Ver'}
        </Link>
      ),
    },
  ]

  return (
    <div className="flex flex-col gap-4">
      <Segmentado
        etiqueta="Solicitudes"
        opciones={[
          { id: 'por_responder', nombre: `Por responder (${porResponder.length})` },
          { id: 'respondidas', nombre: `Respondidas (${respondidas.length})` },
        ]}
        valor={filtro}
        alCambiar={setFiltro}
      />
      <div className="rounded-xl bg-superficie">
        <TablaFicha
          marco
          columnas={columnas}
          filas={pendientes ? porResponder : respondidas}
          clave={(s) => s.envio.id}
          // Por responder solo se abre con "Revisar", en otra pestaña.
          ruta={pendientes ? undefined : rutaDe}
          vacio={pendientes ? 'No tiene solicitudes por responder' : 'Todavía no ha respondido solicitudes'}
        />
      </div>
    </div>
  )
}
