import { useEffect, useState, type ReactNode } from 'react'
import { TriangleAlert } from 'lucide-react'
import { Link, Navigate, useNavigate, useParams, useSearchParams } from 'react-router'
import { Tab, TabList, TabPanel, Tabs, ToggleButton } from 'react-aria-components'
import { AreaTexto } from '../../componentes/AreaTexto'
import { mostrarAviso } from '../../componentes/Avisos'
import { Boton } from '../../componentes/Boton'
import { FilaLista, MenuFila, PanelFicha as Panel } from '../../componentes/PanelFicha'
import { Campo } from '../../componentes/Campo'
import { PanelAvisos } from '../../componentes/AvisosEnLinea'
import { Ventana } from '../../componentes/Ventana'
import { VentanaMotivo } from '../../componentes/VentanaMotivo'
import { Atras } from '../../componentes/Atras'
import {
  corregirKilometraje,
  desvincular,
  eliminarVehiculo,
  inactivarVehiculo,
  modificarVehiculo,
  modificarVinculacion,
  motivoNoDesvincular,
  motivoNoEliminar,
  motivoNoInactivar,
  reactivarVehiculo,
  revisarAlertaKilometraje,
  vincularContrato,
  duplicado,
} from '../../datos/acciones-vehiculos'
import { useAlmacen, useUsuarioActual } from '../../datos/almacen'
import { puede } from '../../datos/permisos'
import { categoriasDe, vinculacionConCategoria } from '../../datos/procesos'
import type { Datos, RegistroKilometraje, Usuario, Vehiculo, Vinculacion } from '../../datos/tipos'
import { fecha, fechaHora, horasDeUso, kilometraje, nombreCompleto, numero } from '../../utiles/formato'
import { HistorialDelVehiculo } from '../historial/HistorialVehiculos'
import { irAlPrimerError } from '../../componentes/ConPie'
import { aBorrador, aDatosVehiculo, campoRepetido, CamposVehiculo, CamposVinculacion, validarVehiculo, validarVinculacion, type BorradorVehiculo, type BorradorVinculacion } from './FormularioVehiculo'
import { EncabezadoDeFicha } from '../../componentes/EncabezadoDeFicha'
import { EstadoVacio } from '../../componentes/EstadoVacio'
import { AccionSeccion } from '../../componentes/PanelFicha'
import { LISTA_PESTANAS, PESTANA, claseBoton } from '../../componentes/estilos'

type IdPestana = 'kilometraje' | 'procesos' | 'cambios'
const PESTANAS: IdPestana[] = ['kilometraje', 'procesos', 'cambios']

export function FichaVehiculo() {
  const { id } = useParams()
  const datos = useAlmacen((estado) => estado.datos)
  const usuario = useUsuarioActual()
  const vehiculo = datos.vehiculos.find((v) => v.id === id)
  if (!usuario) return null
  if (!puede(usuario, 'vehiculos_consultar')) return <Navigate to="/" replace />
  if (!vehiculo) {
    return (
      <div className="flex flex-col items-start gap-4 ">
        <h1 className="titulo-pagina ">No encontramos este vehículo</h1>
        <p className="text-texto-sec">Puede que se haya eliminado por haberse registrado por error.</p>
        <Link to="/vehiculos" className={claseBoton('principal')}>
          Ir a Vehículos
        </Link>
      </div>
    )
  }
  return <Ficha datos={datos} usuario={usuario} vehiculo={vehiculo} />
}

type Ventanas = 'modificar' | 'inactivar' | 'reactivar' | 'eliminar' | 'vincular' | { tipo: 'vinculacion'; vinculacion: Vinculacion } | { tipo: 'desvincular'; vinculacion: Vinculacion } | { tipo: 'corregir'; registro: RegistroKilometraje } | { tipo: 'revisar'; registro: RegistroKilometraje } | null

