import { Check, ChevronDown, History, Lock, ShoppingCart } from 'lucide-react'
import { useRef, useState, type ReactNode } from 'react'
import { lineasParaOrdenDeCompra } from '../../../datos/compras'
import { useUsuarioActual } from '../../../datos/almacen'
import { faltaPasarActividades } from '../../../datos/procesos'
import { conAutorizacion, etapaDe } from '../../../datos/estados'
import type { Datos, Proceso } from '../../../datos/tipos'
import { fechaHora } from '../../../utiles/formato'
import type { IdPestana } from '../pestanas'
import { esJefeDeTaller, pasosDeRuta, type PasoRuta } from './modelo'

type Etapa = 'Ingreso' | 'Diagnóstico' | 'Autorización' | 'Reparación' | 'Calidad' | 'Entrega'

// Las seis etapas del recorrido y la vista del expediente que abre cada una. Autorización y Reparación comparten la orden de trabajo.
const ETAPAS: { etapa: Etapa; vista: IdPestana }[] = [
  { etapa: 'Ingreso', vista: 'ingreso' },
  { etapa: 'Diagnóstico', vista: 'diagnosticos' },
  { etapa: 'Autorización', vista: 'orden' },
  { etapa: 'Reparación', vista: 'orden' },
  { etapa: 'Calidad', vista: 'calidad' },
  { etapa: 'Entrega', vista: 'salida' },
]

// El jefe de taller recorre cuatro etapas: Ingreso, Diagnóstico, Reparación y Control de calidad (diseño "A Ruta corta", 23/11/2026).
const ETAPAS_JEFE = ETAPAS.filter((e) => e.etapa !== 'Autorización' && e.etapa !== 'Entrega')

// Etapas del menú y posición de la actual. Para el jefe, esperar la respuesta de la entidad o las actividades del taller sigue siendo
// Diagnóstico, "Autorizado" con actividades ya es Reparación y de "Listo para entrega" en adelante todas las etapas quedan cumplidas.
function etapasDelMenu(jefe: boolean, proceso: Proceso, pasos: PasoRuta[]) {
  const etapas = jefe ? ETAPAS_JEFE : ETAPAS
  const actual = pasos.find((p) => p.situacion === 'actual')
  const delProceso = (actual ? etapaDe(actual.id) : null) ?? 'Ingreso'
  const enElTaller = Boolean(actual && conAutorizacion(actual.id)) && !faltaPasarActividades(proceso)
  const delMenu: string = jefe && delProceso === 'Autorización' ? (enElTaller ? 'Reparación' : 'Diagnóstico') : delProceso
  const indiceActual = jefe && delMenu === 'Entrega' ? etapas.length : etapas.findIndex((e) => e.etapa === delMenu)
  return { etapas, indiceActual }
}

type Situacion = 'hecho' | 'actual' | 'pendiente' | 'bloqueado'

function Marca({ situacion }: { situacion: Situacion }) {
  const base = 'flex size-5 shrink-0 items-center justify-center rounded-full border-2'
  if (situacion === 'hecho') {
    return (
      <span aria-hidden="true" className={`${base} border-marca bg-marca text-white`}>
        <Check size={12} strokeWidth={3} />
      </span>
    )
  }
  if (situacion === 'bloqueado') {
    return (
      <span aria-hidden="true" className={`${base} border-linea bg-superficie text-texto-sec`}>
        <Lock size={16} />
      </span>
    )
  }
  return (
    <span aria-hidden="true" className={`${base} bg-superficie ${situacion === 'actual' ? 'border-marca' : 'border-texto-sec'}`}>
      {/* Una etapa pendiente que ya se puede abrir lleva el punto en gris: el aro solo se veía vacío. */}
      <span className={`size-2 rounded-full ${situacion === 'actual' ? 'bg-marca' : 'bg-texto-sec'}`} />
    </span>
  )
}

// Etapa desplegada por proceso: al cambiar de vista el menú se vuelve a crear, y la etapa abierta no debe cerrarse sola.
const ETAPA_ABIERTA = new Map<string, Etapa | null>()

const TEXTO_SITUACION: Record<Situacion, string> = { hecho: 'Etapa cumplida', actual: 'Etapa actual', pendiente: 'Etapa pendiente', bloqueado: 'Aún no disponible' }

interface PropiedadesElemento {
  seleccionado: boolean
  deshabilitado?: boolean
  alPulsar: () => void
  children: ReactNode
}

