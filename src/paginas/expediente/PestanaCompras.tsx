import { Fragment, useState, type ReactNode } from 'react'
import { Check, ChevronDown, ChevronRight, CirclePlus, Clock, ShoppingCart, TriangleAlert, Truck, X, type LucideIcon } from 'lucide-react'
import { Checkbox, Menu, MenuItem, MenuTrigger, Popover } from 'react-aria-components'
import { Link, useNavigate } from 'react-router'
import { mostrarAviso } from '../../componentes/Avisos'
import { Boton } from '../../componentes/Boton'
import { Campo } from '../../componentes/Campo'
import { FilaClicable } from '../../componentes/FilaClicable'
import { Ventana } from '../../componentes/Ventana'
import { useAlmacen } from '../../datos/almacen'
import {
  crearSolicitud,
  ESTADOS_PARA_ORDEN_DE_COMPRA,
  etiquetaOrden,
  filasDeCompra,
  lineasParaOrdenDeCompra,
  lineasPorGenerar,
  lineasSolicitables,
  numeroSolicitud,
  solicitudesDe,
  type EsperaCompra,
  type FilaCompra,
  type PasoCompra,
} from '../../datos/compras'
import { puede } from '../../datos/permisos'
import type { Datos, Proceso, Solicitud, Usuario } from '../../datos/tipos'
import { fecha, moneda } from '../../utiles/formato'
import { PanelSuministros } from './PanelSuministros'
import { CAJA_FLOTANTE } from '../../componentes/estilos'
import { OPCION_DE_MENU } from '../../componentes/estilos'
import type { AccionExtra } from './AccionesGestion'

const CasillaMarca = ({ marcada }: { marcada: boolean }) => (
  <span className="flex size-5 shrink-0 items-center justify-center rounded-lg border-2 border-borde group-data-[selected]:border-marca group-data-[selected]:bg-marca" data-marcada={marcada}>
    <svg viewBox="0 0 18 18" aria-hidden="true" className="hidden size-3.5 fill-none stroke-white stroke-[3] group-data-[selected]:block">
      <polyline points="3 9 7.5 13.5 15 4.5" />
    </svg>
  </span>
)

// COM-01 punto 3: la ventana de la solicitud muestra entidad, placa, los trabajos y repuestos con su cantidad y una observación opcional.
export function VentanaSolicitud({ datos, proceso, alCerrar }: { datos: Datos; proceso: Proceso; alCerrar: () => void }) {
  const ejecutar = useAlmacen((estado) => estado.ejecutar)
  const disponibles = lineasSolicitables(datos, proceso)
  // Ninguna viene marcada: que lo ejecute INTERNO no implica comprar (puede haber existencias o ser solo un trabajo).
  const [elegidas, setElegidas] = useState<string[]>([])
  const [observacion, setObservacion] = useState('')
  const entidad = datos.entidades.find((e) => e.id === proceso.entidadId)?.nombreCorto
  return (
    <Ventana
      abierta
      alCerrar={alCerrar}
      titulo="Solicitar compra"
      ancho="mediana"
      acciones={
        <>
          <Boton variante="secundario" onPress={alCerrar}>
            Cancelar
          </Boton>
          <Boton
            isDisabled={elegidas.length === 0}
            onPress={() => {
              ejecutar((d, ctx) => crearSolicitud(d, ctx, proceso.id, elegidas, observacion).datos)
              mostrarAviso('exito', 'Solicitud de compra creada')
              alCerrar()
            }}
          >
            Solicitar compra
          </Boton>
        </>
      }
    >
      <div className="flex flex-col gap-4">
        <p className="text-sm text-texto-sec">{`${entidad}, placa ${proceso.ingreso.vehiculo.placa}`}</p>
        {disponibles.length === 0 ? (
          <p className="text-texto-sec">No hay trabajos ni repuestos de INTERNO sin solicitud</p>
        ) : (
          <ul className="flex flex-col">
            {disponibles.map((l) => (
              <li key={l.id}>
                <Checkbox isSelected={elegidas.includes(l.id)} onChange={(m) => setElegidas((x) => (m ? [...x, l.id] : x.filter((i) => i !== l.id)))} className="group flex min-h-8 max-sm:min-h-9  cursor-pointer items-center gap-3">
                  <CasillaMarca marcada={elegidas.includes(l.id)} />
                  <span className="font-medium">{l.descripcion}</span>
                  <span className="text-sm text-texto-sec">{`${l.tipo === 'repuesto' ? 'Repuesto' : 'Trabajo'}, cantidad ${l.cantidad}`}</span>
                </Checkbox>
              </li>
            ))}
          </ul>
        )}
        <Campo nombre="observacion-solicitud" etiqueta="Observación" valor={observacion} alCambiar={setObservacion} maximo={250} descripcion="Opcional" />
      </div>
    </Ventana>
  )
}

