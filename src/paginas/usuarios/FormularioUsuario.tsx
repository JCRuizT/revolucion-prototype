import { useEffect, useState } from 'react'
import { Link, Navigate, useNavigate, useParams } from 'react-router'
import { Label, Radio, RadioGroup } from 'react-aria-components'
import { mostrarAviso } from '../../componentes/Avisos'
import { Boton } from '../../componentes/Boton'
import { ACCION_DEL_PIE, irAlPrimerError } from '../../componentes/ConPie'
import { Campo } from '../../componentes/Campo'
import { Casilla } from '../../componentes/Casilla'
import { SeleccionMultiple } from '../../componentes/SeleccionMultiple'
import { Ventana } from '../../componentes/Ventana'
import { Atras } from '../../componentes/Atras'
import { correoRepetido, guardarUsuario, NOMBRE_TIPO, resumenAlcance, type DatosUsuario } from '../../datos/accesos'
import { useAlmacen, useUsuarioActual } from '../../datos/almacen'
import { puede } from '../../datos/permisos'
import type { TipoUsuario } from '../../datos/tipos'
import { nombreCompleto } from '../../utiles/formato'
import { claseBoton } from '../../componentes/estilos'
import { BarraDeAcciones } from '../../componentes/BarraDeAcciones'

// ACC-07, ACC-08 y ACC-10: tipo de usuario con un solo dato de alcance, datos personales y correo único.
export function FormularioUsuario() {
  const { id } = useParams()
  const datos = useAlmacen((estado) => estado.datos)
  const ejecutar = useAlmacen((estado) => estado.ejecutar)
  const actual = useUsuarioActual()
  const navegar = useNavigate()
  const usuario = datos.usuarios.find((u) => u.id === id)
  const [valores, setValores] = useState<DatosUsuario>(() => ({
    nombres: usuario?.nombres ?? '',
    apellidos: usuario?.apellidos ?? '',
    correo: usuario?.correo ?? '',
    documento: usuario?.documento ?? '',
    cargo: usuario?.cargo ?? '',
    tipo: usuario?.tipo ?? 'taller',
    sedes: usuario?.sedes ?? [],
    alcanceGlobal: usuario?.alcanceGlobal ?? false,
    contratos: usuario?.contratos ?? [],
  }))
  const [errores, setErrores] = useState<Record<string, string>>({})
  const [repetido, setRepetido] = useState<string | null>(null)
  const [confirmarTipo, setConfirmarTipo] = useState(false)

  useEffect(() => {
    document.title = usuario ? `Modificar ${nombreCompleto(usuario)}` : 'Nuevo usuario'
  }, [usuario])

  if (!actual) return null
  if (!puede(actual, usuario ? 'usuario_modificar' : 'usuario_crear')) return <Navigate to="/usuarios" replace />
  const cambiar = (cambio: Partial<DatosUsuario>) => setValores((v) => ({ ...v, ...cambio }))

  const validar = () => {
    const e: Record<string, string> = {}
    if (!valores.nombres.trim()) e.nombres = 'Escriba los nombres'
    if (!valores.apellidos.trim()) e.apellidos = 'Escriba los apellidos'
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(valores.correo.trim())) e.correo = 'Escriba un correo electrónico válido'
    if (!valores.documento.trim()) e.documento = 'Escriba el número de documento'
    if (!valores.cargo.trim()) e.cargo = 'Escriba el cargo o área'
    if (valores.tipo === 'taller' && !valores.alcanceGlobal && valores.sedes.length === 0) e.sedes = 'Elija al menos una sede o el alcance global'
    if (valores.tipo === 'supervisor' && valores.contratos.length === 0) e.contratos = 'Elija al menos un contrato'
    const otro = correoRepetido(datos, valores.correo, usuario?.id)
    setRepetido(otro ? otro.id : null)
    if (otro) e.correo = `Ya existe un usuario con este correo: ${nombreCompleto(otro)} (${otro.activo ? 'activo' : 'inactivo'})`
    setErrores(e)
    return Object.keys(e).length === 0
  }

  const guardar = () => {
    let nuevo = ''
    ejecutar((d, ctx) => {
      const r = guardarUsuario(d, ctx, usuario?.id ?? null, valores)
      nuevo = r.id
      return r.datos
    })
    if (usuario) {
      mostrarAviso('exito', 'Usuario guardado')
      navegar(`/usuarios/${usuario.id}`)
    } else {
      mostrarAviso('exito', `Usuario ${valores.nombres.trim()} ${valores.apellidos.trim()} creado. Se envió su contraseña temporal a ${valores.correo.trim().toLowerCase()}`)
      navegar(`/usuarios/${nuevo}/permisos-iniciales`)
    }
  }

  const intentar = () => {
    if (!validar()) return irAlPrimerError()
    if (usuario && usuario.tipo !== valores.tipo) setConfirmarTipo(true)
    else guardar()
  }

  const volver = usuario ? `/usuarios/${usuario.id}` : '/usuarios'

  return (
    <div className="mx-auto flex w-full max-w-[60rem] flex-1 flex-col gap-4">
      <div className="flex flex-col gap-1">
        <Atras to={volver} texto={usuario ? nombreCompleto(usuario) : 'Usuarios'} />
        <h1 className="titulo-pagina">{usuario ? `Modificar ${nombreCompleto(usuario)}` : 'Nuevo usuario'}</h1>
      </div>

      <section className="flex flex-col gap-5 ">
        <h2 className="text-lg font-semibold">Tipo de usuario y alcance de datos</h2>
        <RadioGroup value={valores.tipo} onChange={(v) => cambiar({ tipo: v as TipoUsuario })} className="flex flex-col gap-1.5">
          <Label className="font-medium">
            Tipo de usuario<span aria-hidden="true"> *</span>
          </Label>
          <div className="flex flex-wrap gap-x-6">
            {(Object.keys(NOMBRE_TIPO) as TipoUsuario[]).map((t) => (
              <Radio key={t} value={t} className="group flex min-h-8 max-sm:min-h-9  cursor-pointer items-center gap-2">
                <span className="flex size-5 items-center justify-center rounded-full border-2 border-borde group-data-[selected]:border-marca">
                  <span className="hidden size-2.5 rounded-full bg-marca group-data-[selected]:block" />
                </span>
                {NOMBRE_TIPO[t]}
              </Radio>
            ))}
          </div>
        </RadioGroup>
        {valores.tipo === 'taller' && (
          <div className="flex flex-col gap-2">
            <Casilla marcada={valores.alcanceGlobal} alCambiar={(alcanceGlobal) => cambiar({ alcanceGlobal, sedes: alcanceGlobal ? [] : valores.sedes })}>
              Alcance global: ve los datos de todas las sedes
            </Casilla>
            {!valores.alcanceGlobal && (
              <SeleccionMultiple
                etiqueta="Sedes de trabajo"
                obligatorio
                opciones={datos.sedes.filter((s) => s.activa || valores.sedes.includes(s.id)).map((s) => ({ id: s.id, nombre: s.nombre, detalle: s.tipo === 'satelite' ? 'Satélite' : undefined }))}
                valores={valores.sedes}
                alCambiar={(sedes) => cambiar({ sedes })}
                error={errores.sedes}
              />
            )}
          </div>
        )}
        {valores.tipo === 'supervisor' && (
          <SeleccionMultiple
            etiqueta="Contratos que supervisa"
            obligatorio
            opciones={datos.contratos.filter((c) => c.activo || valores.contratos.includes(c.id)).map((c) => ({ id: c.id, nombre: c.numero, detalle: datos.entidades.find((e) => e.id === c.entidadId)?.nombreCorto }))}
            valores={valores.contratos}
            alCambiar={(contratos) => cambiar({ contratos })}
            error={errores.contratos}
          />
        )}
      </section>

      <section className="flex flex-col gap-4 ">
        <h2 className="text-lg font-semibold">Datos del usuario</h2>
        <div className="fila-campos sm:grid-cols-2">
          <Campo nombre="nombres" etiqueta="Nombres" obligatorio valor={valores.nombres} alCambiar={(nombres) => cambiar({ nombres })} error={errores.nombres} maximo={60} />
          <Campo nombre="apellidos" etiqueta="Apellidos" obligatorio valor={valores.apellidos} alCambiar={(apellidos) => cambiar({ apellidos })} error={errores.apellidos} maximo={60} />
          <Campo nombre="correo" etiqueta="Correo electrónico" tipo="email" obligatorio valor={valores.correo} alCambiar={(correo) => cambiar({ correo })} error={errores.correo} accionError={repetido && <Link to={`/usuarios/${repetido}`} className={ACCION_DEL_PIE}>Ver usuario</Link>} maximo={100} />
          <Campo nombre="documento" etiqueta="Número de documento" obligatorio valor={valores.documento} alCambiar={(documento) => cambiar({ documento })} error={errores.documento} maximo={20} />
          <Campo nombre="cargo" etiqueta="Cargo o área" obligatorio valor={valores.cargo} alCambiar={(cargo) => cambiar({ cargo })} error={errores.cargo} maximo={60} />
        </div>
      </section>

      <BarraDeAcciones className="mt-auto">
        <Link to={volver} className={claseBoton('secundario')}>
          Cancelar
        </Link>
        <Boton onPress={intentar}>{usuario ? 'Guardar' : 'Crear usuario'}</Boton>
      </BarraDeAcciones>

      {usuario && (
        <Ventana
          abierta={confirmarTipo}
          alCerrar={() => setConfirmarTipo(false)}
          titulo="Cambiar el tipo de usuario"
          acciones={
            <>
              <Boton variante="secundario" onPress={() => setConfirmarTipo(false)}>
                Cancelar
              </Boton>
              <Boton
                onPress={() => {
                  setConfirmarTipo(false)
                  guardar()
                }}
              >
                Confirmar
              </Boton>
            </>
          }
        >
          <p>{`Pasa de ${NOMBRE_TIPO[usuario.tipo]} a ${NOMBRE_TIPO[valores.tipo]}. ${usuario.tipo === 'taller' ? `Se retiran sus sedes de trabajo: ${resumenAlcance(datos, usuario)}.` : `Se retiran los contratos que supervisa: ${resumenAlcance(datos, usuario)}.`}`}</p>
        </Ventana>
      )}
    </div>
  )
}
