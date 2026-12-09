import { useState, type FocusEvent, type ReactNode } from 'react'
import { ChevronDown, ChevronRight, ChevronUp, ShoppingCart } from 'lucide-react'
import { Button } from 'react-aria-components'
import { AvisoEtiqueta } from '../../componentes/AvisosEnLinea'
import { BarraSaldo } from '../../componentes/BarraSaldo'
import { Boton } from '../../componentes/Boton'
import { CajaAlAlto } from '../../componentes/CajaAlAlto'
import { Seleccion } from '../../componentes/Seleccion'
import { cambiarCorte, cambiarTipoMantenimiento, elegirContratoDeOrden, elegirDependenciaDeOrden } from '../../datos/acciones'
import { useAlmacen } from '../../datos/almacen'
import { lineasSinEnviar, totalesDe } from '../../datos/procesos'
import type { Capas } from '../../datos/saldos'
import type { Contrato, Datos, Dependencia, LineaOrden, Proceso } from '../../datos/tipos'
import { moneda, monedaAbreviada } from '../../utiles/formato'
import { TablaTrabajos, type ModoOrden } from './TablaTrabajos'
import { moverEnHoja } from './tecladoHoja'

// La lista desplegable de un dato de la orden ocupa toda su celda, sin caja propia.
const CAMPO = 'h-full! rounded-none! border-0! bg-transparent! px-3! font-medium [&>svg]:size-3.5'

// La celda que recibe el foco queda a la vista: ni bajo el encabezado de columnas ni, cuando se desplaza la página, bajo el cierre.
function verCelda(evento: FocusEvent<HTMLElement>) {
  const destino = evento.target as HTMLElement
  const cierre = evento.currentTarget.querySelector<HTMLElement>('[data-cierre]')
  if (!cierre || cierre.contains(destino) || !destino.closest('[data-fila]')) return
  destino.style.scrollMarginTop = '2rem'
  destino.style.scrollMarginBottom = getComputedStyle(cierre).position === 'sticky' ? `${cierre.offsetHeight}px` : '0px'
  destino.scrollIntoView({ block: 'nearest' })
}

interface PropiedadesHoja {
  datos: Datos
  proceso: Proceso
  modo: ModoOrden
  // Quien puede cambiar el tipo de mantenimiento y el corte aunque la orden esté en solo lectura.
  coordina: boolean
  lineas: LineaOrden[]
  contrato?: Contrato
  dependencia?: Dependencia
  // La orden aún no existe: contrato (si hay varios) y dependencia se eligen en su celda, sin motivo.
  borrador?: { contratos: { id: string; nombre: string }[]; dependencias: { id: string; nombre: string }[] }
  mecanicos: { id: string; nombre: string }[]
  porDefecto: string
  sugerido?: string
  capas: Capas
  alertaSaldo: boolean
  supera: { contrato: boolean; dependencia: boolean }
  solicitables: number
  agregar: ReactNode
  alSolicitar: () => void
  alAbrirSaldos?: () => void
  alCambiarPorDefecto: (id: string) => void
  alCambiarMecanico: (linea: LineaOrden, nuevoId?: string) => void
  alAjustar: (linea: LineaOrden, cantidad?: string) => void
  alAjustarValor: (linea: LineaOrden) => void
  alRetirar: (linea: LineaOrden) => void
  alModificar: (linea: LineaOrden) => void
  alCambiarDependencia: () => void
  // Lo que sigue a la hoja: trabajos y repuestos retirados, salida sin reparación y registro de la respuesta de la entidad.
  despues?: ReactNode
}

// Un dato de la orden: el rótulo en azul suave y, debajo, su celda.
function Campo({ etiqueta, editable, children }: { etiqueta: string; editable: boolean; children: ReactNode }) {
  return (
    <div data-campo className="flex min-w-0 flex-col border-r border-b border-institucional last:col-span-2 @[50rem]:last:col-span-1">
      <span data-rotulo className="flex h-6 items-center border-b border-institucional bg-marca-suave px-3 text-sm font-medium">
        {etiqueta}
      </span>
      <div data-celda={editable ? true : undefined} className={`flex h-8 min-w-0 items-center ${editable ? 'celda-excel' : 'px-3 font-medium'}`}>
        {children}
      </div>
    </div>
  )
}

