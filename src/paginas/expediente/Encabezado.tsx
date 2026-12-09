import { Check, Eye, X } from 'lucide-react'
import { type ReactNode } from 'react'
import { Boton } from '../../componentes/Boton'
import { Indicador } from '../../componentes/Indicador'
import { AccionesGestion } from './AccionesGestion'
import { seOfreceEn } from './pestanas'
import { esActivo, nombreEstado } from '../../datos/estados'
import {
  accionesSecundarias,
  alertaDeTiempo,
  condicionesDe,
  gestionesPendientes,
  tieneOrdenServicio,
  TEXTO_GESTION,
  veAlertaDeTiempo,
  vehiculoDe,
  type IdGestion,
} from '../../datos/procesos'
import type { Datos, Proceso, Usuario } from '../../datos/tipos'
import { duracionDesdeHoras } from '../../utiles/formato'
import { filaDe } from '../bandeja/fila'
import { IconosAlerta } from '../bandeja/Marcas'

interface PropiedadesEncabezado {
  datos: Datos
  usuario: Usuario
  proceso: Proceso
  ahora: number
  // Pestaña abierta del expediente.
  pestana?: string
  alGestionar: (gestion: IdGestion) => void
  // Orden de servicio de la entidad: la registra la coordinación o el asesor; el encabezado solo avisa cuando falta.
  alAbrirOrdenServicio?: () => void
  // Ruta del proceso: las gestiones y lo que falta van en el marco de la ruta, no en el encabezado.
  modoRuta?: boolean
  children?: ReactNode
}

// Rótulo gris pequeño sobre el valor: es la única forma de dato del encabezado, para que todo se lea igual.
function Dato({ etiqueta, fuerte = false, children }: { etiqueta: string; fuerte?: boolean; children: ReactNode }) {
  return (
    <div className="flex min-w-0 flex-col">
      <span className="text-sm font-medium text-texto-sec">{etiqueta}</span>
      <span className={`whitespace-nowrap tabular-nums ${fuerte ? 'font-semibold' : ''}`}>{children}</span>
    </div>
  )
}

const esOrdenServicio = (texto: string) => texto.startsWith('Orden de servicio')

