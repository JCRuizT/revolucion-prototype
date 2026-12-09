import { useState } from 'react'
import { X } from 'lucide-react'
import { Button } from 'react-aria-components'
import { mostrarAviso } from '../../componentes/Avisos'
import { Boton } from '../../componentes/Boton'
import { Campo } from '../../componentes/Campo'
import { Seleccion } from '../../componentes/Seleccion'
import { Ventana } from '../../componentes/Ventana'
import { useConfirmar } from '../../componentes/VentanaConfirmar'
import { AccionSeccion, BarraDePanel, FilaLista, PanelFicha } from '../../componentes/PanelFicha'
import { useAlmacen } from '../../datos/almacen'
import { quitarSuministro, registrarSuministro, suministroEditable, suministrosDeOrden, TEXTO_TIPO_SUMINISTRO } from '../../datos/facturacion'
import { lineasAprobadas } from '../../datos/procesos'
import type { Datos, Proceso, Suministro } from '../../datos/tipos'
import { fecha, moneda, nombreCompleto } from '../../utiles/formato'
import { CampoNumero } from '../facturacion/Piezas'
import { claseBoton } from '../../componentes/estilos'

// Elementos del almacén y repuestos pagados por el taller que se entregan al mecánico y se descuentan en su liquidación.
// No maneja existencias del almacén.

function lineasDeMecanicos(datos: Datos, proceso: Proceso) {
  return lineasAprobadas(proceso).filter((l) => !datos.mecanicos.find((m) => m.id === l.mecanicoId)?.interno)
}

export function PanelSuministros({ datos, proceso }: { datos: Datos; proceso: Proceso }) {
  const ejecutar = useAlmacen((estado) => estado.ejecutar)
  const [ventana, setVentana] = useState(false)
  const { pedir, ventana: confirmacion } = useConfirmar()
  const suministros = suministrosDeOrden(datos, proceso.id)
  const lineas = lineasDeMecanicos(datos, proceso)
  const nombre = (id: string) => {
    const u = datos.usuarios.find((x) => x.id === id)
    return u ? nombreCompleto(u) : ''
  }
  const descripcionLinea = (s: Suministro) => proceso.ot?.lineas.find((l) => l.id === s.lineaId)?.descripcion ?? ''
  const mecanicoDe = (s: Suministro) => datos.mecanicos.find((m) => m.id === proceso.ot?.lineas.find((l) => l.id === s.lineaId)?.mecanicoId)?.nombre ?? ''
  if (lineas.length === 0 && suministros.length === 0) return null
  return (
    <PanelFicha titulo="Elementos y repuestos entregados a mecánicos" contador={suministros.length}>
      {lineas.length > 0 && (
        <BarraDePanel>
          <AccionSeccion texto="Registrar entrega" alPresionar={() => setVentana(true)} />
        </BarraDePanel>
      )}
      {suministros.length === 0 ? (
        <p className="py-3 text-texto-sec">Todavía no se han registrado entregas en esta orden</p>
      ) : (
        <ul className="flex flex-col">
          {suministros.map((s, i) => (
            <FilaLista
              key={s.id}
              primera={i === 0 && lineas.length === 0}
              valor={moneda(s.cantidad * s.costoUnitario)}
              acciones={
                suministroEditable(datos, s) ? (
                  <Button
                    aria-label={`Quitar ${s.descripcion}`}
                    onPress={() =>
                      pedir({
                        titulo: '¿Quitar la entrega?',
                        texto: `${TEXTO_TIPO_SUMINISTRO[s.tipo]}: ${s.descripcion}`,
                        textoConfirmar: 'Quitar',
                        alConfirmar: () => {
                          ejecutar((d) => quitarSuministro(d, s.id))
                          mostrarAviso('exito', 'Entrega quitada')
                        },
                      })
                    }
                    className={`${claseBoton('texto')} gap-1.5`}
                  >
                    <X size={16} aria-hidden="true" />
                    Quitar
                  </Button>
                ) : undefined
              }
            >
              <span className="font-semibold">{`${TEXTO_TIPO_SUMINISTRO[s.tipo]}: ${s.descripcion}`}</span>
              <span className="text-sm text-texto-sec">{`${s.cantidad} ${s.cantidad === 1 ? 'unidad' : 'unidades'} de ${moneda(s.costoUnitario)}, para ${descripcionLinea(s)} de ${mecanicoDe(s)}, ${fecha(s.fecha)}, ${nombre(s.usuarioId)}`}</span>
            </FilaLista>
          ))}
        </ul>
      )}
      {ventana && <VentanaEntrega datos={datos} proceso={proceso} alCerrar={() => setVentana(false)} />}
      {confirmacion}
    </PanelFicha>
  )
}