// La orden de trabajo con el formato de cotización del taller: datos de la orden en celdas, saldo, banda con el título y la solicitud de
// compra, trabajos y repuestos, y el cierre fijo abajo (30/11/2026): el campo para agregar y los totales siempre a la vista. En escritorio
// la hoja cabe en la pantalla y solo se desplazan las líneas de la tabla.
export function HojaTrabajo(p: PropiedadesHoja) {
  const ejecutar = useAlmacen((estado) => estado.ejecutar)
  // Celular: el cierre muestra el total. Lo demás se abre con "Ver totales".
  const [verTotales, setVerTotales] = useState(false)
  const ot = p.proceso.ot!
  const editable = p.modo !== 'solo_lectura'
  const nombreMecanico = (id: string) => p.mecanicos.find((m) => m.id === id)?.nombre ?? id
  const vigentes = p.lineas.filter((l) => l.respuesta !== 'rechazado')
  const totales = totalesDe(vigentes, true)
  const supera = p.supera.contrato || p.supera.dependencia
  // Cuando hay algo sin enviar, o pendiente después de una respuesta, los totales dicen qué recibió la entidad.
  const sinEnviar = lineasSinEnviar(p.proceso)
  const enviadasPendientes = p.proceso.envios.length > 0 ? p.lineas.filter((l) => l.respuesta === 'pendiente' && !sinEnviar.some((s) => s.id === l.id)) : []
  const respondida = ot.respuestas.length > 0
  const desglose =
    sinEnviar.length === 0 && !(respondida && enviadasPendientes.length > 0)
      ? []
      : [
          respondida
            ? { rotulo: 'Autorizado', lineas: p.lineas.filter((l) => l.respuesta === 'aprobado'), alerta: false }
            : { rotulo: 'Enviado a la entidad', lineas: enviadasPendientes, alerta: false },
          ...(respondida && enviadasPendientes.length > 0 ? [{ rotulo: 'Pendiente de respuesta', lineas: enviadasPendientes, alerta: false }] : []),
          ...(sinEnviar.length > 0 ? [{ rotulo: 'Sin enviar', lineas: sinEnviar, alerta: true }] : []),
        ]
  const cifras = [
    ...desglose.map((parte) => ({ rotulo: parte.rotulo, valor: totalesDe(parte.lineas, true).total, alerta: parte.alerta })),
    { rotulo: 'Subtotal sin IVA', valor: totales.subtotal, alerta: false },
    { rotulo: 'IVA', valor: totales.iva, alerta: false },
  ]
  const cortes = p.datos.cortes.filter((c) => c.contratoId === ot.contratoId && c.estado === 'abierto').map((c) => c.numero)
  const corteEditable = p.coordina && (!ot.corte || ot.estadoCorte === 'abierto') && (cortes.length > 0 || Boolean(ot.corte))
  const opcionesCorte = [{ id: '0', nombre: 'Pendiente de corte' }, ...[...new Set([...(ot.corte ? [ot.corte] : []), ...cortes])].sort((a, b) => a - b).map((n) => ({ id: String(n), nombre: `Corte ${n}` }))]
  const textoCorte = ot.corte ? `Corte ${ot.corte}${ot.situacionCobro === 'prefacturada' ? ', prefacturada' : ot.situacionCobro === 'en_corte' ? ', en corte' : ''}` : 'Pendiente de corte'
  const colorSaldo = p.capas.quedan < 0 ? 'rounded-lg bg-error-fondo px-2 font-semibold text-error' : p.alertaSaldo ? 'rounded-lg bg-alerta-fondo px-2 font-semibold text-alerta-texto' : ''

  const saldo = (
    <>
      <span className="text-sm font-medium whitespace-nowrap text-texto-sec">Saldo proyectado</span>
      <div className="min-w-0 flex-1">
        <BarraSaldo capas={p.capas} alto="h-1.5" />
      </div>
      <span title={p.alertaSaldo ? 'En alerta' : undefined} className={`text-sm whitespace-nowrap tabular-nums ${colorSaldo}`}>
        {`Quedan ${monedaAbreviada(p.capas.quedan)}`}
        {p.alertaSaldo && <span className="sr-only">, en alerta</span>}
      </span>
    </>
  )

  const filaSaldo = (
    <div className="flex min-h-9 items-center gap-3">
      {p.alAbrirSaldos ? (
        <Button
          onPress={p.alAbrirSaldos}
          aria-label={`Saldo proyectado del contrato: quedan ${monedaAbreviada(p.capas.quedan)}. Abrir el semáforo`}
          className="flex min-h-9 min-w-0 flex-1 cursor-pointer items-center gap-3 rounded-lg text-left"
        >
          {saldo}
          <ChevronRight size={16} className="shrink-0 text-texto-sec" aria-hidden="true" />
        </Button>
      ) : (
        <div className="flex min-w-0 flex-1 items-center gap-3">{saldo}</div>
      )}
      {supera && editable && !p.borrador && (
        <Boton variante="secundario" onPress={p.alCambiarDependencia} className="min-h-7! shrink-0">
          Cambiar dependencia
        </Boton>
      )}
    </div>
  )

  return (
    // Escritorio: la hoja cabe en la pantalla y se desplaza la tabla. Celular y tableta: se desplaza la página y el cierre queda pegado abajo.
    <CajaAlAlto minimo="lg:min-h-[28rem]">
    {/* "overflow-clip" recorta las esquinas sin crear una caja con desplazamiento propio, que impediría pegar el cierre. */}
    <section aria-label="Orden de trabajo" onKeyDownCapture={moverEnHoja} onFocusCapture={verCelda} className="flex min-h-0 min-w-0 flex-col overflow-clip rounded-xl border border-linea bg-superficie">
      <div className="@container shrink-0">
      <div data-nav-fila className="-mr-px grid grid-cols-2 @[34rem]:grid-cols-3 @[50rem]:grid-cols-[1fr_1.4fr_1.1fr_1.15fr_.9fr]">
        <Campo etiqueta="Mantenimiento" editable={p.coordina}>
          {p.coordina ? (
            <Seleccion
              etiqueta="Mantenimiento"
              etiquetaVisible={false}
              opciones={[
                { id: 'preventivo', nombre: 'Preventivo' },
                { id: 'correctivo', nombre: 'Correctivo' },
              ]}
              valor={ot.tipoMantenimiento ?? null}
              alCambiar={(tipo) => ejecutar((d, ctx) => cambiarTipoMantenimiento(d, ctx, p.proceso.id, tipo as 'preventivo' | 'correctivo'))}
              className="h-full w-full"
              claseBoton={CAMPO}
            />
          ) : (
            <span className="truncate">{ot.tipoMantenimiento === 'preventivo' ? 'Preventivo' : ot.tipoMantenimiento === 'correctivo' ? 'Correctivo' : 'Sin elegir'}</span>
          )}
        </Campo>
        <Campo etiqueta="Contrato" editable={Boolean(p.borrador && p.borrador.contratos.length > 1)}>
          {p.borrador && p.borrador.contratos.length > 1 ? (
            <Seleccion
              etiqueta="Contrato"
              etiquetaVisible={false}
              opciones={p.borrador.contratos}
              valor={ot.contratoId || null}
              alCambiar={(id) => ejecutar((d) => elegirContratoDeOrden(d, p.proceso.id, id))}
              className="h-full w-full"
              claseBoton={CAMPO}
            />
          ) : (
            <span className="line-clamp-2 leading-4 break-words">{p.contrato?.numero}</span>
          )}
        </Campo>
        <Campo etiqueta="Dependencia" editable={editable}>
          {p.borrador ? (
            <Seleccion
              etiqueta="Dependencia"
              etiquetaVisible={false}
              opciones={ot.contratoId ? p.borrador.dependencias : []}
              valor={ot.dependenciaId || null}
              alCambiar={(id) => ejecutar((d) => elegirDependenciaDeOrden(d, p.proceso.id, id))}
              className="h-full w-full"
              claseBoton={CAMPO}
            />
          ) : editable ? (
            <Button
              aria-label={`Dependencia, ${p.dependencia?.nombre ?? ''}. Cambiar dependencia`}
              onPress={p.alCambiarDependencia}
              className="flex h-full w-full items-center justify-between gap-2 px-3 text-left font-medium"
            >
              <span className="truncate">{p.dependencia?.nombre}</span>
              <ChevronDown size={16} className="shrink-0 text-texto-sec" aria-hidden="true" />
            </Button>
          ) : (
            <span className="truncate">{p.dependencia?.nombre}</span>
          )}
        </Campo>
        <Campo etiqueta="Mecánico por defecto" editable={editable}>
          {editable ? (
            <Seleccion
              etiqueta="Mecánico por defecto"
              etiquetaVisible={false}
              opciones={p.mecanicos.map((m) => ({ id: m.id, nombre: m.id === p.sugerido ? `${m.nombre}, sugerido` : m.nombre }))}
              valor={p.porDefecto}
              alCambiar={p.alCambiarPorDefecto}
              className="h-full w-full"
              claseBoton={CAMPO}
            />
          ) : (
            <span className="truncate">{nombreMecanico(p.porDefecto)}</span>
          )}
        </Campo>
        <Campo etiqueta="Corte" editable={corteEditable}>
          {corteEditable ? (
            <Seleccion
              etiqueta="Corte"
              etiquetaVisible={false}
              opciones={opcionesCorte}
              valor={ot.corte ? String(ot.corte) : '0'}
              alCambiar={(numero) => ejecutar((d, ctx) => cambiarCorte(d, ctx, p.proceso.id, Number(numero) || undefined))}
              className="h-full w-full"
              claseBoton={CAMPO}
            />
          ) : (
            <span className="truncate">{textoCorte}</span>
          )}
        </Campo>
      </div>
      </div>

      {/* El saldo va justo debajo de los datos de la orden (30/11/2026). */}
      {!ot.contratoId ? null : supera ? (
        <div className="shrink-0 border-b border-institucional px-3 py-2">
          <AvisoEtiqueta
            alerta
            aviso={`La orden supera el saldo disponible de ${p.supera.contrato ? `el contrato ${p.contrato?.numero}` : `la dependencia ${p.dependencia?.nombre}`}`}
          >
            {filaSaldo}
          </AvisoEtiqueta>
        </div>
      ) : (
        <div className="shrink-0 border-b border-institucional px-3">{filaSaldo}</div>
      )}

      <div className="@container shrink-0 border-b border-institucional bg-marca text-white">
        <div className="flex flex-col items-center gap-1.5 p-1.5 @[36rem]:min-h-8 @[36rem]:flex-row @[36rem]:justify-between @[36rem]:py-[3px] @[36rem]:pr-1.5 @[36rem]:pl-3 @[50rem]:grid @[50rem]:grid-cols-[1fr_auto_1fr] @[50rem]:pl-1.5">
          <span className="hidden @[50rem]:block" aria-hidden="true" />
          <h2 className="text-center text-lg font-semibold">Cotización para autorización</h2>
          {p.solicitables > 0 && (
            <Boton
              variante="secundario"
              onPress={p.alSolicitar}
              className="min-h-9! w-full gap-1.5! rounded-lg! border-0! text-sm font-semibold text-marca! hover:bg-marca-suave! data-[focus-visible]:outline-white whitespace-nowrap @[36rem]:min-h-6! @[36rem]:w-auto @[36rem]:px-2.5! @[50rem]:justify-self-end"
            >
              <ShoppingCart size={16} aria-hidden="true" />
              {`Solicitar compra (${p.solicitables})`}
            </Boton>
          )}
        </div>
      </div>

      <TablaTrabajos
        datos={p.datos}
        proceso={p.proceso}
        lineas={p.lineas}
        modo={p.modo}
        mecanicos={p.mecanicos}
        alCambiarMecanico={p.alCambiarMecanico}
        alAjustar={p.alAjustar}
        alAjustarValor={p.alAjustarValor}
        alRetirar={p.alRetirar}
        alModificar={p.alModificar}
        despues={p.despues}
      />

      {/* Cierre de la hoja. */}
      <div data-cierre className="@container sticky bottom-0 z-[5] -mt-px shrink-0 border-t border-institucional bg-superficie lg:static">
        {editable && p.agregar}

        {/* Caja ancha: un renglón con una celda por cifra y el total al final, todas iguales salvo que un rótulo largo pida más.
            En caja intermedia pasan a dos renglones sin dejar huecos. */}
        <dl className="hidden flex-wrap @[42rem]:flex @[46rem]:grid" style={{ gridTemplateColumns: `repeat(${cifras.length}, minmax(max-content, 1fr)) minmax(max-content, 1.5fr)` }}>
          {cifras.map((cifra) => (
            <div key={cifra.rotulo} className="flex min-w-0 flex-[1_1_9.5rem] flex-col border-r border-b border-institucional">
              <dt className={`flex h-6 items-center justify-end border-b border-institucional bg-marca-suave px-2 text-sm font-medium whitespace-nowrap @[56rem]:px-3 ${cifra.alerta ? 'text-alerta-texto' : ''}`}>{cifra.rotulo}</dt>
              <dd className={`flex h-8 items-center justify-end px-2 whitespace-nowrap tabular-nums @[56rem]:px-3 ${cifra.alerta ? 'text-alerta-texto' : ''}`}>{moneda(cifra.valor)}</dd>
            </div>
          ))}
          <div className="flex flex-[1.5_1_12rem] flex-col items-end justify-center border-b border-institucional bg-marca px-3 py-1 whitespace-nowrap text-white">
            <dt className="text-sm font-semibold">Total con IVA</dt>
            <dd className="text-xl font-semibold tabular-nums">{moneda(totales.total)}</dd>
          </div>
        </dl>

        <div className="@[42rem]:hidden">
          {verTotales && (
            <dl>
              {cifras.map((cifra) => (
                <div key={cifra.rotulo} className={`flex h-7 items-center justify-between gap-3 border-b border-institucional px-3 ${cifra.alerta ? 'text-alerta-texto' : ''}`}>
                  <dt className="font-medium">{cifra.rotulo}</dt>
                  <dd className="tabular-nums">{moneda(cifra.valor)}</dd>
                </div>
              ))}
            </dl>
          )}
          <div className="flex items-center justify-between gap-3 border-b border-institucional bg-marca px-3 py-1 text-white">
            <Button aria-expanded={verTotales} onPress={() => setVerTotales(!verTotales)} className="flex min-h-11 cursor-pointer items-center gap-1.5 rounded-lg bg-superficie px-3 text-sm font-semibold text-marca data-[focus-visible]:outline-white">
              {verTotales ? 'Ocultar totales' : 'Ver totales'}
              {verTotales ? <ChevronDown size={16} aria-hidden="true" /> : <ChevronUp size={16} aria-hidden="true" />}
            </Button>
            <dl className="text-right">
              <dt className="text-sm font-semibold">Total con IVA</dt>
              <dd className="text-lg font-semibold tabular-nums">{moneda(totales.total)}</dd>
            </dl>
          </div>
        </div>
      </div>
    </section>
    </CajaAlAlto>
  )
}