// La solicitud lista para generar órdenes de compra, si el usuario las genera.
function solicitudPorGenerar(datos: Datos, usuario: Usuario, proceso: Proceso) {
  return puede(usuario, 'oc_gestionar') ? solicitudesDe(datos, proceso.id).find((s) => lineasPorGenerar(datos, s).length > 0) : undefined
}

const solicitablesDe = (datos: Datos, usuario: Usuario, proceso: Proceso) => (puede(usuario, 'compras_solicitud') ? lineasSolicitables(datos, proceso).length : 0)

// El cuadro de control se consulta con la solicitud "Cotizada"; desde él la coordinación la devuelve a cotizar.
const solicitudesConCuadro = (datos: Datos, usuario: Usuario, proceso: Proceso) =>
  puede(usuario, 'compras_solicitud') || puede(usuario, 'compras_cotizar') ? solicitudesDe(datos, proceso.id).filter((s) => s.estado === 'cotizada').sort((a, b) => b.numero - a.numero) : []

export const hayAccionesCompras = (datos: Datos, usuario: Usuario, proceso: Proceso) =>
  solicitablesDe(datos, usuario, proceso) > 0 || solicitudesConCuadro(datos, usuario, proceso).length > 0 || Boolean(solicitudPorGenerar(datos, usuario, proceso))

// Un solo botón para el cuadro de control. Con varias solicitudes cotizadas pregunta cuál.
function BotonCuadro({ solicitudes }: { solicitudes: Solicitud[] }) {
  const navegar = useNavigate()
  const abrir = (id: string) => navegar(`/solicitudes-de-compra/${id}/cuadro`)
  if (solicitudes.length === 1) {
    return (
      <Boton variante="secundario" onPress={() => abrir(solicitudes[0].id)} className="whitespace-nowrap">
        Ver cuadro de control
      </Boton>
    )
  }
  return (
    <MenuTrigger>
      <Boton variante="secundario" className="whitespace-nowrap">
        Ver cuadro de control
        <ChevronDown size={16} aria-hidden="true" />
      </Boton>
      <Popover placement="bottom end" className={`min-w-48 ${CAJA_FLOTANTE}`}>
        <Menu className="outline-none" onAction={(id) => abrir(String(id))}>
          {solicitudes.map((s) => (
            <MenuItem key={s.id} id={s.id} className={OPCION_DE_MENU}>
              {`Solicitud ${numeroSolicitud(s.numero)}`}
            </MenuItem>
          ))}
        </Menu>
      </Popover>
    </MenuTrigger>
  )
}

// Acciones de la vista Compras: van arriba, junto al título. Solo aparecen cuando se pueden usar (regla 17).
export function useAccionesCompras(datos: Datos, usuario: Usuario, proceso: Proceso): { acciones: AccionExtra[]; ventana: ReactNode } {
  const navegar = useNavigate()
  const [abierta, setAbierta] = useState(false)
  const solicitables = solicitablesDe(datos, usuario, proceso)
  const conCuadro = solicitudesConCuadro(datos, usuario, proceso)
  const lista = solicitudPorGenerar(datos, usuario, proceso)
  const verCuadro = (id: string) => navegar(`/solicitudes-de-compra/${id}/cuadro`)
  const acciones: AccionExtra[] = [
    ...(conCuadro.length > 0
      ? [
          {
            id: 'cuadro',
            texto: 'Ver cuadro de control',
            variante: 'secundario' as const,
            alPresionar: () => verCuadro(conCuadro[0].id),
            boton: <BotonCuadro solicitudes={conCuadro} />,
            opciones: conCuadro.map((s) => ({ id: `cuadro-${s.id}`, texto: conCuadro.length === 1 ? 'Ver cuadro de control' : `Ver cuadro de control, solicitud ${numeroSolicitud(s.numero)}`, alPresionar: () => verCuadro(s.id) })),
          },
        ]
      : []),
    ...(solicitables > 0 ? [{ id: 'solicitar', texto: `Solicitar compra (${solicitables})`, variante: lista ? ('secundario' as const) : ('principal' as const), destacada: !lista, alPresionar: () => setAbierta(true) }] : []),
    ...(lista ? [{ id: 'generar', texto: 'Generar órdenes de compra', destacada: true, alPresionar: () => navegar(`/solicitudes-de-compra/${lista.id}/generar-ordenes`) }] : []),
  ]
  return { acciones, ventana: abierta ? <VentanaSolicitud datos={datos} proceso={proceso} alCerrar={() => setAbierta(false)} /> : null }
}

