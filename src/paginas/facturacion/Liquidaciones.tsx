import { useEffect, useId, useState, type ReactNode } from 'react'
import { Check, ChevronRight, Pencil, Plus, TriangleAlert, X } from 'lucide-react'
import { Button } from 'react-aria-components'
import { Navigate, useNavigate, useParams } from 'react-router'
import { EnlaceArchivo, ZonaAdjuntar } from '../../componentes/Archivos'
import { Atras } from '../../componentes/Atras'
import { mostrarAviso } from '../../componentes/Avisos'
import { Boton } from '../../componentes/Boton'
import { ConPie } from '../../componentes/ConPie'
import { Campo } from '../../componentes/Campo'
import { Casilla } from '../../componentes/Casilla'
import { Seleccion } from '../../componentes/Seleccion'
import { Ventana } from '../../componentes/Ventana'
import { useConfirmar } from '../../componentes/VentanaConfirmar'
import { useAlmacen, useUsuarioActual } from '../../datos/almacen'
import {
  agregarAjuste,
  agregarOrdenALiquidacion,
  calcularLiquidacion,
  crearLiquidacion,
  guardarPorcentajePago,
  liquidacionDe,
  liquidacionEditable,
  numeroLiquidacion,
  ordenesLiquidables,
  porcentajeVigente,
  quitarItemDeLiquidacion,
  quitarOrdenDeLiquidacion,
  quitarPorcentajePago,
  recalcularLiquidacion,
  registrarPagoLiquidacion,
  retirarAjuste,
  TEXTO_ESTADO_LIQUIDACION,
  TEXTO_TIPO_SUMINISTRO,
} from '../../datos/facturacion'
import { puede } from '../../datos/permisos'
import type { AjusteLiquidacion, Archivo, Datos, Liquidacion, PorcentajePago } from '../../datos/tipos'
import { fecha, fechaHora, hoyLocal, moneda } from '../../utiles/formato'
import { ListaCompras } from '../compras/ListaCompras'
import { TablaFicha } from '../maestras/Comunes'
import { CampoFecha, CampoNumero, diaLocal, EtiquetaEstado, fechaDia, nombreUsuario, Recuadro } from './Piezas'
import { AREA_DE_TEXTO, claseBoton } from '../../componentes/estilos'

const nombreMecanico = (datos: Datos, id: string) => datos.mecanicos.find((m) => m.id === id)?.nombre ?? ''
const textoBase = (base: 'con_iva' | 'sin_iva') => (base === 'con_iva' ? 'con IVA' : 'sin IVA')
const textoPorcentaje = (porcentaje: number, base: 'con_iva' | 'sin_iva') => `${String(porcentaje).replace('.', ',')} % ${textoBase(base)}`

// Facturación, Liquidación de mecánicos: listado con número, mecánico, fecha, neto y estado.
export function Liquidaciones() {
  const datos = useAlmacen((estado) => estado.datos)
  const usuario = useUsuarioActual()
  const [estado, setEstado] = useState('todas')
  const [mecanico, setMecanico] = useState('todos')
  const [nueva, setNueva] = useState(false)
  const [porcentajes, setPorcentajes] = useState(false)
  useEffect(() => {
    document.title = 'Liquidación de mecánicos'
  }, [])
  const filas = [...datos.liquidaciones].sort((a, b) => b.numero - a.numero)
  const neto = (l: Liquidacion) => calcularLiquidacion(datos, l).neto
  return (
    <>
      <ListaCompras<Liquidacion>
        titulo="Liquidación de mecánicos"
        filas={filas}
        textoBusqueda={(l) => `${numeroLiquidacion(l.numero)} ${nombreMecanico(datos, l.mecanicoId)}`}
        marcador="Buscar por número o mecánico"
        filtros={
          <>
            <Seleccion etiqueta="Estado" etiquetaVisible={false} opciones={[{ id: 'todas', nombre: 'Todos los estados' }, ...Object.entries(TEXTO_ESTADO_LIQUIDACION).map(([id, nombre]) => ({ id, nombre }))]} valor={estado} alCambiar={setEstado} className="w-full sm:w-52" />
            <Seleccion etiqueta="Mecánico" etiquetaVisible={false} opciones={[{ id: 'todos', nombre: 'Todos los mecánicos' }, ...datos.mecanicos.filter((m) => !m.interno).map((m) => ({ id: m.id, nombre: m.nombre }))]} valor={mecanico} alCambiar={setMecanico} className="w-full sm:w-56" />
          </>
        }
        filtrar={(l) => (estado === 'todas' || l.estado === estado) && (mecanico === 'todos' || l.mecanicoId === mecanico)}
        acciones={
          <>
            {puede(usuario, 'liquidacion_porcentajes') && (
              <Boton variante="secundario" onPress={() => setPorcentajes(true)}>
                Porcentajes de pago
              </Boton>
            )}
            {puede(usuario, 'liquidacion_gestionar', 'calcular') && (
              <Boton onPress={() => setNueva(true)}>
                <Plus size={18} aria-hidden="true" />
                Nueva liquidación
              </Boton>
            )}
          </>
        }
        ruta={(l) => `/liquidacion-de-mecanicos/${l.id}`}
        vacio="No hay liquidaciones con estos filtros"
        columnas={[
          { titulo: 'Número', valor: (l) => numeroLiquidacion(l.numero) },
          { titulo: 'Mecánico', valor: (l) => nombreMecanico(datos, l.mecanicoId) },
          { titulo: 'Fecha', valor: (l) => fecha(l.fecha) },
          { titulo: 'Órdenes de trabajo', valor: (l) => l.ordenes.length, derecha: true },
          { titulo: 'Neto a pagar', valor: (l) => moneda(neto(l)), derecha: true },
          { titulo: 'Estado', valor: (l) => TEXTO_ESTADO_LIQUIDACION[l.estado] },
        ]}
        tarjeta={(l) => ({ titulo: `${numeroLiquidacion(l.numero)}, ${nombreMecanico(datos, l.mecanicoId)}`, lineas: [`${moneda(neto(l))}, ${TEXTO_ESTADO_LIQUIDACION[l.estado]}`, fecha(l.fecha)] })}
      />
      {nueva && <VentanaNuevaLiquidacion alCerrar={() => setNueva(false)} />}
      {porcentajes && <VentanaPorcentajes alCerrar={() => setPorcentajes(false)} />}
    </>
  )
}