function Elemento({ seleccionado, deshabilitado, alPulsar, children }: PropiedadesElemento) {
  return (
    <button
      type="button"
      disabled={deshabilitado}
      aria-current={seleccionado ? 'page' : undefined}
      onClick={alPulsar}
      className={`flex min-h-11 w-full cursor-pointer items-center gap-2.5 lg:min-h-9 rounded-lg p-2 text-left   disabled:cursor-default ${seleccionado ? 'bg-marca-suave' : 'hover:bg-superficie-suave'} ${deshabilitado ? 'text-texto-sec hover:bg-transparent' : ''}`}
    >
      {children}
    </button>
  )
}

function Pasos({ pasos }: { pasos: PasoRuta[] }) {
  return (
    <ol className="mb-1 ml-[19px] flex flex-col gap-1.5 border-l-2 border-marca py-0.5 pl-4">
      {pasos.map((paso) => (
        <li key={paso.id} aria-current={paso.situacion === 'actual' ? 'step' : undefined} className={paso.situacion === 'pendiente' ? 'text-texto-sec' : ''}>
          <div className={paso.situacion === 'actual' ? 'font-semibold' : ''}>{paso.nombre}</div>
          {paso.fecha && <div className="text-sm text-texto-sec">{fechaHora(paso.fecha)}</div>}
          <span className="sr-only">{paso.situacion === 'hecho' ? 'Paso cumplido' : paso.situacion === 'actual' ? 'Paso actual' : 'Paso pendiente'}</span>
        </li>
      ))}
    </ol>
  )
}

interface PropiedadesMenu {
  datos: Datos
  proceso: Proceso
  vista: IdPestana
  disponibles: IdPestana[]
  alIr: (vista: IdPestana) => void
}

// Menú del proceso: las seis etapas con el estado de cada una, los estados de cada etapa ya alcanzada, con su fecha, solo al hacer clic en ella (ajuste del 20/11/2026) y, al pie, Compras e Historial.
function Menu({ datos, proceso, vista, disponibles, alIr }: PropiedadesMenu) {
  const jefe = esJefeDeTaller(useUsuarioActual()!)
  const pasos = pasosDeRuta(datos, proceso)
  const { etapas, indiceActual } = etapasDelMenu(jefe, proceso, pasos)
  // La orden de trabajo se marca bajo la etapa que corresponde al momento del proceso. El jefe solo la ve en Reparación.
  const etapaDeOrden: Etapa = jefe || indiceActual > 2 ? 'Reparación' : 'Autorización'
  const sinOrdenDeCompra = lineasParaOrdenDeCompra(datos, proceso).length
  // Los estados de una etapa solo se ven cuando se hace clic en ella (20/11/2026, indicación del usuario); otro clic los pliega.
  const [abierta, setAbiertaLocal] = useState<Etapa | null>(() => ETAPA_ABIERTA.get(proceso.id) ?? null)
  const setAbierta = (etapa: Etapa | null) => {
    ETAPA_ABIERTA.set(proceso.id, etapa)
    setAbiertaLocal(etapa)
  }

  return (
    <ul className="flex flex-col gap-0.5">
      {etapas.map(({ etapa, vista: destino }, indice) => {
        const situacion: Situacion = indice < indiceActual ? 'hecho' : indice === indiceActual ? 'actual' : 'pendiente'
        const habilitada = disponibles.includes(destino) && !(etapa === 'Reparación' && situacion === 'pendiente')
        const seleccionado = vista === destino && (destino !== 'orden' || etapa === etapaDeOrden)
        const pasosDeEtapa = pasos.filter((p) => etapaDe(p.id) === etapa)
        // Una etapa ya alcanzada tiene sus estados con la fecha en que el proceso llegó a cada uno.
        const pasosAlcanzados = pasosDeEtapa.filter((p) => p.situacion !== 'pendiente')
        const conPasos = indice <= indiceActual && pasosAlcanzados.length > 0
        const desplegada = conPasos && abierta === etapa
        const resumen = jefe ? (etapa === 'Reparación' ? 'Actividades autorizadas' : undefined) : etapa === 'Autorización' || etapa === 'Reparación' ? 'Orden de trabajo' : undefined
        const nombre = jefe && etapa === 'Calidad' ? 'Control de calidad' : etapa
        return (
          <li key={etapa}>
            <Elemento
              seleccionado={seleccionado}
              deshabilitado={!habilitada}
              alPulsar={() => {
                alIr(destino)
                if (conPasos) setAbierta(desplegada ? null : etapa)
              }}
            >
              <Marca situacion={habilitada ? situacion : 'bloqueado'} />
              <span className="min-w-0">
                <span className={`block ${seleccionado ? 'font-semibold' : 'font-medium'}`}>{nombre}</span>
                {resumen && habilitada && <span className="block text-sm text-texto-sec">{resumen}</span>}
              </span>
              <span className="sr-only">{TEXTO_SITUACION[habilitada ? situacion : 'bloqueado']}</span>
            </Elemento>
            {desplegada && <Pasos pasos={pasosAlcanzados} />}
          </li>
        )
      })}
      <li aria-hidden="true" className="my-2 h-px bg-linea" />
      {disponibles.includes('compras') && (
        <li>
          <Elemento seleccionado={vista === 'compras'} alPulsar={() => alIr('compras')}>
            <ShoppingCart size={18} aria-hidden="true" className="mx-0.5 shrink-0 text-texto-sec" />
            <span className={`flex-1 ${vista === 'compras' ? 'font-semibold' : 'font-medium'}`}>Compras</span>
            {sinOrdenDeCompra > 0 && (
              <span title={`${sinOrdenDeCompra} de INTERNO sin orden de compra aprobada`} className="min-w-5 rounded-full border border-alerta-borde bg-alerta-fondo px-1.5 text-center text-sm font-semibold text-alerta-texto">
                {sinOrdenDeCompra}
                <span className="sr-only">{` de INTERNO sin orden de compra aprobada`}</span>
              </span>
            )}
          </Elemento>
        </li>
      )}
      {disponibles.includes('historial') && (
        <li>
          <Elemento seleccionado={vista === 'historial'} alPulsar={() => alIr('historial')}>
            <History size={18} aria-hidden="true" className="mx-0.5 shrink-0 text-texto-sec" />
            <span className={vista === 'historial' ? 'font-semibold' : 'font-medium'}>Historial</span>
          </Elemento>
        </li>
      )}
    </ul>
  )
}

