import { useEffect, useState } from 'react'
import { zodResolver } from '@hookform/resolvers/zod'
import { Controller, useForm } from 'react-hook-form'
import { Link, Navigate, useLocation, useNavigate } from 'react-router'
import { z } from 'zod'
import { Boton } from '../components/Boton'
import { Campo } from '../components/Campo'
import { irAlPrimerError } from '../components/ConPie'
import { useAlmacen, useUsuarioActual } from '../data/almacen'
import { paginaDeInicio } from '../data/permisos'
import { PanelInstitucional } from './PanelInstitucional'
import { useFiltrosBandeja } from './bandeja/filtros'

const esquema = z.object({
  correo: z
    .string()
    .trim()
    .min(1, { message: 'Ingrese su correo corporativo' })
    .regex(/^[^\s@]+@[^\s@]+\.[^\s@]+$/, { message: 'Ingrese un correo válido' }),
  contrasena: z.string().min(1, { message: 'Ingrese su contraseña' }),
})

type Formulario = z.infer<typeof esquema>

// Inicio de sesión según la imagen aprobada por el cliente y ACC-09.
export function InicioSesion() {
  const usuario = useUsuarioActual()
  const iniciarSesion = useAlmacen((estado) => estado.iniciarSesion)
  const navegar = useNavigate()
  // ENT-01: si llegó desde un enlace de respuesta, al ingresar vuelve a él.
  const volverA = (useLocation().state as { volverA?: string } | null)?.volverA
  const [rechazado, setRechazado] = useState(false)
  const { control, handleSubmit } = useForm<Formulario>({
    resolver: zodResolver(esquema),
    mode: 'onTouched',
    defaultValues: { correo: '', contrasena: '' },
  })

  useEffect(() => {
    document.title = 'Iniciar sesión'
  }, [])

  if (usuario) return <Navigate to={volverA ?? paginaDeInicio(usuario) ?? '/'} replace />

  const ingresar = handleSubmit(({ correo, contrasena }) => {
    if (!iniciarSesion(correo, contrasena)) {
      setRechazado(true)
      return irAlPrimerError()
    }
    useFiltrosBandeja.getState().restablecer()
    const estado = useAlmacen.getState()
    const actual = estado.datos.usuarios.find((u) => u.id === estado.sesion?.usuarioId)
    navegar(volverA ?? paginaDeInicio(actual) ?? '/', { replace: true })
  })

  return (
    <div className="min-h-screen bg-superficie lg:grid lg:grid-cols-[45fr_55fr]">
      <PanelInstitucional />
      <main className="flex min-h-screen items-center justify-center px-4 py-10 lg:px-12">
        <div className="w-full max-w-[460px]">
          <img src="/marca/logo.png" alt="Revolución Motors" className="h-14 w-auto lg:h-[60px]" />
          <p className="mt-10 text-sm font-semibold tracking-[0.12em] text-marca uppercase">Sistema de gestión del taller</p>
          <h1 className="mt-2 text-[22px] lg:text-[28px] leading-tight font-semibold tracking-tight">Iniciar sesión</h1>

          <form noValidate onSubmit={ingresar} className="mt-8 flex flex-col gap-6">
            <Controller
              control={control}
              name="correo"
              render={({ field, fieldState }) => (
                <Campo
                  nombre={field.name}
                  etiqueta="Correo corporativo"
                  tipo="email"
                  autoComplete="username"
                  marcador="usuario@revolucion-motors.com"
                  valor={field.value}
                  alCambiar={(valor) => {
                    setRechazado(false)
                    field.onChange(valor)
                  }}
                  alSalir={field.onBlur}
                  error={fieldState.error?.message}
                />
              )}
            />
            <Controller
              control={control}
              name="contrasena"
              render={({ field, fieldState }) => (
                <Campo
                  nombre={field.name}
                  etiqueta="Contraseña"
                  tipo="password"
                  autoComplete="current-password"
                  valor={field.value}
                  alCambiar={(valor) => {
                    setRechazado(false)
                    field.onChange(valor)
                  }}
                  alSalir={field.onBlur}
                  error={fieldState.error?.message ?? (rechazado ? 'El correo o la contraseña no son correctos' : undefined)}
                  accionEtiqueta={
                    <Link to="/recuperar-contrasena" className="text-sm font-medium text-marca hover:text-marca-oscuro">
                      ¿Olvidó su contraseña?
                    </Link>
                  }
                />
              )}
            />
            <Boton type="submit" className="mt-2 h-8 max-sm:h-9  w-full ">
              Ingresar
            </Boton>
          </form>
        </div>
      </main>
    </div>
  )
}
