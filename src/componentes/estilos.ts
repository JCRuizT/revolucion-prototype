// Estándar visual (30/11/2026): las clases que se repiten en el prototipo viven aquí. Una pantalla no arma su propio botón, campo,
// pestaña o menú: usa estas clases o el componente que ya las trae. La prueba "estandar-visual" revisa que no se salgan del estándar.

export type VarianteBoton = 'principal' | 'suave' | 'secundario' | 'texto' | 'peligro'

const BASE_BOTON =
  'zona-tactil inline-flex min-h-8 max-sm:min-h-9 cursor-pointer items-center justify-center gap-2 rounded-lg border px-3.5 font-medium whitespace-nowrap no-underline disabled:cursor-not-allowed'

// Cinco roles y nada más:
// principal, máximo uno por vista. secundario, las demás acciones de la página. suave, la acción visible de una fila.
// texto, la acción de una sección. peligro, solo en la ventana de confirmación.
const ROLES: Record<VarianteBoton, string> = {
  principal:
    'border-transparent bg-marca text-white hover:bg-marca-oscuro data-[pressed]:bg-marca-oscuro disabled:bg-linea disabled:text-texto-sec',
  secundario:
    'border-borde bg-superficie text-texto hover:bg-superficie-suave data-[pressed]:bg-superficie-suave disabled:border-linea disabled:bg-superficie-suave disabled:text-texto-sec',
  suave:
    'border-transparent bg-marca-suave font-semibold text-marca hover:brightness-95 data-[pressed]:brightness-90 disabled:bg-superficie-suave disabled:text-texto-sec disabled:hover:brightness-100',
  texto:
    'border-transparent bg-transparent font-semibold text-marca hover:bg-marca-suave data-[pressed]:bg-marca-suave disabled:text-texto-sec disabled:hover:bg-transparent',
  peligro:
    'border-transparent bg-error text-white hover:brightness-95 data-[pressed]:brightness-90 disabled:bg-linea disabled:text-texto-sec disabled:hover:brightness-100',
}

// Para los enlaces que se ven como botón. Los botones usan el componente Boton.
export function claseBoton(variante: VarianteBoton = 'principal'): string {
  return `${BASE_BOTON} ${ROLES[variante]}`
}

// Botón de solo ícono (cerrar, anterior, más acciones).
export const BOTON_DE_ICONO =
  'flex size-8 max-sm:size-9 shrink-0 cursor-pointer items-center justify-center rounded-lg text-texto-sec hover:bg-superficie-suave hover:text-texto'

// Campo de una línea y campo de varias líneas. El foco es el anillo único de estilos.css.
export const CAMPO = 'h-8 max-sm:h-9 w-full min-w-0 rounded-lg border border-borde bg-superficie px-3 placeholder:text-texto-sec focus:border-marca'

export const AREA_DE_TEXTO = 'rounded-lg border border-borde bg-superficie px-3 py-2.5 placeholder:text-texto-sec focus:border-marca'

// Búsqueda de una lista: 280 px desde tableta, con el ícono dentro. El texto de ayuda debe caber completo.
export const CAJA_BUSQUEDA = 'relative min-w-full flex-1 sm:min-w-0 sm:w-72 sm:flex-none'
export const ICONO_BUSQUEDA = 'pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-texto-sec'
export const CAMPO_BUSQUEDA = `${CAMPO} pl-9`

// Pestañas subrayadas: cambian de vista. El selector gris (Segmentado) solo filtra una lista.
export const LISTA_PESTANAS = 'pestanas-desplazables pestanas-repartidas flex min-w-0 overflow-x-auto'
export const PESTANA =
  'relative flex min-h-9 shrink-0 cursor-pointer items-center px-3.5 font-medium whitespace-nowrap text-texto-sec hover:text-texto data-[selected]:font-semibold data-[selected]:text-marca data-[selected]:after:absolute data-[selected]:after:inset-x-2 data-[selected]:after:bottom-0 data-[selected]:after:h-0.5 data-[selected]:after:bg-marca max-sm:grow max-sm:justify-center max-sm:px-1.5'
export const CONTADOR_PESTANA = 'ml-1.5 text-sm font-medium text-texto-sec'

// Lo que flota: listas desplegables y menús.
export const CAJA_FLOTANTE = 'rounded-lg border border-linea bg-superficie py-1 shadow-flota'
export const OPCION_DE_MENU = 'flex min-h-8 max-sm:min-h-9 cursor-pointer items-center gap-2 px-4 outline-none data-[focused]:bg-superficie-suave'
// La opción que quita o elimina va al final, en rojo y separada.
export const OPCION_DE_PELIGRO = 'text-error'
