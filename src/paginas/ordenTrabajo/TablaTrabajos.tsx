import { useEffect, useState, type ReactNode } from 'react'
import { ChevronDown, MoreHorizontal, Pencil } from 'lucide-react'
import { Button, Menu, MenuItem, MenuTrigger, Popover } from 'react-aria-components'
import { AreaTexto } from '../../componentes/AreaTexto'
import { Boton } from '../../componentes/Boton'
import { mostrarAviso } from '../../componentes/Avisos'
import { Ventana } from '../../componentes/Ventana'
import { ajustarLinea, modoEdicionLinea, reemplazarItemLinea } from '../../datos/acciones'
import { useAlmacen } from '../../datos/almacen'
import type { Datos, LineaOrden, Proceso } from '../../datos/tipos'
import { enviadaSinRespuesta, lineasSinEnviar } from '../../datos/procesos'
import { moneda } from '../../utiles/formato'
import { textoEstadoLinea } from '../expediente/PestanaOrden'
import { TEXTO_COMPRA } from '../expediente/VentanasGestion'
import { BuscadorItems } from './BuscadorItems'
import { CAJA_FLOTANTE, OPCION_DE_MENU } from '../../componentes/estilos'

export type ModoOrden = 'libre' | 'con_motivo' | 'solo_lectura'

// Columnas de la hoja: número en la oferta, trabajo o repuesto, cantidad, valor de repuestos, mano de obra, total con IVA, mecánico y acciones.
// Celular (caja angosta): cada línea es un bloque de tres renglones, con la descripción y el menú arriba, las cantidades y valores con su rótulo en medio y el mecánico abajo.
// Caja ancha: el formato de cotización del taller (27/11/2026, tablero "Diseño final"): líneas oscuras en todas las celdas, encabezado en azul
// suave y ocho columnas. Los totales van en el cierre fijo de la hoja (HojaTrabajo).
const COLUMNAS = 'grid grid-cols-[3.25rem_repeat(3,minmax(0,1fr))] items-center gap-x-2 gap-y-1.5 px-4 @[42rem]:grid-cols-[40px_minmax(136px,1fr)_52px_94px_94px_98px_122px_32px] @[52rem]:grid-cols-[48px_minmax(200px,1fr)_64px_104px_112px_118px_150px_36px] @[42rem]:items-stretch @[42rem]:gap-0 @[42rem]:px-0'
const SOLO_ANGOSTO = 'mb-0.5 block text-sm whitespace-nowrap text-texto-sec @[42rem]:hidden'
const RESTABLECER = '@[42rem]:col-span-1 @[42rem]:col-start-auto @[42rem]:row-start-auto'
const ENCABEZADO = 'flex items-center border-r border-institucional px-1.5 whitespace-nowrap @[52rem]:px-3'
// Cada celda de la fila, en caja ancha: contenido centrado en vertical, relleno a los lados y borde a la derecha.
const CAJA = '@[42rem]:flex @[42rem]:min-w-0 @[42rem]:items-center @[42rem]:border-r @[42rem]:border-institucional'
// El relleno va aparte: en las celdas que se editan lo pone el propio control, que ocupa toda la celda.
const RELLENO = '@[42rem]:px-1.5 @[52rem]:px-3'
// Celda que se edita con un clic, como en una hoja de cálculo. En caja angosta, fondo suave y borde; en la cuadrícula ocupa toda la celda,
// sin caja. La celda activa la marca "celda-excel".
const CELDA = 'h-6 rounded-sm border bg-superficie-suave px-1.5 outline-none'
const CELDA_CUADRICULA = '@[42rem]:h-full @[42rem]:min-h-9 @[42rem]:rounded-none @[42rem]:border-0 @[42rem]:bg-transparent @[42rem]:px-1.5 @[52rem]:px-3'

interface PropiedadesTabla {
  datos: Datos
  proceso: Proceso
  lineas: LineaOrden[]
  modo: ModoOrden
  mecanicos: { id: string; nombre: string }[]
  alCambiarMecanico: (linea: LineaOrden) => void
  // Después de la autorización la cantidad se ajusta con motivo: se pide en una ventana con la cantidad ya escrita.
  alAjustar: (linea: LineaOrden, cantidad?: string) => void
  // Valor unitario de una línea aprobada: solo si el contrato lo permite o la línea es no contemplada; si no, se avisa.
  alAjustarValor: (linea: LineaOrden) => void
  alRetirar: (linea: LineaOrden) => void
  // Un no contemplado sin respuesta se modifica completo.
  alModificar: (linea: LineaOrden) => void
  // Lo que sigue a la tabla y se desplaza con ella.
  despues?: ReactNode
}

