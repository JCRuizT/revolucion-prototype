import { Plus } from 'lucide-react'
import type { ReactNode } from 'react'
import { BotonDescarga } from '../../../componentes/BotonDescarga'
import { descargarFormatoIngreso, descargarFormatoSalida } from '../../../documentos/formatos'
import { puede } from '../../../datos/permisos'
import { accionesSecundarias, condicionesDe, controlCompleto, ESTADOS_OTRO_DIAGNOSTICO, gestionesPendientes, lineasDelTaller, tieneOrdenServicio, type IdGestion } from '../../../datos/procesos'
import type { Datos, Proceso, Usuario } from '../../../datos/tipos'
import { AccionesGestion, type AccionExtra } from '../AccionesGestion'
import { CuadroActividades } from '../Cuadro'
import { ESTADOS_CON_CUADRO } from '../PestanaOrden'
import { useAccionesCompras } from '../PestanaCompras'
import { PestanaHistorial } from '../PestanaHistorial'
import { nombreDePestana, seOfreceEn, type IdPestana } from '../pestanas'
import { DiagnosticosRuta, IngresoLateral } from './DiagnosticosRuta'
import { IngresoRuta } from './IngresoRuta'
import { MarcoRuta } from './MarcoRuta'
import { esJefeDeTaller } from './modelo'

interface PropiedadesPaneles {
  datos: Datos
  usuario: Usuario
  proceso: Proceso
  alGestionar: (gestion: IdGestion) => void
  alAutorizarOtro: () => void
  // Abre la ventana para cargar un diagnóstico por registrar.
  alCargarDiagnostico: (diagnosticoId: string) => void
  alKmNoObligatorio: () => void
  // Abre la ventana de la orden de servicio; solo la reciben quienes pueden registrarla.
  alAbrirOrdenServicio?: () => void
  // Vista abierta y cómo cambiarla desde el menú.
  pestana: IdPestana
  disponibles: IdPestana[]
  alIr: (vista: IdPestana) => void
  // Contenido de las vistas que no cambian de forma: orden de trabajo, compras, control de calidad y salida.
  contenido: Partial<Record<IdPestana, ReactNode>>
}

const TITULOS: Record<IdPestana, string> = {
  ingreso: 'Ingreso',
  diagnosticos: 'Diagnósticos',
  orden: 'Orden de trabajo',
  compras: 'Compras',
  calidad: 'Control de calidad',
  salida: 'Salida',
  historial: 'Historial',
}

