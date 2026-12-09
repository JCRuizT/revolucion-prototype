import { useEffect, type ReactNode } from 'react'
import { CircleCheck, LoaderCircle, TriangleAlert } from 'lucide-react'
import { Form } from 'react-aria-components'
import { ConAvisos, type EntradaAviso } from '../../componentes/AvisosEnLinea'
import { Campo } from '../../componentes/Campo'
import { Seleccion } from '../../componentes/Seleccion'
import { nombreEstado } from '../../datos/estados'
import { buscarVehiculo, procesosActivosDelVehiculo } from '../../datos/procesos'
import type { Datos, Usuario } from '../../datos/tipos'
import { fecha } from '../../utiles/formato'
import {
  consultaPendiente,
  consultar,
  contextoDe,
  reiniciarConsulta,
  sedesDisponibles,
  textoUltimo,
  type Borrador,
  type Errores,
  type VehiculoNoRegistrado,
} from './borrador'

interface PropiedadesPaso {
  datos: Datos
  usuario: Usuario
  borrador: Borrador
  cambiar: (cambio: Partial<Borrador> | ((actual: Borrador) => Partial<Borrador>)) => void
  errores: Errores
}

// Cuánto se espera antes de buscar solo: si la placa ya existe se busca casi al instante; si no existe se da tiempo
// a seguir escribiendo antes de decir que no está registrada (Enter o salir del campo buscan de inmediato).
const ESPERA_ENCONTRADO = 300
const ESPERA_SIN_RESULTADO = 1200

