import type { ReactNode } from 'react'
import { ConPie } from '../../componentes/ConPie'
import type { Datos } from '../../datos/tipos'
import { fecha, nombreCompleto } from '../../utiles/formato'

// Piezas compartidas por las páginas de Facturación y de parámetros contables: recuadros, filas de rótulo y valor, y campos numéricos.

// Fecha de un campo de fecha (aaaa-mm-dd) en el formato de la interfaz, sin corrimiento por zona horaria.
export const fechaDia = (dia: string) => fecha(`${dia}T12:00:00`)

// Día local (aaaa-mm-dd) de una fecha con hora.
export function diaLocal(iso: string): string {
  const d = new Date(iso)
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

export const TITULO_SECCION = 'mb-2.5 text-base font-semibold'

export function nombreUsuario(datos: Datos, id: string): string {
  const usuario = datos.usuarios.find((u) => u.id === id)
  return usuario ? nombreCompleto(usuario) : ''
}

export function Fila({ etiqueta, children }: { etiqueta: string; children: ReactNode }) {
  return (
    <div className="grid grid-cols-[minmax(0,40%)_minmax(0,1fr)] gap-3 border-t border-linea py-2.5 first:border-t-0">
      <dt className="text-sm text-texto-sec">{etiqueta}</dt>
      <dd className="font-medium break-words">{children === undefined || children === '' ? 'Sin registrar' : children}</dd>
    </div>
  )
}

export function Recuadro({ titulo, children, acciones }: { titulo: string; children: ReactNode; acciones?: ReactNode }) {
  return (
    <section className="min-w-0 rounded-xl border border-linea px-4 py-4">
      <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-lg font-semibold">{titulo}</h2>
        {acciones}
      </div>
      {children}
    </section>
  )
}

export function EtiquetaEstado({ texto }: { texto: string }) {
  return <span className="text-texto-sec">{texto}</span>
}

export function CampoNumero({ etiqueta, valor, alCambiar, maximo = 12, decimales = false, error }: { etiqueta: string; valor: number; alCambiar: (n: number) => void; maximo?: number; decimales?: boolean; error?: string }) {
  return (
    <ConPie error={error} alerta amplio className="campo-control">
    <input
      aria-invalid={error ? true : undefined}
      aria-label={etiqueta}
      inputMode={decimales ? 'decimal' : 'numeric'}
      value={valor ? String(valor).replace('.', decimales ? ',' : '.') : ''}
      maxLength={maximo}
      onChange={(e) => {
        const limpio = e.target.value.replace(decimales ? /[^\d,]/g : /\D/g, '').replace(',', '.')
        alCambiar(Number(limpio) || 0)
      }}
      className="campo-control con-pie-control block h-8 max-sm:h-9  w-full min-w-20 rounded-lg border border-borde bg-superficie px-2 text-right focus:border-marca "
    />
    </ConPie>
  )
}

// Campo de fecha con su rótulo visible (aaaa-mm-dd).
export function CampoFecha({ etiqueta, valor, alCambiar, obligatorio = false, error }: { etiqueta: string; valor: string; alCambiar: (valor: string) => void; obligatorio?: boolean; error?: string }) {
  return (
    <label className="campo-form flex flex-col gap-1.5">
      <span className="campo-rotulo flex items-end font-medium">
        <span>
          {etiqueta}
          {obligatorio && <span aria-hidden="true"> *</span>}
        </span>
      </span>
      <ConPie error={error} alerta amplio className="campo-control">
      <input
        type="date"
        aria-invalid={error ? true : undefined}
        value={valor}
        onChange={(e) => alCambiar(e.target.value)}
        lang="es-CO"
        className={`campo-control con-pie-control block h-8 max-sm:h-9  w-full rounded-lg border bg-superficie px-3  ${error ? 'border-error' : 'border-borde focus:border-marca'}`}
      />
      </ConPie>
    </label>
  )
}