// Las mismas acciones como botones, para cuando la vista Compras no está dentro de la ruta del proceso.
function BotonesDeCompras({ datos, usuario, proceso }: { datos: Datos; usuario: Usuario; proceso: Proceso }) {
  const { acciones, ventana } = useAccionesCompras(datos, usuario, proceso)
  return (
    <>
      {acciones.map((a) => (
        <Fragment key={a.id}>
          {a.boton ?? (
            <Boton variante={a.variante ?? 'principal'} onPress={a.alPresionar}>
              {a.texto}
            </Boton>
          )}
        </Fragment>
      ))}
      {ventana}
    </>
  )
}

// COM-01 punto 5 y COM-03 punto 7: una lista con cada trabajo o repuesto y el paso en que va, lo más urgente primero.
export function PestanaCompras({ datos, usuario, proceso, ahora, enRuta = false }: { datos: Datos; usuario: Usuario; proceso: Proceso; ahora: number; enRuta?: boolean }) {
  const filas = filasDeCompra(datos, proceso, new Date(ahora).toISOString())
  const solicitudes = solicitudesDe(datos, proceso.id)
  const hayPorGenerar = solicitudes.some((s) => lineasPorGenerar(datos, s).length > 0)
  const condiciones = [
    { texto: 'Hay una solicitud de compra cotizada', cumple: solicitudes.some((s) => s.estado === 'cotizada') },
    { texto: 'El proceso está en Autorizado, Autorizado parcialmente o En reparación', cumple: ESTADOS_PARA_ORDEN_DE_COMPRA.includes(proceso.estado) },
    { texto: 'Hay trabajos o repuestos autorizados de INTERNO sin orden de compra', cumple: lineasParaOrdenDeCompra(datos, proceso).length > 0 },
  ]
  // Con la ruta del proceso los botones van en la fila del título y el marco ya encierra la vista.
  const conBarra = !enRuta && hayAccionesCompras(datos, usuario, proceso)

  return (
    <div className="flex flex-col gap-4">
      {puede(usuario, 'oc_gestionar') && !hayPorGenerar && (
        <div className="flex flex-col items-start gap-3 rounded-lg border border-linea bg-superficie-suave p-4">
          <p className="font-medium">Para generar órdenes de compra falta:</p>
          <ul className="flex flex-col gap-1.5">
            {condiciones.map((c) => (
              <li key={c.texto} className="flex items-start gap-2">
                {c.cumple ? <Check size={16} className="mt-0.5 shrink-0 text-exito" aria-hidden="true" /> : <X size={16} className="mt-0.5 shrink-0 text-error" aria-hidden="true" />}
                <span className={c.cumple ? '' : 'font-medium'}>{c.texto}</span>
                <span className="sr-only">{c.cumple ? ', cumplida' : ', pendiente'}</span>
              </li>
            ))}
          </ul>
        </div>
      )}

      <div className={enRuta ? '' : 'overflow-clip rounded-xl border border-linea bg-superficie'}>
        {conBarra && (
          <div className="flex flex-wrap justify-end gap-2 border-b border-linea px-4 py-2">
            <BotonesDeCompras datos={datos} usuario={usuario} proceso={proceso} />
          </div>
        )}
        {filas.length === 0 ? (
          <p className={`text-texto-sec ${enRuta ? 'px-1 py-2' : 'px-4 py-6'}`}>Este proceso todavía no tiene solicitudes de compra</p>
        ) : (
          <ListaCompras datos={datos} usuario={usuario} filas={filas} margen={!enRuta} />
        )}
      </div>

      {puede(usuario, 'suministros_registrar') && <PanelSuministros datos={datos} proceso={proceso} />}
    </div>
  )
}

const ICONO_PASO: Record<PasoCompra, { Icono: LucideIcon; color: string }> = {
  atrasado: { Icono: TriangleAlert, color: 'text-alerta-icono' },
  sin_pedir: { Icono: CirclePlus, color: 'text-alerta-icono' },
  por_comprar: { Icono: ShoppingCart, color: 'text-marca' },
  cotizando: { Icono: Clock, color: 'text-texto-sec' },
  por_llegar: { Icono: Truck, color: 'text-marca' },
  llego: { Icono: Check, color: 'text-exito' },
}

// Sin orden de compra por generar no lleva línea de apoyo.
const TEXTO_ESPERA: Partial<Record<EsperaCompra, string>> = {
  borrador: 'Orden de compra en borrador',
  aprobacion: 'Orden de compra en aprobación',
  sin_autorizar: 'Esperando autorización',
}

