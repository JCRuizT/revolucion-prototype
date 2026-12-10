import { useEffect, useState, type ReactNode } from 'react'
import { Link, Navigate, useNavigate, useParams, useSearchParams } from 'react-router'
import { Tab, TabList, TabPanel, Tabs } from 'react-aria-components'
import { useAlmacen, useUsuarioActual } from '../../data/almacen'
import { ESTADOS_NACE_ORDEN, marcarKmSalidaNoObligatorio, ordenEnBorrador } from '../../data/acciones'
import { mostrarAviso } from '../../components/Avisos'
import { Boton } from '../../components/Boton'
import { VentanaMotivo } from '../../components/VentanaMotivo'
import { puede } from '../../data/permisos'
import { contratoDe, controlCompleto, diagnosticoPendiente, enAlcance, ESTADOS_PARA_REGISTRAR_DIAGNOSTICO, gestionesPendientes, vehiculoDe, type IdGestion } from '../../data/procesos'
import { useAhora } from '../../utils/useAhora'
import { Encabezado } from './Encabezado'
import { puedeEditarOrdenServicio, VentanaOrdenServicio } from './OrdenServicio'
import { VentanaDiagnostico } from '../diagnostico/VentanaDiagnostico'
import { diagnosticoEditable, PestanaDiagnosticos } from './PestanaDiagnosticos'
import { PestanaCompras } from './PestanaCompras'
import { PestanaHistorial } from './PestanaHistorial'
import { PestanaIngreso } from './PestanaIngreso'
import { PestanaOrden } from './PestanaOrden'
import { PestanaCalidad, PestanaSalida } from './PestanaSalidaCalidad'
import { nombreDePestana, PESTANA_DE_GESTION, pestanaInicial, pestanasVisibles, type IdPestana } from './pestanas'
import { VentanasGestion } from './VentanasGestion'
import { usaRuta, pestanasDeRuta } from './ruta/modelo'
import { PanelesRuta } from './ruta/PanelesRuta'
import { OrdenTrabajo } from '../ordenTrabajo/OrdenTrabajo'
import { EditorCalidad } from '../calidad/EditorCalidad'
import { PanelSaldos } from '../saldos/PanelSaldos'
import { VentanaCopiarEnlace, VentanaEnlaceSinCopiar } from './EnlaceEntidad'
import { AutorizarDiagnostico } from './VentanasOrden'
import { claseBoton } from '../../components/styles'

type Ventana = IdGestion | 'autorizar_otro' | 'km_no_obligatorio' | 'orden_servicio' | null

