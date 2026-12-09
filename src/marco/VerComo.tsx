import { useState } from 'react'
import { ChevronDown, Circle, CircleDot, LogOut, PenLine, RotateCcw } from 'lucide-react'
import { Button, Dialog, DialogTrigger, Heading, Popover } from 'react-aria-components'
import { useNavigate } from 'react-router'
import { AreaFirma } from '../componentes/AreaFirma'
import { Boton } from '../componentes/Boton'
import { guardarFirmaUsuario } from '../datos/acciones'
import { mostrarAviso } from '../componentes/Avisos'
import { Ventana } from '../componentes/Ventana'
import { useAlmacen, useUsuarioActual } from '../datos/almacen'
import { ORDEN_VER_COMO } from '../datos/demo'
import { paginaDeInicio, puede } from '../datos/permisos'
import { useFiltrosBandeja } from '../paginas/bandeja/filtros'
import type { Datos, Usuario } from '../datos/tipos'
import { iniciales, nombreCompleto } from '../utiles/formato'

function descripcion(usuario: Usuario, datos: Datos): string {
  if (usuario.tipo === 'supervisor') {
    const entidades = usuario.contratos
      .map((id) => datos.contratos.find((c) => c.id === id)?.entidadId)
      .map((id) => datos.entidades.find((e) => e.id === id)?.nombreCorto)
    return `${usuario.cargo} (${[...new Set(entidades)].join(', ')})`
  }
  return usuario.cargo
}