function Valor({ valor, fuerte = false }: { valor?: number; fuerte?: boolean }) {
  return (
    <span className={`text-right whitespace-nowrap tabular-nums ${fuerte ? 'font-semibold' : 'text-texto-sec'}`}>
      {valor ? (
        moneda(valor)
      ) : (
        <>
          <span aria-hidden="true">-</span>
          <span className="sr-only">Sin valor</span>
        </>
      )}
    </span>
  )
}

function leerNumero(texto: string): number {
  return Number(texto.replace(',', '.'))
}

// La cantidad se escribe en la propia celda. En "Diagnosticado" se guarda al salir de ella; después de la autorización se pide el motivo.
function CeldaCantidad({ proceso, linea, conMotivo, alPedirMotivo }: { proceso: Proceso; linea: LineaOrden; conMotivo: boolean; alPedirMotivo: (cantidad: string) => void }) {
  const ejecutar = useAlmacen((estado) => estado.ejecutar)
  const [texto, setTexto] = useState(String(linea.cantidad))
  const [invalida, setInvalida] = useState(false)
  useEffect(() => {
    setTexto(String(linea.cantidad))
    setInvalida(false)
  }, [linea.cantidad])

  const guardar = () => {
    const n = leerNumero(texto)
    if (!Number.isFinite(n) || n <= 0) {
      setInvalida(true)
      return
    }
    setInvalida(false)
    if (n === linea.cantidad) return
    if (conMotivo && n > linea.cantidad) {
      // Un aprobado solo se reduce: un aumento se registra como ítem nuevo.
      setInvalida(true)
      mostrarAviso('error', 'Solo puede reducirlo. Para aumentar, agregue otro trabajo o repuesto')
      setTexto(String(linea.cantidad))
      return
    }
    if (conMotivo) {
      alPedirMotivo(String(n))
      setTexto(String(linea.cantidad))
    } else {
      ejecutar((d, ctx) => ajustarLinea(d, ctx, proceso.id, linea.id, { cantidad: n, observacion: linea.observacion }))
    }
  }

  return (
    <input
      data-cantidad={linea.id}
      aria-label={`Cantidad de ${linea.descripcion}`}
      aria-invalid={invalida || undefined}
      inputMode="decimal"
      value={texto}
      maxLength={6}
      onChange={(evento) => setTexto(evento.target.value.replace(/[^\d,.]/g, ''))}
      onBlur={guardar}
      onFocus={(evento) => evento.target.select()}
      onKeyDown={(evento) => {
        if (evento.key === 'Escape') {
          setTexto(String(linea.cantidad))
          setInvalida(false)
          evento.currentTarget.blur()
        }
      }}
      className={`${CELDA} ${CELDA_CUADRICULA} w-full text-right tabular-nums ${invalida ? 'border-error bg-error-fondo @[42rem]:ring-2 @[42rem]:ring-inset @[42rem]:ring-error' : 'border-linea'}`}
    />
  )
}