// Se elige el mecánico y las órdenes con trabajos o repuestos suyos que aún no están en otra liquidación.
function VentanaNuevaLiquidacion({ alCerrar }: { alCerrar: () => void }) {
  const datos = useAlmacen((estado) => estado.datos)
  const ejecutar = useAlmacen((estado) => estado.ejecutar)
  const navegar = useNavigate()
  const [mecanicoId, setMecanicoId] = useState<string | null>(null)
  const [elegidas, setElegidas] = useState<string[]>([])
  const ordenes = mecanicoId ? ordenesLiquidables(datos, mecanicoId) : []
  const conPorcentaje = (contratoId?: string) => Boolean(mecanicoId && contratoId && porcentajeVigente(datos, contratoId, mecanicoId))
  return (
    <Ventana
      abierta
      alCerrar={alCerrar}
      titulo="Nueva liquidación"
      ancho="grande"
      acciones={
        <>
          <Boton variante="secundario" onPress={alCerrar}>
            Cancelar
          </Boton>
          <Boton
            isDisabled={elegidas.length === 0}
            onPress={() => {
              if (!mecanicoId) return
              let id = ''
              ejecutar((d, ctx) => {
                const r = crearLiquidacion(d, ctx, mecanicoId, elegidas)
                id = r.id
                return r.datos
              })
              mostrarAviso('exito', 'Liquidación calculada')
              alCerrar()
              navegar(`/liquidacion-de-mecanicos/${id}`)
            }}
          >
            Calcular liquidación
          </Boton>
        </>
      }
    >
      <div className="flex flex-col gap-4">
        <Seleccion
          etiqueta="Mecánico"
          obligatorio
          opciones={datos.mecanicos.filter((m) => !m.interno && m.activo).map((m) => ({ id: m.id, nombre: m.nombre }))}
          valor={mecanicoId}
          alCambiar={(id) => {
            setMecanicoId(id)
            setElegidas([])
          }}
        />
        {mecanicoId && (
          <div className="flex flex-col gap-2">
            <p className="font-medium">Órdenes de trabajo con trabajos o repuestos de este mecánico</p>
            {ordenes.length === 0 ? (
              <p className="text-texto-sec">Este mecánico no tiene trabajos ni repuestos aprobados por liquidar</p>
            ) : (
              <ul className="flex flex-col divide-y divide-linea rounded-xl border border-linea">
                {ordenes.map((p) => {
                  const contrato = datos.contratos.find((c) => c.id === p.ot?.contratoId)
                  const vigente = conPorcentaje(contrato?.id)
                  const porcentaje = contrato ? porcentajeVigente(datos, contrato.id, mecanicoId) : undefined
                  return (
                    <li key={p.id} className="px-4 py-1.5">
                      <Casilla marcada={elegidas.includes(p.id)} alCambiar={(v) => setElegidas((e) => (v ? [...e, p.id] : e.filter((x) => x !== p.id)))} deshabilitada={!vigente}>
                        <span className="grid min-w-0 flex-1 grid-cols-2 gap-x-4 gap-y-0.5 sm:grid-cols-3">
                          <span className="font-semibold">{`OT ${p.ot?.numero}, ${p.ingreso.vehiculo.placa}`}</span>
                          <span className="text-texto-sec">{contrato?.numero}</span>
                          <span className={vigente ? '' : 'font-medium text-error'}>{porcentaje ? textoPorcentaje(porcentaje.porcentaje, porcentaje.base) : 'Sin porcentaje de pago en este contrato'}</span>
                        </span>
                      </Casilla>
                    </li>
                  )
                })}
              </ul>
            )}
          </div>
        )}
      </div>
    </Ventana>
  )
}

