import { Plus } from 'lucide-react'
import { mostrarAviso } from '../../componentes/Avisos'
import { agregarLinea, type NuevaLinea } from '../../datos/acciones'
import { useAlmacen } from '../../datos/almacen'
import type { Datos, Diagnostico, Proceso } from '../../datos/tipos'
import { BuscadorItems } from './BuscadorItems'

interface PropiedadesAgregar {
  datos: Datos
  proceso: Proceso
  // Diagnóstico al que queda vinculado lo que se escribe en la hoja.
  diagnostico?: Diagnostico
  mecanicoId: string
  razon?: string
  // Devuelve false cuando falta algo antes de poder agregar (la razón del mecánico por defecto).
  alIntentar: () => boolean
  // Se avisa justo antes de agregar para llevar el cursor a la cantidad de la línea nueva.
  alAgregar: () => void
  // Si el contrato permite no contemplados: abre el formulario con lo escrito como descripción.
  alNoContemplado?: (descripcion: string) => void
}

// Fila de la hoja: se escribe el trabajo o repuesto (o su número), se elige y queda agregado con cantidad 1.
export function AgregarTrabajo({ datos, proceso, diagnostico, mecanicoId, razon, alIntentar, alAgregar, alNoContemplado }: PropiedadesAgregar) {
  const ejecutar = useAlmacen((estado) => estado.ejecutar)
  return (
    <div data-celda className="celda-excel celda-excel-entera flex min-w-0 @[42rem]:flex-1">
    <BuscadorItems
      datos={datos}
      proceso={proceso}
      etiqueta="Agregar trabajo o repuesto"
      placeholder="Escriba el trabajo o repuesto, o su número"
      conEfecto
      alNoContemplado={alNoContemplado}
      icono={<Plus size={16} className="pointer-events-none absolute top-1/2 left-4 -translate-y-1/2 text-texto-sec" aria-hidden="true" />}
      claseCampo="h-[34px] w-full border-0 bg-transparent pr-4 pl-10 text-ellipsis placeholder:text-texto-sec"
      alElegir={(item) => {
        if (!alIntentar()) return
        const linea: NuevaLinea = {
          origen: 'oferta',
          itemId: item.id,
          codigo: item.codigo,
          descripcion: item.descripcion,
          tipo: item.tipo,
          unidad: item.unidad,
          cantidad: 1,
          valorUnitario: item.valorSinIva,
          iva: item.iva,
          diagnosticoId: diagnostico?.id,
          mecanicoId,
          razonCambio: razon,
        }
        alAgregar()
        ejecutar((d, ctx) => agregarLinea(d, ctx, proceso.id, linea))
        // Con el primer trabajo nace la orden y solo se avisa eso.
        if (proceso.ot?.numero !== 0) mostrarAviso('exito', `${item.descripcion} agregado`)
      }}
    />
    </div>
  )
}
