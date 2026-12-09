import { useCallback, useEffect, useRef, useState } from 'react'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { Navigate, useBlocker, useNavigate } from 'react-router'
import { mostrarAviso } from '../../componentes/Avisos'
import { BarraPasos } from '../../componentes/BarraPasos'
import { Boton } from '../../componentes/Boton'
import { irAlPrimerError } from '../../componentes/ConPie'
import { Ventana } from '../../componentes/Ventana'
import { Atras } from '../../componentes/Atras'
import { crearIngreso, type NuevoIngreso as DatosNuevoIngreso } from '../../datos/acciones'
import { useAlmacen, useUsuarioActual } from '../../datos/almacen'
import { puede } from '../../datos/permisos'
import type { Datos, Usuario } from '../../datos/tipos'
import { nombreCompleto } from '../../utiles/formato'
import { borradorInicial, consultaPendiente, consultar, contextoDe, hayDatos, NOMBRE_PASO, sedesDisponibles, validarPaso, type Borrador, type Errores, type IdPaso } from './borrador'
import { PasoFalla } from './PasoFalla'
import { PasoFirmas } from './PasoFirmas'
import { PasoFotos } from './PasoFotos'
import { PasoInventario } from './PasoInventario'
import { PasoVehiculo } from './PasoVehiculo'

export function NuevoIngreso() {
  const usuario = useUsuarioActual()
  const datos = useAlmacen((estado) => estado.datos)
  if (!usuario) return null
  if (!puede(usuario, 'ingreso_crear')) return <Navigate to="/" replace />
  return <Asistente datos={datos} usuario={usuario} />
}

function paraGuardar(datos: Datos, usuario: Usuario, borrador: Borrador): DatosNuevoIngreso {
  const ctx = contextoDe(datos, borrador)
  const v = ctx.vehiculo
  const n = borrador.noRegistrado
  return {
    sedeId: borrador.sedeId!,
    entidadId: borrador.entidadId!,
    vehiculoId: v?.id,
    vehiculo: v
      ? { placa: v.placa, sigla: v.sigla, marca: v.marca, linea: v.linea, clase: v.clase, modelo: v.modelo, color: v.color }
      : { placa: n.placa.trim(), sigla: n.sigla.trim() || undefined, marca: n.marca.trim(), linea: '', clase: n.clase.trim(), modelo: Number(n.modelo), color: n.color.trim() },
    vehiculoNoRegistrado: !v,
    vehiculoInactivo: Boolean(v && !v.activo),
    kilometraje: borrador.noEnciende ? undefined : Number(borrador.kilometraje),
    noEnciende: borrador.noEnciende,
    observacionNoEnciende: borrador.observacionNoEnciende.trim() || undefined,
    kilometrajeInferior: ctx.inferior && ctx.ultimo ? { observacion: borrador.observacionKm.trim() || undefined, ultimo: ctx.ultimo.kilometraje } : undefined,
    falla: borrador.falla.trim(),
    observacionesConductor: borrador.observaciones.trim() || undefined,
    ordenServicio: borrador.ordenServicio,
    fotos: borrador.fotos,
    inventario: ctx.pasos.includes('inventario')
      ? datos.inventario.filter((e) => e.activo).map((e) => ({ elementoId: e.id, valor: borrador.inventario[e.id]?.valor ?? 'na', observacion: borrador.inventario[e.id]?.observacion.trim() || undefined }))
      : undefined,
    firmaConductor: { imagen: borrador.conductor.imagen!, nombre: borrador.conductor.nombre.trim(), documento: borrador.conductor.documento.trim() },
    firmaAsesor: { imagen: borrador.firmaUsuario!, nombre: nombreCompleto(usuario), documento: usuario.documento },
  }
}