// Descripción de la línea y, solo cuando hay algo que decir, un renglón con el estado, la compra y la observación.
function CeldaDescripcion({ datos, proceso, linea, editable, alModificar }: { datos: Datos; proceso: Proceso; linea: LineaOrden; editable: boolean; alModificar?: () => void }) {
  const ejecutar = useAlmacen((estado) => estado.ejecutar)
  const noContemplado = linea.origen === 'no_contemplado'
  const sinEnviar = lineasSinEnviar(proceso).some((l) => l.id === linea.id)
  // En el primer envío, lo enviado no se repite en cada línea: lo dice el estado del proceso. Antes de enviar no hay nada que decir.
  const mostrarEstado = noContemplado || sinEnviar || linea.respuesta !== 'pendiente' || linea.agregadaDespuesDeAutorizar || (proceso.ot?.respuestas.length ?? 0) > 0
  const estado = sinEnviar ? 'Sin enviar' : textoEstadoLinea(linea)
  const color = linea.respuesta === 'rechazado' ? 'font-semibold text-error' : linea.respuesta === 'aprobado' ? 'font-semibold text-exito' : sinEnviar || noContemplado ? 'font-medium text-alerta-texto' : 'text-texto-sec'
  // Con renglón de estado, el nombre y el estado van juntos para que la línea no crezca de más.
  const conRenglon = Boolean(mostrarEstado || linea.compra || linea.observacion)
  return (
    <span className="flex min-w-0 flex-1 flex-col justify-center py-0.5 @[42rem]:py-0">
      {editable ? (
        <span className="flex items-center gap-2">
          <BuscadorItems
            enCelda
            conRenglon={conRenglon}
            datos={datos}
            proceso={proceso}
            etiqueta={`Trabajo o repuesto ${linea.descripcion}`}
            texto={linea.descripcion}
            itemActual={linea.itemId}
            claseCampo={`${CELDA} ${CELDA_CUADRICULA} w-full border-linea`}
            alElegir={(item) => ejecutar((d, ctx) => reemplazarItemLinea(d, ctx, proceso.id, linea.id, item))}
          />
          {linea.codigo && <span className="text-sm text-texto-sec tabular-nums @[42rem]:hidden">{linea.codigo}</span>}
        </span>
      ) : (
        <span className={`break-words @[42rem]:px-1.5 @[52rem]:px-3 ${conRenglon ? '@[42rem]:pt-1' : '@[42rem]:py-2'}`}>
          {linea.descripcion}
          {linea.codigo && <span className="ml-2 text-sm text-texto-sec tabular-nums @[42rem]:hidden">{linea.codigo}</span>}
        </span>
      )}
      {conRenglon && (
        <span className="flex flex-wrap items-center gap-x-3 text-sm text-texto-sec @[42rem]:px-1.5 @[42rem]:pb-1 @[52rem]:px-3">
          {mostrarEstado && <span className={color}>{noContemplado ? `No contemplado en la oferta, ${estado.toLowerCase()}` : estado}</span>}
          {linea.compra && <span>{`Compra: ${TEXTO_COMPRA[linea.compra]}`}</span>}
          {linea.observacion && <span>{linea.observacion}</span>}
          {alModificar && (
            <Button aria-label={`Modificar ${linea.descripcion}`} onPress={alModificar} className="inline-flex min-h-11 cursor-pointer items-center gap-1 rounded-lg border border-borde bg-superficie px-2 font-medium text-marca hover:bg-marca-suave sm:min-h-6">
              <Pencil size={16} aria-hidden="true" />
              Modificar
            </Button>
          )}
        </span>
      )}
    </span>
  )
}

function VentanaObservacion({ proceso, linea, alCerrar }: { proceso: Proceso; linea: LineaOrden; alCerrar: () => void }) {
  const ejecutar = useAlmacen((estado) => estado.ejecutar)
  const [texto, setTexto] = useState(linea.observacion ?? '')
  return (
    <Ventana
      abierta
      alCerrar={alCerrar}
      titulo={`Observación de ${linea.descripcion.toLowerCase()}`}
      acciones={
        <>
          <Boton variante="secundario" onPress={alCerrar}>
            Cancelar
          </Boton>
          <Boton
            onPress={() => {
              ejecutar((d, ctx) => ajustarLinea(d, ctx, proceso.id, linea.id, { cantidad: linea.cantidad, observacion: texto.trim() || undefined }))
              alCerrar()
            }}
          >
            Guardar
          </Boton>
        </>
      }
    >
      <AreaTexto etiqueta="Observación" opcional valor={texto} alCambiar={setTexto} maximo={150} />
    </Ventana>
  )
}

function MenuDeLinea({ linea, modo, fija, alCambiarMecanico, alAjustar, alAjustarValor, alObservar, alRetirar }: { linea: LineaOrden; modo: ModoOrden; fija: boolean; alCambiarMecanico: () => void; alAjustar: () => void; alAjustarValor: () => void; alObservar: () => void; alRetirar: () => void }) {
  const item = OPCION_DE_MENU
  return (
    <MenuTrigger>
      <Button aria-label={`Acciones de ${linea.descripcion}`} className="flex size-6 cursor-pointer items-center justify-center rounded-lg text-texto-sec hover:bg-superficie-suave hover:text-texto">
        <MoreHorizontal size={16} aria-hidden="true" />
      </Button>
      <Popover placement="bottom end" className={`min-w-44 ${CAJA_FLOTANTE}`}>
        <Menu
          className="outline-none"
          onAction={(clave) => {
            if (clave === 'mecanico') alCambiarMecanico()
            else if (clave === 'ajustar') alAjustar()
            else if (clave === 'valor') alAjustarValor()
            else if (clave === 'observacion') alObservar()
            else alRetirar()
          }}
        >
          <MenuItem id="mecanico" className={item}>
            Cambiar mecánico
          </MenuItem>
          {modo === 'con_motivo' ? (
            <MenuItem id="ajustar" className={item}>
              Ajustar cantidad
            </MenuItem>
          ) : (
            <MenuItem id="observacion" className={item}>
              Editar observación
            </MenuItem>
          )}
          {modo === 'con_motivo' && linea.respuesta === 'aprobado' && (
            <MenuItem id="valor" className={item}>
              Ajustar valor
            </MenuItem>
          )}
          {!fija && (
            <MenuItem id="retirar" className={`${item} text-error`}>
              Retirar
            </MenuItem>
          )}
        </Menu>
      </Popover>
    </MenuTrigger>
  )
}