// Porcentaje de pago de cada mecánico por contrato, con su vigencia.
function VentanaPorcentajes({ alCerrar }: { alCerrar: () => void }) {
  const datos = useAlmacen((estado) => estado.datos)
  const ejecutar = useAlmacen((estado) => estado.ejecutar)
  const [edicion, setEdicion] = useState<PorcentajePago | 'nuevo' | null>(null)
  const { pedir, ventana: confirmacion } = useConfirmar()
  const filas = [...datos.porcentajesPago].sort((a, b) => (datos.contratos.find((c) => c.id === a.contratoId)?.numero ?? '').localeCompare(datos.contratos.find((c) => c.id === b.contratoId)?.numero ?? '') || nombreMecanico(datos, a.mecanicoId).localeCompare(nombreMecanico(datos, b.mecanicoId)))
  return (
    <>
    <Ventana
      abierta
      alCerrar={alCerrar}
      titulo="Porcentajes de pago a los mecánicos"
      ancho="grande"
      acciones={
        <Boton variante="secundario" onPress={alCerrar}>
          Cerrar
        </Boton>
      }
    >
      <div className="flex flex-col gap-4">
        {edicion ? (
          <FormularioPorcentaje
            inicial={edicion === 'nuevo' ? null : edicion}
            alCancelar={() => setEdicion(null)}
            alGuardar={(valores, id) => {
              ejecutar((d) => guardarPorcentajePago(d, valores, id))
              mostrarAviso('exito', id ? 'Porcentaje modificado' : 'Porcentaje registrado')
              setEdicion(null)
            }}
          />
        ) : (
          <div className="flex justify-end">
            <Boton variante="suave" onPress={() => setEdicion('nuevo')}>
              <Plus size={18} aria-hidden="true" />
              Agregar porcentaje
            </Boton>
          </div>
        )}
        <TablaFicha
          marco
          filas={filas}
          clave={(p) => p.id}
          vacio="Todavía no hay porcentajes de pago"
          columnas={[
            { titulo: 'Contrato', celda: (p) => <span className="font-medium">{datos.contratos.find((c) => c.id === p.contratoId)?.numero}</span> },
            { titulo: 'Mecánico', celda: (p) => nombreMecanico(datos, p.mecanicoId) },
            { titulo: 'Porcentaje', celda: (p) => `${String(p.porcentaje).replace('.', ',')} %` },
            { titulo: 'Se calcula sobre', celda: (p) => (p.base === 'con_iva' ? 'Valor con IVA' : 'Valor sin IVA') },
            { titulo: 'Vigente desde', celda: (p) => fecha(p.desde) },
            { titulo: 'Vigente hasta', celda: (p) => (p.hasta ? fechaDia(p.hasta) : 'Sin fecha final') },
            {
              titulo: 'Acciones',
              acciones: true,
              celda: (p) => (
                <>
                  <Button aria-label={`Modificar el porcentaje de ${nombreMecanico(datos, p.mecanicoId)}`} onPress={() => setEdicion(p)} className="inline-flex size-8 max-sm:size-9  cursor-pointer items-center justify-center rounded-lg text-marca hover:bg-marca-suave">
                    <Pencil size={16} aria-hidden="true" />
                  </Button>
                  <Button
                    aria-label={`Quitar el porcentaje de ${nombreMecanico(datos, p.mecanicoId)}`}
                    onPress={() =>
                      pedir({
                        titulo: '¿Quitar el porcentaje?',
                        texto: `${nombreMecanico(datos, p.mecanicoId)}, contrato ${datos.contratos.find((c) => c.id === p.contratoId)?.numero ?? ''}, ${textoPorcentaje(p.porcentaje, p.base)}.`,
                        textoConfirmar: 'Quitar',
                        alConfirmar: () => {
                          ejecutar((d) => quitarPorcentajePago(d, p.id))
                          mostrarAviso('exito', 'Porcentaje quitado')
                        },
                      })
                    }
                    className="inline-flex size-8 max-sm:size-9  cursor-pointer items-center justify-center rounded-lg text-texto-sec hover:bg-superficie-suave"
                  >
                    <X size={16} aria-hidden="true" />
                  </Button>
                </>
              ),
            },
          ]}
        />
      </div>
    </Ventana>
    {confirmacion}
    </>
  )
}

function FormularioPorcentaje({ inicial, alCancelar, alGuardar }: { inicial: PorcentajePago | null; alCancelar: () => void; alGuardar: (valores: Omit<PorcentajePago, 'id'>, id?: string) => void }) {
  const datos = useAlmacen((estado) => estado.datos)
  const [contratoId, setContratoId] = useState<string | null>(inicial?.contratoId ?? null)
  const [mecanicoId, setMecanicoId] = useState<string | null>(inicial?.mecanicoId ?? null)
  const [porcentaje, setPorcentaje] = useState(inicial?.porcentaje ?? 0)
  const [base, setBase] = useState<'con_iva' | 'sin_iva'>(inicial?.base ?? 'sin_iva')
  const [desde, setDesde] = useState(inicial ? diaLocal(inicial.desde) : hoyLocal())
  const [hasta, setHasta] = useState(inicial?.hasta ?? '')
  const [intento, setIntento] = useState(false)
  const errorPorcentaje = porcentaje <= 0 || porcentaje > 100 ? 'Escriba un porcentaje entre 0 y 100' : undefined
  const errorHasta = hasta && hasta < desde ? 'La fecha final no puede ser anterior a la inicial' : undefined
  const completo = Boolean(contratoId && mecanicoId && desde) && !errorPorcentaje && !errorHasta
  return (
    <div className="flex flex-col gap-4 rounded-xl border border-linea px-4 py-4">
      <p className="font-semibold">{inicial ? 'Modificar porcentaje' : 'Nuevo porcentaje'}</p>
      <div className="fila-campos sm:grid-cols-2">
        <Seleccion etiqueta="Contrato" obligatorio opciones={datos.contratos.map((c) => ({ id: c.id, nombre: c.numero }))} valor={contratoId} alCambiar={setContratoId} error={intento && !contratoId ? 'Elija el contrato' : undefined} />
        <Seleccion etiqueta="Mecánico" obligatorio opciones={datos.mecanicos.filter((m) => !m.interno && m.activo).map((m) => ({ id: m.id, nombre: m.nombre }))} valor={mecanicoId} alCambiar={setMecanicoId} error={intento && !mecanicoId ? 'Elija el mecánico' : undefined} />
        <label className="campo-form flex flex-col gap-1.5">
          <span className="campo-rotulo font-medium">
            Porcentaje de pago <span aria-hidden="true">*</span>
          </span>
          <CampoNumero etiqueta="Porcentaje de pago" valor={porcentaje} alCambiar={setPorcentaje} maximo={6} decimales error={intento ? errorPorcentaje : undefined} />
        </label>
        <Seleccion etiqueta="Se calcula sobre" obligatorio opciones={[{ id: 'sin_iva', nombre: 'Valor sin IVA' }, { id: 'con_iva', nombre: 'Valor con IVA' }]} valor={base} alCambiar={(v) => setBase(v as 'con_iva' | 'sin_iva')} />
        <CampoFecha etiqueta="Vigente desde" valor={desde} alCambiar={setDesde} obligatorio />
        <CampoFecha etiqueta="Vigente hasta" valor={hasta} alCambiar={setHasta} error={errorHasta} />
      </div>
      <div className="flex justify-end gap-2">
        <Boton variante="secundario" onPress={alCancelar}>
          Cancelar
        </Boton>
        <Boton
          onPress={() => {
            setIntento(true)
            if (!completo || !contratoId || !mecanicoId) return
            alGuardar({ contratoId, mecanicoId, porcentaje, base, desde: new Date(`${desde}T00:00:00`).toISOString(), hasta: hasta || undefined }, inicial?.id)
          }}
        >
          Guardar porcentaje
        </Boton>
      </div>
    </div>
  )
}