// VEH-01: ficha del vehículo en página propia. Los datos y los contratos van juntos arriba; los historiales (kilometraje, procesos y cambios) van en pestañas.
function Ficha({ datos, usuario, vehiculo }: { datos: Datos; usuario: Usuario; vehiculo: Vehiculo }) {
  const ejecutar = useAlmacen((estado) => estado.ejecutar)
  const navegar = useNavigate()
  const [parametros, setParametros] = useSearchParams()
  const [ventana, setVentana] = useState<Ventanas>(null)
  const hayCambios = datos.historialVehiculos.some((e) => e.vehiculoId === vehiculo.id)
  const pedida = parametros.get('pestana') as IdPestana
  const pestana: IdPestana = PESTANAS.includes(pedida) && (pedida !== 'cambios' || hayCambios) ? pedida : 'kilometraje'
  const cerrar = () => setVentana(null)

  useEffect(() => {
    document.title = `Vehículo ${vehiculo.placa}`
  }, [vehiculo.placa])

  const acciones: ReactNode = (
    <div className="flex flex-wrap gap-2">
      {puede(usuario, 'vehiculo_modificar', 'modificar') && (
        <Boton variante="secundario" onPress={() => setVentana('modificar')}>
          Modificar
        </Boton>
      )}
      {puede(usuario, 'vehiculo_modificar', 'inactivar') &&
        (vehiculo.activo ? (
          <Boton variante="secundario" onPress={() => setVentana('inactivar')}>
            Inactivar
          </Boton>
        ) : (
          <Boton variante="secundario" onPress={() => setVentana('reactivar')}>
            Reactivar
          </Boton>
        ))}
      {puede(usuario, 'vehiculo_modificar', 'eliminar') && (
        <MenuFila etiqueta="Más acciones del vehículo" acciones={[{ id: 'eliminar', texto: 'Eliminar', peligro: true, alElegir: () => setVentana('eliminar') }]} />
      )}
    </div>
  )

  return (
    <div className="mx-auto flex w-full max-w-[80rem] flex-col gap-4">
      <Atras to="/vehiculos" texto="Vehículos" />
      <EncabezadoDeFicha
        titulo={vehiculo.placa}
        estado={vehiculo.activo ? 'Activo' : 'Inactivo'}
        subtitulo={`${vehiculo.marca} ${vehiculo.linea}, ${vehiculo.clase}, modelo ${vehiculo.modelo}`}
        acciones={acciones}
      />

      <div className="flex flex-col gap-4 lg:flex-row lg:items-stretch">
        <Panel titulo="Datos del vehículo" className="lg:flex-[1.15]">
          <dl className="grid grid-cols-2 gap-x-4 gap-y-3.5 @[26rem]:grid-cols-3 @[26rem]:gap-x-6 @[40rem]:grid-cols-4">
            {(
              [
                ['Placa', vehiculo.placa],
                ['Sigla', vehiculo.sigla ?? 'Sin sigla'],
                ['Marca', vehiculo.marca],
                ['Línea', vehiculo.linea],
                ['Clase', vehiculo.clase],
                ['Modelo', String(vehiculo.modelo)],
                ['Color', vehiculo.color],
                ['Cilindraje', vehiculo.cilindraje ? `${numero(vehiculo.cilindraje)} c.c.` : 'Sin registrar'],
                ['Tipo de combustible', vehiculo.combustible ?? 'Sin registrar'],
                ['VIN', vehiculo.vin ?? 'Sin registrar'],
                ['Número de motor', vehiculo.motor ?? 'Sin registrar'],
                ['Usa horómetro', vehiculo.horometro ? 'Sí' : 'No'],
                ...(vehiculo.inactivacion ? ([['Inactivo desde', `${fecha(vehiculo.inactivacion.fecha)}: ${vehiculo.inactivacion.motivo}`]] as [string, string][]) : []),
              ] as [string, string][]
            ).map(([etiqueta, valor]) => (
              <div key={etiqueta} className="flex min-w-0 flex-col gap-0.5">
                <dt className="text-sm text-texto-sec">{etiqueta}</dt>
                <dd className="font-medium break-words">{valor}</dd>
              </div>
            ))}
          </dl>
        </Panel>
        <Contratos datos={datos} usuario={usuario} vehiculo={vehiculo} alVincular={() => setVentana('vincular')} alModificar={(vinculacion) => setVentana({ tipo: 'vinculacion', vinculacion })} alDesvincular={(vinculacion) => setVentana({ tipo: 'desvincular', vinculacion })} />
      </div>

      <Tabs selectedKey={pestana} onSelectionChange={(clave) => setParametros({ pestana: String(clave) }, { replace: true })} className="flex flex-col overflow-clip rounded-xl border border-linea bg-superficie">
        <TabList aria-label="Secciones del vehículo" className={`${LISTA_PESTANAS} border-b border-linea px-2 lg:px-4`}>
          {[
            ['kilometraje', vehiculo.horometro ? 'Horas de uso' : 'Kilometraje'],
            ['procesos', 'Procesos'],
            ...(hayCambios ? [['cambios', 'Cambios']] : []),
          ].map(([idPestana, nombre]) => (
            <Tab key={idPestana} id={idPestana} className={PESTANA}>
              {nombre}
            </Tab>
          ))}
        </TabList>
        <TabPanel id="kilometraje" className="outline-none">
          <Kilometraje
            datos={datos}
            usuario={usuario}
            vehiculo={vehiculo}
            soloAlertasInicial={parametros.get('alerta') === '1'}
            alCorregir={(registro) => setVentana({ tipo: 'corregir', registro })}
            alRevisar={(registro) => setVentana({ tipo: 'revisar', registro })}
          />
        </TabPanel>
        <TabPanel id="procesos" className="p-4 outline-none lg:px-5">
          <HistorialDelVehiculo datos={datos} usuario={usuario} vehiculo={vehiculo} conEncabezado={false} />
        </TabPanel>
        {hayCambios && (
          <TabPanel id="cambios" className="outline-none">
            <HistoricoVehiculo datos={datos} vehiculo={vehiculo} />
          </TabPanel>
        )}
      </Tabs>

      {ventana === 'modificar' && <ModificarVehiculo datos={datos} vehiculo={vehiculo} alCerrar={cerrar} />}
      {ventana === 'inactivar' &&
        (motivoNoInactivar(datos, vehiculo.id) ? (
          <Aviso titulo={`Inactivar ${vehiculo.placa}`} texto={motivoNoInactivar(datos, vehiculo.id)!} alCerrar={cerrar} />
        ) : (
          <VentanaMotivo
            abierta
            alCerrar={cerrar}
            titulo={`Inactivar ${vehiculo.placa}`}
            aviso="Sus vinculaciones activas quedarán inactivas"
            usuarioId={usuario.id}
            peligro
            textoConfirmar="Inactivar"
            alConfirmar={({ motivo }) => {
              ejecutar((d, ctx) => inactivarVehiculo(d, ctx, vehiculo.id, motivo))
              mostrarAviso('exito', `Vehículo ${vehiculo.placa} inactivado`)
              cerrar()
            }}
          />
        ))}
      {ventana === 'reactivar' && (
        <VentanaMotivo
          abierta
          alCerrar={cerrar}
          titulo={`Reactivar ${vehiculo.placa}`}
          usuarioId={usuario.id}
          textoConfirmar="Reactivar"
          alConfirmar={({ motivo }) => {
            ejecutar((d, ctx) => reactivarVehiculo(d, ctx, vehiculo.id, motivo))
            mostrarAviso('exito', `Vehículo ${vehiculo.placa} reactivado`)
            cerrar()
          }}
        />
      )}
      {ventana === 'eliminar' &&
        (motivoNoEliminar(datos, vehiculo.id) ? (
          <Aviso titulo={`Eliminar ${vehiculo.placa}`} texto={motivoNoEliminar(datos, vehiculo.id)!} alCerrar={cerrar} />
        ) : (
          <VentanaMotivo
            abierta
            alCerrar={cerrar}
            titulo={`Eliminar ${vehiculo.placa}`}
            usuarioId={usuario.id}
            peligro
            textoConfirmar="Eliminar"
            alConfirmar={({ motivo }) => {
              ejecutar((d, ctx) => eliminarVehiculo(d, ctx, vehiculo.id, motivo))
              mostrarAviso('exito', `Vehículo ${vehiculo.placa} eliminado`)
              navegar('/vehiculos')
            }}
          />
        ))}
      {ventana === 'vincular' && <VincularContrato datos={datos} vehiculo={vehiculo} alCerrar={cerrar} />}
      {typeof ventana === 'object' && ventana?.tipo === 'vinculacion' && <ModificarVinculacion datos={datos} usuario={usuario} vinculacion={ventana.vinculacion} alCerrar={cerrar} />}
      {typeof ventana === 'object' && ventana?.tipo === 'desvincular' &&
        (motivoNoDesvincular(datos, ventana.vinculacion) ? (
          <Aviso titulo="Desvincular" texto={motivoNoDesvincular(datos, ventana.vinculacion)!} alCerrar={cerrar} />
        ) : (
          <VentanaMotivo
            abierta
            alCerrar={cerrar}
            titulo={`Desvincular del contrato ${datos.contratos.find((c) => c.id === ventana.vinculacion.contratoId)?.numero}`}
            usuarioId={usuario.id}
            peligro
            textoConfirmar="Desvincular"
            alConfirmar={({ motivo }) => {
              ejecutar((d, ctx) => desvincular(d, ctx, ventana.vinculacion.id, motivo))
              mostrarAviso('exito', 'Vehículo desvinculado del contrato')
              cerrar()
            }}
          />
        ))}
      {typeof ventana === 'object' && ventana?.tipo === 'corregir' && <CorregirKilometraje vehiculo={vehiculo} registro={ventana.registro} alCerrar={cerrar} />}
      {typeof ventana === 'object' && ventana?.tipo === 'revisar' && (
        <VentanaMotivo
          abierta
          alCerrar={cerrar}
          titulo="Marcar la alerta como revisada"
          etiquetaMotivo="Observación"
          usuarioId={usuario.id}
          alConfirmar={({ motivo }) => {
            ejecutar((d, ctx) => revisarAlertaKilometraje(d, ctx, ventana.registro.id, motivo))
            mostrarAviso('exito', 'Alerta marcada como revisada')
            cerrar()
          }}
        />
      )}
    </div>
  )
}