// En qué va cada trabajo o repuesto, en palabras del taller: una línea principal y, si hace falta, otra de apoyo.
function textosDePaso(f: FilaCompra): { titulo: string; detalle?: string } {
  const dia = f.fecha ? fecha(f.fecha) : undefined
  const parcial = f.recibidas ? `Han llegado ${f.recibidas} de ${f.cantidad} unidades` : undefined
  switch (f.paso) {
    case 'atrasado':
      return { titulo: `Atrasado ${f.diasAtraso} ${f.diasAtraso === 1 ? 'día' : 'días'}`, detalle: parcial ?? `Debía llegar el ${dia}` }
    case 'sin_pedir':
      return { titulo: 'Sin pedir' }
    case 'por_comprar':
      return { titulo: 'Por comprar', detalle: f.espera && TEXTO_ESPERA[f.espera] }
    case 'cotizando':
      return { titulo: 'Cotizando', detalle: `Pedido el ${dia}` }
    case 'por_llegar':
      return { titulo: dia ? `Llega el ${dia}` : 'Por llegar', detalle: parcial }
    case 'llego':
      return { titulo: dia ? `Llegó el ${dia}` : 'Llegó' }
  }
}

function ListaCompras({ datos, usuario, filas, margen }: { datos: Datos; usuario: Usuario; filas: FilaCompra[]; margen: boolean }) {
  const navegar = useNavigate()
  // La coordinación consulta sin salir de la lista. Quien compra abre desde la fila la orden o la cotización en la que trabaja.
  const destinoDe = (f: FilaCompra) => {
    if (f.orden && puede(usuario, 'oc_gestionar')) return { a: `/ordenes-de-compra/${f.orden.id}`, etiqueta: `Abrir la orden de compra de ${f.descripcion}` }
    if (f.solicitud && puede(usuario, 'compras_cotizar')) return { a: `/solicitudes-de-compra/${f.solicitud.id}`, etiqueta: `Abrir la cotización de ${f.descripcion}` }
    return undefined
  }
  const conDestino = filas.some(destinoDe)
  const columnas = conDestino
    ? 'grid-cols-[1.125rem_minmax(0,1fr)_2rem] @[30rem]:grid-cols-[1.125rem_minmax(0,1fr)_14rem_2rem]'
    : 'grid-cols-[1.125rem_minmax(0,1fr)] @[30rem]:grid-cols-[1.125rem_minmax(0,1fr)_14rem]'

  return (
    <div className="@container">
      <ul className={`flex flex-col ${margen ? 'px-4' : 'px-1'}`}>
        {filas.map((f) => {
          const { Icono, color } = ICONO_PASO[f.paso]
          const { titulo, detalle } = textosDePaso(f)
          const destino = destinoDe(f)
          const llego = f.paso === 'llego'
          const alerta = f.paso === 'atrasado' || f.paso === 'sin_pedir'
          const proveedor = datos.proveedores.find((p) => p.id === f.proveedorId)?.nombre
          return (
            <FilaClicable como="li" key={f.lineaId} alAbrir={destino && (() => navegar(destino.a))} className={`grid items-start gap-x-3 gap-y-1 border-b border-linea py-3 last:border-b-0 ${columnas}`}>
              <Icono size={16} className={`mt-0.5 ${color}`} aria-hidden="true" />
              <div className="min-w-0">
                <span className={`block break-words ${llego ? 'text-texto-sec' : 'font-semibold'}`}>{f.descripcion}</span>
                <span className="block text-sm break-words text-texto-sec">
                  {proveedor && f.costo !== undefined ? `${proveedor}, ${moneda(f.costo)}` : `${f.tipo === 'repuesto' ? 'Repuesto' : 'Trabajo'}, ${f.cantidad} ${f.cantidad === 1 ? 'unidad' : 'unidades'}`}
                </span>
                {f.anuladas.map((o) => (
                  <span key={o.id} className="block text-sm text-texto-sec">
                    {o.numero ? `Orden de compra ${etiquetaOrden(o)} anulada` : 'Tuvo una orden de compra anulada'}
                  </span>
                ))}
              </div>
              <div className={`col-start-2 row-start-2 @[30rem]:col-start-3 @[30rem]:row-start-1 ${alerta ? 'text-alerta-texto' : llego ? 'text-texto-sec' : ''}`}>
                <span className={`block ${llego ? '' : 'font-semibold'}`}>{titulo}</span>
                {detalle && <span className={`block text-sm ${alerta ? '' : 'text-texto-sec'}`}>{detalle}</span>}
              </div>
              {destino && (
                <Link to={destino.a} aria-label={destino.etiqueta} className="col-start-3 row-start-1 flex size-8 items-center justify-center rounded-lg text-texto-sec hover:text-texto @[30rem]:col-start-4">
                  <ChevronRight size={16} aria-hidden="true" />
                </Link>
              )}
            </FilaClicable>
          )
        })}
      </ul>
    </div>
  )
}
