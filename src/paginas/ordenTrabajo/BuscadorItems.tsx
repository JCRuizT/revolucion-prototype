import { useContext, useMemo, useState, type ReactNode } from 'react'
import { Plus, TriangleAlert } from 'lucide-react'
import { ComboBox, ComboBoxStateContext, Input, ListBox, ListBoxItem, Popover } from 'react-aria-components'
import { efectoEnElSaldo } from '../../datos/saldos'
import type { Datos, ItemOferta, Proceso } from '../../datos/tipos'
import { moneda } from '../../utiles/formato'
import { buscarEnOferta, categoriaDe, itemsAplicables } from '../orden/oferta'

interface PropiedadesBuscador {
  datos: Datos
  proceso: Proceso
  etiqueta: string
  placeholder?: string
  // Lo que se muestra en el campo en reposo (por ejemplo, el trabajo o repuesto actual de una celda) y su ítem de la oferta.
  texto?: string
  itemActual?: string
  // Pie de la lista con lo que el ítem resaltado suma a "Por autorizar"; solo tiene sentido al agregar.
  conEfecto?: boolean
  icono?: ReactNode
  claseCampo: string
  alElegir: (item: ItemOferta) => void
  // Solo al agregar y si el contrato permite no contemplados: al escribir, la última opción de la lista lleva a ese formulario con lo escrito.
  alNoContemplado?: (descripcion: string) => void
  // Celda de una línea: la lista se abre al escribir (o con Alt y flecha abajo), para poder pasar por la celda con las flechas,
  // y en reposo el texto salta de línea en vez de cortarse.
  enCelda?: boolean
  // La celda lleva un renglón debajo (estado de la línea): el texto en reposo no reserva alto de más.
  conRenglon?: boolean
}

const TOPE = 40
const NO_CONTEMPLADO = '__no_contemplado__'
const AYUDA_NO_CONTEMPLADO = 'Confirme que la oferta no tenga un concepto equivalente'

interface OpcionEspecial {
  id: typeof NO_CONTEMPLADO
  especial: true
}
type Opcion = ItemOferta | OpcionEspecial

// Pie de la lista: ayuda mientras no hay un concepto resaltado, o aviso si el resaltado supera el saldo.
function EfectoDelItem({ datos, proceso, items, conOpcion }: { datos: Datos; proceso: Proceso; items: ItemOferta[]; conOpcion: boolean }) {
  const estado = useContext(ComboBoxStateContext)
  const clave = estado?.selectionManager.focusedKey
  const item = clave === null || clave === undefined ? undefined : items.find((i) => i.id === String(clave))
  const supera = item ? efectoEnElSaldo(datos, proceso, Math.round(item.valorSinIva * (1 + item.iva / 100))).supera : false
  if (!supera) {
    // El pie no desaparece al señalar una opción: si la lista cambia de alto, salta al otro lado del campo justo al hacer clic y no se
    // agrega nada. Con la opción de no contemplado a la vista, recuerda la validación que pide la historia.
    const texto = conOpcion ? AYUDA_NO_CONTEMPLADO : 'Elija un concepto para agregarlo con cantidad 1'
    return <p className="shrink-0 border-t border-linea px-3 py-2 text-sm text-texto-sec">{texto}</p>
  }
  return (
    <p className="flex items-start gap-1.5 border-t border-alerta-borde bg-superficie-suave px-3 py-2 text-sm font-semibold text-alerta-texto">
      <TriangleAlert size={16} className="mt-0.5 shrink-0" aria-hidden="true" />
      La orden supera el saldo disponible
    </p>
  )
}

