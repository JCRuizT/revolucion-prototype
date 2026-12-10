import { useEffect } from 'react'
import { CircleCheck } from 'lucide-react'
import { Link, Navigate, useLocation, useParams } from 'react-router'
import { Boton } from '../../components/Boton'
import { procesoDeEnlace, puedeResponderEnlace, responderPorEnlace } from '../../data/acciones'
import { useAlmacen, useUsuarioActual } from '../../data/almacen'
import { contratoDe, lineasVigentes } from '../../data/procesos'
import { totalesDe } from '../../data/procesos'
import { fecha, fechaHora, moneda, nombreCompleto } from '../../utils/formato'
import { FormularioRespuesta, type DecisionEnviada } from './FormularioRespuesta'
import { RespuestaRecibida } from './RespuestaRecibida'

// ENT-01: página de respuesta de la entidad, sin menú. Solo se abre con la sesión del supervisor del contrato. El enlace es único
// por envío, no vence y, cuando la entidad responde, queda solo de consulta.
export function RespuestaEntidad() {
  const { codigo = '' } = useParams()
  const datos = useAlmacen((estado) => estado.datos)
  const ejecutar = useAlmacen((estado) => estado.ejecutar)
  const cerrarSesion = useAlmacen((estado) => estado.cerrarSesion)
  const usuario = useUsuarioActual()
  const { pathname } = useLocation()
  const encontrado = procesoDeEnlace(datos, codigo)

  useEffect(() => {
    document.title = 'Respuesta a la orden de trabajo'
  }, [])

  const proceso = encontrado?.proceso
  const envio = proceso?.envios.find((e) => e.id === encontrado?.envioId)
  const ot = proceso?.ot
  const lineas = envio && proceso ? lineasVigentes(proceso).filter((l) => envio.lineasIds.includes(l.id)) : []
  const contrato = proceso ? contratoDe(datos, proceso) : undefined
  const entidad = proceso ? datos.entidades.find((e) => e.id === proceso.entidadId) : undefined
  const respuesta = ot?.respuestas.find((r) => r.envioId === envio?.id)
  const totales = totalesDe(lineas)

  const enviar = (decisiones: DecisionEnviada[]) => {
    ejecutar((d, ctx) => responderPorEnlace(d, ctx, codigo, decisiones))
  }

  if (!usuario) return <Navigate to="/ingresar" replace state={{ volverA: pathname }} />
  const sinAcceso = proceso !== undefined && !puedeResponderEnlace(datos, usuario, proceso)

  return (
    <div className="min-h-screen bg-superficie-suave">
      <header className="bg-marca">
        <div className="mx-auto flex max-w-4xl items-center justify-between gap-3 px-4 py-2.5 lg:px-8 lg:py-3">
          <img src="/marca/logo-blanco.png" alt="Revolución Motors" className="h-7 w-auto lg:h-10" />
          <div className="flex min-w-0 items-center gap-3 text-white">
            <span className="min-w-0 truncate font-medium">{nombreCompleto(usuario)}</span>
            <button type="button" onClick={cerrarSesion} className="min-h-8 shrink-0 cursor-pointer rounded-lg border border-white/40 px-3 font-medium hover:bg-white/10 max-sm:min-h-9">
              Cerrar sesión
            </button>
          </div>
        </div>
      </header>
      <main className="mx-auto flex max-w-4xl flex-col gap-5 px-4 py-6 lg:px-8 lg:py-8">
        {!proceso || !envio || !ot ? (
          <div className="rounded-lg border border-linea bg-superficie px-4 py-3">
            <h1 className="text-base font-medium">Este enlace no es válido</h1>
            <p className="mt-1 text-texto-sec">Pida a la coordinación del taller que le envíe el enlace de nuevo.</p>
          </div>
        ) : sinAcceso ? (
          <div className="flex flex-col items-start gap-3 rounded-lg border border-linea bg-superficie px-4 py-3">
            <h1 className="text-base font-medium">No tiene acceso a esta orden de trabajo</h1>
            <Boton onPress={cerrarSesion}>Ingresar con otro usuario</Boton>
          </div>
        ) : (
          <>
            <Link to="/solicitudes-de-aprobacion" className="self-start font-medium text-marca hover:text-marca-oscuro">
              Volver a solicitudes de aprobación
            </Link>
            <div className="flex flex-col gap-1">
              <h1 className="titulo-pagina ">{`Orden de trabajo ${ot.numero}`}</h1>
              <p className="text-texto-sec">{`${proceso.ingreso.vehiculo.placa}, ${proceso.ingreso.vehiculo.marca} ${proceso.ingreso.vehiculo.linea}, ${entidad?.nombreCorto ?? ''}${contrato ? `, contrato ${contrato.numero}` : ''}`}</p>
              {!envio.respondidoEn && <p className="text-sm text-texto-sec">{`Enviada el ${fecha(envio.fecha)}`}</p>}
            </div>
            {envio.respondidoEn ? (
              <>
                <div role="status" className="flex items-center gap-2 rounded-lg border border-linea bg-superficie px-3 py-2.5">
                  <CircleCheck size={16} className="shrink-0 text-exito" aria-hidden="true" />
                  <p className="font-medium">{`Respuesta recibida el ${fechaHora(envio.respondidoEn)}`}</p>
                </div>
                {respuesta && <RespuestaRecibida respuesta={respuesta} lineas={ot.lineas} diagnosticos={proceso.diagnosticos} />}
              </>
            ) : (
              <>
                <section aria-label="Respuesta" className="rounded-xl border border-linea bg-superficie p-4 lg:p-5">
                  <FormularioRespuesta key={envio.lineasIds.join()} lineas={lineas} diagnosticos={proceso.diagnosticos} alEnviar={enviar} />
                </section>
                <dl className="ml-auto grid w-full max-w-xs grid-cols-[1fr_auto] gap-x-6 gap-y-1">
                  <dt className="text-texto-sec">Subtotal sin IVA</dt>
                  <dd className="text-right">{moneda(totales.subtotal)}</dd>
                  <dt className="text-texto-sec">IVA</dt>
                  <dd className="text-right">{moneda(totales.iva)}</dd>
                  <dt className="font-semibold">Total con IVA</dt>
                  <dd className="text-right font-semibold">{moneda(totales.total)}</dd>
                </dl>
              </>
            )}
          </>
        )}
      </main>
    </div>
  )
}