function Aviso({ titulo, texto, alCerrar }: { titulo: string; texto: string; alCerrar: () => void }) {
  return (
    <Ventana abierta alCerrar={alCerrar} titulo={titulo} alerta acciones={<Boton onPress={alCerrar}>Entendido</Boton>}>
      <PanelAvisos avisos={[texto]} />
    </Ventana>
  )
}

function HistoricoVehiculo({ datos, vehiculo }: { datos: Datos; vehiculo: Vehiculo }) {
  const eventos = datos.historialVehiculos.filter((e) => e.vehiculoId === vehiculo.id).sort((a, b) => b.fecha.localeCompare(a.fecha))
  return (
    <div className="px-4 pb-1 lg:px-5">
      <ul className="flex flex-col">
        {eventos.map((e, i) => {
          const autor = datos.usuarios.find((u) => u.id === e.usuarioId)
          return (
            <FilaLista key={e.id} primera={i === 0}>
              <span className="font-semibold">
                {e.descripcion}
                {e.anterior !== undefined && <span className="font-normal">{`: de ${e.anterior} a ${e.nuevo}`}</span>}
              </span>
              <span className="text-sm text-texto-sec">{`${fechaHora(e.fecha)}${autor ? `, ${nombreCompleto(autor)}` : ''}`}</span>
              {e.observacion && <span className="text-sm text-texto-sec">{e.observacion}</span>}
            </FilaLista>
          )
        })}
      </ul>
    </div>
  )
}