// Trabajos y repuestos de la orden: una fila por línea. El trabajo o repuesto (se cambia por otro ítem de la oferta) y la cantidad se editan en su celda; lo demás, desde el menú de la línea.
export function TablaTrabajos({ datos, proceso, lineas, modo, mecanicos,alCambiarMecanico, alAjustar, alAjustarValor, alRetirar, alModificar, despues }: PropiedadesTabla) {
  const [observando, setObservando] = useState<LineaOrden | null>(null)
  const nombreMecanico = (id: string) => mecanicos.find((m) => m.id === id)?.nombre ?? id
  return (
    // En escritorio esta caja es la que se desplaza, con el encabezado de columnas fijo arriba.
    <div data-desplazable className="@container min-h-0 overflow-x-auto overflow-y-hidden lg:overflow-y-auto">
      <div role="table" aria-label="Trabajos y repuestos" className="hoja-tabla @[52rem]:min-w-[832px]">
        <div role="row" className="hidden h-8 border-b border-institucional bg-marca-suave text-sm font-semibold lg:sticky lg:top-0 lg:z-[4] @[42rem]:grid @[42rem]:grid-cols-[40px_minmax(136px,1fr)_52px_94px_94px_98px_122px_32px] @[52rem]:grid-cols-[48px_minmax(200px,1fr)_64px_104px_112px_118px_150px_36px]">
          <span role="columnheader" aria-label="Número en la oferta" className={`${ENCABEZADO} justify-center`}>#</span>
          <span role="columnheader" data-encabezado="nombre" className={ENCABEZADO}>Trabajo o repuesto</span>
          <span role="columnheader" data-encabezado="cantidad" className={`${ENCABEZADO} justify-end`}>Cant.</span>
          <span role="columnheader" className={`${ENCABEZADO} justify-end`}>Repuestos</span>
          <span role="columnheader" className={`${ENCABEZADO} justify-end`}>Mano de obra</span>
          <span role="columnheader" className={`${ENCABEZADO} justify-end`}>Total con IVA</span>
          <span role="columnheader" data-encabezado="mecanico" className={ENCABEZADO}>Mecánico</span>
          <span role="columnheader" aria-label="Acciones" />
        </div>

        {lineas.length === 0 && modo === 'solo_lectura' && <p className="border-b border-institucional px-4 py-3 text-texto-sec">La orden de trabajo aún no tiene trabajos ni repuestos</p>}

        {lineas.map((l) => {
          // Una no contemplada rechazada se conserva con su soporte: no se edita ni se retira.
          const modoLinea = modo === 'solo_lectura' ? modo : modoEdicionLinea(proceso, l)
          const editable = modoLinea !== 'solo_lectura' && !(l.origen === 'no_contemplado' && l.respuesta === 'rechazado')
          // Lo que va en un enlace sin responder: mecánico y observación sí, lo que la entidad está viendo no.
          const fija = enviadaSinRespuesta(proceso, l)
          const nombreEditable = editable && !fija && modoLinea === 'libre' && l.origen === 'oferta'
          const subtotal = Math.round(l.cantidad * l.valorUnitario)
          const iva = Math.round((subtotal * l.iva) / 100)
          const esRepuesto = l.tipo === 'repuesto'
          return (
            // Lo no contemplado en la oferta va resaltado, como en el Excel del taller; el renglón bajo su nombre lo dice con texto.
            <div key={l.id} role="row" data-nav-fila data-fila className={`${COLUMNAS} min-h-[34px] border-b border-institucional py-2.5 @[42rem]:min-h-9 @[42rem]:py-0 ${l.origen === 'no_contemplado' ? 'bg-alerta-fondo' : ''}`}>
              <span role="cell" data-numero className="hidden items-center justify-center border-r border-institucional text-sm text-texto-sec tabular-nums @[42rem]:flex">
                {l.codigo}
              </span>
              <span
                role="cell"
                data-columna="nombre"
                data-celda={nombreEditable ? true : undefined}
                className={`col-span-3 row-start-1 min-w-0 ${RESTABLECER} ${CAJA} ${nombreEditable ? 'celda-excel' : ''}`}
              >
                <CeldaDescripcion
                  datos={datos}
                  proceso={proceso}
                  linea={l}
                  editable={nombreEditable}
                  alModificar={editable && !fija && modoLinea === 'libre' && l.origen === 'no_contemplado' && l.respuesta === 'pendiente' ? () => alModificar(l) : undefined}
                />
              </span>
              <span
                role="cell"
                data-columna="cantidad"
                data-celda={editable && !fija ? true : undefined}
                className={`row-start-2 @[42rem]:row-start-auto ${CAJA} ${editable && !fija ? 'celda-excel' : `${RELLENO} @[42rem]:justify-end`}`}
              >
                <span className={SOLO_ANGOSTO}>Cant.</span>
                {editable && !fija ? (
                  <CeldaCantidad proceso={proceso} linea={l} conMotivo={modoLinea === 'con_motivo'} alPedirMotivo={(cantidad) => alAjustar(l, cantidad)} />
                ) : (
                  <span className={`block text-right tabular-nums ${fija ? 'text-texto-sec' : ''}`}>{l.cantidad}</span>
                )}
              </span>
              <span role="cell" className={`row-start-2 flex flex-col items-end @[42rem]:row-start-auto ${CAJA} ${RELLENO} @[42rem]:flex-row @[42rem]:justify-end`}>
                <span className={SOLO_ANGOSTO}>Repuestos</span>
                <Valor valor={esRepuesto ? subtotal : undefined} />
              </span>
              <span role="cell" className={`row-start-2 flex flex-col items-end @[42rem]:row-start-auto ${CAJA} ${RELLENO} @[42rem]:flex-row @[42rem]:justify-end`}>
                <span className={SOLO_ANGOSTO}>Mano de obra</span>
                <Valor valor={esRepuesto ? undefined : subtotal} />
              </span>
              <span role="cell" className={`row-start-2 flex flex-col items-end @[42rem]:row-start-auto ${CAJA} ${RELLENO} @[42rem]:flex-row @[42rem]:justify-end`}>
                <span className={SOLO_ANGOSTO}>Total con IVA</span>
                <Valor valor={subtotal + iva} fuerte />
              </span>
              <span
                role="cell"
                data-columna="mecanico"
                data-celda={editable ? true : undefined}
                className={`col-span-4 row-start-3 flex min-w-0 items-center gap-1 ${RESTABLECER} ${CAJA} ${editable ? 'celda-excel' : RELLENO}`}
              >
                <span className="text-sm text-texto-sec @[42rem]:hidden">Mecánico</span>
                {editable ? (
                  <Button
                    aria-label={`Mecánico de ${l.descripcion}, ${nombreMecanico(l.mecanicoId)}. Cambiar mecánico`}
                    onPress={() => alCambiarMecanico(l)}
                    className="flex min-w-0 flex-1 items-center justify-between gap-1 text-left @[52rem]:gap-2 @[42rem]:h-full @[42rem]:min-h-9 @[42rem]:px-1.5 @[52rem]:px-3"
                  >
                    <span className="truncate">{nombreMecanico(l.mecanicoId)}</span>
                    <ChevronDown size={16} className="shrink-0 text-texto-sec" aria-hidden="true" />
                  </Button>
                ) : (
                  <span className="truncate">{nombreMecanico(l.mecanicoId)}</span>
                )}
              </span>
              <span role="cell" className={`col-start-4 row-start-1 flex justify-end ${RESTABLECER} @[42rem]:flex @[42rem]:items-center @[42rem]:justify-center`}>
                {editable && (
                  <MenuDeLinea
                    linea={l}
                    modo={modoLinea}
                    fija={fija}
                    alCambiarMecanico={() => alCambiarMecanico(l)}
                    alAjustar={() => alAjustar(l)}
                    alAjustarValor={() => alAjustarValor(l)}
                    alObservar={() => setObservando(l)}
                    alRetirar={() => alRetirar(l)}
                  />
                )}
              </span>
            </div>
          )
        })}
      </div>
      {despues}
      {observando && <VentanaObservacion proceso={proceso} linea={observando} alCerrar={() => setObservando(null)} />}
    </div>
  )
}
