import { useEffect, useRef, useState } from 'react'
import { Check, ChevronLeft, ChevronRight, PenLine } from 'lucide-react'
import { Navigate, useBlocker, useNavigate, useParams } from 'react-router'
import { Button } from 'react-aria-components'
import { AreaFirma } from '../../componentes/AreaFirma'
import { AreaTexto } from '../../componentes/AreaTexto'
import { mostrarAviso } from '../../componentes/Avisos'
import { BarraPasos } from '../../componentes/BarraPasos'
import { Boton } from '../../componentes/Boton'
import { irAlPrimerError } from '../../componentes/ConPie'
import { Campo } from '../../componentes/Campo'
import { CampoKilometraje, esInferior } from '../../componentes/CampoKilometraje'
import { Ventana } from '../../componentes/Ventana'
import { Atras } from '../../componentes/Atras'
import { guardarFirmaUsuario, registrarSalida } from '../../datos/acciones'
import { useAlmacen, useUsuarioActual } from '../../datos/almacen'
import { puede } from '../../datos/permisos'
import { enAlcance, lineasAprobadas, ultimoKilometraje, vehiculoDe } from '../../datos/procesos'
import type { Datos, Proceso, Usuario } from '../../datos/tipos'
import { nombreCompleto } from '../../utiles/formato'
import { PasoInventario, type InventarioEditable } from '../ingreso/PasoInventario'

type IdPaso = 'salida' | 'inventario' | 'firmas'
const NOMBRE: Record<IdPaso, string> = { salida: 'Salida', inventario: 'Inventario', firmas: 'Firmas' }

export function Salida() {
  const { id } = useParams()
  const datos = useAlmacen((estado) => estado.datos)
  const usuario = useUsuarioActual()
  const proceso = datos.procesos.find((p) => p.id === id)
  if (!usuario) return null
  if (!proceso || proceso.estado !== 'listo_entrega' || !puede(usuario, 'ingreso_firmas') || !enAlcance(datos, usuario, proceso)) {
    return <Navigate to={proceso ? `/procesos/${proceso.id}?pestana=ingreso` : '/'} replace />
  }
  return <Asistente datos={datos} usuario={usuario} proceso={proceso} />
}