function Contratos({ datos, usuario, vehiculo, alVincular, alModificar, alDesvincular }: { datos: Datos; usuario: Usuario; vehiculo: Vehiculo; alVincular: () => void; alModificar: (v: Vinculacion) => void; alDesvincular: (v: Vinculacion) => void }) {
  const vinculaciones = datos.vinculaciones.filter((v) => v.vehiculoId === vehiculo.id).sort((a, b) => Number(b.activa) - Number(a.activa))
  const puedeVincular = puede(usuario, 'vehiculo_vincular') && vehiculo.activo
  return (
    <Panel titulo="Contratos" className="lg:flex-1" accion={puedeVincular ? <AccionSeccion texto="Vincular a contrato" alPresionar={alVincular} /> : undefined}>
      {vinculaciones.length === 0 ? (
        <EstadoVacio sinCaja>El vehículo no tiene vinculaciones.</EstadoVacio>
      ) : (
        <ul className="flex flex-col">
          {vinculaciones.map((v, i) => {
            const contrato = datos.contratos.find((c) => c.id === v.contratoId)
            const entidad = datos.entidades.find((e) => e.id === contrato?.entidadId)
            const sinCategoria = v.activa && !vinculacionConCategoria(datos, v)
            const puedeModificar = v.activa && puede(usuario, 'vehiculo_vinculacion', 'modificar')
            const puedeDesvincular = v.activa && puede(usuario, 'vehiculo_vinculacion', 'desvincular')
            const puedeReactivar = !v.activa && vehiculo.activo && puede(usuario, 'vehiculo_vincular')
            const hayAcciones = puedeModificar || puedeDesvincular || puedeReactivar
            return (
              <FilaLista
                key={v.id}
                primera={i === 0}
                acciones={
                  hayAcciones && (
                    <>
                      {puedeModificar && (
                        <Boton variante="suave" onPress={() => alModificar(v)}>
                          Cambiar categoría o dependencia
                        </Boton>
                      )}
                      {puedeReactivar && (
                        <Boton variante="suave" onPress={alVincular}>
                          Reactivar vinculación
                        </Boton>
                      )}
                      {puedeDesvincular && <MenuFila etiqueta={`Más acciones de ${contrato?.numero}`} acciones={[{ id: 'desvincular', texto: 'Desvincular', peligro: true, alElegir: () => alDesvincular(v) }]} />}
                    </>
                  )
                }
              >
                <p className="font-semibold">{`${contrato?.numero}, ${entidad?.nombreCorto ?? ''}`}</p>
                <p className="text-sm text-texto-sec">
                  {[
                    categoriasDe(datos, v.contratoId).length === 0 ? 'El contrato no maneja categorías' : v.categoria ? `Categoría ${v.categoria}` : '',
                    `Dependencia ${datos.dependencias.find((d) => d.id === v.dependenciaId)?.nombre ?? 'sin asignar'}`,
                    v.fecha ? `vinculado el ${fecha(v.fecha)}` : '',
                  ]
                    .filter(Boolean)
                    .join(', ')}
                </p>
                {sinCategoria && (
                  <p className="flex items-center gap-1 text-sm font-semibold text-alerta-texto">
                    <TriangleAlert size={16} aria-hidden="true" />
                    {`Sin categoría: asigne la categoría del vehículo en el contrato ${contrato?.numero}`}
                  </p>
                )}
                {!v.activa && <p className="text-sm text-texto-sec">{`Inactiva${v.desvinculacion ? ` desde ${fecha(v.desvinculacion.fecha)}: ${v.desvinculacion.motivo}` : ''}`}</p>}
              </FilaLista>
            )
          })}
        </ul>
      )}
    </Panel>
  )
}

