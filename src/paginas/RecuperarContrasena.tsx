import { useEffect, useState } from 'react'
import { ChevronLeft, CircleCheck, Mail } from 'lucide-react'
import { Link } from 'react-router'
import { Boton } from '../componentes/Boton'
import { Campo } from '../componentes/Campo'
import { PanelInstitucional } from './PanelInstitucional'
import { crearEnlace } from './ContrasenaNueva'
import { claseBoton } from '../componentes/estilos'

const FORMATO_CORREO = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

// ACC-09: siempre el mismo mensaje, sin indicar si el correo está registrado.
export function RecuperarContrasena() {
  const [correo, setCorreo] = useState('')
  const [error, setError] = useState<string>()
  const [enviado, setEnviado] = useState(false)
  const [enlace, setEnlace] = useState<string | null>(null)

  useEffect(() => {
    document.title = '¿Olvidó su contraseña?'
  }, [])

  const validar = (valor: string) => {
    if (!valor.trim()) return 'Ingrese su correo electrónico'
    if (!FORMATO_CORREO.test(valor.trim())) return 'Ingrese un correo válido'
    return undefined
  }

  return (
    <div className="min-h-screen bg-superficie lg:grid lg:grid-cols-[45fr_55fr]">
      <PanelInstitucional />
      <main className="flex min-h-screen items-center justify-center px-4 py-10 lg:px-12">
        <div className="w-full max-w-[460px]">
          <img src="/marca/logo.png" alt="Revolución Motors" className="h-14 w-auto lg:h-[60px]" />
          <h1 className="mt-10 text-[22px] lg:text-[28px] leading-tight font-semibold tracking-tight">¿Olvidó su contraseña?</h1>

          {enviado ? (
            <div className="mt-8 flex flex-col gap-4">
              <div role="status" className="flex items-start gap-2">
                <CircleCheck size={16} className="mt-0.5 shrink-0 text-exito" aria-hidden="true" />
                <p>Si el correo está registrado y activo, recibirá un enlace válido por 1 hora</p>
              </div>
              {enlace && (
                <Link to={`/restablecer-contrasena?enlace=${enlace}`} className={`${claseBoton('secundario')} self-start`}>
                  <Mail size={18} aria-hidden="true" />
                  Abrir el enlace del correo
                </Link>
              )}
            </div>
          ) : (
            <form
              noValidate
              className="mt-8 flex flex-col gap-6"
              onSubmit={(evento) => {
                evento.preventDefault()
                const mensaje = validar(correo)
                setError(mensaje)
                if (!mensaje) {
                  setEnviado(true)
                  setEnlace(crearEnlace(correo))
                }
              }}
            >
              <Campo
                nombre="correo"
                etiqueta="Correo electrónico"
                tipo="email"
                autoComplete="username"
                valor={correo}
                alCambiar={(valor) => {
                  setCorreo(valor)
                  if (error) setError(validar(valor))
                }}
                alSalir={() => setError(validar(correo))}
                error={error}
              />
              <Boton type="submit" className="h-8 max-sm:h-9  w-full ">
                Enviar enlace
              </Boton>
            </form>
          )}

          <Link to="/ingresar" className="mt-8 inline-flex min-h-8 max-sm:min-h-9  items-center gap-1 font-semibold text-marca hover:text-marca-oscuro">
            <ChevronLeft size={18} aria-hidden="true" />
            Volver a iniciar sesión
          </Link>
        </div>
      </main>
    </div>
  )
}
