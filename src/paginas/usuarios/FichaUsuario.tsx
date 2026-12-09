import { useEffect, useMemo, useState } from 'react'
import { Link, Navigate, useBlocker, useLocation, useNavigate, useParams, useSearchParams } from 'react-router'
import { Label, Radio, RadioGroup } from 'react-aria-components'
import { mostrarAviso } from '../../componentes/Avisos'
import { Boton } from '../../componentes/Boton'
import { Seleccion } from '../../componentes/Seleccion'
import { Ventana } from '../../componentes/Ventana'
import { VentanaMotivo } from '../../componentes/VentanaMotivo'
import { cambiarEstadoUsuario, contarCambios, guardarPermisos, NOMBRE_TIPO, nombreUsuario, resumenAlcance, restablecerContrasena } from '../../datos/accesos'
import { useAlmacen, useUsuarioActual } from '../../datos/almacen'
import { puede } from '../../datos/permisos'
import type { Datos, PermisoUsuario, Usuario } from '../../datos/tipos'
import { fechaHora, nombreCompleto } from '../../utiles/formato'
import { BandaFicha, FichaMaestra, TablaFicha } from '../maestras/Comunes'
import { MatrizPermisos } from './MatrizPermisos'
import { claseBoton } from '../../componentes/estilos'
import { LineaDeAcciones, type Accion } from '../../componentes/LineaDeAcciones'
import { useConsulta } from '../../utiles/useEscritorio'

type Permisos = Record<string, PermisoUsuario>

export function FichaUsuario() {
  const { id } = useParams()
  const datos = useAlmacen((estado) => estado.datos)
  const actual = useUsuarioActual()
  const usuario = datos.usuarios.find((u) => u.id === id)
  if (!actual) return null
  if (!puede(actual, 'usuarios_listar')) return <Navigate to="/" replace />
  if (!usuario) return <Navigate to="/usuarios" replace />
  return <Ficha key={usuario.id} datos={datos} actual={actual} usuario={usuario} />
}