type VentanaLiquidacion = 'orden' | 'descuento' | 'ajuste' | 'pago' | null

// Página de una liquidación: órdenes con sus trabajos y repuestos, descuentos, ajustes a favor y neto a pagar.
export function LiquidacionPagina() {
  const { id } = useParams()
  const datos = useAlmacen((estado) => estado.datos)
  const usuario = useUsuarioActual()
  const ejecutar = useAlmacen((estado) => estado.ejecutar)
  const [ventana, setVentana] = useState<VentanaLiquidacion>(null)
  const { pedir, ventana: confirmacion } = useConfirmar()
  const liquidacion = liquidacionDe(datos, id)
  useEffect(() => {
    if (liquidacion) document.title = `Liquidación ${numeroLiquidacion(liquidacion.numero)}`
  }, [liquidacion])
  // El recálculo es del sistema: al abrir una liquidación calculada se actualiza sola, sin botón.
  useEffect(() => {
    if (liquidacion && usuario && liquidacionEditable(liquidacion) && puede(usuario, 'liquidacion_gestionar', 'calcular')) ejecutar((d, ctx) => recalcularLiquidacion(d, ctx, liquidacion.id))
  }, [liquidacion?.id])
  if (!usuario) return null
  if (!liquidacion || !puede(usuario, 'liquidacion_gestionar')) return <Navigate to="/liquidacion-de-mecanicos" replace />

  const retirar = (a: AjusteLiquidacion, tipo: 'descuento' | 'ajuste') =>
    pedir({
      titulo: tipo === 'descuento' ? '¿Retirar el descuento?' : '¿Retirar el ajuste?',
      texto: `${a.concepto}, ${moneda(a.valor)}.`,
      textoConfirmar: 'Retirar',
      alConfirmar: () => ejecutar((d, ctx) => retirarAjuste(d, ctx, liquidacion.id, a.id)),
    })
  const editable = liquidacionEditable(liquidacion)
  const calcula = puede(usuario, 'liquidacion_gestionar', 'calcular')
  const descuenta = puede(usuario, 'liquidacion_gestionar', 'descuentos')
  const paga = puede(usuario, 'liquidacion_gestionar', 'pago')
  const calculo = calcularLiquidacion(datos, liquidacion)
  const descuentos = liquidacion.ajustes.filter((a) => a.tipo === 'descuento')
  const ajustes = liquidacion.ajustes.filter((a) => a.tipo === 'ajuste')
  const suministros = calculo.ordenes.flatMap((o) => o.suministros.map((s) => ({ suministro: s, orden: o.proceso })))
  const mecanico = datos.mecanicos.find((m) => m.id === liquidacion.mecanicoId)
  const totalDescuentos = calculo.suministros + calculo.descuentos
  const alertasDe = (o: (typeof calculo.ordenes)[number]) => o.items.reduce((n, i) => n + (i.marcada ? 0 : 1) + (i.reasignada?.ejecucionIniciada ? 1 : 0), 0)
  const alertas = calculo.ordenes.reduce((n, o) => n + alertasDe(o), 0)
  const totalItems = calculo.ordenes.reduce((n, o) => n + o.items.length, 0)
  const resumenDescuentos = suministros.length + descuentos.length === 0 ? 'Sin descuentos' : [suministros.length > 0 && plural(suministros.length, 'elemento o repuesto', 'elementos y repuestos'), descuentos.length > 0 && plural(descuentos.length, 'otro descuento', 'otros descuentos')].filter(Boolean).join(', ')

  return (
    <div className="@container mx-auto flex w-full max-w-[80rem] flex-col gap-4">
      <div className="flex flex-col gap-1">
        <Atras to="/liquidacion-de-mecanicos" texto="Liquidación de mecánicos" />
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-3">
            <h1 className="titulo-pagina">{`Liquidación ${numeroLiquidacion(liquidacion.numero)}`}</h1>
            <EtiquetaEstado texto={TEXTO_ESTADO_LIQUIDACION[liquidacion.estado]} />
          </div>
          <div className="ml-auto flex flex-wrap justify-end gap-2 empty:hidden">
            {editable && paga && (
              <Boton isDisabled={calculo.ordenes.length === 0} ocultarSiInactivo onPress={() => setVentana('pago')}>
                Adjuntar recibo de pago
              </Boton>
            )}
          </div>
        </div>
      </div>

      <section className="min-w-0 rounded-xl border border-linea px-4 py-3">
        <dl className="grid grid-cols-2 gap-x-4 gap-y-3 @[720px]:grid-cols-5">
          {(
            [
              ['Mecánico', mecanico?.nombre],
              ['NIT o cédula', mecanico?.nit],
              ['Fecha', fecha(liquidacion.fecha)],
              ['Creada por', nombreUsuario(datos, liquidacion.usuarioId)],
              ['Calculada el', fechaHora(liquidacion.calculadaEn)],
            ] as const
          ).map(([etiqueta, valor]) => (
            <div key={etiqueta} className="min-w-0">
              <dt className="text-sm text-texto-sec">{etiqueta}</dt>
              <dd className="font-medium break-words">{valor || 'Sin registrar'}</dd>
            </div>
          ))}
        </dl>
      </section>

      <section className="min-w-0 overflow-hidden rounded-xl border border-linea">
        <Capa
          titulo="Órdenes de trabajo"
          fija
          resumen={
            <>
              {`${plural(calculo.ordenes.length, 'orden', 'órdenes')}, ${plural(totalItems, 'trabajo o repuesto', 'trabajos y repuestos')}`}
              {alertas > 0 && <AvisoAlertas cantidad={alertas} />}
            </>
          }
          importe={moneda(calculo.bruto)}
          accion={editable && calcula ? <BotonAgregar texto="Agregar orden" alPresionar={() => setVentana('orden')} /> : undefined}
        >
          {calculo.ordenes.length === 0 && <p className="border-t border-linea px-4 py-3 text-texto-sec @[720px]:pl-12">Esta liquidación no tiene órdenes de trabajo</p>}
          {calculo.ordenes.map((o) => (
            <Capa
              key={o.proceso.id}
              nivel={2}
              titulo={`OT ${o.proceso.ot?.numero}, ${o.proceso.ingreso.vehiculo.placa}`}
              resumen={
                <>
                  {`Contrato ${o.contrato?.numero ?? ''}, ${textoPorcentaje(o.orden.porcentaje, o.orden.base)}, base ${moneda(o.base)}`}
                  {alertasDe(o) > 0 && <AvisoAlertas cantidad={alertasDe(o)} />}
                </>
              }
              importe={moneda(o.bruto)}
              etiquetaImporte="Valor a pagar"
              accion={
                editable && calcula ? (
                  <Boton
                    variante="secundario"
                    onPress={() =>
                      pedir({
                        titulo: '¿Quitar la orden de la liquidación?',
                        texto: `OT ${o.proceso.ot?.numero}, ${o.proceso.ingreso.vehiculo.placa}.`,
                        textoConfirmar: 'Quitar',
                        alConfirmar: () => {
                          ejecutar((d, ctx) => quitarOrdenDeLiquidacion(d, ctx, liquidacion.id, o.proceso.id))
                          mostrarAviso('exito', `Orden ${o.proceso.ot?.numero} quitada de la liquidación`)
                        },
                      })
                    }
                  >
                    Quitar orden
                  </Boton>
                ) : undefined
              }
            >
              <ul className="flex flex-col divide-y divide-linea border-t border-linea">
                {o.items.map((i) => (
                  <li key={i.linea.id} className={`grid grid-cols-[minmax(0,1fr)_auto] items-start gap-x-4 gap-y-1 py-2.5 pl-8 pr-4 @[720px]:pl-20 ${COLUMNAS}`}>
                    <div className="flex min-w-0 flex-col gap-1">
                      <span className="font-medium">{i.linea.descripcion}</span>
                      <span className="flex flex-wrap gap-x-4 gap-y-1 text-sm">
                        {i.marcada ? (
                          <span className="inline-flex items-center gap-1.5 text-exito">
                            <Check size={16} aria-hidden="true" />
                            Marcado en el control de calidad
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1.5 text-alerta-texto">
                            <TriangleAlert size={16} className="text-alerta-icono" aria-hidden="true" />
                            Sin marcar en el control de calidad
                          </span>
                        )}
                        {i.reasignada?.ejecucionIniciada && (
                          <span className="inline-flex items-center gap-1.5 text-alerta-texto">
                            <TriangleAlert size={16} className="text-alerta-icono" aria-hidden="true" />
                            {`Reasignado de ${nombreMecanico(datos, i.reasignada.de)} el ${fecha(i.reasignada.fecha)}, con la ejecución iniciada`}
                          </span>
                        )}
                      </span>
                    </div>
                    <span className="text-right whitespace-nowrap">
                      <span className="text-sm text-texto-sec">Base </span>
                      {moneda(i.base)}
                    </span>
                    <span className="col-span-2 @[720px]:col-span-1 @[720px]:text-right">
                      {editable && calcula && (
                        <Button
                          aria-label={`Quitar ${i.linea.descripcion} de la liquidación`}
                          onPress={() =>
                            pedir({
                              titulo: '¿Quitar de la liquidación?',
                              texto: `${i.linea.descripcion}, OT ${o.proceso.ot?.numero}.`,
                              textoConfirmar: 'Quitar',
                              alConfirmar: () => ejecutar((d, ctx) => quitarItemDeLiquidacion(d, ctx, liquidacion.id, o.proceso.id, i.linea.id)),
                            })
                          }
                          className={`${claseBoton('texto')} gap-1.5`}
                        >
                          <X size={16} aria-hidden="true" />
                          Quitar
                        </Button>
                      )}
                    </span>
                  </li>
                ))}
              </ul>
            </Capa>
          ))}
        </Capa>

        <Capa
          titulo="Descuentos"
          resumen={resumenDescuentos}
          importe={totalDescuentos > 0 ? `-${moneda(totalDescuentos)}` : moneda(0)}
          accion={editable && descuenta ? <BotonAgregar texto="Descuento" alPresionar={() => setVentana('descuento')} /> : undefined}
        >
          {suministros.length === 0 && descuentos.length === 0 ? (
            <p className="border-t border-linea px-4 py-3 text-texto-sec @[720px]:pl-12">No hay descuentos</p>
          ) : (
            <ul className="flex flex-col divide-y divide-linea border-t border-linea">
              {suministros.map(({ suministro: s, orden }) => (
                <li key={s.id} className={`grid grid-cols-[minmax(0,1fr)_auto] gap-x-4 gap-y-0.5 py-2.5 pl-4 pr-4 @[720px]:pl-12 ${COLUMNAS}`}>
                  <div className="flex flex-col">
                    <span className="font-medium">{`${TEXTO_TIPO_SUMINISTRO[s.tipo]}: ${s.descripcion}`}</span>
                    <span className="text-sm text-texto-sec">{`OT ${orden.ot?.numero}, ${s.cantidad} ${s.cantidad === 1 ? 'unidad' : 'unidades'} de ${moneda(s.costoUnitario)}, registrado por ${nombreUsuario(datos, s.usuarioId)}`}</span>
                  </div>
                  <span className="text-right whitespace-nowrap">{`-${moneda(s.cantidad * s.costoUnitario)}`}</span>
                </li>
              ))}
              {descuentos.map((a) => (
                <FilaAjuste key={a.id} ajuste={a} editable={editable && descuenta} alRetirar={() => retirar(a, 'descuento')} signo="-" />
              ))}
            </ul>
          )}
        </Capa>

        <Capa
          titulo="Ajustes a favor"
          resumen={ajustes.length === 0 ? 'Sin ajustes' : plural(ajustes.length, 'ajuste', 'ajustes')}
          importe={calculo.ajustes > 0 ? `+${moneda(calculo.ajustes)}` : moneda(0)}
          accion={editable && descuenta ? <BotonAgregar texto="Ajuste a favor" alPresionar={() => setVentana('ajuste')} /> : undefined}
        >
          {ajustes.length === 0 ? (
            <p className="border-t border-linea px-4 py-3 text-texto-sec @[720px]:pl-12">No hay ajustes a favor</p>
          ) : (
            <ul className="flex flex-col divide-y divide-linea border-t border-linea">
              {ajustes.map((a) => (
                <FilaAjuste key={a.id} ajuste={a} editable={editable && descuenta} alRetirar={() => retirar(a, 'ajuste')} signo="+" />
              ))}
            </ul>
          )}
        </Capa>

        <div className={`grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 border-t border-linea bg-superficie-suave py-3.5 pl-4 pr-4 @[720px]:pl-12 ${COLUMNAS}`}>
          <span className="font-semibold">Neto a pagar</span>
          <span className="text-right text-lg font-semibold whitespace-nowrap">{moneda(calculo.neto)}</span>
        </div>
      </section>

      {liquidacion.pago && (
        <Recuadro titulo="Soporte del pago">
          <p className="mb-2 text-sm text-texto-sec">{`Registrado el ${fechaHora(liquidacion.pago.fecha)} por ${nombreUsuario(datos, liquidacion.pago.usuarioId)}`}</p>
          <div className="flex flex-wrap gap-x-6 gap-y-1">
            {liquidacion.pago.soporte.map((a) => (
              <EnlaceArchivo key={a.id} archivo={a} />
            ))}
          </div>
        </Recuadro>
      )}

      <section className="min-w-0 overflow-hidden rounded-xl border border-linea">
        <Capa titulo="Historial" resumen={plural(liquidacion.historial.length, 'evento', 'eventos')}>
          <ol className="flex flex-col divide-y divide-linea border-t border-linea">
            {[...liquidacion.historial].reverse().map((e, i) => (
              <li key={i} className="flex flex-col gap-0.5 py-2 pl-4 pr-4 @[720px]:pl-12">
                <span className="font-medium">{e.texto}</span>
                <span className="text-sm text-texto-sec">{`${fechaHora(e.fecha)}, ${nombreUsuario(datos, e.usuarioId)}`}</span>
                {e.motivo && <span className="text-sm">{e.motivo}</span>}
              </li>
            ))}
          </ol>
        </Capa>
      </section>

      {ventana === 'orden' && <VentanaAgregarOrden liquidacion={liquidacion} alCerrar={() => setVentana(null)} />}
      {(ventana === 'descuento' || ventana === 'ajuste') && <VentanaAjuste liquidacion={liquidacion} tipo={ventana === 'descuento' ? 'descuento' : 'ajuste'} usuarioId={usuario.id} alCerrar={() => setVentana(null)} />}
      {ventana === 'pago' && <VentanaPagoLiquidacion liquidacion={liquidacion} usuarioId={usuario.id} alCerrar={() => setVentana(null)} />}
      {confirmacion}
    </div>
  )
}

