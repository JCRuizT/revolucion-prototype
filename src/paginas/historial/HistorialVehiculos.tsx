import { useEffect, useMemo, useState } from 'react'
import { ChevronDown, ChevronRight, Search } from 'lucide-react'
import { Link, useSearchParams } from 'react-router'
import { Button, Form, Input, SearchField } from 'react-aria-components'
import { Miniatura } from '../../componentes/Archivos'
import { Boton } from '../../componentes/Boton'
import { Seleccion } from '../../componentes/Seleccion'
import { useAlmacen, useUsuarioActual } from '../../datos/almacen'
import { nombreEstado } from '../../datos/estados'
import { buscarVehiculo, contratoDe, enAlcance, lineasAprobadas, lineasVigentes, ultimoControl, ultimoKilometraje } from '../../datos/procesos'
import type { Datos, Proceso, Usuario, Vehiculo } from '../../datos/tipos'
import { fecha, horasDeUso, kilometraje } from '../../utiles/formato'
import { CAMPO, claseBoton } from '../../componentes/estilos'
import { EstadoVacio } from '../../componentes/EstadoVacio'

const POR_PAGINA = 10

// SUP-03: historial de vehículos con buscador; se recuerda el vehículo consultado en la dirección.
export function HistorialVehiculos() {
  const datos = useAlmacen((estado) => estado.datos)
  const usuario = useUsuarioActual()
  const [parametros, setParametros] = useSearchParams()
  const placa = parametros.get('placa') ?? ''
  const [texto, setTexto] = useState(placa)
  const vehiculo = placa ? buscarVehiculo(datos, placa) : undefined
  const visible = vehiculo && usuario ? vehiculoVisible(datos, usuario, vehiculo) : false

  useEffect(() => {
    document.title = 'Historial de vehículos'
  }, [])

  if (!usuario) return null
  return (
    <div className="flex flex-col gap-5">
      <h1 className="sr-only">Historial de vehículos</h1>
      <Form
        onSubmit={(evento) => {
          evento.preventDefault()
          setParametros(texto.trim() ? { placa: texto.trim().toUpperCase() } : {})
        }}
        className="flex max-w-xl gap-2"
      >
        <SearchField value={texto} onChange={setTexto} aria-label="Placa o sigla" className="relative flex-1">
          <Search size={18} className="pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2 text-texto-sec" aria-hidden="true" />
          <Input placeholder="Placa o sigla" className={`${CAMPO} pr-3 pl-10 uppercase placeholder:normal-case`} />
        </SearchField>
        <Boton type="submit" isDisabled={!texto.trim()}>
          Consultar
        </Boton>
      </Form>
      {!placa && <EstadoVacio>Escriba la placa o la sigla del vehículo para ver sus ingresos al taller.</EstadoVacio>}
      {placa && (!vehiculo || !visible) && <p className="text-texto-sec">{`No encontramos un vehículo con la placa o sigla ${placa}${usuario.tipo === 'supervisor' ? ' en los contratos que supervisa' : ''}.`}</p>}
      {vehiculo && visible && <HistorialDelVehiculo key={vehiculo.id} datos={datos} usuario={usuario} vehiculo={vehiculo} />}
    </div>
  )
}

function vehiculoVisible(datos: Datos, usuario: Usuario, vehiculo: Vehiculo): boolean {
  if (usuario.tipo !== 'supervisor') return true
  return datos.vinculaciones.some((v) => v.vehiculoId === vehiculo.id && usuario.contratos.includes(v.contratoId))
}

// Ingresos del vehículo que el usuario puede ver; los anulados no cuentan (REC-09 punto 7).
export function ingresosDelVehiculo(datos: Datos, usuario: Usuario, vehiculo: Vehiculo): Proceso[] {
  return datos.procesos
    .filter((p) => p.vehiculoId === vehiculo.id && p.estado !== 'anulado' && enAlcance(datos, usuario, p))
    .sort((a, b) => b.fechaIngreso.localeCompare(a.fechaIngreso))
}