// EXP-01 a EXP-04: encabezado de una sola fila, como la hoja del Excel del taller. A la izquierda qué es el proceso (placa, sigla,
// vehículo, entidad, proceso y OT); a la derecha en qué va (estado y tiempo) y la gestión pendiente. Debajo, las pestañas. Todo el
// bloque queda fijo arriba al desplazarse. Solo cuando una gestión tiene condiciones sin cumplir aparece una línea más con lo que falta.
export function Encabezado({ datos, usuario, proceso, ahora, pestana, alGestionar, alAbrirOrdenServicio, modoRuta = false, children }: PropiedadesEncabezado) {
  const vehiculo = vehiculoDe(datos, proceso)
  const entidad = datos.entidades.find((e) => e.id === proceso.entidadId)
  const fila = filaDe(datos, usuario, proceso, ahora)
  const supervisor = usuario.tipo === 'supervisor'
  // "Hacer control de calidad" solo lleva a la pestaña Control de calidad; estando en ella no hace nada y se quita.
  const gestiones = supervisor ? [] : gestionesPendientes(usuario, proceso).filter((g) => !(g === 'hacer_control_calidad' && pestana === 'calidad') && seOfreceEn(g, pestana))
  const secundarias = supervisor ? [] : accionesSecundarias(usuario, proceso)
  const [principal, segunda] = gestiones
  const condiciones = principal ? condicionesDe(datos, principal, proceso) : []
  const faltan = condiciones.some((c) => !c.cumple)
  const condicionesSegunda = segunda ? condicionesDe(datos, segunda, proceso) : []
  const segundaHabilitada = condicionesSegunda.every((c) => c.cumple)
  const conTiempo = !supervisor && proceso.estado !== 'entregado' && proceso.estado !== 'anulado'
  const maximo = veAlertaDeTiempo(usuario) && esActivo(proceso.estado) ? datos.tiemposMaximos[proceso.estado] : undefined
  const vencido = Boolean(alertaDeTiempo(datos, proceso, ahora)) && Boolean(fila.alertaTiempo)
  const textoTiempo = `Lleva ${fila.tiempo}${maximo ? ` (máximo ${duracionDesdeHoras(maximo)})` : ''}`
  const adjunta = tieneOrdenServicio(proceso)
  const faltaOrdenSuelta = Boolean(alAbrirOrdenServicio) && !adjunta && !(faltan && condiciones.some((c) => esOrdenServicio(c.texto)))

  const botones = <AccionesGestion principal={principal} segunda={segunda} secundarias={secundarias} principalDeshabilitada={faltan} segundaDeshabilitada={!segundaHabilitada} alGestionar={alGestionar} />

  const botonOrdenServicio = alAbrirOrdenServicio && (
    <Boton onPress={alAbrirOrdenServicio} className="min-h-7! whitespace-nowrap">
      Adjuntar orden de servicio
    </Boton>
  )

  // Lo que falta para la gestión principal, en una sola línea que se parte si hace falta; junto a lo que falta, el botón que lo resuelve.
  const pendientes = (faltan || faltaOrdenSuelta) && (
    <div className="flex flex-wrap items-center gap-x-5 gap-y-1.5 border-t border-linea px-4 py-2 lg:px-6">
      {faltan && <span className="font-medium">{`Para ${TEXTO_GESTION[principal!].toLowerCase()} falta:`}</span>}
      {faltan &&
        condiciones.map((c) => (
          <span key={c.texto} className="flex items-center gap-1.5">
            {c.cumple ? <Check size={16} className="shrink-0 text-exito" aria-hidden="true" /> : <X size={16} className="shrink-0 text-error" aria-hidden="true" />}
            <span className={c.cumple ? '' : 'font-medium text-error'}>{c.texto}</span>
            <span className="sr-only">{c.cumple ? 'cumplida' : 'pendiente'}</span>
            {!c.cumple && esOrdenServicio(c.texto) && botonOrdenServicio}
          </span>
        ))}
      {!faltan && faltaOrdenSuelta && (
        <span className="flex items-center gap-2">
          <span className="font-medium text-alerta-texto">Falta la orden de servicio de la entidad</span>
          {botonOrdenServicio}
        </span>
      )}
    </div>
  )

  return (
    <div className="z-10 -mx-4 -mt-3 bg-superficie lg:sticky lg:-top-4 lg:-mx-6 lg:-mt-4">
      <section aria-label="Encabezado del proceso" className="flex flex-wrap items-center justify-between gap-x-6 gap-y-1.5 px-4 py-1 lg:px-6">
        {/* Celular: placa y estado en la primera línea, el vehículo debajo y entidad, OT y tiempo en la tercera. */}
        <div className="flex w-full flex-col gap-1 sm:hidden">
          <div className="flex items-baseline justify-between gap-3">
            <div className="flex min-w-0 items-baseline gap-2">
              <span className="text-base font-semibold tabular-nums">{fila.placa}</span>
              <span className="truncate text-texto-sec">{fila.sigla ? `Sigla ${fila.sigla}` : 'Sin sigla'}</span>
            </div>
            <div className="flex shrink-0 items-center gap-2">
              {supervisor && (
                <span className="inline-flex items-center gap-1 text-sm font-medium text-marca">
                  <Eye size={16} aria-hidden="true" />
                  Solo consulta
                </span>
              )}
              {fila.alertas.length > 0 && <IconosAlerta alertas={fila.alertas} />}
              <span className="font-semibold">{nombreEstado(proceso.estado)}</span>
            </div>
          </div>
          {fila.notaEstado && <span className="text-right text-sm text-texto-sec">{fila.notaEstado}</span>}
          <span className="text-texto-sec">{[`${vehiculo?.marca ?? ''} ${vehiculo?.linea ?? ''}`.trim(), vehiculo?.modelo, vehiculo?.color].filter(Boolean).join(', ')}</span>
          <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-0.5">
            <div className="flex flex-wrap gap-x-4">
              <span>
                <span className="text-texto-sec">Entidad </span>
                {entidad?.nombreCorto}
              </span>
              <span>
                <span className="text-texto-sec">OT </span>
                {proceso.ot ? proceso.ot.numero : <span className="text-texto-sec">sin crear</span>}
              </span>
            </div>
            {conTiempo &&
              (vencido ? (
                <Indicador texto={fila.alertaTiempo!} className="min-h-0! min-w-0! text-sm text-alerta-texto">
                  <span className="tabular-nums">{textoTiempo}</span>
                </Indicador>
              ) : (
                <span className="text-sm text-texto-sec tabular-nums">{textoTiempo}</span>
              ))}
          </div>
        </div>
        <div className="hidden min-w-0 flex-wrap gap-x-8 gap-y-2 sm:flex">
          <Dato etiqueta="Placa" fuerte>
            {fila.placa}
          </Dato>
          <Dato etiqueta="Sigla">{fila.sigla || <span className="text-texto-sec">Sin sigla</span>}</Dato>
          <Dato etiqueta="Vehículo">{[`${vehiculo?.marca ?? ''} ${vehiculo?.linea ?? ''}`.trim(), vehiculo?.modelo, vehiculo?.color].filter(Boolean).join(', ')}</Dato>
          <Dato etiqueta="Entidad">{entidad?.nombreCorto}</Dato>
          <Dato etiqueta="OT">{proceso.ot ? proceso.ot.numero : <span className="text-texto-sec">Sin crear</span>}</Dato>
        </div>
        <div className="flex w-full flex-wrap items-center gap-x-4 gap-y-2 sm:ml-auto sm:w-auto">
          {supervisor && (
            <span className="hidden items-center gap-1.5 text-sm font-medium text-marca sm:inline-flex">
              <Eye size={16} aria-hidden="true" />
              Solo consulta
            </span>
          )}
          {fila.alertas.length > 0 && (
            <span className="hidden sm:inline-flex">
              <IconosAlerta alertas={fila.alertas} />
            </span>
          )}
          <div className="hidden flex-col sm:flex lg:text-right">
            <span className="font-semibold">{nombreEstado(proceso.estado)}</span>
            {fila.notaEstado && <span className="text-sm text-texto-sec">{fila.notaEstado}</span>}
            {conTiempo &&
              (vencido ? (
                <Indicador texto={fila.alertaTiempo!} className="min-h-0! min-w-0! justify-end text-sm text-alerta-texto">
                  <span className="whitespace-nowrap tabular-nums">{textoTiempo}</span>
                </Indicador>
              ) : (
                <span className="text-sm whitespace-nowrap text-texto-sec tabular-nums">{textoTiempo}</span>
              ))}
          </div>
          {!modoRuta && (principal || secundarias.length > 0) && botones}
        </div>
      </section>
      {(!modoRuta && pendientes) || null}
      {fila.notaEstado && <p className="border-t border-linea px-4 py-2 font-medium lg:px-6">Falta que la coordinación pase las actividades al taller</p>}
      {children && <div className="border-b border-linea px-4 lg:px-6">{children}</div>}
    </div>
  )
}