const plural = (n: number, uno: string, varios: string) => `${n} ${n === 1 ? uno : varios}`

// Columnas de importe y acción compartidas por las capas y sus filas, para que los valores queden alineados.
const COLUMNAS = '@[720px]:grid-cols-[minmax(0,1fr)_7.5rem_11rem]'

function AvisoAlertas({ cantidad }: { cantidad: number }) {
  return (
    <span className="ml-3 inline-flex items-center gap-1.5 text-alerta-texto">
      <TriangleAlert size={16} className="text-alerta-icono" aria-hidden="true" />
      {plural(cantidad, 'alerta', 'alertas')}
    </span>
  )
}

// Capa de la cuenta: se abre y se cierra; su importe y su acción están siempre a la vista.
// Con `fija` la capa no se abre ni se cierra: muestra siempre su contenido (las órdenes, que ya se abren una por una).
function Capa({ titulo, resumen, importe, etiquetaImporte, accion, nivel = 1, fija = false, children }: { titulo: string; resumen: ReactNode; importe?: string; etiquetaImporte?: string; accion?: ReactNode; nivel?: 1 | 2; fija?: boolean; children: ReactNode }) {
  const [abierta, setAbierta] = useState(false)
  const idDetalle = useId()
  const textos = (
    <span className="flex min-w-0 flex-col gap-0.5 @[720px]:flex-row @[720px]:flex-wrap @[720px]:items-baseline @[720px]:gap-x-3">
      <span className="font-semibold">{titulo}</span>
      <span className="text-sm text-texto-sec">{resumen}</span>
    </span>
  )
  return (
    <div className={nivel === 2 ? 'border-t border-linea bg-superficie-suave' : 'border-t border-linea first:border-t-0'}>
      <div className={`grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 gap-y-1 py-2.5 pr-4 ${nivel === 2 ? 'pl-4 @[720px]:pl-12' : 'pl-4'} ${importe !== undefined ? COLUMNAS : ''}`}>
        {fija ? (
          <div className="min-w-0 py-0.5">{textos}</div>
        ) : (
          <Button onPress={() => setAbierta(!abierta)} aria-expanded={abierta} aria-controls={idDetalle} className="flex min-w-0 max-sm:min-h-9 cursor-pointer items-start gap-3 rounded-lg py-0.5 text-left  ">
            <ChevronRight size={20} className={`mt-0.5 shrink-0 text-texto-sec transition-transform ${abierta ? 'rotate-90' : ''}`} aria-hidden="true" />
            {textos}
          </Button>
        )}
        {importe !== undefined && (
          <span className="text-right font-semibold whitespace-nowrap">
            {etiquetaImporte && <span className="sr-only">{`${etiquetaImporte} `}</span>}
            {importe}
          </span>
        )}
        {accion && <span className="col-span-2 pl-8 @[720px]:col-span-1 @[720px]:pl-0 @[720px]:text-right">{accion}</span>}
      </div>
      {(fija || abierta) && <div id={idDetalle}>{children}</div>}
    </div>
  )
}

