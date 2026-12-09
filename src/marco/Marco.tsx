import { useEffect, useRef, useState } from 'react'
import { ChevronLeft, ChevronRight, Menu as IconoMenu, X } from 'lucide-react'
import { Button, Dialog, Modal, ModalOverlay } from 'react-aria-components'
import { Link, Navigate, Outlet, useLocation } from 'react-router'
import { RanuraAtras } from '../componentes/Atras'
import { useAlmacen, useUsuarioActual } from '../datos/almacen'
import { OPCIONES_MENU } from '../datos/menu'
import { paginaDeInicio, puede, puedeAbrirRuta } from '../datos/permisos'
import { useEscritorioAngosto } from '../utiles/useEscritorio'
import { Menu, nombreOpcion } from './Menu'
import { Notificaciones } from './Notificaciones'
import { VerComo } from './VerComo'

function useTituloDeSeccion(): string {
  const { pathname } = useLocation()
  const tipo = useUsuarioActual()?.tipo
  const procesos = useAlmacen((estado) => estado.datos.procesos)
  const diagnostico = pathname.match(/^\/procesos\/([^/]+)\/diagnostico\/([^/]+)/)
  if (diagnostico) {
    const numero = procesos.find((p) => p.id === diagnostico[1])?.diagnosticos.find((d) => d.id === diagnostico[2])?.numero
    return numero ? `Diagnóstico ${numero}` : 'Diagnóstico'
  }
  if (/^\/procesos\/[^/]+\/salida/.test(pathname)) return 'Salida del vehículo'
  if (pathname.startsWith('/procesos/')) return nombreOpcion('vehiculos-en-proceso', 'Vehículos en proceso', tipo)
  if (pathname.startsWith('/ingresos/nuevo')) return 'Nuevo ingreso'
  const opcion = OPCIONES_MENU.find((item) => pathname.startsWith(item.ruta))
  return opcion ? nombreOpcion(opcion.id, opcion.nombre, tipo) : ''
}