const ORIGEN: Record<RegistroKilometraje['origen'], string> = { ingreso: 'Ingreso', prueba_inicio: 'Inicio de prueba de ruta', prueba_fin: 'Fin de prueba de ruta', salida: 'Salida' }

function Kilometraje({ datos, usuario, vehiculo, soloAlertasInicial, alCorregir, alRevisar }: { datos: Datos; usuario: Usuario; vehiculo: Vehiculo; soloAlertasInicial: boolean; alCorregir: (r: RegistroKilometraje) => void; alRevisar: (r: RegistroKilometraje) => void }) {
  const [soloAlertas, setSoloAlertas] = useState(soloAlertasInicial)
  const anulados = new Set(datos.procesos.filter((p) => p.estado === 'anulado').map((p) => p.id))
  const registros = datos.kilometrajes.filter((k) => k.vehiculoId === vehiculo.id && !(k.procesoId && anulados.has(k.procesoId))).sort((a, b) => b.fecha.localeCompare(a.fecha))
  const ascendentes = [...registros].reverse()
  const uso = (n: number) => (vehiculo.horometro ? horasDeUso(n) : kilometraje(n))
  const noEnciende = datos.procesos.filter((p) => p.vehiculoId === vehiculo.id && p.ingreso.noEnciende && p.estado !== 'anulado')
  const visibles = soloAlertas ? registros.filter((r) => r.inferior) : registros
  const quien = (r: RegistroKilometraje) => {
    const proceso = datos.procesos.find((p) => p.id === r.procesoId)
    const id = r.usuarioId ?? (r.origen === 'ingreso' ? proceso?.ingreso.asesorId : r.origen === 'salida' ? proceso?.salida?.usuarioId : proceso?.controles.find((c) => c.completado)?.completado?.usuarioId)
    const u = datos.usuarios.find((x) => x.id === id)
    return u ? nombreCompleto(u) : ''
  }
  return (
    <div className="px-4 pb-1 lg:px-5">
      <div className="flex items-center border-b border-linea py-3">
        <ToggleButton isSelected={soloAlertas} onChange={setSoloAlertas} className="inline-flex min-h-8 max-sm:min-h-9  cursor-pointer items-center gap-2 rounded-lg border border-borde px-3 font-medium data-[selected]:border-alerta-texto data-[selected]:bg-alerta-fondo data-[selected]:text-alerta-texto">
          <TriangleAlert size={16} aria-hidden="true" />
          Con alerta
        </ToggleButton>
      </div>
      {visibles.length === 0 ? (
        <EstadoVacio sinCaja>{soloAlertas ? 'No hay registros con alerta.' : 'El vehículo aún no tiene registros.'}</EstadoVacio>
      ) : (
        <ul className="flex flex-col">
          {visibles.map((r, i) => {
            const indice = ascendentes.findIndex((x) => x.id === r.id)
            const previo = ascendentes[indice - 1]
            const proceso = datos.procesos.find((p) => p.id === r.procesoId)
            const contrato = datos.contratos.find((c) => c.id === proceso?.ot?.contratoId)
            const diferencia = previo ? r.kilometraje - previo.kilometraje : undefined
            const puedeCorregir = puede(usuario, 'vehiculo_kilometraje', 'corregir')
            const puedeRevisar = r.inferior && r.estadoAlerta === 'pendiente' && puede(usuario, 'vehiculo_kilometraje', 'revisar')
            return (
              <FilaLista
                key={r.id}
                primera={i === 0}
                acciones={
                  (puedeCorregir || puedeRevisar) && (
                    <>
                      {puedeCorregir && (
                        <Boton variante="suave" onPress={() => alCorregir(r)}>
                          Corregir
                        </Boton>
                      )}
                      {puedeRevisar && <MenuFila etiqueta={`Más acciones del registro de ${uso(r.kilometraje)}`} acciones={[{ id: 'revisar', texto: 'Marcar como revisada', alElegir: () => alRevisar(r) }]} />}
                    </>
                  )
                }
              >
                <p className="font-semibold">{uso(r.kilometraje)}</p>
                <p className="text-sm text-texto-sec">
                  {[diferencia !== undefined ? `${diferencia >= 0 ? '+' : ''}${numero(diferencia)} desde el anterior` : '', fechaHora(r.fecha), ORIGEN[r.origen], proceso?.ot ? `OT ${proceso.ot.numero}` : '', contrato?.numero ?? '', quien(r)].filter(Boolean).join(', ')}
                </p>
                {r.inferior && (
                  <p className={`flex items-center gap-1 text-sm font-semibold ${r.estadoAlerta === 'revisada' ? 'text-texto-sec' : 'text-alerta-texto'}`}>
                    <TriangleAlert size={16} aria-hidden="true" />
                    {`Kilometraje inferior al último registrado: ${r.estadoAlerta === 'revisada' ? 'Revisada' : 'Pendiente de revisión'}`}
                  </p>
                )}
                {r.revision && <p className="text-sm text-texto-sec">{`Revisada el ${fecha(r.revision.fecha)}: ${r.revision.observacion}`}</p>}
                {r.correcciones?.map((c) => (
                  <p key={c.fecha} className="text-sm text-texto-sec">{`Corregido el ${fecha(c.fecha)} de ${numero(c.anterior)} a ${numero(c.nuevo)}: ${c.justificacion}`}</p>
                ))}
              </FilaLista>
            )
          })}
        </ul>
      )}
      {!soloAlertas && noEnciende.length > 0 && (
        <ul className="flex flex-col gap-1 border-t border-linea py-3 text-sm text-texto-sec">
          {noEnciende.map((p) => (
            <li key={p.id}>{`${fecha(p.fechaIngreso)}: el vehículo no encendía. ${p.ingreso.observacionNoEnciende ?? ''}`}</li>
          ))}
        </ul>
      )}
    </div>
  )
}