function BotonAgregar({ texto, alPresionar }: { texto: string; alPresionar: () => void }) {
  return (
    <Boton variante="suave" onPress={alPresionar}>
      <Plus size={18} aria-hidden="true" />
      {texto}
    </Boton>
  )
}

function FilaAjuste({ ajuste, editable, alRetirar, signo }: { ajuste: AjusteLiquidacion; editable: boolean; alRetirar: () => void; signo: '+' | '-' }) {
  const datos = useAlmacen((estado) => estado.datos)
  return (
    <li className={`grid grid-cols-[minmax(0,1fr)_auto] gap-x-4 gap-y-0.5 py-2.5 pl-4 pr-4 @[720px]:pl-12 ${COLUMNAS}`}>
      <div className="flex flex-col">
        <span className="font-medium">{ajuste.concepto}</span>
        <span className="text-sm">{ajuste.motivo}</span>
        <span className="text-sm text-texto-sec">{`${fecha(ajuste.fecha)}, ${nombreUsuario(datos, ajuste.usuarioId)}`}</span>
        {ajuste.soporte.length > 0 && (
          <span className="flex flex-wrap gap-x-4">
            {ajuste.soporte.map((a) => (
              <EnlaceArchivo key={a.id} archivo={a} />
            ))}
          </span>
        )}
      </div>
      <span className="text-right whitespace-nowrap">{`${signo}${moneda(ajuste.valor)}`}</span>
      <span className="col-span-2 @[720px]:col-span-1 @[720px]:text-right">
        {editable && (
          <Button onPress={alRetirar} className={`${claseBoton('texto')} gap-1.5`}>
            <X size={16} aria-hidden="true" />
            Retirar
          </Button>
        )}
      </span>
    </li>
  )
}

