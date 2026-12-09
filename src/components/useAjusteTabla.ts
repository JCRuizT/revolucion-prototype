import { useLayoutEffect, useRef, useState } from 'react'

export type AjusteTabla = 'completa' | 'ajustada' | 'fichas'

// Decide cómo se muestra una tabla según lo que cabe en su caja: completa, con los textos largos en dos líneas o, si aun así no cabe,
// como fichas. Guarda el ancho que necesitó cada forma para volver a ella cuando la caja crece.
export function useAjusteTabla(firma: string) {
  const caja = useRef<HTMLDivElement>(null)
  const [ancho, setAncho] = useState(0)
  const [medidas, setMedidas] = useState<{ firma: string; completa?: number; ajustada?: number }>({ firma })
  const vigentes = medidas.firma === firma ? medidas : { firma }
  const ajuste: AjusteTabla = !vigentes.completa || ancho >= vigentes.completa ? 'completa' : !vigentes.ajustada || ancho >= vigentes.ajustada ? 'ajustada' : 'fichas'

  useLayoutEffect(() => {
    const elemento = caja.current
    if (!elemento) return
    const medir = () => setAncho(elemento.clientWidth)
    medir()
    const observador = new ResizeObserver(medir)
    observador.observe(elemento)
    return () => observador.disconnect()
  }, [])

  useLayoutEffect(() => {
    const tabla = caja.current?.querySelector('table')
    if (!tabla || ajuste === 'fichas' || tabla.offsetWidth === 0) return
    const contenedor = tabla.parentElement!
    if (contenedor.scrollWidth > contenedor.clientWidth + 1) setMedidas({ ...vigentes, [ajuste]: contenedor.scrollWidth })
  })

  return { caja, ajuste }
}