// EXP-01 y EXP-02: la ruta es el único menú del expediente de la coordinación. En escritorio es una columna junto al contenido; en pantallas
// pequeñas se recoge en una línea con el estado actual y se despliega al tocarla.
export function RutaProceso({ datos, proceso, vista, disponibles, alIr }: PropiedadesMenu) {
  const jefe = esJefeDeTaller(useUsuarioActual()!)
  const pasos = pasosDeRuta(datos, proceso)
  const actual = pasos.findIndex((p) => p.situacion === 'actual')
  const { etapas, indiceActual } = etapasDelMenu(jefe, proceso, pasos)
  const etapaActual = etapas[Math.min(indiceActual, etapas.length - 1)]?.etapa
  const resumenCelular = jefe ? `Etapa ${Math.min(indiceActual, etapas.length - 1) + 1} de ${etapas.length}, ${etapaActual === 'Calidad' ? 'Control de calidad' : etapaActual}` : `Paso ${actual + 1} de ${pasos.length}, ${pasos[actual]?.nombre ?? ''}`
  const desplegable = useRef<HTMLDetailsElement>(null)

  const ir = (destino: IdPestana) => {
    if (desplegable.current) desplegable.current.open = false
    alIr(destino)
  }

  return (
    <>
      <nav aria-label="Menú del proceso" className="hidden w-[248px] shrink-0 flex-col border-r border-linea bg-superficie px-3 pt-4 pb-3 lg:flex">
        <h2 className="px-2 pb-2 text-sm font-semibold text-texto-sec">Etapas del proceso</h2>
        <Menu datos={datos} proceso={proceso} vista={vista} disponibles={disponibles} alIr={ir} />
      </nav>
      <details ref={desplegable} className="group border-b border-linea bg-superficie lg:hidden">
        <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-3 px-4 py-2 marker:hidden [&::-webkit-details-marker]:hidden">
          <span className="flex flex-col">
            <span className="text-sm font-semibold text-texto-sec">Menú del proceso</span>
            <span className="font-semibold">{resumenCelular}</span>
          </span>
          <ChevronDown size={18} aria-hidden="true" className="shrink-0 text-texto-sec transition-transform group-open:rotate-180" />
        </summary>
        <nav aria-label="Menú del proceso" className="px-3 pt-1 pb-2">
          <Menu datos={datos} proceso={proceso} vista={vista} disponibles={disponibles} alIr={ir} />
        </nav>
      </details>
    </>
  )
}
