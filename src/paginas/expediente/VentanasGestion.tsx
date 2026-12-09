import { useState } from 'react'
import { Label, TextArea, TextField } from 'react-aria-components'
import { mostrarAviso } from '../../componentes/Avisos'
import { Boton } from '../../componentes/Boton'
import { Casilla } from '../../componentes/Casilla'
import { Ventana } from '../../componentes/Ventana'
import { VentanaMotivo } from '../../componentes/VentanaMotivo'
import {
  anularIngreso,
  aprobarActividades,
  iniciarReparacion,
  marcarListo,
  pasarAControlCalidad,
  regresarAReparacion,
  resumenParaIniciar,
  salidaSinAtencion,
  terminarReparacion,
} from '../../datos/acciones'
import { useAlmacen } from '../../datos/almacen'
import { alertasNoBloqueantes, lineasAprobadas, lineasPorAprobar, ultimoControl, vehiculoDe, type IdGestion } from '../../datos/procesos'
import type { Datos, Proceso, SituacionCompra, Usuario } from '../../datos/tipos'

export const TEXTO_COMPRA: Record<SituacionCompra, string> = {
  sin_solicitud: 'Sin solicitud',
  solicitada: 'Solicitada',
  en_cotizacion: 'En cotización',
  cotizada: 'Cotizada',
  oc_aprobacion: 'OC en aprobación',
  oc_aprobada: 'OC aprobada',
  recibida: 'Recibida',
}

interface PropiedadesVentanas {
  gestion: IdGestion | null
  alCerrar: () => void
  datos: Datos
  usuario: Usuario
  proceso: Proceso
}

// EJE-03: la coordinación marca cuáles de las actividades autorizadas por la entidad van al taller; solo esas verá el jefe de taller en el
// cuadro de actividades. Todas vienen marcadas.
function AprobarActividades({ proceso, alCerrar, alTerminar }: { proceso: Proceso; alCerrar: () => void; alTerminar: (texto: string) => void }) {
  const ejecutar = useAlmacen((estado) => estado.ejecutar)
  const porAprobar = lineasPorAprobar(proceso)
  const [elegidas, setElegidas] = useState<string[]>(porAprobar.map((l) => l.id))
  const alternar = (id: string, marcada: boolean) => setElegidas((actuales) => (marcada ? [...actuales, id] : actuales.filter((x) => x !== id)))
  return (
    <Ventana
      abierta
      alCerrar={alCerrar}
      titulo="¿Qué actividades van al taller?"
      acciones={
        <>
          <Boton variante="secundario" onPress={alCerrar}>
            Cancelar
          </Boton>
          <Boton
            isDisabled={elegidas.length === 0}
            onPress={() => {
              ejecutar((d, ctx) => aprobarActividades(d, ctx, proceso.id, elegidas))
              alTerminar('Actividades pasadas al taller')
            }}
          >
            Pasar actividades al taller
          </Boton>
        </>
      }
    >
      <div className="flex flex-col gap-3">
        <ul className="flex flex-col">
          {porAprobar.map((l) => (
            <li key={l.id} className="flex items-center justify-between gap-4">
              <Casilla marcada={elegidas.includes(l.id)} alCambiar={(marcada) => alternar(l.id, marcada)}>
                {l.descripcion}
              </Casilla>
              <span className="text-texto-sec">{l.cantidadAprobada ?? l.cantidad}</span>
            </li>
          ))}
        </ul>
      </div>
    </Ventana>
  )
}