// REC-02: asistente de ingreso en página propia; se guarda solo al terminar el último paso, sin borradores.
function Asistente({ datos, usuario }: { datos: Datos; usuario: Usuario }) {
  const ejecutar = useAlmacen((estado) => estado.ejecutar)
  const navegar = useNavigate()
  const [borrador, setBorrador] = useState<Borrador>(() => borradorInicial(datos, usuario))
  const [indice, setIndice] = useState(0)
  const [errores, setErrores] = useState<Errores>({})
  const guardado = useRef(false)
  const titulo = useRef<HTMLHeadingElement>(null)
  const ctx = contextoDe(datos, borrador)
  const pasos = ctx.pasos
  const paso: IdPaso = pasos[Math.min(indice, pasos.length - 1)]
  const ultimo = indice >= pasos.length - 1
  const sedes = sedesDisponibles(datos, usuario)
  const sede = datos.sedes.find((s) => s.id === borrador.sedeId)
  const conDatos = hayDatos(borrador)

  const cambiar = useCallback((cambio: Partial<Borrador> | ((actual: Borrador) => Partial<Borrador>)) => {
    setBorrador((actual) => ({ ...actual, ...(typeof cambio === 'function' ? cambio(actual) : cambio) }))
  }, [])

  // Al corregir un dato, su error desaparece.
  useEffect(() => {
    setErrores((actuales) => {
      if (Object.keys(actuales).length === 0) return actuales
      const vigentes = validarPaso(datos, borrador, paso)
      const siguen = Object.fromEntries(Object.entries(actuales).filter(([clave]) => vigentes[clave]).map(([clave]) => [clave, vigentes[clave]]))
      return Object.keys(siguen).length === Object.keys(actuales).length ? actuales : siguen
    })
  }, [borrador, datos, paso])

  useEffect(() => {
    document.title = 'Nuevo ingreso'
  }, [])

  useEffect(() => {
    if (!conDatos) return
    const avisar = (evento: BeforeUnloadEvent) => {
      if (guardado.current) return
      evento.preventDefault()
    }
    window.addEventListener('beforeunload', avisar)
    return () => window.removeEventListener('beforeunload', avisar)
  }, [conDatos])

  const bloqueo = useBlocker(({ currentLocation, nextLocation }) => conDatos && !guardado.current && currentLocation.pathname !== nextLocation.pathname)

  const irAPaso = (nuevo: number) => {
    setIndice(nuevo)
    setErrores({})
    window.scrollTo({ top: 0 })
    window.requestAnimationFrame(() => titulo.current?.focus())
  }

  const siguiente = () => {
    if (paso === 'falla') cambiar({ kmRevisado: true })
    // Si la placa se escribió y aún no se buscó, Siguiente la busca antes de validar.
    let actual = borrador
    if (paso === 'vehiculo' && consultaPendiente(borrador)) {
      actual = consultar(datos, borrador)
      cambiar(actual)
    }
    const encontrados = validarPaso(datos, { ...actual, kmRevisado: true }, paso)
    setErrores(encontrados)
    if (Object.keys(encontrados).length > 0) return irAlPrimerError()
    irAPaso(indice + 1)
  }

  const guardar = () => {
    for (let i = 0; i < pasos.length; i++) {
      const encontrados = validarPaso(datos, borrador, pasos[i])
      if (Object.keys(encontrados).length > 0) {
        if (i !== indice) irAPaso(i)
        setErrores(encontrados)
        irAlPrimerError()
        return
      }
    }
    const nuevo = paraGuardar(datos, usuario, borrador)
    ejecutar((d, contexto) => crearIngreso(d, contexto, nuevo).datos)
    guardado.current = true
    navegar('/vehiculos-en-proceso')
    mostrarAviso('exito', 'Ingreso registrado')
    if (nuevo.ordenServicio.length === 0) mostrarAviso('alerta', 'Ingreso creado sin orden de servicio vinculada')
  }

  const firmasCompletas = Boolean(borrador.conductor.imagen && borrador.firmaUsuario)

  return (
    <div className="mx-auto flex w-full max-w-[60rem] flex-col gap-4">
      <div className="flex flex-col gap-1">
        <Atras to="/vehiculos-en-proceso" texto="Vehículos en proceso" />
        <h1 className="sr-only">Nuevo ingreso</h1>
        {sedes.length === 1 && sede && <p className="text-texto-sec">{`Sucursal de atención: ${sede.nombre}`}</p>}
      </div>

      <BarraPasos etiqueta="Pasos del ingreso" pasos={pasos.map((id) => NOMBRE_PASO[id])} actual={indice} />

      <section>
        <h2 ref={titulo} tabIndex={-1} className="mb-5 text-lg font-semibold outline-none">
          {NOMBRE_PASO[paso]}
        </h2>
        {paso === 'vehiculo' && <PasoVehiculo datos={datos} usuario={usuario} borrador={borrador} cambiar={cambiar} errores={errores} />}
        {paso === 'falla' && <PasoFalla datos={datos} usuario={usuario} borrador={borrador} cambiar={cambiar} errores={errores} />}
        {paso === 'fotos' && <PasoFotos usuario={usuario} borrador={borrador} cambiar={cambiar} errores={errores} />}
        {paso === 'inventario' && <PasoInventario datos={datos} inventario={borrador.inventario} alCambiar={(inventario) => cambiar({ inventario })} errores={errores} />}
        {paso === 'firmas' && <PasoFirmas datos={datos} usuario={usuario} borrador={borrador} cambiar={cambiar} errores={errores} sedeNombre={sede?.nombre} />}
      </section>

      <div className="sticky bottom-0 -mx-4 flex items-center justify-between gap-3 border-t border-linea bg-superficie px-4 py-3 lg:static lg:mx-0 lg:border-0 lg:bg-transparent lg:p-0">
        {indice > 0 ? (
          <Boton variante="secundario" onPress={() => irAPaso(indice - 1)}>
            <ChevronLeft size={18} aria-hidden="true" />
            Anterior
          </Boton>
        ) : (
          <span />
        )}
        {ultimo ? (
          <Boton isDisabled={!firmasCompletas} onPress={guardar} className="lg:px-6">
            Guardar
          </Boton>
        ) : (
          <Boton onPress={siguiente}>
            Siguiente
            <ChevronRight size={18} aria-hidden="true" />
          </Boton>
        )}
      </div>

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