// SAL-01 y SAL-02: asistente de tres pasos guardado al final; pasa el proceso a "Entregado".
function Asistente({ datos, usuario, proceso }: { datos: Datos; usuario: Usuario; proceso: Proceso }) {
  const ejecutar = useAlmacen((estado) => estado.ejecutar)
  const navegar = useNavigate()
  const entidad = datos.entidades.find((e) => e.id === proceso.entidadId)
  const pasos: IdPaso[] = entidad?.incluyeInventario ? ['salida', 'inventario', 'firmas'] : ['salida', 'firmas']
  const [indice, setIndice] = useState(0)
  const [km, setKm] = useState('')
  const [kmConfirmado, setKmConfirmado] = useState(false)
  const [recomendaciones, setRecomendaciones] = useState('')
  const [inventario, setInventario] = useState<InventarioEditable>({})
  const [conductor, setConductor] = useState({ nombre: '', documento: '', imagen: undefined as string | undefined })
  const [firmando, setFirmando] = useState<'conductor' | 'usuario' | null>(null)
  const [errores, setErrores] = useState<Record<string, string>>({})
  const guardado = useRef(false)
  const titulo = useRef<HTMLHeadingElement>(null)
  const paso = pasos[indice]
  const vehiculo = vehiculoDe(datos, proceso)
  const v = proceso.ingreso.vehiculo
  const ultimo = proceso.vehiculoId ? ultimoKilometraje(datos, proceso.vehiculoId) : undefined
  const noObligatorio = proceso.kmSalidaNoObligatorio
  const trabajos = lineasAprobadas(proceso)
  const nombre = nombreCompleto(usuario)
  const inferior = esInferior(km, ultimo)
  const cambios = Boolean(km || recomendaciones || conductor.imagen || Object.keys(inventario).length > 0)

  useEffect(() => {
    document.title = `Salida ${v.placa}`
  }, [v.placa])

  const bloqueo = useBlocker(({ currentLocation, nextLocation }) => cambios && !guardado.current && currentLocation.pathname !== nextLocation.pathname)

  const validar = (id: IdPaso) => {
    const encontrados: Record<string, string> = {}
    if (id === 'salida' && !noObligatorio) {
      if (!km) encontrados.km = vehiculo?.horometro ? 'Escriba las horas de uso de salida' : 'Escriba el kilometraje de salida'
      else if (inferior && !kmConfirmado) encontrados.km = 'Confirme el kilometraje o corríjalo'
    }
    if (id === 'inventario') {
      const faltan = datos.inventario.filter((e) => e.activo && !inventario[e.id]?.valor)
      for (const e of faltan) encontrados[`inv-${e.id}`] = 'Elija Sí, No o No aplica'
      if (faltan.length > 0) encontrados.inventario = `Elija una opción en ${faltan.length === 1 ? '1 elemento' : `${faltan.length} elementos`}`
    }
    if (id === 'firmas') {
      if (!conductor.nombre.trim()) encontrados.nombre = 'Escriba el nombre de quien recibe'
      if (!conductor.documento.trim()) encontrados.documento = 'Escriba la cédula de quien recibe'
    }
    return encontrados
  }

  const irA = (nuevo: number) => {
    setIndice(nuevo)
    setErrores({})
    window.scrollTo({ top: 0 })
    window.requestAnimationFrame(() => titulo.current?.focus())
  }

  const siguiente = () => {
    const encontrados = validar(paso)
    setErrores(encontrados)
    if (Object.keys(encontrados).length === 0) irA(indice + 1)
    else irAlPrimerError()
  }

  const guardar = () => {
    const encontrados = validar('firmas')
    setErrores(encontrados)
    if (Object.keys(encontrados).length > 0) return irAlPrimerError()
    if (!conductor.imagen || !usuario.firma) return
    ejecutar((d, ctx) =>
      registrarSalida(
        d,
        ctx,
        proceso.id,
        {
          kilometraje: noObligatorio || !km ? undefined : Number(km),
          recomendaciones: recomendaciones.trim() || undefined,
          inventario: entidad?.incluyeInventario
            ? datos.inventario.filter((e) => e.activo).map((e) => ({ elementoId: e.id, valor: inventario[e.id]?.valor ?? 'na', observacion: inventario[e.id]?.observacion.trim() || undefined }))
            : undefined,
          firmaAsesor: { imagen: usuario.firma!, nombre, documento: usuario.documento },
          firmaConductor: { imagen: conductor.imagen!, nombre: conductor.nombre.trim(), documento: conductor.documento.trim() },
        },
        inferior,
      ),
    )
    guardado.current = true
    navegar(`/procesos/${proceso.id}?pestana=salida`)
    mostrarAviso('exito', `Vehículo ${v.placa} entregado`)
  }

  return (
    <div className="mx-auto flex w-full max-w-[60rem] flex-col gap-4 pb-20 lg:pb-0">
      <div className="flex flex-col gap-1">
        <Atras to={`/procesos/${proceso.id}?pestana=ingreso`} texto={`Expediente ${v.placa}`} />
        <h1 className="titulo-pagina">{`Salida de ${v.placa}`}</h1>
        <p className="text-texto-sec">{`${v.marca} ${v.linea}, ${entidad?.nombre ?? ''}`}</p>
      </div>
      <BarraPasos etiqueta="Pasos de la salida" pasos={pasos.map((p) => NOMBRE[p])} actual={indice} />

      <section>
        <h2 ref={titulo} tabIndex={-1} className="mb-5 text-lg font-semibold outline-none">
          {NOMBRE[paso]}
        </h2>
        {paso === 'salida' && (
          <div className="flex flex-col gap-5">
            {noObligatorio ? (
              <p className="font-medium">{`Kilometraje de salida no obligatorio: ${noObligatorio}`}</p>
            ) : (
              <div className="max-w-sm">
                <CampoKilometraje
                  nombre="km-salida"
                  etiqueta={vehiculo?.horometro ? 'Horas de uso de salida' : 'Kilometraje de salida'}
                  valor={km}
                  alCambiar={setKm}
                  referencia={ultimo}
                  horometro={vehiculo?.horometro}
                  confirmado={kmConfirmado}
                  alConfirmar={setKmConfirmado}
                  error={errores.km}
                />
              </div>
            )}
            <AreaTexto etiqueta="Recomendaciones" opcional valor={recomendaciones} alCambiar={setRecomendaciones} maximo={500} />
            <div>
              <h3 className="mb-2 font-semibold">Trabajos realizados</h3>
              {trabajos.length === 0 ? (
                <p className="text-texto-sec">Salida sin trabajos realizados</p>
              ) : (
                <ul className="flex flex-col divide-y divide-linea rounded-lg border border-linea">
                  {trabajos.map((l) => (
                    <li key={l.id} className="flex justify-between gap-4 px-4 py-2.5">
                      <span>{l.descripcion}</span>
                      <span className="shrink-0 text-texto-sec">{`Cantidad ${l.cantidadAprobada ?? l.cantidad}`}</span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        )}

        {paso === 'inventario' && <PasoInventario datos={datos} inventario={inventario} alCambiar={setInventario} errores={errores} ingreso={proceso.ingreso.inventario ?? []} />}

        {paso === 'firmas' && (
          <div className="grid gap-6 lg:grid-cols-2">
            <div className="flex flex-col gap-2">
              <span className="font-semibold">Entrega</span>
              {usuario.firma ? (
                <div className="flex h-36 items-center justify-center rounded-xl border border-linea bg-superficie-suave">
                  <img src={usuario.firma} alt={`Firma registrada de ${nombre}`} className="max-h-28 max-w-[90%]" />
                </div>
              ) : (
                <Button onPress={() => setFirmando('usuario')} className="flex h-36 cursor-pointer items-center justify-center gap-2 rounded-xl border-2 border-dashed border-borde bg-superficie-suave font-semibold text-marca hover:border-marca">
                  <PenLine size={20} aria-hidden="true" />
                  Firmar
                </Button>
              )}
              <p className="font-medium">{`${nombre}, C.C. ${usuario.documento}`}</p>
              {usuario.firma && (
                <p className="flex items-center gap-1.5 text-sm font-medium text-exito">
                  <Check size={16} aria-hidden="true" />
                  {`Firma registrada de ${nombre}`}
                </p>
              )}
            </div>
            <div className="flex flex-col gap-3">
              <span className="font-semibold">Recibe</span>
              <div className="fila-campos sm:grid-cols-2">
                <Campo nombre="recibe" etiqueta="Nombre" obligatorio valor={conductor.nombre} alCambiar={(nombre) => setConductor((c) => ({ ...c, nombre }))} error={errores.nombre} maximo={80} />
                <Campo nombre="cc" etiqueta="C.C." obligatorio valor={conductor.documento} alCambiar={(documento) => setConductor((c) => ({ ...c, documento: documento.replace(/[^\d.]/g, '') }))} error={errores.documento} modoTeclado="numeric" maximo={15} />
              </div>
              <Button
                onPress={() => setFirmando('conductor')}
                aria-label={conductor.imagen ? 'Firma de quien recibe: firmar de nuevo' : 'Firma de quien recibe'}
                className="flex h-36 cursor-pointer items-center justify-center rounded-xl border-2 border-dashed border-borde bg-superficie-suave hover:border-marca"
              >
                {conductor.imagen ? (
                  <img src={conductor.imagen} alt="" className="max-h-28 max-w-[90%]" />
                ) : (
                  <span className="flex items-center gap-2 font-semibold text-marca">
                    <PenLine size={20} aria-hidden="true" />
                    Firma de quien recibe
                  </span>
                )}
              </Button>
            </div>
          </div>
        )}
      </section>

      <div className="fixed inset-x-0 bottom-0 z-10 flex items-center justify-between gap-3 border-t border-linea bg-superficie px-4 py-3 lg:static lg:border-0 lg:bg-transparent lg:p-0">
        {indice > 0 ? (
          <Boton variante="secundario" onPress={() => irA(indice - 1)}>
            <ChevronLeft size={18} aria-hidden="true" />
            Anterior
          </Boton>
        ) : (
          <span />
        )}
        {paso === 'firmas' ? (
          <Boton isDisabled={!conductor.imagen || !usuario.firma} onPress={guardar}>
            Guardar y entregar vehículo
          </Boton>
        ) : (
          <Boton onPress={siguiente}>
            Siguiente
            <ChevronRight size={18} aria-hidden="true" />
          </Boton>
        )}
      </div>

      <AreaFirma
        abierta={firmando === 'conductor'}
        titulo="Firma de quien recibe el vehículo"
        alCerrar={() => setFirmando(null)}
        alAceptar={(imagen) => {
          setConductor((c) => ({ ...c, imagen }))
          setFirmando(null)
        }}
      />
      <AreaFirma
        abierta={firmando === 'usuario'}
        titulo={`Firma de ${nombre}`}
        alCerrar={() => setFirmando(null)}
        alAceptar={(imagen) => {
          ejecutar((d) => guardarFirmaUsuario(d, usuario.id, imagen))
          setFirmando(null)
        }}
      />
      <Ventana
        abierta={bloqueo.state === 'blocked'}
        alCerrar={() => bloqueo.reset?.()}
        titulo="Salir sin guardar"
        alerta
        acciones={
          <>
            <Boton variante="secundario" onPress={() => bloqueo.reset?.()}>
              Cancelar
            </Boton>
            <Boton variante="peligro" onPress={() => bloqueo.proceed?.()}>
              Salir
            </Boton>
          </>
        }
      >
        <p>Se perderá lo que registró. ¿Desea salir?</p>
      </Ventana>
    </div>
  )
}