// Campo que busca en los ítems activos de la oferta del contrato, por palabra o número. Sirve para agregar un trabajo o repuesto
// (última fila de la hoja) y para cambiar el de una línea (su celda): en los dos casos solo se puede elegir lo que está en la oferta.
export function BuscadorItems({ datos, proceso, etiqueta, placeholder, texto = '', itemActual, conEfecto = false, icono, claseCampo, alElegir, alNoContemplado, enCelda = false, conRenglon = false }: PropiedadesBuscador) {
  const items = useMemo(() => itemsAplicables(datos, proceso), [datos, proceso])
  // Mientras no se escriba nada se ve el texto de reposo y la lista muestra toda la oferta.
  const [escrito, setEscrito] = useState<string | null>(null)
  const resultados = useMemo(() => buscarEnOferta(items, escrito ?? '').slice(0, TOPE), [items, escrito])
  const categoria = categoriaDe(datos, proceso)
  const descripcionEscrita = (escrito ?? '').trim()
  const conOpcion = Boolean(alNoContemplado) && descripcionEscrita.length > 0
  const opciones: Opcion[] = useMemo(() => (conOpcion ? [...resultados, { id: NO_CONTEMPLADO, especial: true }] : resultados), [conOpcion, resultados])

  return (
    <ComboBox
      aria-label={etiqueta}
      items={opciones}
      inputValue={escrito ?? texto}
      onInputChange={(valor) => {
        // Al elegir un ítem el componente escribe su texto en el campo; no es una búsqueda.
        if (items.some((i) => `${i.codigo} ${i.descripcion}` === valor)) return
        setEscrito(valor)
      }}
      selectedKey={itemActual ?? null}
      onSelectionChange={(clave) => {
        if (clave === null) return
        if (String(clave) === NO_CONTEMPLADO) {
          setEscrito(null)
          alNoContemplado?.(descripcionEscrita)
          return
        }
        setEscrito(null)
        const item = items.find((i) => i.id === String(clave))
        if (item && item.id !== itemActual) alElegir(item)
      }}
      onBlur={() => setEscrito(null)}
      menuTrigger={enCelda ? 'input' : 'focus'}
      allowsEmptyCollection
      className="relative min-w-0 flex-1"
    >
      <div className="group/campo relative">
        {icono}
        {/* En reposo se ve este texto, que salta de línea y da el alto a la celda. Al entrar a la celda se ve el campo. */}
        {enCelda && (
          <span aria-hidden="true" className={`block px-1.5 break-words group-focus-within/campo:invisible @[52rem]:px-3 ${conRenglon ? 'min-h-6 pt-1 pb-0' : 'min-h-9 py-2'}`}>
            {escrito ?? texto}
          </span>
        )}
        {/* Al entrar se selecciona todo. Escribiendo no: la lista devuelve el foco al campo y se perdería lo escrito. */}
        <Input
          placeholder={placeholder}
          onFocus={(evento) => {
            if (escrito === null) evento.target.select()
          }}
className={`${claseCampo} ${enCelda ? 'absolute inset-0 h-full! w-full bg-transparent! text-transparent focus:bg-superficie! focus:text-texto' : ''}`} />
      </div>
      <Popover placement="bottom start" className="flex max-h-[min(70vh,26rem)] w-[min(44rem,calc(100vw-2rem))] min-w-[var(--trigger-width)] flex-col overflow-hidden rounded-lg border border-linea bg-superficie shadow-flota">
        <p className="shrink-0 border-b border-linea px-3 py-1.5 text-sm text-texto-sec">{`${resultados.length} ${resultados.length === 1 ? 'concepto' : 'conceptos'} de la oferta${categoria ? ` para la categoría ${categoria}` : ''}`}</p>
        {conOpcion && resultados.length === 0 && <p className="shrink-0 px-4 py-5 text-center text-texto-sec">No hay conceptos que coincidan con la búsqueda</p>}
        <ListBox
          aria-label="Conceptos de la oferta"
          renderEmptyState={() => <p className="px-4 py-5 text-center text-texto-sec">No hay conceptos que coincidan con la búsqueda</p>}
          className="min-h-0 flex-1 overflow-y-auto outline-none"
        >
          {(o: Opcion) =>
            'especial' in o ? (
              <ListBoxItem
                id={o.id}
                textValue={`Agregar ${descripcionEscrita} como no contemplado en la oferta`}
                className="flex cursor-pointer items-center gap-2.5 border-t border-linea px-3 py-2.5 font-medium text-marca outline-none data-[focused]:bg-marca-suave"
              >
                <Plus size={16} className="shrink-0" aria-hidden="true" />
                {`Agregar “${descripcionEscrita}” como no contemplado en la oferta`}
              </ListBoxItem>
            ) : (
              <ListBoxItem
                id={o.id}
                textValue={`${o.codigo} ${o.descripcion}`}
                className="grid cursor-pointer grid-cols-[3rem_minmax(0,1fr)_auto] items-center gap-3 border-b border-linea px-3 py-2 outline-none last:border-b-0 data-[focused]:bg-marca-suave"
              >
                <span className="text-sm text-texto-sec">{o.codigo}</span>
                <span className="flex min-w-0 flex-col">
                  <span className="font-medium">{o.descripcion}</span>
                  <span className="text-sm text-texto-sec">{`${o.tipo === 'repuesto' ? 'Repuesto' : 'Trabajo'}${o.categoria ? `, ${o.categoria}` : ''}, ${o.unidad}`}</span>
                </span>
                <span className="flex flex-col items-end whitespace-nowrap">
                  <span className="text-sm font-semibold">{moneda(o.valorSinIva)}</span>
                  <span className="text-sm text-texto-sec">sin IVA</span>
                </span>
              </ListBoxItem>
            )
          }
        </ListBox>
        {conEfecto && <EfectoDelItem datos={datos} proceso={proceso} items={resultados} conOpcion={conOpcion} />}
      </Popover>
    </ComboBox>
  )
}