export function HistorialDelVehiculo({ datos, usuario, vehiculo, conEncabezado = true }: { datos: Datos; usuario: Usuario; vehiculo: Vehiculo; conEncabezado?: boolean }) {
  const ingresos = useMemo(() => ingresosDelVehiculo(datos, usuario, vehiculo), [datos, usuario, vehiculo])
  const [contrato, setContrato] = useState('todos')
  const [anio, setAnio] = useState('todos')
  const [cantidad, setCantidad] = useState(POR_PAGINA)
  const [abiertos, setAbiertos] = useState<string[]>(() => (ingresos[0] ? [ingresos[0].id] : []))
  const ultimo = ultimoKilometraje(datos, vehiculo.id)
  const uso = (valor: number) => (vehiculo.horometro ? horasDeUso(valor) : kilometraje(valor))
  const contratos = [...new Set(ingresos.map((p) => contratoDe(datos, p)?.id).filter((id): id is string => Boolean(id)))]
  const anios = [...new Set(ingresos.map((p) => p.fechaIngreso.slice(0, 4)))]
  const filtrados = ingresos.filter((p) => (contrato === 'todos' || contratoDe(datos, p)?.id === contrato) && (anio === 'todos' || p.fechaIngreso.startsWith(anio)))
  const mostrados = filtrados.slice(0, cantidad)

  return (
    <div className="flex flex-col gap-4">
      {conEncabezado && (
        <section aria-label="Datos del vehículo" className="flex flex-wrap items-end justify-between gap-x-8 gap-y-3 ">
          <div className="flex flex-col gap-0.5">
            <p className="text-xl font-semibold tracking-wide">
              {vehiculo.placa}
              {vehiculo.sigla && <span className="ml-2 text-base font-normal text-texto-sec">{`Sigla ${vehiculo.sigla}`}</span>}
            </p>
            <p className="font-medium">{`${vehiculo.marca} ${vehiculo.linea}, ${vehiculo.clase}, modelo ${vehiculo.modelo}, color ${vehiculo.color.toLowerCase()}`}</p>
            <p className="text-texto-sec">{ultimo ? `${vehiculo.horometro ? 'Últimas horas de uso' : 'Último kilometraje'}: ${uso(ultimo.kilometraje)} (${fecha(ultimo.fecha)})` : 'Sin kilometraje registrado'}</p>
          </div>
          <p className="text-lg font-semibold">{`${ingresos.length} ${ingresos.length === 1 ? 'ingreso' : 'ingresos'} al taller`}</p>
        </section>
      )}

      {ingresos.length > 0 && (
        <div className="flex flex-wrap gap-3">
          <Seleccion
            etiqueta="Contrato"
            opciones={[{ id: 'todos', nombre: 'Todos los contratos' }, ...contratos.map((id) => ({ id, nombre: datos.contratos.find((c) => c.id === id)?.numero ?? id }))]}
            valor={contrato}
            alCambiar={setContrato}
            className="w-64"
          />
          <Seleccion etiqueta="Año" opciones={[{ id: 'todos', nombre: 'Todos' }, ...anios.map((a) => ({ id: a, nombre: a }))]} valor={anio} alCambiar={setAnio} className="w-40" />
        </div>
      )}

      {filtrados.length === 0 ? (
        <EstadoVacio>{ingresos.length === 0 ? 'El vehículo aún no tiene ingresos al taller.' : 'No hay ingresos con estos filtros.'}</EstadoVacio>
      ) : (
        <ol className="flex flex-col gap-3">
          {mostrados.map((p) => (
            <Ingreso
              key={p.id}
              datos={datos}
              usuario={usuario}
              proceso={p}
              uso={uso}
              abierto={abiertos.includes(p.id)}
              alternar={() => setAbiertos((actual) => (actual.includes(p.id) ? actual.filter((x) => x !== p.id) : [...actual, p.id]))}
            />
          ))}
        </ol>
      )}
      {filtrados.length > mostrados.length && (
        <Boton variante="secundario" className="self-center" onPress={() => setCantidad((c) => c + POR_PAGINA)}>
          Ver más ingresos
        </Boton>
      )}
    </div>
  )
}