function VentanaAgregarOrden({ liquidacion, alCerrar }: { liquidacion: Liquidacion; alCerrar: () => void }) {
  const datos = useAlmacen((estado) => estado.datos)
  const ejecutar = useAlmacen((estado) => estado.ejecutar)
  const disponibles = ordenesLiquidables(datos, liquidacion.mecanicoId, liquidacion.id).filter((p) => !liquidacion.ordenes.some((o) => o.procesoId === p.id))
  const [elegidas, setElegidas] = useState<string[]>([])
  return (
    <Ventana
      abierta
      alCerrar={alCerrar}
      titulo="Agregar órdenes a la liquidación"
      ancho="grande"
      acciones={
        <>
          <Boton variante="secundario" onPress={alCerrar}>
            Cancelar
          </Boton>
          <Boton
            isDisabled={elegidas.length === 0}
            onPress={() => {
              for (const procesoId of elegidas) ejecutar((d, ctx) => agregarOrdenALiquidacion(d, ctx, liquidacion.id, procesoId))
              mostrarAviso('exito', elegidas.length === 1 ? 'Orden agregada' : 'Órdenes agregadas')
              alCerrar()
            }}
          >
            Agregar a la liquidación
          </Boton>
        </>
      }
    >
      {disponibles.length === 0 ? (
        <p className="text-texto-sec">No hay más órdenes con trabajos o repuestos de este mecánico por liquidar</p>
      ) : (
        <ul className="flex flex-col divide-y divide-linea rounded-xl border border-linea">
          {disponibles.map((p) => {
            const contrato = datos.contratos.find((c) => c.id === p.ot?.contratoId)
            const porcentaje = contrato ? porcentajeVigente(datos, contrato.id, liquidacion.mecanicoId) : undefined
            return (
              <li key={p.id} className="px-4 py-1.5">
                <Casilla marcada={elegidas.includes(p.id)} alCambiar={(v) => setElegidas((e) => (v ? [...e, p.id] : e.filter((x) => x !== p.id)))} deshabilitada={!porcentaje}>
                  <span className="grid min-w-0 flex-1 grid-cols-2 gap-x-4 gap-y-0.5 sm:grid-cols-3">
                    <span className="font-semibold">{`OT ${p.ot?.numero}, ${p.ingreso.vehiculo.placa}`}</span>
                    <span className="text-texto-sec">{contrato?.numero}</span>
                    <span className={porcentaje ? '' : 'font-medium text-error'}>{porcentaje ? textoPorcentaje(porcentaje.porcentaje, porcentaje.base) : 'Sin porcentaje de pago en este contrato'}</span>
                  </span>
                </Casilla>
              </li>
            )
          })}
        </ul>
      )}
    </Ventana>
  )
}