export function Marco() {
  const usuario = useUsuarioActual()
  const contraidoGuardado = useAlmacen((estado) => estado.menuContraido)
  const alternarGuardado = useAlmacen((estado) => estado.alternarMenu)
  const angosto = useEscritorioAngosto()
  const [expandidoEnAngosto, setExpandidoEnAngosto] = useState(false)
  // En escritorio angosto el menú arranca contraído; en los demás anchos manda lo que la persona dejó guardado.
  const contraido = angosto ? !expandidoEnAngosto : contraidoGuardado
  const alternarMenu = angosto ? () => setExpandidoEnAngosto((actual) => !actual) : alternarGuardado
  const { pathname } = useLocation()
  const titulo = useTituloDeSeccion()
  const enExpediente = /^\/procesos\/[^/]+\/?$/.test(pathname)
  // Sin la bandeja (el almacenista), el expediente se abre desde sus solicitudes de compra.
  const conBandeja = usuario ? puede(usuario, 'bandeja') : true
  const rutaLista = conBandeja ? '/vehiculos-en-proceso' : '/solicitudes-de-compra'
  const tituloLista = conBandeja ? titulo : 'Cotizaciones'
  const [cajonAbierto, setCajonAbierto] = useState(false)
  const [ranuraAtras, setRanuraAtras] = useState<HTMLElement | null>(null)
  const principal = useRef<HTMLElement>(null)

  // Cada página nueva empieza arriba: la página en celular y tableta, el área principal en escritorio.
  useEffect(() => {
    window.scrollTo({ top: 0 })
    principal.current?.scrollTo({ top: 0 })
  }, [pathname])

  if (!usuario) return <Navigate to="/ingresar" replace />
  if (!puedeAbrirRuta(usuario, pathname)) return <Navigate to={paginaDeInicio(usuario) ?? '/'} replace />

  return (
    // En escritorio la aplicación ocupa exactamente la pantalla: el menú y la barra no se mueven y solo se desplaza el contenido (o la tabla, si la página la trae).
    // "relative": los textos solo para lectores de pantalla (sr-only) son absolutos; sin un contenedor posicionado se ubican respecto de la página
    // y, estando abajo en el contenido, ensanchan el desplazamiento de toda la ventana (doble barra de desplazamiento).
    <div className="relative min-h-screen lg:flex lg:h-screen lg:min-h-0 lg:overflow-hidden">
      {/* Presentación de escritorio: menú lateral fijo (DIS-02). */}
      <aside
        className={`relative z-20 hidden shrink-0 bg-marca transition-[width] duration-200 lg:block ${
          contraido ? 'w-16' : 'w-60 xl:w-64'
        }`}
      >
        <div className={`barra-sobre-marca h-full overflow-y-auto py-4 ${contraido ? 'px-2.5' : 'px-3'}`}>
          <Menu contraido={contraido} />
        </div>
        <Button
          onPress={alternarMenu}
          aria-label={contraido ? 'Expandir menú' : 'Contraer menú'}
          aria-expanded={!contraido}
          className="absolute top-1/2 -right-[22px] flex size-8 max-sm:size-9  -translate-y-1/2 cursor-pointer items-center justify-center"
        >
          <span className="flex size-6 items-center justify-center rounded-full border border-borde bg-superficie text-marca">
            {contraido ? <ChevronRight size={16} aria-hidden="true" /> : <ChevronLeft size={16} aria-hidden="true" />}
          </span>
        </Button>
      </aside>

      <div className="flex min-h-screen min-w-0 flex-1 flex-col lg:min-h-0">
        {/* Presentación compacta: barra azul con botón de menú (DIS-02, NAV-02 punto 4). */}
        {/* z-30: por encima del contenido de la página (z-10 y z-20), por debajo de ventanas (z-50) y avisos (z-60). */}
        <header className="sticky top-0 z-30 flex h-12 shrink-0 items-center gap-1 bg-marca px-2 text-white lg:hidden">
          <Button
            aria-label="Abrir menú"
            onPress={() => setCajonAbierto(true)}
            className="flex size-8 max-sm:size-9  cursor-pointer items-center justify-center rounded-lg hover:bg-white/10"
          >
            <IconoMenu size={20} aria-hidden="true" />
          </Button>
          <p className="min-w-0 flex-1 truncate text-lg font-semibold">{titulo}</p>
          <Notificaciones compacto />
          <VerComo compacto />
        </header>

        {/* Escritorio: el título de la sección va a la izquierda y las notificaciones y "Ver como" a la derecha (croquis de "Ver como"). */}
        <header className="hidden h-12 shrink-0 items-center gap-3 border-b border-linea px-6 text-texto lg:flex">
          {/* En el expediente, la flecha de regreso va junto al título de la lista de la que se viene. */}
          {enExpediente && (
            <Link to={rutaLista} title={`Volver a ${tituloLista}`} aria-label={`Volver a ${tituloLista}`} className="-ml-2 flex size-8 shrink-0 items-center justify-center rounded-lg text-marca hover:bg-marca-suave">
              <ChevronLeft size={20} aria-hidden="true" />
            </Link>
          )}
          {/* Las páginas internas dejan aquí su flecha de regreso (componente Atras). */}
          <div ref={setRanuraAtras} className="contents" />
          <p className={`titulo-pagina min-w-0 flex-1 truncate ${enExpediente ? '-ml-2' : ''}`}>{enExpediente ? tituloLista : titulo}</p>
          <Notificaciones />
          <div className="h-6 w-px bg-linea" aria-hidden="true" />
          <VerComo />
        </header>

        <main ref={principal} className="relative flex min-h-0 flex-1 flex-col px-4 py-3 lg:overflow-y-auto lg:px-6 lg:py-4">
          <RanuraAtras.Provider value={ranuraAtras}>
            <Outlet />
          </RanuraAtras.Provider>
        </main>
      </div>

      <ModalOverlay
        isOpen={cajonAbierto}
        onOpenChange={setCajonAbierto}
        isDismissable
        className="ventana-fondo fixed inset-0 z-50 bg-institucional/40 lg:hidden"
      >
        <Modal className="h-full w-[min(85vw,320px)] bg-marca">
          <Dialog aria-label="Menú" className="flex h-full flex-col outline-none">
            <div className="flex justify-end px-2 pt-2">
              <Button
                aria-label="Cerrar menú"
                onPress={() => setCajonAbierto(false)}
                className="flex size-8 max-sm:size-9  cursor-pointer items-center justify-center rounded-lg text-white hover:bg-white/10"
              >
                <X size={20} aria-hidden="true" />
              </Button>
            </div>
            <div className="flex-1 overflow-y-auto px-4 pb-6">
              <Menu alElegir={() => setCajonAbierto(false)} />
            </div>
          </Dialog>
        </Modal>
      </ModalOverlay>
    </div>
  )
}
