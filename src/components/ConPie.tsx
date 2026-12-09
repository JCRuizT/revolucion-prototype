import type { ReactNode } from 'react'
import { CircleAlert } from 'lucide-react'

// PAT-06, "Campo con pie" (diseño elegido el 27/11/2026): el mensaje de error va en una franja pegada debajo del control, que no cambia
// de tamaño. No hay lista de errores encima del formulario.

// Botón pequeño dentro de la franja, para la acción que resuelve el error.
export const ACCION_DEL_PIE = 'inline-flex min-h-7 shrink-0 items-center rounded-lg border border-error/40 bg-superficie px-2.5 font-semibold text-error no-underline hover:bg-error-fondo'

// Ícono, texto y, si la hay, la acción que resuelve el error. Va dentro de la franja.
export function ContenidoPie({ children, accion }: { children: ReactNode; accion?: ReactNode }) {
  return (
    <>
      <CircleAlert size={16} aria-hidden="true" />
      <span className="min-w-0 flex-1">{children}</span>
      {accion}
    </>
  )
}

interface PropiedadesConPie {
  error?: ReactNode
  // El control con borde propio lleva "con-pie-control": el borde se pone rojo y el pie se le une.
  children: ReactNode
  className?: string
  // Franja propia, para enlazar el mensaje con el campo (FieldError).
  pie?: ReactNode
  idPie?: string
  // El mensaje se anuncia al aparecer: para errores de un grupo, que no se enlazan a un solo campo.
  alerta?: boolean
  // Para casillas, opciones y fotos, que no tienen borde propio: el pie va completo debajo.
  suelto?: boolean
  // En "fila-campos" ocupa también el renglón de la ayuda, que se oculta con error.
  amplio?: boolean
}

// La caja existe siempre y sin error no se ve. Así el campo no se vuelve a montar al aparecer el mensaje y no pierde el foco.
export function ConPie({ error, children, className = '', pie, idPie, alerta = false, suelto = false, amplio = false }: PropiedadesConPie) {
  return (
    <div className={`con-pie ${amplio ? 'con-pie-amplio' : ''} ${className}`} data-con-error={error ? '' : undefined}>
      {children}
      {error
        ? pie ?? (
            <p id={idPie} role={alerta ? 'alert' : undefined} className={`campo-pie ${suelto ? 'campo-pie-suelto' : ''}`}>
              <ContenidoPie>{error}</ContenidoPie>
            </p>
          )
        : null}
    </div>
  )
}

// Sin lista de errores arriba, al guardar la pantalla va al primer campo con error. Si hay una ventana abierta, busca dentro de ella.
// La espera deja que la pantalla dibuje los mensajes y, en los asistentes, que cambie de paso.
export function irAlPrimerError() {
  window.setTimeout(() => {
    const caja = document.querySelector<HTMLElement>('[role="dialog"] [data-con-error]') ?? document.querySelector<HTMLElement>('[data-con-error]')
    if (!caja) return
    caja.scrollIntoView({ block: 'center' })
    caja.querySelector<HTMLElement>('input:not([type="file"]):not([type="hidden"]), textarea, button')?.focus({ preventScroll: true })
  }, 60)
}