// Ventanas de las gestiones que son cambios de estado con confirmación (EXP-03 punto 4, EXP-04).
export function VentanasGestion({ gestion, alCerrar, datos, usuario, proceso }: PropiedadesVentanas) {
  const ejecutar = useAlmacen((estado) => estado.ejecutar)
  const vehiculo = vehiculoDe(datos, proceso)
  const identificador = vehiculo?.sigla ?? vehiculo?.placa ?? proceso.ingreso.vehiculo.placa
  const alertas = gestion ? alertasNoBloqueantes(datos, gestion, proceso) : []
  const terminar = (texto: string) => {
    alCerrar()
    mostrarAviso('exito', texto)
  }

  if (gestion === 'iniciar_reparacion') {
    const resumen = resumenParaIniciar(proceso)
    const internas = lineasAprobadas(proceso).filter(
      (l) => datos.mecanicos.find((m) => m.id === l.mecanicoId)?.interno && !['oc_aprobada', 'recibida'].includes(l.compra ?? 'sin_solicitud'),
    )
    return (
      <VentanaMotivo
        abierta
        alCerrar={alCerrar}
        titulo={`¿Iniciar la reparación de ${identificador}?`}
        sinMotivo
        usuarioId={usuario.id}
        textoConfirmar={alertas.length > 0 ? 'Iniciar reparación de todas formas' : 'Confirmar'}
        alertas={alertas}
        detalleAlertas={
          internas.length > 0 ? (
            <ul className="flex flex-col gap-1">
              {internas.map((l) => (
                <li key={l.id} className="flex justify-between gap-4">
                  <span>{l.descripcion}</span>
                  <span className="font-semibold">{TEXTO_COMPRA[l.compra ?? 'sin_solicitud']}</span>
                </li>
              ))}
            </ul>
          ) : undefined
        }
        contenido={
          <div className="flex flex-col gap-3">
            <p>{`${resumen.aprobadas} ${resumen.aprobadas === 1 ? 'trabajo o repuesto aprobado' : 'trabajos y repuestos aprobados'} en el cuadro de actividades.`}</p>
          </div>
        }
        alConfirmar={({ motivo }) => {
          ejecutar((d, ctx) => iniciarReparacion(d, ctx, proceso.id, motivo || undefined))
          terminar('Reparación iniciada')
        }}
      />
    )
  }

  if (gestion === 'terminar_reparacion') {
    return (
      <VentanaMotivo
        abierta
        alCerrar={alCerrar}
        titulo={`¿Terminar la reparación de ${identificador}?`}
        alertas={alertas}
        sinMotivo
        usuarioId={usuario.id}
        textoConfirmar={alertas.length > 0 ? 'Terminar reparación de todas formas' : 'Confirmar'}
        alConfirmar={({ motivo }) => {
          ejecutar((d, ctx) => terminarReparacion(d, ctx, proceso.id, motivo || undefined))
          terminar('Reparación terminada')
        }}
      />
    )
  }

  if (gestion === 'aprobar_actividades') return <AprobarActividades proceso={proceso} alCerrar={alCerrar} alTerminar={terminar} />

  if (gestion === 'pasar_calidad') {
    return (
      <VentanaMotivo
        abierta
        alCerrar={alCerrar}
        titulo={`¿Aprobar el inicio del control de calidad de ${identificador}?`}
        sinMotivo
        usuarioId={usuario.id}
        textoConfirmar="Confirmar"
        alConfirmar={({ motivo }) => {
          ejecutar((d, ctx) => pasarAControlCalidad(d, ctx, proceso.id, motivo || undefined))
          terminar('Vehículo en control de calidad')
        }}
      />
    )
  }

  if (gestion === 'marcar_listo') {
    const conNovedades = ultimoControl(proceso)?.verificaciones.some((v) => !v.marcada) ?? false
    return (
      <VentanaMotivo
        abierta
        alCerrar={alCerrar}
        titulo={`¿Marcar ${identificador} como listo para entrega?`}
        alertas={alertas}
        etiquetaMotivo={conNovedades ? 'Motivo de la decisión' : 'Observación'}
        motivoObligatorio={conNovedades}
        usuarioId={usuario.id}
        textoConfirmar={alertas.length > 0 ? 'Marcar listo para entrega de todas formas' : 'Confirmar'}
        alConfirmar={({ motivo }) => {
          ejecutar((d, ctx) => marcarListo(d, ctx, proceso.id, motivo || undefined))
          terminar('Vehículo listo para entrega')
        }}
      />
    )
  }

  if (gestion === 'regresar_reparacion') return <RegresarAReparacion datos={datos} proceso={proceso} identificador={identificador} alCerrar={alCerrar} alTerminar={terminar} />

  if (gestion === 'salida_sin_atencion') {
    return (
      <VentanaMotivo
        abierta
        alCerrar={alCerrar}
        titulo={`Salida sin atención de ${identificador}`}
        usuarioId={usuario.id}
        alConfirmar={({ motivo }) => {
          ejecutar((d, ctx) => salidaSinAtencion(d, ctx, proceso.id, motivo))
          terminar('Vehículo listo para entrega')
        }}
      />
    )
  }

  if (gestion === 'anular_ingreso') {
    return (
      <VentanaMotivo
        abierta
        alCerrar={alCerrar}
        titulo={`Anular el ingreso de ${identificador}`}
        usuarioId={usuario.id}
        peligro
        textoConfirmar="Anular el ingreso"
        alConfirmar={({ motivo }) => {
          ejecutar((d, ctx) => anularIngreso(d, ctx, proceso.id, motivo))
          terminar('Ingreso anulado')
        }}
      />
    )
  }

  return null
}

function RegresarAReparacion({ proceso, identificador, alCerrar, alTerminar }: { datos: Datos; proceso: Proceso; identificador: string; alCerrar: () => void; alTerminar: (texto: string) => void }) {
  const ejecutar = useAlmacen((estado) => estado.ejecutar)
  const control = ultimoControl(proceso)
  const sinMarcar = control?.verificaciones.filter((v) => !v.marcada) ?? []
  const lineaDe = (id: string) => proceso.ot?.lineas.find((l) => l.id === id)
  const [observacion, setObservacion] = useState('')
  return (
    <Ventana
      abierta
      alCerrar={alCerrar}
      titulo={`Regresar ${identificador} a reparación`}
      acciones={
        <>
          <Boton variante="secundario" onPress={alCerrar}>
            Cancelar
          </Boton>
          <Boton
            onPress={() => {
              ejecutar((d, ctx) => regresarAReparacion(d, ctx, proceso.id, observacion.trim() || undefined))
              alTerminar('Vehículo regresado a reparación')
            }}
          >
            Regresar a reparación
          </Boton>
        </>
      }
    >
      <div className="flex flex-col gap-4">
        {sinMarcar.length > 0 && (
          <div>
            <p className="font-semibold">Trabajos y repuestos sin marcar</p>
            <ul className="mt-1 flex flex-col gap-1">
              {sinMarcar.map((v) => (
                <li key={v.lineaId}>
                  <span className="font-medium">{lineaDe(v.lineaId)?.descripcion}</span>
                  {v.observacion && <span className="text-texto-sec">{`: ${v.observacion}`}</span>}
                </li>
              ))}
            </ul>
          </div>
        )}
        <TextField value={observacion} onChange={setObservacion} className="flex flex-col gap-1.5">
          <Label className="font-medium">
            Observación <span className="font-normal text-texto-sec">(opcional)</span>
          </Label>
          <TextArea rows={3} maxLength={250} className="rounded-lg border border-borde px-4 py-3" />
        </TextField>
      </div>
    </Ventana>
  )
}