// DIS-03: "Ver como" cambia de usuario sin cerrar sesión; incluye "Restablecer datos de demostración".
export function VerComo({ compacto = false }: { compacto?: boolean }) {
  const usuario = useUsuarioActual()
  const datos = useAlmacen((estado) => estado.datos)
  const verComo = useAlmacen((estado) => estado.verComo)
  const restablecer = useAlmacen((estado) => estado.restablecerDemostracion)
  const cerrarSesion = useAlmacen((estado) => estado.cerrarSesion)
  const navegar = useNavigate()
  const [confirmar, setConfirmar] = useState(false)
  const [miFirma, setMiFirma] = useState(false)
  const [firmando, setFirmando] = useState(false)
  const ejecutar = useAlmacen((estado) => estado.ejecutar)

  if (!usuario) return null
  const opciones = ORDEN_VER_COMO.map((id) => datos.usuarios.find((u) => u.id === id)).filter(
    (u): u is Usuario => Boolean(u && u.activo),
  )

  const elegir = (elegido: Usuario, cerrar: () => void) => {
    cerrar()
    useFiltrosBandeja.getState().restablecer()
    verComo(elegido.id)
    navegar(paginaDeInicio(elegido) ?? '/')
  }

  return (
    <>
      {!compacto && (
        <span id="etiqueta-ver-como" className="text-sm text-texto-sec">
          Ver como
        </span>
      )}
      <DialogTrigger>
        <Button
          aria-label={compacto ? `Ver como: ${nombreCompleto(usuario)}, ${descripcion(usuario, datos)}` : undefined}
          aria-describedby={compacto ? undefined : 'etiqueta-ver-como'}
          className={`flex min-h-8 max-sm:min-h-9 cursor-pointer items-center gap-2.5 rounded-lg text-left ${
            compacto ? 'justify-center p-1.5' : 'py-0.5 pr-1.5 pl-0.5 hover:bg-superficie-suave'
          }`}
        >
          <span
            aria-hidden="true"
            className={`flex shrink-0 items-center justify-center rounded-full text-sm font-semibold size-8 ${
              compacto ? 'bg-white text-marca' : 'bg-marca text-white'
            }`}
          >
            {iniciales(usuario)}
          </span>
          {!compacto && (
            <>
              <span className="flex flex-col leading-tight">
                <span className="font-semibold text-texto">{nombreCompleto(usuario)}</span>
                <span className="text-sm text-texto-sec">{descripcion(usuario, datos)}</span>
              </span>
              <ChevronDown size={18} className="text-texto-sec" aria-hidden="true" />
            </>
          )}
        </Button>
        <Popover placement="bottom end" offset={8} className="w-[min(92vw,340px)] rounded-xl border border-linea bg-superficie text-texto shadow-flota">
          <Dialog aria-labelledby="titulo-ver-como" className="outline-none">
            {({ close }) => (
              <div className="py-2">
                <Heading id="titulo-ver-como" slot="title" className="px-4 pt-1 pb-2 text-sm font-semibold text-texto-sec">
                  Ver como
                </Heading>
                <ul>
                  {opciones.map((opcion) => {
                    const actual = opcion.id === usuario.id
                    return (
                      <li key={opcion.id}>
                        <Button
                          aria-current={actual ? 'true' : undefined}
                          onPress={() => elegir(opcion, close)}
                          className={`flex w-full cursor-pointer items-center gap-3 px-4 py-2.5 text-left hover:bg-superficie-suave ${actual ? 'bg-marca-suave' : ''}`}
                        >
                          {actual ? (
                            <CircleDot size={18} className="shrink-0 text-marca" aria-hidden="true" />
                          ) : (
                            <Circle size={18} className="shrink-0 text-semaforo-gris" aria-hidden="true" />
                          )}
                          <span className="flex flex-col leading-tight">
                            <span className={actual ? 'font-semibold' : 'font-medium'}>{nombreCompleto(opcion)}</span>
                            <span className="text-sm text-texto-sec">{descripcion(opcion, datos)}</span>
                          </span>
                        </Button>
                      </li>
                    )
                  })}
                </ul>
                <hr className="my-2 border-linea" />
                {(usuario.firma || puede(usuario, 'ingreso_firmas')) && (
                  <Button
                    onPress={() => {
                      close()
                      setMiFirma(true)
                    }}
                    className="flex min-h-8 max-sm:min-h-9  w-full cursor-pointer items-center gap-3 px-4 text-left font-medium hover:bg-superficie-suave"
                  >
                    <PenLine size={18} className="text-texto-sec" aria-hidden="true" />
                    Mi firma
                  </Button>
                )}
                <Button
                  onPress={() => {
                    close()
                    setConfirmar(true)
                  }}
                  className="flex min-h-8 max-sm:min-h-9  w-full cursor-pointer items-center gap-3 px-4 text-left font-medium hover:bg-superficie-suave"
                >
                  <RotateCcw size={18} className="text-texto-sec" aria-hidden="true" />
                  Restablecer datos de demostración
                </Button>
                <Button
                  onPress={() => {
                    close()
                    useFiltrosBandeja.getState().restablecer()
                    cerrarSesion()
                    navegar('/ingresar')
                  }}
                  className="flex min-h-8 max-sm:min-h-9  w-full cursor-pointer items-center gap-3 px-4 text-left font-medium hover:bg-superficie-suave"
                >
                  <LogOut size={18} className="text-texto-sec" aria-hidden="true" />
                  Cerrar sesión
                </Button>
              </div>
            )}
          </Dialog>
        </Popover>
      </DialogTrigger>

      <Ventana
        abierta={confirmar}
        alCerrar={() => setConfirmar(false)}
        titulo="¿Restablecer los datos de demostración?"
        alerta
        acciones={
          <>
            <Boton variante="secundario" onPress={() => setConfirmar(false)}>
              Cancelar
            </Boton>
            <Boton
              onPress={() => {
                restablecer()
                setConfirmar(false)
                mostrarAviso('exito', 'Datos de demostración restablecidos')
                navegar('/')
              }}
            >
              Restablecer
            </Boton>
          </>
        }
      >
        <p>Se borrará lo registrado y se volverán a cargar los datos de ejemplo.</p>
      </Ventana>

      <Ventana
        abierta={miFirma && !firmando}
        alCerrar={() => setMiFirma(false)}
        titulo="Mi firma"
        acciones={
          <>
            <Boton variante="secundario" onPress={() => setMiFirma(false)}>
              Cerrar
            </Boton>
            <Boton onPress={() => setFirmando(true)}>{usuario.firma ? 'Dibujar una nueva firma' : 'Dibujar mi firma'}</Boton>
          </>
        }
      >
        <div className="flex flex-col gap-3">
          {usuario.firma ? (
            <div className="flex h-36 items-center justify-center rounded-xl border border-linea bg-superficie-suave">
              <img src={usuario.firma} alt={`Firma registrada de ${nombreCompleto(usuario)}`} className="max-h-28 max-w-[90%]" />
            </div>
          ) : (
            <p className="text-texto-sec">Aún no tiene una firma registrada.</p>
          )}
        </div>
      </Ventana>
      <AreaFirma
        abierta={firmando}
        titulo={`Firma de ${nombreCompleto(usuario)}`}
        alCerrar={() => setFirmando(false)}
        alAceptar={(imagen) => {
          ejecutar((d) => guardarFirmaUsuario(d, usuario.id, imagen))
          setFirmando(false)
          mostrarAviso('exito', 'Firma guardada')
        }}
      />
    </>
  )
}