// Descuento (concepto, valor y motivo obligatorios, soporte opcional) o ajuste a favor, con los mismos campos.
function VentanaAjuste({ liquidacion, tipo, usuarioId, alCerrar }: { liquidacion: Liquidacion; tipo: 'descuento' | 'ajuste'; usuarioId: string; alCerrar: () => void }) {
  const ejecutar = useAlmacen((estado) => estado.ejecutar)
  const [concepto, setConcepto] = useState('')
  const [valor, setValor] = useState(0)
  const [motivo, setMotivo] = useState('')
  const [soporte, setSoporte] = useState<Archivo[]>([])
  const [intento, setIntento] = useState(false)
  const nombre = tipo === 'descuento' ? 'descuento' : 'ajuste a favor'
  const completo = concepto.trim() !== '' && valor > 0 && motivo.trim() !== ''
  return (
    <Ventana
      abierta
      alCerrar={alCerrar}
      titulo={tipo === 'descuento' ? 'Agregar descuento' : 'Agregar ajuste a favor'}
      acciones={
        <>
          <Boton variante="secundario" onPress={alCerrar}>
            Cancelar
          </Boton>
          <Boton
            onPress={() => {
              setIntento(true)
              if (!completo) return
              ejecutar((d, ctx) => agregarAjuste(d, ctx, liquidacion.id, { tipo, concepto, valor, motivo, soporte }))
              mostrarAviso('exito', tipo === 'descuento' ? 'Descuento agregado' : 'Ajuste a favor agregado')
              alCerrar()
            }}
          >
            {tipo === 'descuento' ? 'Agregar descuento' : 'Agregar ajuste'}
          </Boton>
        </>
      }
    >
      <div className="flex flex-col gap-4">
        <Campo nombre="concepto" etiqueta="Concepto" obligatorio valor={concepto} alCambiar={setConcepto} maximo={80} error={intento && !concepto.trim() ? 'Escriba el concepto' : undefined} />
        <label className="flex flex-col gap-1.5">
          <span className="font-medium">
            Valor <span aria-hidden="true">*</span>
          </span>
          <CampoNumero etiqueta="Valor" valor={valor} alCambiar={setValor} error={intento && valor <= 0 ? 'Escriba un valor mayor a cero' : undefined} />
        </label>
        <label className="flex flex-col gap-1.5">
          <span className="font-medium">
            Motivo <span aria-hidden="true">*</span>
          </span>
          <ConPie error={intento && !motivo.trim() ? `Escriba el motivo del ${nombre}` : undefined} alerta>
            <textarea value={motivo} onChange={(e) => setMotivo(e.target.value)} rows={3} maxLength={250} aria-invalid={intento && !motivo.trim() ? true : undefined} className={`${AREA_DE_TEXTO} con-pie-control block`} />
          </ConPie>
        </label>
        <ZonaAdjuntar etiqueta="Soporte (opcional)" clase="soporte" archivos={soporte} alCambiar={setSoporte} usuarioId={usuarioId} />
      </div>
    </Ventana>
  )
}

function VentanaPagoLiquidacion({ liquidacion, usuarioId, alCerrar }: { liquidacion: Liquidacion; usuarioId: string; alCerrar: () => void }) {
  const ejecutar = useAlmacen((estado) => estado.ejecutar)
  const [soporte, setSoporte] = useState<Archivo[]>([])
  return (
    <Ventana
      abierta
      alCerrar={alCerrar}
      titulo={`Adjuntar el recibo de ${numeroLiquidacion(liquidacion.numero)}`}
      acciones={
        <>
          <Boton variante="secundario" onPress={alCerrar}>
            Cancelar
          </Boton>
          <Boton
            isDisabled={soporte.length === 0}
            onPress={() => {
              ejecutar((d, ctx) => registrarPagoLiquidacion(d, ctx, liquidacion.id, soporte))
              mostrarAviso('exito', 'Liquidación marcada como pagada')
              alCerrar()
            }}
          >
            Marcar como pagada
          </Boton>
        </>
      }
    >
      <div className="flex flex-col gap-4">
        <ZonaAdjuntar etiqueta="Recibo o constancia del pago" clase="soporte" archivos={soporte} alCambiar={setSoporte} usuarioId={usuarioId} obligatorio />
      </div>
    </Ventana>
  )
}