// ACC-02, ACC-06 y ACC-07: ficha del usuario con pestañas Datos, Permisos e Historial.
function Ficha({ datos, actual, usuario }: { datos: Datos; actual: Usuario; usuario: Usuario }) {
  const ejecutar = useAlmacen((estado) => estado.ejecutar)
  const [parametros, setParametros] = useSearchParams()
  const ubicacion = useLocation()
  const navegar = useNavigate()
  const copiaDe = (ubicacion.state as { copiaDe?: string } | null)?.copiaDe
  const origenCopia = copiaDe ? datos.usuarios.find((u) => u.id === copiaDe) : undefined
  const [borrador, setBorrador] = useState<Permisos>(() => (origenCopia ? structuredClone(origenCopia.permisos) : usuario.permisos))
  const [origen, setOrigen] = useState(origenCopia ? `Copia de ${nombreCompleto(origenCopia)}` : 'Matriz')
  const [ventana, setVentana] = useState<'estado' | 'contrasena' | 'copiar' | 'salir' | null>(null)
  const [pestanaPendiente, setPestanaPendiente] = useState<string | null>(null)
  const pestana = parametros.get('pestana') ?? 'permisos'
  const cambios = useMemo(() => contarCambios(usuario.permisos, borrador), [usuario.permisos, borrador])
  const editaPermisos = puede(actual, 'permisos_asignar')

  useEffect(() => {
    document.title = nombreCompleto(usuario)
  }, [usuario])

  const bloqueo = useBlocker(({ currentLocation, nextLocation }) => cambios > 0 && currentLocation.pathname !== nextLocation.pathname)

  // En celular los tres botones no caben: queda "Modificar" a la vista y los demás en el menú.
  const estrecho = useConsulta('(max-width: 639px)')
  const deCuenta: Accion[] = [
    ...(puede(actual, 'usuario_modificar') ? [{ id: 'modificar', texto: 'Modificar', variante: 'secundario' as const, alPresionar: () => navegar(`/usuarios/${usuario.id}/modificar`) }] : []),
    ...(puede(actual, 'usuario_credenciales') && usuario.activo ? [{ id: 'contrasena', texto: 'Restablecer contraseña', variante: 'secundario' as const, alPresionar: () => setVentana('contrasena') }] : []),
    ...(puede(actual, 'usuario_inactivar') && usuario.id !== actual.id ? [{ id: 'estado', texto: usuario.activo ? 'Inactivar' : 'Reactivar', variante: 'secundario' as const, alPresionar: () => setVentana('estado') }] : []),
  ]

  const irA = (clave: string) => {
    if (pestana === 'permisos' && clave !== 'permisos' && cambios > 0) {
      setPestanaPendiente(clave)
      setVentana('salir')
      return
    }
    setParametros({ pestana: clave }, { replace: true })
  }

  const guardar = () => {
    ejecutar((d, ctx) => guardarPermisos(d, ctx, usuario.id, borrador, origen))
    mostrarAviso('exito', `Permisos guardados (${cambios} ${cambios === 1 ? 'cambio' : 'cambios'})`)
    setOrigen('Matriz')
    navegar(`/usuarios/${usuario.id}?pestana=permisos`, { replace: true, state: null })
  }


  return (
    <>
      <FichaMaestra
        volver="/usuarios"
        textoVolver="Usuarios"
        titulo={nombreCompleto(usuario)}
        activo={usuario.activo}
        acciones={
          estrecho ? (
            <LineaDeAcciones visible={deCuenta[0]} resto={deCuenta.slice(1)} />
          ) : (
          <div className="flex flex-wrap gap-2">
            {puede(actual, 'usuario_modificar') && (
              <Link to={`/usuarios/${usuario.id}/modificar`} className={claseBoton('secundario')}>
                Modificar
              </Link>
            )}
            {puede(actual, 'usuario_credenciales') && usuario.activo && (
              <Boton variante="secundario" onPress={() => setVentana('contrasena')}>
                Restablecer contraseña
              </Boton>
            )}
            {puede(actual, 'usuario_inactivar') && usuario.id !== actual.id && (
              <Boton variante="secundario" onPress={() => setVentana('estado')}>
                {usuario.activo ? 'Inactivar' : 'Reactivar'}
              </Boton>
            )}
          </div>
          )
        }
        banda={
          <BandaFicha
            datos={[
              ['Tipo de usuario', NOMBRE_TIPO[usuario.tipo]],
              [usuario.tipo === 'taller' ? 'Sedes de trabajo' : 'Contratos que supervisa', resumenAlcance(datos, usuario)],
              ['Nombres', usuario.nombres],
              ['Apellidos', usuario.apellidos],
              ['Correo electrónico', usuario.correo],
              ['Número de documento', usuario.documento],
              ['Cargo o área', usuario.cargo],
              ...(usuario.inactivacion ? ([['Inactivo desde', `${fechaHora(usuario.inactivacion.fecha)}: ${usuario.inactivacion.motivo}`]] as [string, string][]) : []),
            ]}
          />
        }
        pestanaActual={pestana}
        alCambiarPestana={irA}
        pestanas={[
          {
            id: 'permisos',
            nombre: cambios > 0 ? `Permisos (${cambios} sin guardar)` : 'Permisos',
            contenido: (
              <div className="flex flex-col">
                {editaPermisos && (
                  <div className="sticky top-0 z-10 flex flex-wrap items-center justify-between gap-3 border-b border-linea bg-superficie px-4 py-3 lg:px-6">
                    <span className={`font-semibold ${cambios > 0 ? 'text-alerta-texto' : 'text-texto-sec'}`}>{cambios > 0 ? `Cambios sin guardar: ${cambios}` : 'Sin cambios pendientes'}</span>
                    <div className="flex flex-wrap gap-2">
                      {puede(actual, 'permisos_copiar') && (
                        <Boton variante="secundario" onPress={() => setVentana('copiar')}>
                          Copiar permisos de otro usuario
                        </Boton>
                      )}
                      {cambios > 0 && (
                        <Boton
                          variante="texto"
                          onPress={() => {
                            setBorrador(usuario.permisos)
                            setOrigen('Matriz')
                          }}
                        >
                          Descartar
                        </Boton>
                      )}
                      <Boton isDisabled={cambios === 0} onPress={guardar}>
                        Guardar
                      </Boton>
                    </div>
                  </div>
                )}
                <div className="flex flex-col gap-4 px-4 py-4 lg:px-6">
                  {origenCopia && cambios > 0 && <p className="text-marca-oscuro">{`Permisos copiados de ${nombreCompleto(origenCopia)}. Ajústelos y guarde.`}</p>}
                  <MatrizPermisos permisos={borrador} alCambiar={setBorrador} soloLectura={!editaPermisos} />
                </div>
              </div>
            ),
          },
          { id: 'historial', soloTablas: true, nombre: 'Historial', contenido: <Historial datos={datos} usuario={usuario} /> },
        ]}
      />

      {ventana === 'estado' && (
        <VentanaMotivo
          abierta
          alCerrar={() => setVentana(null)}
          titulo={`${usuario.activo ? 'Inactivar' : 'Reactivar'} a ${nombreCompleto(usuario)}`}
          usuarioId={actual.id}
          peligro={usuario.activo}
          textoConfirmar={usuario.activo ? 'Inactivar' : 'Reactivar'}
          alConfirmar={({ motivo }) => {
            ejecutar((d, ctx) => cambiarEstadoUsuario(d, ctx, usuario.id, !usuario.activo, motivo))
            mostrarAviso('exito', usuario.activo ? 'Usuario inactivado. Sus sesiones se cerraron' : `Usuario reactivado. Se envió una contraseña temporal a ${usuario.correo}`)
            setVentana(null)
          }}
        />
      )}
      {ventana === 'contrasena' && (
        <Ventana
          abierta
          alCerrar={() => setVentana(null)}
          titulo="Restablecer contraseña"
          acciones={
            <>
              <Boton variante="secundario" onPress={() => setVentana(null)}>
                Cancelar
              </Boton>
              <Boton
                onPress={() => {
                  ejecutar((d, ctx) => restablecerContrasena(d, ctx, usuario.id))
                  mostrarAviso('exito', `Se envió una contraseña temporal a ${usuario.correo}`)
                  setVentana(null)
                }}
              >
                Restablecer
              </Boton>
            </>
          }
        >
          <p>{`Se enviará una contraseña temporal a ${usuario.correo} y se cerrarán sus sesiones.`}</p>
        </Ventana>
      )}
      {ventana === 'copiar' && (
        <CopiarPermisos
          datos={datos}
          usuario={usuario}
          alCerrar={() => setVentana(null)}
          alCopiar={(otro) => {
            setBorrador(structuredClone(otro.permisos))
            setOrigen(`Copia de ${nombreCompleto(otro)}`)
            setVentana(null)
          }}
        />
      )}
      <Ventana
        abierta={ventana === 'salir' || bloqueo.state === 'blocked'}
        alCerrar={() => {
          setVentana(null)
          bloqueo.reset?.()
        }}
        titulo="Cambios sin guardar"
        alerta
        acciones={
          <>
            <Boton
              variante="secundario"
              onPress={() => {
                setVentana(null)
                bloqueo.reset?.()
              }}
            >
              Seguir editando
            </Boton>
            <Boton
              variante="peligro"
              onPress={() => {
                setBorrador(usuario.permisos)
                setVentana(null)
                if (bloqueo.state === 'blocked') bloqueo.proceed?.()
                else if (pestanaPendiente) setParametros({ pestana: pestanaPendiente }, { replace: true })
              }}
            >
              Salir sin guardar
            </Boton>
          </>
        }
      >
        <p>{`Tiene ${cambios} ${cambios === 1 ? 'cambio' : 'cambios'} sin guardar en los permisos. Si sale, se perderán.`}</p>
      </Ventana>
    </>
  )
}

