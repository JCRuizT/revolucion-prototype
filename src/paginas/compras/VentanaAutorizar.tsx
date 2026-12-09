import { useState } from 'react'
import { Label, TextArea, TextField } from 'react-aria-components'
import { Boton } from '../../componentes/Boton'
import { Casilla } from '../../componentes/Casilla'
import { Ventana } from '../../componentes/Ventana'
import { totalOrden } from '../../datos/compras'
import type { OrdenCompra } from '../../datos/tipos'
import { moneda } from '../../utiles/formato'
import { AREA_DE_TEXTO } from '../../componentes/estilos'

export interface ResultadoAutorizar {
  observacion: string
  ordenes: string[]
}

interface Propiedades {
  titulo: string
  ordenes: OrdenCompra[]
  proveedor: (id: string) => string
  alCerrar: () => void
  alConfirmar: (resultado: ResultadoAutorizar) => void
}

const textoCondicion = (o: OrdenCompra) => (o.condicionPago === 'Crédito' && o.diasCredito ? `Crédito, ${o.diasCredito} días` : (o.condicionPago ?? ''))

// COM-08 punto 5: "Aprobar órdenes de compra" con una fila por orden en aprobación, todas marcadas. Las que se dejan sin marcar siguen en aprobación.
// La aprobación no pide soporte de pago: los pagos se registran después, en la orden.
export function VentanaAutorizar({ titulo, ordenes, proveedor, alCerrar, alConfirmar }: Propiedades) {
  const [marcadas, setMarcadas] = useState<string[]>(() => ordenes.map((o) => o.id))
  const [observacion, setObservacion] = useState('')
  const varias = ordenes.length > 1
  const alternar = (id: string, marcada: boolean) => setMarcadas((m) => (marcada ? [...m, id] : m.filter((x) => x !== id)))

  return (
    <Ventana
      abierta
      alCerrar={alCerrar}
      titulo={titulo}
      ancho="mediana"
      acciones={
        <>
          <Boton variante="secundario" onPress={alCerrar}>
            Cancelar
          </Boton>
          <Boton isDisabled={marcadas.length === 0} onPress={() => alConfirmar({ observacion: observacion.trim(), ordenes: marcadas })}>
            Aprobar
          </Boton>
        </>
      }
    >
      <div className="flex flex-col gap-4">
        <ul className="flex flex-col gap-3">
          {ordenes.map((o) => {
            const descripcion = proveedor(o.proveedorId)
            return (
              <li key={o.id} className="flex flex-col gap-1 rounded-xl border border-linea px-4 py-3">
                <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
                  {varias ? (
                    <Casilla marcada={marcadas.includes(o.id)} alCambiar={(m) => alternar(o.id, m)}>
                      <span className="font-semibold">{descripcion}</span>
                    </Casilla>
                  ) : (
                    <span className="font-semibold">{descripcion}</span>
                  )}
                  <span className="ml-auto font-semibold">{moneda(totalOrden(o))}</span>
                </div>
                <p className="text-sm text-texto-sec">{`${o.lineas.map((l) => `${l.descripcion}, ${l.cantidad}`).join('. ')}. ${textoCondicion(o)}`}</p>
              </li>
            )
          })}
        </ul>
        <TextField value={observacion} onChange={setObservacion} className="flex flex-col gap-1.5">
          <Label className="font-medium">
            Observación <span className="font-normal text-texto-sec">(opcional)</span>
          </Label>
          <TextArea rows={3} maxLength={250} className={AREA_DE_TEXTO} />
        </TextField>
      </div>
    </Ventana>
  )
}