// EXP-01 a EXP-06: expediente del proceso del vehículo.
export function Expediente() {
  const { id } = useParams()
  const datos = useAlmacen((estado) => estado.datos)
  const usuario = useUsuarioActual()
  const ahora = useAhora()
  const navegar = useNavigate()
  const [parametros, setParametros] = useSearchParams()
  const [ventana, setVentana] = useState<Ventana>(null)
  // DIA-01: diagnóstico que se está cargando o editando en la ventana.
  const [diagnosticoAbierto, setDiagnosticoAbierto] = useState<string | null>(null)
  const [panelSaldos, setPanelSaldos] = useState(false)
  const [enlaceSinCopiar, setEnlaceSinCopiar] = useState<string | null>(null)
  const [eligiendoEnvio, setEligiendoEnvio] = useState(false)
  const ejecutar = useAlmacen((estado) => estado.ejecutar)
  const proceso = datos.procesos.find((p) => p.id === id)
  // El almacenista no usa la bandeja: llega al proceso desde sus solicitudes y órdenes de compra y solo ve la pestaña Compras.
  const accesible = Boolean(usuario && proceso && (puede(usuario, 'expediente') || puede(usuario, 'oc_gestionar')) && enAlcance(datos, usuario, proceso))
  const vehiculo = proceso ? vehiculoDe(datos, proceso) : undefined

  useEffect(() => {
    if (proceso && accesible) document.title = vehiculo?.placa ?? proceso.ingreso.vehiculo.placa
  }, [proceso, accesible, vehiculo])

  if (!usuario) return null
  if (!proceso || !accesible) {
    return (
      <div className="flex flex-col items-start gap-4 ">
        <h1 className="titulo-pagina ">No encontramos este proceso</h1>
        <p className="text-texto-sec">Puede que el enlace no sea correcto o que el proceso no esté en las sucursales o contratos a su cargo.</p>
        <Link to="/vehiculos-en-proceso" className={claseBoton('principal')}>
          {usuario.tipo === 'supervisor' ? 'Ir a Vehículos de mis contratos' : 'Ir a Vehículos en proceso'}
        </Link>
      </div>
    )
  }

  // EXP-04 punto 3: la gestión "Entregar vehículo" abre directamente el formulario de salida, sin vista intermedia.
  if (!parametros.get('pestana') && gestionesPendientes(usuario, proceso).includes('entregar_vehiculo')) {
    return <Navigate to={`/procesos/${proceso.id}/salida`} replace />
  }

  // Diseño 2A de la coordinación administrativa: en los primeros estados el expediente muestra la ruta del proceso y solo las vistas que ya aplican.
  const ruta = usaRuta(usuario, proceso)

  const visibles = pestanasVisibles(usuario).filter((p) => !ruta || pestanasDeRuta(proceso, usuario).includes(p.id))
  const contratoProceso = contratoDe(datos, proceso)
  const pedida = parametros.get('pestana') as IdPestana | null
  const inicial = pestanaInicial(usuario, proceso)
  const pestana: IdPestana = pedida && visibles.some((p) => p.id === pedida) ? pedida : visibles.some((p) => p.id === inicial) ? inicial : (visibles[0]?.id ?? 'ingreso')
  const irA = (destino: IdPestana) => setParametros((actual) => {
    const nuevos = new URLSearchParams(actual)
    nuevos.set('pestana', destino)
    return nuevos
  }, { replace: true })

  // EXP-03 puntos 3 y 4: la gestión abre su formulario en la pestaña o una ventana de confirmación.
  const gestionar = (gestion: IdGestion) => {
    if (gestion === 'hacer_diagnostico') {
      const diagnostico = diagnosticoPendiente(proceso)
      if (diagnostico) setDiagnosticoAbierto(diagnostico.id)
      return
    }
    if (gestion === 'entregar_vehiculo') {
      navegar(`/procesos/${proceso.id}/salida`)
      return
    }
    if (gestion === 'enviar_entidad') {
      setEligiendoEnvio(true)
      irA('orden')
      return
    }
    const sinReparacion = gestion === 'marcar_listo' && proceso.estado !== 'en_control_calidad'
    const destino = sinReparacion ? 'orden' : PESTANA_DE_GESTION[gestion]
    if (destino && visibles.some((p) => p.id === destino)) irA(destino)
    if (gestion === 'hacer_control_calidad') return
    setVentana(gestion)
  }

  const cerrar = () => setVentana(null)
  // DIA-01 (20/11/2026): el cargue del diagnóstico es una ventana sobre el expediente.
  const diagnosticoEnVentana = proceso.diagnosticos.find(
    (d) => d.id === diagnosticoAbierto && puede(usuario, 'diagnostico_crear') && (d.estado === 'por_registrar' ? ESTADOS_PARA_REGISTRAR_DIAGNOSTICO.includes(proceso.estado) : diagnosticoEditable(proceso)),
  )
  const base = { datos, usuario, proceso, alCerrar: cerrar }

  const puedeAbrirOrdenServicio = puedeEditarOrdenServicio(usuario, proceso)
  const puedeAbrirSaldos = Boolean(contratoProceso && puede(usuario, 'saldos_semaforo') && usuario.tipo === 'taller')

  // HAB-02: mientras la orden no existe, la hoja se muestra vacía sobre un borrador. La orden nace con la primera acción en ella.
  const procesoEnHoja = proceso.ot
    ? proceso
    : puede(usuario, 'ot_crear') && ESTADOS_NACE_ORDEN.includes(proceso.estado)
      ? { ...proceso, ot: ordenEnBorrador(datos, proceso) }
      : undefined

  // Contenido de las vistas que comparten el expediente de pestañas y el de la ruta del proceso.
  const contenidoOrden = (
    <PestanaOrden
      datos={datos}
      usuario={usuario}
      proceso={proceso}
      editor={
        procesoEnHoja && puede(usuario, 'ot_consultar') ? (
          <OrdenTrabajo
            datos={datos}
            usuario={usuario}
            proceso={procesoEnHoja}
            alGestionar={gestionar}
            alAbrirSaldos={puedeAbrirSaldos ? () => setPanelSaldos(true) : undefined}
          />
        ) : undefined
      }
    />
  )
  const contenidoCompras = <PestanaCompras datos={datos} usuario={usuario} proceso={proceso} ahora={ahora} enRuta={ruta} />
  const contenidoCalidad = (
    <PestanaCalidad
      datos={datos}
      proceso={proceso}
      editor={proceso.estado === 'en_control_calidad' && !controlCompleto(proceso) && puede(usuario, 'calidad_crear') ? <EditorCalidad key={proceso.controles.length} proceso={proceso} /> : undefined}
    />
  )
  const contenidoSalida = (acciones: ReactNode) => <PestanaSalida datos={datos} usuario={usuario} proceso={proceso} acciones={acciones} enRuta={ruta} />

  // El expediente ocupa todo el alto disponible, también la orden de trabajo.
  return (
    <div className="-mx-4 -my-3 flex flex-1 flex-col gap-4 px-4 py-3 lg:-mx-6 lg:-my-4 lg:px-6 lg:pt-4 lg:pb-2">
      <h1 className="sr-only">{`Expediente ${vehiculo?.placa ?? proceso.ingreso.vehiculo.placa}`}</h1>
      <Tabs selectedKey={pestana} onSelectionChange={(clave) => irA(clave as IdPestana)} className={`flex flex-1 flex-col ${ruta ? 'gap-1.5' : 'gap-3'}`}>
        <Encabezado
          datos={datos}
          usuario={usuario}
          proceso={proceso}
          ahora={ahora}
          pestana={pestana}
          alGestionar={gestionar}
          alAbrirOrdenServicio={puedeAbrirOrdenServicio ? () => setVentana('orden_servicio') : undefined}
          modoRuta={ruta}
        >
          {/* Con la ruta, el menú del proceso reemplaza a las pestañas. */}
          {ruta ? null : (
            <TabList aria-label="Secciones del expediente" className="pestanas-desplazables -mx-4 flex gap-6 overflow-x-auto px-4 max-sm:mx-0 max-sm:grid max-sm:grid-cols-3 max-sm:gap-x-2 max-sm:overflow-visible max-sm:px-0 max-sm:[mask-image:none] max-sm:after:hidden lg:mx-0 lg:px-0">
              {visibles.map((p) => (
                <Tab
                  key={p.id}
                  id={p.id}
                  className="relative flex shrink-0 cursor-pointer items-center border-b-2 border-transparent pt-2.5 pb-[9px] font-medium whitespace-nowrap max-sm:min-w-0 max-sm:shrink max-sm:justify-center max-sm:text-center max-sm:leading-4 max-sm:whitespace-normal text-texto-sec  hover:text-texto  data-[selected]:border-marca data-[selected]:text-texto"
                >
                  {nombreDePestana(usuario, p)}
                </Tab>
              ))}
            </TabList>
          )}
        </Encabezado>
        {ruta ? (
          <PanelesRuta
            datos={datos}
            usuario={usuario}
            proceso={proceso}
            alGestionar={gestionar}
            alAutorizarOtro={() => setVentana('autorizar_otro')}
            alCargarDiagnostico={setDiagnosticoAbierto}
            alKmNoObligatorio={() => setVentana('km_no_obligatorio')}
            alAbrirOrdenServicio={puedeAbrirOrdenServicio ? () => setVentana('orden_servicio') : undefined}
            pestana={pestana}
            disponibles={visibles.map((p) => p.id)}
            alIr={irA}
            contenido={{
              orden: contenidoOrden,
              compras: contenidoCompras,
              calidad: contenidoCalidad,
              salida: contenidoSalida(undefined),
            }}
          />
        ) : (
          <>
            <TabPanel id="ingreso" className="outline-none">
              <PestanaIngreso datos={datos} usuario={usuario} proceso={proceso} />
            </TabPanel>
            <TabPanel id="diagnosticos" className="outline-none">
              <PestanaDiagnosticos datos={datos} usuario={usuario} proceso={proceso} alAutorizarOtro={() => setVentana('autorizar_otro')} alCargar={setDiagnosticoAbierto} />
            </TabPanel>
            <TabPanel id="orden" className="flex flex-1 flex-col outline-none">
              {contenidoOrden}
            </TabPanel>
            <TabPanel id="compras" className="outline-none">
              {contenidoCompras}
            </TabPanel>
            <TabPanel id="calidad" className="outline-none">
              {contenidoCalidad}
            </TabPanel>
            <TabPanel id="salida" className="outline-none">
              {contenidoSalida(
                proceso.estado === 'listo_entrega' && !proceso.kmSalidaNoObligatorio && puede(usuario, 'estados_listo') ? (
                  <Boton variante="secundario" onPress={() => setVentana('km_no_obligatorio')}>
                    Kilometraje de salida no obligatorio
                  </Boton>
                ) : undefined,
              )}
            </TabPanel>
            <TabPanel id="historial" className="flex flex-1 flex-col outline-none">
              <PestanaHistorial datos={datos} usuario={usuario} proceso={proceso} />
            </TabPanel>
          </>
        )}
      </Tabs>
      {eligiendoEnvio && <VentanaCopiarEnlace proceso={proceso} alCerrar={() => setEligiendoEnvio(false)} alNoPoderCopiar={setEnlaceSinCopiar} />}
      {enlaceSinCopiar && <VentanaEnlaceSinCopiar enlace={enlaceSinCopiar} alCerrar={() => setEnlaceSinCopiar(null)} />}

      {panelSaldos && contratoProceso && <PanelSaldos datos={datos} usuario={usuario} abierto alCerrar={() => setPanelSaldos(false)} contratoId={contratoProceso.id} proceso={proceso} />}
      {ventana === 'orden_servicio' && <VentanaOrdenServicio datos={datos} usuario={usuario} proceso={proceso} alCerrar={cerrar} />}
      {diagnosticoEnVentana && <VentanaDiagnostico datos={datos} usuario={usuario} proceso={proceso} diagnostico={diagnosticoEnVentana} alCerrar={() => setDiagnosticoAbierto(null)} />}
      {ventana === 'autorizar_diagnostico' && <AutorizarDiagnostico {...base} modo="primero" />}
      {ventana === 'autorizar_otro' && <AutorizarDiagnostico {...base} modo="otro" />}
      {ventana === 'km_no_obligatorio' && (
        <VentanaMotivo
          abierta
          alCerrar={cerrar}
          titulo="Kilometraje de salida no obligatorio"
          usuarioId={usuario.id}
          alConfirmar={({ motivo }) => {
            ejecutar((d, ctx) => marcarKmSalidaNoObligatorio(d, ctx, proceso.id, motivo))
            cerrar()
            mostrarAviso('exito', 'Kilometraje de salida marcado como no obligatorio')
          }}
        />
      )}
      {ventana && ventana !== 'autorizar_otro' && ventana !== 'km_no_obligatorio' && ventana !== 'orden_servicio' && <VentanasGestion gestion={ventana} alCerrar={cerrar} datos={datos} usuario={usuario} proceso={proceso} />}
    </div>
  )
}