// REC-02 punto 3, REC-03 y MAE-03: sede de atención, consulta por placa o sigla, datos del vehículo y entidad.
export function PasoVehiculo({ datos, usuario, borrador, cambiar, errores }: PropiedadesPaso) {
  const pendiente = consultaPendiente(borrador)
  useEffect(() => {
    if (!pendiente) return
    const espera = buscarVehiculo(datos, borrador.consulta) ? ESPERA_ENCONTRADO : ESPERA_SIN_RESULTADO
    const temporizador = window.setTimeout(() => cambiar((actual) => consultar(datos, actual)), espera)
    return () => window.clearTimeout(temporizador)
  }, [pendiente, borrador.consulta, datos, cambiar])

  const sedes = sedesDisponibles(datos, usuario)
  const ctx = contextoDe(datos, borrador)
  const vehiculo = ctx.vehiculo
  const placa = vehiculo?.placa || borrador.noRegistrado.placa || borrador.consultada || ''
  const activos = borrador.consultada ? procesosActivosDelVehiculo(datos, placa, vehiculo?.id) : []
  const entidades = ctx.entidadesPosibles.map((id) => datos.entidades.find((e) => e.id === id)!).filter(Boolean)
  const textoProceso = (p: (typeof activos)[number]) => (p.ot ? `${nombreEstado(p.estado)} (OT ${p.ot.numero})` : nombreEstado(p.estado))
  // PAT-06: un solo aviso va como etiqueta sobre el recuadro de los datos; varios, como panel de filas.
  const avisos: EntradaAviso[] = []
  if (borrador.consultada && vehiculo && !vehiculo.activo) {
    avisos.push(
      `Vehículo inactivo (motivo: ${vehiculo.inactivacion?.motivo ?? 'sin motivo registrado'}${vehiculo.inactivacion ? `, ${fecha(vehiculo.inactivacion.fecha)}` : ''}). Puede registrar el ingreso.`,
    )
  }
  if (borrador.consultada && !vehiculo) {
    avisos.push('Vehículo no registrado. Escriba sus datos básicos.')
  }
  if (activos.length === 1) avisos.push(`El vehículo tiene 1 proceso activo: ${textoProceso(activos[0])}`)
  if (activos.length > 1) avisos.push({ texto: `El vehículo tiene ${activos.length} procesos activos:`, detalles: activos.map(textoProceso) })
  const cambiarNoRegistrado = (campo: keyof VehiculoNoRegistrado, valor: string) =>
    cambiar({ noRegistrado: { ...borrador.noRegistrado, [campo]: campo === 'placa' || campo === 'marca' || campo === 'sigla' ? valor.toUpperCase() : valor } })

  const buscarYa = () => {
    if (pendiente) cambiar((actual) => consultar(datos, actual))
  }
  // Estado de la búsqueda dentro del campo; el lector de pantalla lo anuncia sin quitar el foco.
  let estadoDeLaConsulta: ReactNode = null
  if (pendiente) {
    estadoDeLaConsulta = (
      <span role="status" className="flex items-center gap-1.5 text-sm text-texto-sec">
        <LoaderCircle size={16} className="animate-spin motion-reduce:animate-none" aria-hidden="true" />
        Buscando
      </span>
    )
  } else if (borrador.consultada && vehiculo?.activo) {
    estadoDeLaConsulta = (
      <span role="status" className="flex items-center gap-1.5 text-sm font-medium text-exito">
        <CircleCheck size={16} aria-hidden="true" />
        Encontrado
      </span>
    )
  } else if (borrador.consultada) {
    estadoDeLaConsulta = (
      <span role="status" className="flex items-center gap-1.5 text-sm font-medium text-alerta-texto">
        <TriangleAlert size={16} aria-hidden="true" />
        {vehiculo ? 'Inactivo' : 'No registrado'}
      </span>
    )
  }

  return (
    <div className="flex flex-col gap-5">
      {sedes.length > 1 && (
        <Seleccion
          etiqueta="Sede de atención"
          obligatorio
          opciones={sedes.map((s) => ({ id: s.id, nombre: s.nombre }))}
          valor={borrador.sedeId}
          alCambiar={(sedeId) => cambiar({ sedeId })}
          error={errores.sede}
          className="max-w-sm"
        />
      )}
      <Form
        onSubmit={(evento) => {
          evento.preventDefault()
          buscarYa()
        }}
        className="sm:w-80"
      >
        <Campo
          nombre="consulta"
          etiqueta="Placa o sigla"
          obligatorio
          valor={borrador.consulta}
          alCambiar={(consulta) => {
            const texto = consulta.toUpperCase()
            cambiar(texto.trim() === borrador.consultada ? { consulta: texto } : { consulta: texto, ...reiniciarConsulta() })
          }}
          alSalir={buscarYa}
          error={errores.consulta}
          marcador="Por ejemplo, KGG655"
          maximo={12}
          adorno={estadoDeLaConsulta}
        />
      </Form>

      {borrador.consultada && (
        <ConAvisos avisos={avisos}>
          {vehiculo ? (
            <section aria-label="Datos del vehículo" className="flex flex-col gap-3">
              <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
                <span className="text-xl font-semibold tracking-wide">{vehiculo.placa}</span>
                {vehiculo.sigla && <span className="text-texto-sec">{`Sigla ${vehiculo.sigla}`}</span>}
              </div>
              <p className="font-medium">{`${vehiculo.marca} ${vehiculo.linea}, ${vehiculo.clase}, modelo ${vehiculo.modelo}, color ${vehiculo.color.toLowerCase()}`}</p>
              <p>
                <span className="text-texto-sec">{ctx.horometro ? 'Últimas horas de uso: ' : 'Último kilometraje: '}</span>
                <span className="font-semibold">{ctx.ultimo ? textoUltimo(ctx.ultimo, ctx.formatoUso) : 'Primer ingreso del vehículo'}</span>
              </p>
            </section>
          ) : (
            <section aria-label="Vehículo no registrado" className="flex flex-col gap-4">
              <div className="fila-campos sm:grid-cols-2 lg:grid-cols-3">
                <Campo nombre="placa" etiqueta="Placa" obligatorio valor={borrador.noRegistrado.placa} alCambiar={(v) => cambiarNoRegistrado('placa', v)} error={errores.placa} maximo={8} />
                <Campo nombre="sigla" etiqueta="Sigla" valor={borrador.noRegistrado.sigla} alCambiar={(v) => cambiarNoRegistrado('sigla', v)} maximo={12} />
                <Campo nombre="marca" etiqueta="Marca" obligatorio valor={borrador.noRegistrado.marca} alCambiar={(v) => cambiarNoRegistrado('marca', v)} error={errores.marca} maximo={40} />
                <Campo nombre="clase" etiqueta="Clase" obligatorio valor={borrador.noRegistrado.clase} alCambiar={(v) => cambiarNoRegistrado('clase', v)} error={errores.clase} marcador="Por ejemplo, Camioneta" maximo={40} />
                <Campo nombre="modelo" etiqueta="Modelo" obligatorio valor={borrador.noRegistrado.modelo} alCambiar={(v) => cambiarNoRegistrado('modelo', v.replace(/\D/g, ''))} error={errores.modelo} modoTeclado="numeric" maximo={4} marcador="Año" />
                <Campo nombre="color" etiqueta="Color" obligatorio valor={borrador.noRegistrado.color} alCambiar={(v) => cambiarNoRegistrado('color', v)} error={errores.color} maximo={30} />
              </div>
            </section>
          )}
        </ConAvisos>
      )}

      {borrador.consultada &&
        (vehiculo && entidades.length === 1 && ctx.entidadesPosibles.length === 1 && datos.vinculaciones.some((v) => v.vehiculoId === vehiculo.id && v.activa) ? (
          <div className="flex flex-col gap-0.5">
            <span className="font-medium">Entidad</span>
            <span className="text-lg font-semibold">{entidades[0].nombre}</span>
          </div>
        ) : (
          <Seleccion
            etiqueta="Entidad"
            obligatorio
            opciones={entidades.map((e) => ({ id: e.id, nombre: e.nombre }))}
            valor={borrador.entidadId}
            alCambiar={(entidadId) => cambiar({ entidadId })}
            error={errores.entidad}
            className="max-w-md"
          />
        ))}
    </div>
  )
}
