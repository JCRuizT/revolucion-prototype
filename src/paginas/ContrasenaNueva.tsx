import { useEffect, useState } from 'react'
import { ChevronLeft } from 'lucide-react'
import { Link, useNavigate, useSearchParams } from 'react-router'
import { mostrarAviso } from '../componentes/Avisos'
import { Boton } from '../componentes/Boton'
import { Campo } from '../componentes/Campo'
import { useAlmacen } from '../datos/almacen'
import { PanelInstitucional } from './PanelInstitucional'
import { claseBoton } from '../componentes/estilos'

const CLAVE = 'revolucion-motors-enlaces'
const HORA = 3_600_000
// ACC-10 punto 5: lista corta de contraseñas no permitidas (comunes o filtradas).
const NO_PERMITIDAS = ['12345678', '123456789', 'password', 'contraseña', 'qwertyui', '11111111', 'abcdefgh', 'colombia', 'revolucion', 'taller123', 'iloveyou', 'password1']

interface Enlace {
  correo: string
  creado: number
  usado: boolean
}

function leer(): Record<string, Enlace> {
  try {
    return JSON.parse(sessionStorage.getItem(CLAVE) ?? '{}')
  } catch {
    return {}
  }
}

function escribir(enlaces: Record<string, Enlace>) {
  try {
    sessionStorage.setItem(CLAVE, JSON.stringify(enlaces))
  } catch {
    // Sin almacenamiento de sesión el enlace no se puede abrir después.
  }
}

// ACC-09: el enlace del correo vale 1 hora y un solo uso.
export function crearEnlace(correo: string): string {
  const id = Math.random().toString(36).slice(2, 12)
  escribir({ ...leer(), [id]: { correo: correo.trim().toLowerCase(), creado: Date.now(), usado: false } })
  return id
}

export function validarContrasena(contrasena: string, correo: string): string | undefined {
  if (contrasena.length < 8) return 'Use al menos 8 caracteres'
  const usuarioCorreo = correo.split('@')[0]?.toLowerCase()
  const minuscula = contrasena.toLowerCase()
  if (NO_PERMITIDAS.includes(minuscula) || (usuarioCorreo && usuarioCorreo.length >= 4 && minuscula.includes(usuarioCorreo))) return 'Contraseña fácil de adivinar. Elija otra.'
  return undefined
}

// ACC-09 y ACC-10: contraseña nueva con contador, opción de mostrar, lista de no permitidas y confirmación.
export function ContrasenaNueva() {
  const [parametros] = useSearchParams()
  const navegar = useNavigate()
  const cambiarContrasena = useAlmacen((estado) => estado.cambiarContrasena)
  const id = parametros.get('enlace') ?? ''
  const enlace = leer()[id]
  const valido = Boolean(enlace && !enlace.usado && Date.now() - enlace.creado < HORA)
  const [contrasena, setContrasena] = useState('')
  const [confirmacion, setConfirmacion] = useState('')
  const [errores, setErrores] = useState<{ contrasena?: string; confirmacion?: string }>({})

  useEffect(() => {
    document.title = 'Contraseña nueva'
  }, [])

  const guardar = () => {
    const e = { contrasena: validarContrasena(contrasena, enlace?.correo ?? ''), confirmacion: contrasena !== confirmacion ? 'Las contraseñas no coinciden' : undefined }
    setErrores(e)
    if (e.contrasena || e.confirmacion || !enlace) return
    cambiarContrasena(enlace.correo, contrasena)
    escribir({ ...leer(), [id]: { ...enlace, usado: true } })
    navegar('/ingresar')
    mostrarAviso('exito', 'Contraseña actualizada')
  }

  return (
    <div className="min-h-screen bg-superficie lg:grid lg:grid-cols-[45fr_55fr]">
      <PanelInstitucional />
      <main className="flex min-h-screen items-center justify-center px-4 py-10 lg:px-12">
        <div className="w-full max-w-[460px]">
          <img src="/marca/logo.png" alt="Revolución Motors" className="h-14 w-auto lg:h-[60px]" />
          {valido ? (
            <>
              <h1 className="mt-10 text-[22px] lg:text-[28px] leading-tight font-semibold tracking-tight">Contraseña nueva</h1>
              <form
                noValidate
                className="mt-8 flex flex-col gap-6"
                onSubmit={(evento) => {
                  evento.preventDefault()
                  guardar()
                }}
              >
                <Campo
                  nombre="contrasena"
                  etiqueta="Contraseña nueva"
                  tipo="password"
                  autoComplete="new-password"
                  valor={contrasena}
                  alCambiar={setContrasena}
                  error={errores.contrasena}
                  descripcion={`${Math.min(contrasena.length, 8)} de 8 caracteres`}
                />
                <Campo nombre="confirmacion" etiqueta="Confirmar contraseña" tipo="password" autoComplete="new-password" valor={confirmacion} alCambiar={setConfirmacion} error={errores.confirmacion} />
                <Boton type="submit" className="h-8 max-sm:h-9  w-full ">
                  Guardar
                </Boton>
              </form>
            </>
          ) : (
            <>
              <h1 className="mt-10 text-[22px] lg:text-[28px] leading-tight font-semibold tracking-tight">Este enlace ya no es válido</h1>
              <Link to="/recuperar-contrasena" className={`${claseBoton('principal')} mt-8 px-5`}>
                Solicitar un enlace nuevo
              </Link>
            </>
          )}
          <Link to="/ingresar" className="mt-8 flex min-h-8 max-sm:min-h-9  items-center gap-1 font-semibold text-marca hover:text-marca-oscuro">
            <ChevronLeft size={18} aria-hidden="true" />
            Volver a iniciar sesión
          </Link>
        </div>
      </main>
    </div>
  )
}