export function CopiarPermisos({ datos, usuario, alCerrar, alCopiar }: { datos: Datos; usuario?: Usuario; alCerrar: () => void; alCopiar: (otro: Usuario) => void }) {
  const [elegido, setElegido] = useState<string | null>(null)
  const otros = datos.usuarios.filter((u) => u.activo && u.id !== usuario?.id)
  return (
    <Ventana
      abierta
      alCerrar={alCerrar}
      titulo="Copiar permisos de otro usuario"
      acciones={
        <>
          <Boton variante="secundario" onPress={alCerrar}>
            Cancelar
          </Boton>
          <Boton isDisabled={!elegido} onPress={() => alCopiar(otros.find((u) => u.id === elegido)!)}>
            Copiar
          </Boton>
        </>
      }
    >
      <div className="flex flex-col gap-3">
        <Seleccion etiqueta="Usuario" obligatorio opciones={otros.map((u) => ({ id: u.id, nombre: `${nombreCompleto(u)}, ${u.cargo}` }))} valor={elegido} alCambiar={setElegido} />
      </div>
    </Ventana>
  )
}

function Historial({ datos, usuario }: { datos: Datos; usuario: Usuario }) {
  const [funcionalidad, setFuncionalidad] = useState('todas')
  const eventos = datos.historialAccesos.filter((e) => e.usuarioId === usuario.id && (funcionalidad === 'todas' || e.elemento === funcionalidad)).sort((a, b) => b.fecha.localeCompare(a.fecha))
  const elementos = [...new Set(datos.historialAccesos.filter((e) => e.usuarioId === usuario.id).map((e) => e.elemento))]
  return (
    <>
      {elementos.length > 0 && (
        <div className="border-b border-linea px-4 py-3 lg:px-6">
          <Seleccion etiqueta="Funcionalidad" etiquetaVisible={false} opciones={[{ id: 'todas', nombre: 'Todas las funcionalidades y datos' }, ...elementos.map((e) => ({ id: e, nombre: e }))]} valor={funcionalidad} alCambiar={setFuncionalidad} className="w-full sm:w-72" />
        </div>
      )}
      <TablaFicha
        filas={eventos}
        clave={(e) => e.id}
        vacio="Sin cambios registrados."
        columnas={[
          { titulo: 'Fecha y hora', celda: (e) => fechaHora(e.fecha) },
          { titulo: 'Quién', celda: (e) => nombreUsuario(datos, e.autorId) },
          {
            titulo: 'Funcionalidad o dato',
            celda: (e) => (
              <>
                <span className="font-medium">{e.elemento}</span>
                {e.accion && <span className="block text-texto-sec">{e.accion}</span>}
              </>
            ),
            ajustar: true,
          },
          { titulo: 'Cambio', celda: (e) => `De ${e.anterior.toLowerCase()} a ${e.nuevo.toLowerCase()}`, ajustar: true },
          { titulo: 'Origen', celda: (e) => e.origen },
        ]}
      />
    </>
  )
}

