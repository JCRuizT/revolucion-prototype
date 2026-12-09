import { MoreHorizontal, Plus } from 'lucide-react'
import type { ReactNode } from 'react'
import { Button, Menu, MenuItem, MenuTrigger, Popover, type PressEvent } from 'react-aria-components'
import { BOTON_DE_ICONO, CAJA_FLOTANTE, OPCION_DE_MENU, OPCION_DE_PELIGRO, claseBoton } from './estilos'

// Panel con título de una ficha: su ancho decide cómo se acomodan sus datos (consultas de contenedor).
// La acción de la sección va en la misma línea del título, a la derecha.
export function PanelFicha({ titulo, contador, accion, children, className = '' }: { titulo: string; contador?: number; accion?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <section className={`@container min-w-0 rounded-xl border border-linea bg-superficie px-4 pt-3 pb-4 lg:px-5 ${className}`}>
      <div className="mb-2 flex min-h-8 flex-wrap items-center justify-between gap-x-3">
        <h2 className="text-lg font-semibold">
          {titulo}
          {contador !== undefined && <span className="ml-1.5 text-sm font-medium text-texto-sec">{contador}</span>}
        </h2>
        {accion}
      </div>
      {children}
    </section>
  )
}

// Primera fila de una lista: lleva la acción de la sección, nunca pegada al título ni sobre los botones de las filas.
export function BarraDePanel({ children }: { children: ReactNode }) {
  return <div className="flex flex-wrap items-center gap-2 border-b border-linea py-3">{children}</div>
}

// Acción de una sección en texto azul con su ícono, para la línea de las pestañas o para una fila de agregar.
export function AccionSeccion({ texto, icono, alPresionar }: { texto: string; icono?: ReactNode; alPresionar: (e: PressEvent) => void }) {
  return (
    <Button onPress={alPresionar} className={`${claseBoton('texto')} px-2! whitespace-nowrap`}>
      {icono ?? <Plus size={16} aria-hidden="true" />}
      {texto}
    </Button>
  )
}

// Menú de tres puntos de una fila: lleva las acciones que no son la principal.
export function MenuFila({ etiqueta, acciones }: { etiqueta: string; acciones: { id: string; texto: string; peligro?: boolean; alElegir: () => void }[] }) {
  return (
    <MenuTrigger>
      <Button aria-label={etiqueta} className={`${BOTON_DE_ICONO} border border-borde bg-superficie text-texto`}>
        <MoreHorizontal size={16} aria-hidden="true" />
      </Button>
      <Popover placement="bottom end" className={`min-w-44 ${CAJA_FLOTANTE}`}>
        <Menu className="outline-none" onAction={(clave) => acciones.find((a) => a.id === clave)?.alElegir()}>
          {acciones.map((a) => (
            <MenuItem key={a.id} id={a.id} className={`${OPCION_DE_MENU} ${a.peligro ? `${OPCION_DE_PELIGRO} not-first:border-t not-first:border-linea` : ''}`}>
              {a.texto}
            </MenuItem>
          ))}
        </Menu>
      </Popover>
    </MenuTrigger>
  )
}

// Fila de una lista de la ficha: el texto a la izquierda y, a la derecha, el valor o las acciones. Pasa a dos renglones cuando no cabe.
export function FilaLista({ children, valor, acciones, primera }: { children: ReactNode; valor?: ReactNode; acciones?: ReactNode; primera: boolean }) {
  return (
    <li className={`flex flex-wrap items-center justify-between gap-x-4 gap-y-2 py-2 ${primera ? '' : 'border-t border-linea'}`}>
      <div className="flex min-w-[15rem] flex-1 flex-col gap-0.5">{children}</div>
      {valor !== undefined && <div className="shrink-0 text-right font-medium tabular-nums">{valor}</div>}
      {acciones && <div className="flex shrink-0 items-center gap-2">{acciones}</div>}
    </li>
  )
}

export interface DatosFila {
  id: string
  titulo: ReactNode
  detalle?: ReactNode
  valor?: ReactNode
  acciones?: ReactNode
}

// Lista de filas dentro del panel de pestañas de una ficha, con su margen lateral (sin margen cuando va suelta en una sección).
export function ListaFicha({ filas, vacio, margen = true }: { filas: DatosFila[]; vacio: string; margen?: boolean }) {
  if (filas.length === 0) return <p className={margen ? 'px-4 py-6 text-texto-sec lg:px-6' : 'py-4 text-texto-sec'}>{vacio}</p>
  return (
    <ul className={`flex flex-col ${margen ? 'px-4 lg:px-6' : ''}`}>
      {filas.map((f, i) => (
        <FilaLista key={f.id} primera={i === 0} valor={f.valor} acciones={f.acciones}>
          <span className="font-semibold">{f.titulo}</span>
          {f.detalle && <span className="text-sm text-texto-sec">{f.detalle}</span>}
        </FilaLista>
      ))}
    </ul>
  )
}

// Sección suelta de una ficha sin panel: su título y su contenido en una columna con ancho de lectura.
export function SeccionFicha({ titulo, children, ancho = 'max-w-3xl', centrada = true, tituloVisible = true }: { titulo: string; children: ReactNode; ancho?: string; centrada?: boolean; tituloVisible?: boolean }) {
  return (
    <section className={`@container w-full min-w-0 ${ancho} ${centrada ? 'mx-auto' : ''}`}>
      <h2 className={tituloVisible ? 'mb-1 text-lg font-semibold' : 'sr-only'}>{titulo}</h2>
      {children}
    </section>
  )
}