function ModificarVehiculo({ datos, vehiculo, alCerrar }: { datos: Datos; vehiculo: Vehiculo; alCerrar: () => void }) {
  const ejecutar = useAlmacen((estado) => estado.ejecutar)
  const [valor, setValor] = useState<BorradorVehiculo>(() => aBorrador(vehiculo))
  const [justificacion, setJustificacion] = useState('')
  const [errores, setErrores] = useState<Record<string, string>>({})
  const cambiaPlaca = valor.placa.toUpperCase() !== vehiculo.placa
  const guardar = () => {
    const encontrados = validarVehiculo(valor)
    const repetido = duplicado(datos, aDatosVehiculo(valor), vehiculo.id)
    if (repetido) encontrados[campoRepetido(repetido.campo)] = `Ya existe un vehículo con la ${repetido.campo} ${repetido.valor}`
    if (cambiaPlaca && !justificacion.trim()) encontrados.justificacion = 'Escriba la justificación del cambio de placa'
    setErrores(encontrados)
    if (Object.keys(encontrados).length > 0) return irAlPrimerError()
    ejecutar((d, ctx) => modificarVehiculo(d, ctx, vehiculo.id, aDatosVehiculo(valor), cambiaPlaca ? justificacion.trim() : undefined))
    mostrarAviso('exito', 'Vehículo guardado')
    alCerrar()
  }
  return (
    <Ventana
      abierta
      alCerrar={alCerrar}
      titulo={`Modificar ${vehiculo.placa}`}
      ancho="grande"
      acciones={
        <>
          <Boton variante="secundario" onPress={alCerrar}>
            Cancelar
          </Boton>
          <Boton onPress={guardar}>Guardar</Boton>
        </>
      }
    >
      <div className="flex flex-col gap-4">
        <CamposVehiculo valor={valor} alCambiar={(cambio) => setValor((v) => ({ ...v, ...cambio }))} errores={errores} />
        {cambiaPlaca && (
          <AreaTexto etiqueta="Justificación del cambio de placa" obligatorio valor={justificacion} alCambiar={setJustificacion} error={errores.justificacion} />
        )}
      </div>
    </Ventana>
  )
}