// ACC-03: después de crear el usuario, se elige cómo asignar sus permisos.
export function PermisosIniciales() {
  const { id } = useParams()
  const datos = useAlmacen((estado) => estado.datos)
  const actual = useUsuarioActual()
  const navegar = useNavigate()
  const [modo, setModo] = useState<'copiar' | 'vacio'>('copiar')
  const [elegido, setElegido] = useState<string | null>(null)
  const usuario = datos.usuarios.find((u) => u.id === id)
  if (!actual) return null
  if (!usuario) return <Navigate to="/usuarios" replace />
  const otros = datos.usuarios.filter((u) => u.activo && u.id !== usuario.id && Object.keys(u.permisos).length > 0)
  return (
    <div className="mx-auto flex w-full max-w-2xl flex-col gap-5">
      <h1 className="titulo-pagina">¿Cómo asignar los permisos?</h1>
      <p className="text-texto-sec">{`Usuario ${nombreCompleto(usuario)}, ${NOMBRE_TIPO[usuario.tipo].toLowerCase()}.`}</p>
      <section className="flex flex-col gap-4 ">
        <RadioGroup value={modo} onChange={(v) => setModo(v as 'copiar' | 'vacio')} className="flex flex-col gap-2">
          <Label className="sr-only">Forma de asignar los permisos</Label>
          {[
            ['copiar', 'Copiar de otro usuario'],
            ['vacio', 'Empezar sin permisos'],
          ].map(([v, nombre]) => (
            <Radio key={v} value={v} className="group flex min-h-8 max-sm:min-h-9  cursor-pointer items-center gap-2 font-medium">
              <span className="flex size-5 items-center justify-center rounded-full border-2 border-borde group-data-[selected]:border-marca">
                <span className="hidden size-2.5 rounded-full bg-marca group-data-[selected]:block" />
              </span>
              {nombre}
            </Radio>
          ))}
        </RadioGroup>
        {modo === 'copiar' && (
          <div className="flex flex-col gap-2 pl-7">
            <Seleccion etiqueta="Usuario de referencia" obligatorio opciones={otros.map((u) => ({ id: u.id, nombre: `${nombreCompleto(u)}, ${u.cargo}` }))} valor={elegido} alCambiar={setElegido} />
          </div>
        )}
      </section>
      <div className="flex justify-end">
        <Boton isDisabled={modo === 'copiar' && !elegido} onPress={() => navegar(`/usuarios/${usuario.id}?pestana=permisos`, { state: modo === 'copiar' ? { copiaDe: elegido } : { vacio: true } })}>
          Continuar a la matriz
        </Boton>
      </div>
    </div>
  )
}