function VentanaEntrega({ datos, proceso, alCerrar }: { datos: Datos; proceso: Proceso; alCerrar: () => void }) {
  const ejecutar = useAlmacen((estado) => estado.ejecutar)
  const lineas = lineasDeMecanicos(datos, proceso)
  const [tipo, setTipo] = useState<Suministro['tipo']>('elemento')
  const [lineaId, setLineaId] = useState<string | null>(lineas.length === 1 ? lineas[0].id : null)
  const [descripcion, setDescripcion] = useState('')
  const [cantidad, setCantidad] = useState(1)
  const [costo, setCosto] = useState(0)
  const [intento, setIntento] = useState(false)
  const errores = {
    linea: !lineaId ? 'Elija el trabajo o repuesto' : undefined,
    descripcion: !descripcion.trim() ? 'Escriba la descripción' : undefined,
    cantidad: cantidad <= 0 ? 'Escriba una cantidad mayor a cero' : undefined,
    costo: costo <= 0 ? 'Escriba el costo unitario' : undefined,
  }
  const ver = <K extends keyof typeof errores>(clave: K) => (intento ? errores[clave] : undefined)
  return (
    <Ventana
      abierta
      alCerrar={alCerrar}
      titulo="Registrar entrega a un mecánico"
      acciones={
        <>
          <Boton variante="secundario" onPress={alCerrar}>
            Cancelar
          </Boton>
          <Boton
            onPress={() => {
              setIntento(true)
              if (Object.values(errores).some(Boolean) || !lineaId) return
              ejecutar((d, ctx) => registrarSuministro(d, ctx, proceso.id, lineaId, { tipo, descripcion, cantidad, costoUnitario: costo }))
              mostrarAviso('exito', 'Entrega registrada')
              alCerrar()
            }}
          >
            Registrar entrega
          </Boton>
        </>
      }
    >
      <div className="flex flex-col gap-4">
        <Seleccion etiqueta="Tipo" obligatorio opciones={Object.entries(TEXTO_TIPO_SUMINISTRO).map(([id, nombre]) => ({ id, nombre }))} valor={tipo} alCambiar={(v) => setTipo(v as Suministro['tipo'])} />
        <Seleccion
          etiqueta="Trabajo o repuesto de la orden"
          obligatorio
          opciones={lineas.map((l) => ({ id: l.id, nombre: `${l.descripcion}, ${datos.mecanicos.find((m) => m.id === l.mecanicoId)?.nombre ?? ''}` }))}
          valor={lineaId}
          alCambiar={setLineaId}
          error={ver('linea')}
        />
        <Campo nombre="descripcion" etiqueta="Descripción" obligatorio valor={descripcion} alCambiar={setDescripcion} maximo={120} error={ver('descripcion')} />
        <div className="fila-campos sm:grid-cols-2">
          <label className="campo-form flex flex-col gap-1.5">
            <span className="campo-rotulo font-medium">
              Cantidad <span aria-hidden="true">*</span>
            </span>
            <CampoNumero etiqueta="Cantidad" valor={cantidad} alCambiar={setCantidad} maximo={4} error={ver('cantidad')} />
          </label>
          <label className="campo-form flex flex-col gap-1.5">
            <span className="campo-rotulo font-medium">
              Costo unitario <span aria-hidden="true">*</span>
            </span>
            <CampoNumero etiqueta="Costo unitario" valor={costo} alCambiar={setCosto} error={ver('costo')} />
          </label>
        </div>
      </div>
    </Ventana>
  )
}