function VincularContrato({ datos, vehiculo, alCerrar }: { datos: Datos; vehiculo: Vehiculo; alCerrar: () => void }) {
  const ejecutar = useAlmacen((estado) => estado.ejecutar)
  const [valor, setValor] = useState<BorradorVinculacion>({ contratoId: null, categoria: null, dependenciaId: null })
  const [errores, setErrores] = useState<Record<string, string>>({})
  const guardar = () => {
    const encontrados = validarVinculacion(datos, valor)
    const activa = datos.vinculaciones.find((v) => v.vehiculoId === vehiculo.id && v.contratoId === valor.contratoId && v.activa)
    if (activa) encontrados.contrato = `El vehículo ya está vinculado al contrato ${datos.contratos.find((c) => c.id === valor.contratoId)?.numero}`
    setErrores(encontrados)
    if (Object.keys(encontrados).length > 0) return irAlPrimerError()
    ejecutar((d, ctx) => vincularContrato(d, ctx, vehiculo.id, { contratoId: valor.contratoId!, categoria: valor.categoria ?? undefined, dependenciaId: valor.dependenciaId ?? undefined }))
    mostrarAviso('exito', `Vehículo vinculado al contrato ${datos.contratos.find((c) => c.id === valor.contratoId)?.numero}`)
    alCerrar()
  }
  return (
    <Ventana
      abierta
      alCerrar={alCerrar}
      titulo={`Vincular ${vehiculo.placa} a un contrato`}
      ancho="grande"
      acciones={
        <>
          <Boton variante="secundario" onPress={alCerrar}>
            Cancelar
          </Boton>
          <Boton onPress={guardar}>Guardar</Boton>
        </>
      }
    >
      <CamposVinculacion datos={datos} valor={valor} alCambiar={(cambio) => setValor((v) => ({ ...v, ...cambio }))} errores={errores} />
    </Ventana>
  )
}