// Vistas del expediente con la ruta del proceso (diseño 2A): todas comparten el marco, la cinta y los botones del proceso; cambian
// el contenido y, en Ingreso y Diagnósticos, la columna de la derecha.
export function PanelesRuta({ datos, usuario, proceso, alGestionar, alAutorizarOtro, alCargarDiagnostico, alKmNoObligatorio, alAbrirOrdenServicio, pestana, disponibles, alIr, contenido }: PropiedadesPaneles) {
  const gestiones = gestionesPendientes(usuario, proceso)
  const sede = datos.sedes.find((s) => s.id === proceso.sedeId)?.nombre ?? ''
  const pendientes = proceso.diagnosticos.filter((d) => d.estado === 'por_registrar').length
  const puedeAutorizarOtro = puede(usuario, 'autorizar_diagnostico') && ESTADOS_OTRO_DIAGNOSTICO.includes(proceso.estado)
  const puedeKmNoObligatorio = proceso.estado === 'listo_entrega' && !proceso.kmSalidaNoObligatorio && puede(usuario, 'estados_listo')
  // La descarga del formato y, sin la orden de servicio, adjuntarla son acciones de la vista Ingreso, junto a los botones del proceso.
  const puedeAdjuntarOrden = Boolean(alAbrirOrdenServicio) && !tieneOrdenServicio(proceso)
  const esperaControl =proceso.estado === 'en_control_calidad' && !controlCompleto(proceso) && puede(usuario, 'estados_listo')

  const compras = useAccionesCompras(datos, usuario, proceso)

  const cantidadActividades = lineasDelTaller(proceso).length
  const subtitulo: Partial<Record<IdPestana, string>> = {
    ingreso: `Sucursal de atención: ${sede}`,
    diagnosticos:
      proceso.diagnosticos.length === 0
        ? '1 diagnóstico autorizado'
        : pendientes > 0
          ? `${pendientes} ${pendientes === 1 ? 'diagnóstico' : 'diagnósticos'} por registrar`
          : `${proceso.diagnosticos.length} ${proceso.diagnosticos.length === 1 ? 'diagnóstico' : 'diagnósticos'}`,
    // 20/11/2026: sin el subtítulo "Contrato <número>"; el contrato ya está en la hoja de la orden.
    orden: esJefeDeTaller(usuario) ? (cantidadActividades === 0 ? '' : cantidadActividades === 1 ? '1 trabajo o repuesto' : `${cantidadActividades} trabajos y repuestos`) : '',
    salida: proceso.estado === 'entregado' ? 'Proceso finalizado, solo consulta' : undefined,
  }

  const descarga = (id: string, texto: string, generar: () => Promise<void>): AccionExtra => ({ id, texto, generar, boton: <BotonDescarga texto={texto} generar={generar} /> })

  const marco = (id: IdPestana, contenidoVista: ReactNode, lateral?: ReactNode, lateralTitulo?: string) => {
    // "Hacer control de calidad" solo lleva a la vista Control de calidad; estando en ella no hace nada y se quita.
    const lista = gestiones.filter((g) => !(g === 'hacer_control_calidad' && id === 'calidad') && seOfreceEn(g, id))
    // Mientras el jefe de taller registra el control, la coordinación ve sus botones deshabilitados con lo que falta (cinta).
    const [principal, segunda] = esperaControl && lista.length === 0 ? (['marcar_listo', 'regresar_reparacion'] as IdGestion[]) : lista
    const faltan = esperaControl && lista.length === 0 ? true : principal ? condicionesDe(datos, principal, proceso).some((c) => !c.cumple) : false
    const segundaDeshabilitada = esperaControl && lista.length === 0 ? true : segunda ? !condicionesDe(datos, segunda, proceso).every((c) => c.cumple) : false
    const extras: AccionExtra[] = [
      ...(id === 'diagnosticos' && puedeAutorizarOtro ? [{ id: 'otro-diagnostico', texto: 'Autorizar otro diagnóstico', variante: 'secundario' as const, icono: <Plus size={16} aria-hidden="true" />, alPresionar: alAutorizarOtro }] : []),
      ...(id === 'compras' ? compras.acciones : []),
      ...(id === 'ingreso' ? [descarga('formato-ingreso', 'Descargar formato de ingreso', () => descargarFormatoIngreso(datos, proceso))] : []),
      ...(id === 'ingreso' && puedeAdjuntarOrden ? [{ id: 'orden-servicio', texto: 'Adjuntar orden de servicio', destacada: true, alPresionar: () => alAbrirOrdenServicio?.() }] : []),
      ...(id === 'salida' && proceso.salida ? [descarga('formato-salida', 'Descargar formato de salida', () => descargarFormatoSalida(datos, proceso))] : []),
      ...(id === 'salida' && puedeKmNoObligatorio ? [{ id: 'km-no-obligatorio', texto: 'Kilometraje de salida no obligatorio', variante: 'secundario' as const, alPresionar: alKmNoObligatorio }] : []),
    ]
    return (
      <MarcoRuta
        datos={datos}
        proceso={proceso}
        vista={id}
        disponibles={disponibles}
        alIr={alIr}
        titulo={nombreDePestana(usuario, { id, nombre: TITULOS[id] })}
        subtitulo={subtitulo[id]}
        lateral={lateral}
        lateralTitulo={lateralTitulo}
        acciones={
          <AccionesGestion
            principal={principal}
            segunda={segunda}
            secundarias={accionesSecundarias(usuario, proceso)}
            principalDeshabilitada={faltan}
            segundaDeshabilitada={segundaDeshabilitada}
            alGestionar={alGestionar}
            extras={extras}
          />
        }
      >
        {contenidoVista}
      </MarcoRuta>
    )
  }

  const vista = (id: IdPestana): ReactNode => {
    switch (id) {
      case 'ingreso':
        return marco(id, <IngresoRuta datos={datos} proceso={proceso} alAbrirOrdenServicio={alAbrirOrdenServicio} />)
      case 'diagnosticos':
        return marco(id, <DiagnosticosRuta datos={datos} proceso={proceso} alCargar={alCargarDiagnostico} />, <IngresoLateral proceso={proceso} />, 'Ingreso')
      case 'orden':
        // El jefe de taller ve solo la hoja de actividades autorizadas, a todo el ancho del marco.
        if (esJefeDeTaller(usuario)) {
          return marco(id, proceso.ot && ESTADOS_CON_CUADRO.includes(proceso.estado) ? <CuadroActividades datos={datos} usuario={usuario} proceso={proceso} enMarco /> : <p className="px-4 py-3 text-texto-sec">Aún no hay actividades autorizadas</p>)
        }
        return marco(id, <div className="flex flex-1 flex-col p-3">{contenido[id]}</div>)
      case 'historial':
        return marco(id, <div className="flex flex-1 flex-col px-4 py-3"><PestanaHistorial datos={datos} usuario={usuario} proceso={proceso} /></div>)
      default:
        return marco(id, <div className="flex flex-1 flex-col p-3">{contenido[id]}</div>)
    }
  }

  return (
    <div key={pestana} className="flex flex-1 flex-col">
      {vista(pestana)}
      {compras.ventana}
    </div>
  )
}