function Ingreso({ datos, usuario, proceso, uso, abierto, alternar }: { datos: Datos; usuario: Usuario; proceso: Proceso; uso: (n: number) => string; abierto: boolean; alternar: () => void }) {
  const contrato = contratoDe(datos, proceso)
  const entidad = datos.entidades.find((e) => e.id === proceso.entidadId)
  const control = ultimoControl(proceso)
  const supervisor = usuario.tipo === 'supervisor'
  const diagnosticos = proceso.diagnosticos.filter((d) => d.estado === 'registrado')
  const aprobadas = lineasAprobadas(proceso)
  const noContemplados = lineasVigentes(proceso).filter((l) => l.origen === 'no_contemplado')
  const resultadoControl = control?.completado ? (control.verificaciones.every((v) => v.marcada) ? 'Completo' : 'Con casillas sin marcar') : undefined
  const salida = proceso.salida ? `salida ${fecha(proceso.salida.fecha)}` : proceso.estado === 'entregado' ? 'entregado' : 'en proceso'
  const idDetalle = `detalle-${proceso.id}`
  const ESTADO_LINEA = { pendiente: 'Pendiente de respuesta', aprobado: 'Autorizado', rechazado: 'No autorizado' }

  return (
    <li className="rounded-xl border border-linea bg-superficie">
      <Button onPress={alternar} aria-expanded={abierto} aria-controls={idDetalle} className="flex w-full cursor-pointer items-start gap-3 px-4 py-3.5 text-left   lg:px-5">
        {abierto ? <ChevronDown size={20} className="mt-0.5 shrink-0 text-texto-sec" aria-hidden="true" /> : <ChevronRight size={20} className="mt-0.5 shrink-0 text-texto-sec" aria-hidden="true" />}
        <span className="flex min-w-0 flex-1 flex-col gap-1 lg:flex-row lg:flex-wrap lg:items-baseline lg:gap-x-6">
          <span className="font-semibold">{`Ingreso ${fecha(proceso.fechaIngreso)}, ${salida}`}</span>
          <span className="text-texto-sec">{proceso.ot ? `OT ${proceso.ot.numero}` : 'Sin orden de trabajo'}</span>
          <span className="text-texto-sec">{`${entidad?.nombreCorto ?? ''}${contrato ? ` ${contrato.numero}` : ''}`}</span>
          <span className="text-texto-sec">{proceso.ingreso.kilometraje !== undefined ? uso(proceso.ingreso.kilometraje) : 'No encendía'}</span>
          <span className="font-medium">{nombreEstado(proceso.estado)}</span>
          {resultadoControl && <span className="text-texto-sec">{`Control de calidad: ${resultadoControl}`}</span>}
        </span>
      </Button>
      {abierto && (
        <div id={idDetalle} className="flex flex-col gap-3 border-t border-linea px-4 py-4 lg:px-5 lg:pl-12">
          <p>
            <span className="text-texto-sec">Falla según el conductor: </span>
            {proceso.ingreso.falla}
          </p>
          <div className="flex flex-col gap-2">
            <p>
              <span className="text-texto-sec">Diagnósticos: </span>
              {diagnosticos.length === 0 ? 'sin diagnóstico registrado' : diagnosticos.length}
            </p>
            {diagnosticos.length > 0 && (
              <div className="flex flex-wrap gap-1.5">
                {diagnosticos.flatMap((d) => d.fotos.slice(0, 1).map((foto) => <Miniatura key={foto.id} archivo={foto} etiqueta={`Foto del diagnóstico ${d.numero}`} tamano="h-12 w-16" />))}
              </div>
            )}
          </div>
          {aprobadas.length > 0 ? (
            <div>
              <p className="text-texto-sec">{`Trabajos y repuestos aprobados: ${aprobadas.length}`}</p>
              <ul className="mt-1 flex flex-col gap-0.5 pl-1">
                {aprobadas.map((l) => (
                  <li key={l.id} className="flex justify-between gap-4">
                    <span>{l.descripcion}</span>
                    <span className="shrink-0 text-texto-sec">{l.cantidadAprobada ?? l.cantidad}</span>
                  </li>
                ))}
              </ul>
            </div>
          ) : (
            <p className="text-texto-sec">Sin trabajos ni repuestos aprobados</p>
          )}
          {noContemplados.length > 0 && (
            <p>
              <span className="text-texto-sec">No contemplados: </span>
              {noContemplados.map((l) => `${l.descripcion} (${ESTADO_LINEA[l.respuesta]})`).join(', ')}
            </p>
          )}
          <p>
            <span className="text-texto-sec">Control de calidad: </span>
            {resultadoControl ?? 'pendiente'}
          </p>
          <Link to={`/procesos/${proceso.id}`} className={`${claseBoton('secundario')} self-start`}>
            {supervisor ? 'Ver expediente en solo consulta' : 'Ver expediente'}
          </Link>
        </div>
      )}
    </li>
  )
}