function ModificarVinculacion({ datos, usuario, vinculacion, alCerrar }: { datos: Datos; usuario: Usuario; vinculacion: Vinculacion; alCerrar: () => void }) {
  const ejecutar = useAlmacen((estado) => estado.ejecutar)
  const [valor, setValor] = useState<BorradorVinculacion>({ contratoId: vinculacion.contratoId, categoria: vinculacion.categoria ?? null, dependenciaId: vinculacion.dependenciaId ?? null })
  const errores = validarVinculacion(datos, valor)
  const cambio = (valor.categoria ?? '') !== (vinculacion.categoria ?? '') || valor.dependenciaId !== vinculacion.dependenciaId
  return (
    <VentanaMotivo
      abierta
      alCerrar={alCerrar}
      titulo="Cambiar categoría o dependencia"
      etiquetaMotivo="Justificación"
      usuarioId={usuario.id}
      confirmarHabilitado={cambio && Object.keys(errores).length === 0}
      contenido={<CamposVinculacion datos={datos} valor={valor} alCambiar={(c) => setValor((v) => ({ ...v, ...c, contratoId: vinculacion.contratoId }))} errores={{}} contratos={[vinculacion.contratoId]} />}
      alConfirmar={({ motivo }) => {
        ejecutar((d, ctx) => modificarVinculacion(d, ctx, vinculacion.id, { categoria: valor.categoria ?? undefined, dependenciaId: valor.dependenciaId ?? undefined }, motivo))
        mostrarAviso('exito', 'Vinculación guardada')
        alCerrar()
      }}
    />
  )
}

function CorregirKilometraje({ vehiculo, registro, alCerrar }: { vehiculo: Vehiculo; registro: RegistroKilometraje; alCerrar: () => void }) {
  const ejecutar = useAlmacen((estado) => estado.ejecutar)
  const [valor, setValor] = useState(String(registro.kilometraje))
  const [justificacion, setJustificacion] = useState('')
  const completo = /^\d+$/.test(valor) && Number(valor) !== registro.kilometraje && justificacion.trim().length > 0
  return (
    <Ventana
      abierta
      alCerrar={alCerrar}
      titulo={vehiculo.horometro ? 'Corregir las horas de uso' : 'Corregir el kilometraje'}
      acciones={
        <>
          <Boton variante="secundario" onPress={alCerrar}>
            Cancelar
          </Boton>
          <Boton
            isDisabled={!completo}
            onPress={() => {
              ejecutar((d, ctx) => corregirKilometraje(d, ctx, registro.id, Number(valor), justificacion.trim()))
              mostrarAviso('exito', 'Kilometraje corregido')
              alCerrar()
            }}
          >
            Guardar
          </Boton>
        </>
      }
    >
      <div className="flex flex-col gap-4">
        <p className="text-texto-sec">{`Registrado: ${vehiculo.horometro ? horasDeUso(registro.kilometraje) : kilometraje(registro.kilometraje)} el ${fecha(registro.fecha)}, ${ORIGEN[registro.origen].toLowerCase()}.`}</p>
        <Campo nombre="km-corregido" etiqueta={vehiculo.horometro ? 'Horas de uso correctas' : 'Kilometraje correcto'} obligatorio valor={valor} alCambiar={(v) => setValor(v.replace(/\D/g, ''))} modoTeclado="numeric" maximo={7} />
        <AreaTexto etiqueta="Justificación" obligatorio valor={justificacion} alCambiar={setJustificacion} descripcion="Por ejemplo, un dígito de más al digitar" />
      </div>
    </Ventana>
  )
}
