import { useEffect, useMemo, useState } from 'react'
import { Plus, Search } from 'lucide-react'
import { Button, Input, SearchField } from 'react-aria-components'
import { mostrarAviso } from '../../componentes/Avisos'
import { Boton } from '../../componentes/Boton'
import { Campo } from '../../componentes/Campo'
import { Casilla } from '../../componentes/Casilla'
import { ConPie } from '../../componentes/ConPie'
import { EstadoVacio } from '../../componentes/EstadoVacio'
import { MenuFila } from '../../componentes/PanelFicha'
import { ENCABEZADO_FIJO, FILA_ELEGIDA, MarcoTabla, PaginaListado, Paginador } from '../../componentes/Listado'
import { Seleccion } from '../../componentes/Seleccion'
import { Ventana } from '../../componentes/Ventana'
import { normalizarTexto } from '../../datos/acciones-oferta'
import { useAlmacen, useUsuarioActual } from '../../datos/almacen'
import {
  corregirFactura,
  estadoDe,
  facturaConNumero,
  facturasDelContrato,
  pagadoDe,
  porCobrarDe,
  registrarFactura,
  registrarPagoFactura,
  resumenFacturacion,
  TEXTO_ESTADO_FACTURA,
} from '../../datos/facturas'
import { puede } from '../../datos/permisos'
import type { Contrato, Datos, Entidad, Factura } from '../../datos/tipos'
import { fecha, moneda, monedaAbreviada } from '../../utiles/formato'
import { useEscritorio } from '../../utiles/useEscritorio'
import { TablaFicha, type ColumnaFicha } from '../maestras/Comunes'
import { CampoFecha, diaLocal, fechaDia } from './Piezas'

const POR_PAGINA = 25

interface FilaDeContrato {
  contrato: Contrato
  entidad?: Entidad
  facturas: Factura[]
  porCobrar: number
}

// Las ventanas de pago y de corrección se abren desde una factura; la de factura nueva, para el contrato elegido.
type Abierta = { tipo: 'factura'; contratoId: string | null } | { tipo: 'pago' | 'corregir'; facturaId: string } | null

const nombreDe = (datos: Datos, contrato: Contrato) => `${datos.entidades.find((e) => e.id === contrato.entidadId)?.nombreCorto ?? ''}, ${contrato.numero}`

// PRF-05: Facturación, Facturas. Los contratos a la izquierda y las facturas del contrato elegido a la derecha, como en los cortes.
// En celular y tableta hay una tarjeta por contrato y sus facturas se abren en una ventana.
export function Facturas() {
  const datos = useAlmacen((estado) => estado.datos)
  const usuario = useUsuarioActual()
  const escritorio = useEscritorio()
  const [busqueda, setBusqueda] = useState('')
  const [estado, setEstado] = useState('todos')
  const [elegido, setElegido] = useState<string | null>(null)
  const [panel, setPanel] = useState(false)
  const [abierta, setAbierta] = useState<Abierta>(null)
  useEffect(() => {
    document.title = 'Facturas'
  }, [])

  const filas = useMemo(() => {
    const ultima = (f: FilaDeContrato) => f.facturas[0]?.fecha ?? ''
    return datos.contratos
      .map((contrato): FilaDeContrato => {
        const facturas = facturasDelContrato(datos, contrato.id)
        return { contrato, entidad: datos.entidades.find((e) => e.id === contrato.entidadId), facturas, porCobrar: facturas.reduce((suma, f) => suma + porCobrarDe(f), 0) }
      })
      .filter((f) => f.contrato.activo || f.facturas.length > 0)
      .filter((f) => !busqueda.trim() || normalizarTexto(`${f.entidad?.nombre ?? ''} ${f.entidad?.nombreCorto ?? ''} ${f.contrato.numero} ${f.facturas.map((x) => x.numero).join(' ')}`).includes(normalizarTexto(busqueda)))
      .sort((a, b) => Number(b.porCobrar > 0) - Number(a.porCobrar > 0) || ultima(b).localeCompare(ultima(a)) || (a.entidad?.nombreCorto ?? '').localeCompare(b.entidad?.nombreCorto ?? '', 'es'))
  }, [datos, busqueda])

  const seleccionado = filas.find((f) => f.contrato.id === elegido) ?? (escritorio ? filas[0] : undefined)
  const registra = puede(usuario, 'facturas_registrar', 'factura')
  const cobra = puede(usuario, 'facturas_registrar', 'pago')
  const alNueva = registra ? (contratoId: string | null) => setAbierta({ tipo: 'factura', contratoId }) : undefined
  const acciones: AccionesDeFila = {
    alPagar: cobra ? (facturaId) => setAbierta({ tipo: 'pago', facturaId }) : undefined,
    alCorregir: puede(usuario, 'facturas_registrar', 'corregir') ? (facturaId) => setAbierta({ tipo: 'corregir', facturaId }) : undefined,
  }

  const buscador = (
    <SearchField value={busqueda} onChange={setBusqueda} aria-label="Buscar por factura, contrato o entidad" className="group relative w-full">
      <Search size={16} className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-texto-sec" aria-hidden="true" />
      <Input placeholder="Buscar por factura, contrato o entidad" className="h-8 max-sm:h-9  w-full rounded-lg border border-borde bg-superficie pr-3 pl-9 [&::-webkit-search-cancel-button]:hidden " />
    </SearchField>
  )

  return (
    <>
      <PaginaListado>
        <h1 className="sr-only">Facturas</h1>
        {escritorio ? (
          <div className="grid min-h-0 flex-1 grid-cols-[340px_minmax(0,1fr)] gap-6">
            <aside aria-label="Contratos" className="flex min-h-0 flex-col gap-3 border-r border-linea pr-5">
              {buscador}
              {filas.length === 0 ? (
                <p className="text-texto-sec">No hay contratos que coincidan</p>
              ) : (
                <ul className="-mr-2 min-h-0 overflow-y-auto pr-2">
                  {filas.map((f) => (
                    <li key={f.contrato.id} className="border-t border-linea first:border-t-0">
                      <Button
                        onPress={() => setElegido(f.contrato.id)}
                        aria-current={seleccionado?.contrato.id === f.contrato.id ? 'true' : undefined}
                        className={`flex min-h-14 w-full cursor-pointer items-center justify-between gap-3 rounded-lg px-3 py-2 text-left ${seleccionado?.contrato.id === f.contrato.id ? FILA_ELEGIDA : 'hover:bg-superficie-suave'}`}
                      >
                        <span className="flex min-w-0 flex-col">
                          <span className="font-semibold text-texto">{f.entidad?.nombreCorto}</span>
                          <span className="text-sm text-texto-sec">{f.contrato.numero}</span>
                        </span>
                        {f.porCobrar > 0 && (
                          <span title="Por cobrar" className="shrink-0 text-sm text-texto-sec tabular-nums">
                            <span className="sr-only">Por cobrar </span>
                            {monedaAbreviada(f.porCobrar)}
                          </span>
                        )}
                      </Button>
                    </li>
                  ))}
                </ul>
              )}
            </aside>
            {seleccionado ? (
              <FacturasDelContrato key={seleccionado.contrato.id} datos={datos} fila={seleccionado} estado={estado} alCambiarEstado={setEstado} alNueva={alNueva} acciones={acciones} />
            ) : (
              <EstadoVacio>Elija un contrato para ver sus facturas</EstadoVacio>
            )}
          </div>
        ) : (
          <>
            {buscador}
            {alNueva && (
              <Boton onPress={() => alNueva(null)} className="w-fit self-end sm:self-start">
                <Plus size={18} aria-hidden="true" />
                Registrar factura
              </Boton>
            )}
            <p className="text-sm text-texto-sec">{`${filas.length} ${filas.length === 1 ? 'contrato' : 'contratos'}`}</p>
            {filas.length === 0 ? (
              <p className="text-texto-sec">No hay contratos que coincidan</p>
            ) : (
              <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                {filas.map((f) => (
                  <li key={f.contrato.id}>
                    <Button
                      onPress={() => {
                        setElegido(f.contrato.id)
                        setPanel(true)
                      }}
                      className="flex w-full cursor-pointer flex-col gap-1 rounded-xl border border-linea bg-superficie px-4 py-3 text-left"
                    >
                      <span className="font-semibold text-texto">{f.entidad?.nombreCorto}</span>
                      <span className="text-sm text-texto-sec">{f.contrato.numero}</span>
                      <span className="text-sm text-texto-sec tabular-nums">{f.porCobrar > 0 ? `Por cobrar ${monedaAbreviada(f.porCobrar)}` : 'Sin valores por cobrar'}</span>
                    </Button>
                  </li>
                ))}
              </ul>
            )}
          </>
        )}
      </PaginaListado>
      {!escritorio && panel && seleccionado && (
        <Ventana
          abierta
          alCerrar={() => setPanel(false)}
          titulo={nombreDe(datos, seleccionado.contrato)}
          acciones={
            alNueva && (
              <Boton onPress={() => alNueva(seleccionado.contrato.id)}>
                <Plus size={18} aria-hidden="true" />
                Registrar factura
              </Boton>
            )
          }
        >
          <div className="flex flex-col gap-3">
            <Cifras datos={datos} contratoId={seleccionado.contrato.id} />
            <FiltroEstado estado={estado} alCambiar={setEstado} className="w-full" />
            <TablaFicha
              marco
              filas={seleccionado.facturas.filter((f) => estado === 'todos' || estadoDe(f) === estado)}
              clave={(f) => f.id}
              vacio={seleccionado.facturas.length === 0 ? 'Este contrato no tiene facturas' : 'No hay facturas con este estado'}
              columnas={columnasFacturas(acciones)}
            />
          </div>
        </Ventana>
      )}
      {abierta?.tipo === 'factura' && <VentanaFactura contratoInicial={abierta.contratoId} alCerrar={() => setAbierta(null)} alGuardar={setElegido} />}
      {abierta?.tipo === 'corregir' && <VentanaFactura facturaId={abierta.facturaId} alCerrar={() => setAbierta(null)} alGuardar={setElegido} />}
      {abierta?.tipo === 'pago' && <VentanaPago facturaInicial={abierta.facturaId} alCerrar={() => setAbierta(null)} />}
    </>
  )
}

function FiltroEstado({ estado, alCambiar, className }: { estado: string; alCambiar: (estado: string) => void; className: string }) {
  return <Seleccion etiqueta="Estado" etiquetaVisible={false} opciones={[{ id: 'todos', nombre: 'Todos los estados' }, ...Object.entries(TEXTO_ESTADO_FACTURA).map(([id, nombre]) => ({ id, nombre }))]} valor={estado} alCambiar={alCambiar} className={className} />
}

function Cifras({ datos, contratoId }: { datos: Datos; contratoId: string }) {
  const r = resumenFacturacion(datos, contratoId)
  return (
    <div className="@container">
      <dl aria-label="Resumen de facturación" className="grid shrink-0 grid-cols-2 overflow-hidden rounded-xl border border-linea @[34rem]:grid-cols-4">
        {[
          ['Prefacturado', r.prefacturado],
          ['Facturado', r.facturado],
          ['Pagado', r.pagado],
          ['Por cobrar', r.porCobrar],
        ].map(([rotulo, valor]) => (
          <div key={rotulo} className="flex min-w-0 flex-col gap-0.5 border-linea px-4 py-2.5 [&:nth-child(even)]:border-l [&:nth-child(n+3)]:border-t @[34rem]:[&:nth-child(n+2)]:border-l @[34rem]:[&:nth-child(n+3)]:border-t-0">
            <dt className="text-sm font-semibold text-texto-sec">{rotulo}</dt>
            <dd className="text-lg font-semibold tabular-nums">{moneda(valor as number)}</dd>
          </div>
        ))}
      </dl>
    </div>
  )
}

interface AccionesDeFila {
  alPagar?: (facturaId: string) => void
  alCorregir?: (facturaId: string) => void
}

// Una acción a la vista por fila: registrar el pago si falta por cobrar, con "Corregir" en el menú. Pagada, solo "Corregir".
function BotonesDeFactura({ factura, alPagar, alCorregir }: AccionesDeFila & { factura: Factura }) {
  const pagar = porCobrarDe(factura) > 0 ? alPagar : undefined
  if (pagar) {
    return (
      <>
        <Boton variante="suave" onPress={() => pagar(factura.id)} aria-label={`Registrar pago de ${factura.numero}`}>
          Registrar pago
        </Boton>
        {alCorregir && <MenuFila etiqueta={`Más acciones de ${factura.numero}`} acciones={[{ id: 'corregir', texto: 'Corregir', alElegir: () => alCorregir(factura.id) }]} />}
      </>
    )
  }
  return alCorregir ? (
    <Boton variante="suave" onPress={() => alCorregir(factura.id)} aria-label={`Corregir ${factura.numero}`}>
      Corregir
    </Boton>
  ) : null
}

function columnasFacturas({ alPagar, alCorregir }: AccionesDeFila): ColumnaFicha<Factura>[] {
  return [
    { titulo: 'Factura', celda: (f) => <span className="font-semibold">{f.numero}</span> },
    { titulo: 'Fecha', celda: (f) => fechaDia(f.fecha) },
    { titulo: 'Valor', celda: (f) => moneda(f.valor) },
    { titulo: 'Pagado', celda: (f) => moneda(pagadoDe(f)) },
    { titulo: 'Por cobrar', celda: (f) => moneda(porCobrarDe(f)) },
    { titulo: 'Estado', celda: (f) => TEXTO_ESTADO_FACTURA[estadoDe(f)] },
    ...(alPagar || alCorregir
      ? [{ titulo: 'Acciones', acciones: true, celda: (f: Factura) => <BotonesDeFactura factura={f} alPagar={alPagar} alCorregir={alCorregir} /> }]
      : []),
  ]
}

const A_LA_DERECHA = ['Valor', 'Pagado', 'Por cobrar']
// Con poco ancho estas dos columnas se ocultan y su dato va debajo del número, para no desplazar la tabla de lado.
const SOLO_CON_ESPACIO = ['Fecha', 'Estado']

// Facturas del contrato elegido (escritorio): cifras del contrato, filtro y botón para registrar, y la tabla con su paginador.
function FacturasDelContrato({ datos, fila, estado, alCambiarEstado, alNueva, acciones }: { datos: Datos; fila: FilaDeContrato; estado: string; alCambiarEstado: (estado: string) => void; alNueva?: (contratoId: string) => void; acciones: AccionesDeFila }) {
  const [pagina, setPagina] = useState(1)
  useEffect(() => setPagina(1), [estado])
  const visibles = fila.facturas.filter((f) => estado === 'todos' || estadoDe(f) === estado)
  const paginas = Math.max(1, Math.ceil(visibles.length / POR_PAGINA))
  const actual = visibles.slice((pagina - 1) * POR_PAGINA, pagina * POR_PAGINA)
  const columnas = columnasFacturas(acciones)
  const alineacion = (titulo: string) => (A_LA_DERECHA.includes(titulo) ? 'text-right tabular-nums' : '')
  const ancho = (titulo: string) => (SOLO_CON_ESPACIO.includes(titulo) ? 'hidden @[47rem]:table-cell' : titulo === 'Pagado' ? 'hidden @[36rem]:table-cell' : '')
  return (
    <section aria-label={`Facturas de ${fila.entidad?.nombreCorto ?? ''}`} className="@container flex min-h-0 min-w-0 flex-col gap-3">
      <h2 className="text-lg font-semibold">{nombreDe(datos, fila.contrato)}</h2>
      <Cifras datos={datos} contratoId={fila.contrato.id} />
      <div className="flex flex-wrap items-center justify-between gap-2">
        <FiltroEstado estado={estado} alCambiar={alCambiarEstado} className="w-52" />
        {alNueva && (
          <Boton onPress={() => alNueva(fila.contrato.id)}>
            <Plus size={18} aria-hidden="true" />
            Registrar factura
          </Boton>
        )}
      </div>
      {visibles.length === 0 ? (
        <p className="text-texto-sec">{fila.facturas.length === 0 ? 'Este contrato no tiene facturas' : 'No hay facturas con este estado'}</p>
      ) : (
        <MarcoTabla pie={<Paginador desde={(pagina - 1) * POR_PAGINA + 1} hasta={Math.min(pagina * POR_PAGINA, visibles.length)} total={visibles.length} pagina={pagina} paginas={paginas} alCambiar={setPagina} />}>
          <table className="w-full text-left">
            <thead>
              <tr>
                {columnas.map((c) => (
                  <th key={c.titulo} scope="col" className={`${ENCABEZADO_FIJO} px-2 py-2 whitespace-nowrap first:pl-4 ${alineacion(c.titulo)} ${ancho(c.titulo)}`}>
                    {c.acciones ? <span className="sr-only">{c.titulo}</span> : c.titulo}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {actual.map((f) => (
                <tr key={f.id} className="h-11 border-t border-linea">
                  {columnas.map((c) => (
                    <td key={c.titulo} className={`px-2 py-1.5 whitespace-nowrap first:pl-4 ${c.acciones ? 'text-right' : alineacion(c.titulo)} ${ancho(c.titulo)}`}>
                      {c.acciones ? <div className="flex items-center justify-end gap-1.5">{c.celda(f)}</div> : c.celda(f)}
                      {c.titulo === 'Valor' && <span className="block text-sm text-texto-sec @[36rem]:hidden">{`Pagado ${moneda(pagadoDe(f))}`}</span>}
                      {c.titulo === 'Factura' && (
                        <span className="block text-sm text-texto-sec @[47rem]:hidden">
                          <span className="block">{fechaDia(f.fecha)}</span>
                          <span className="block">{TEXTO_ESTADO_FACTURA[estadoDe(f)]}</span>
                        </span>
                      )}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </MarcoTabla>
      )}
    </section>
  )
}

// Valor en pesos: se escriben solo los números y se ve con el formato de moneda.
function CampoValor({ etiqueta = 'Valor', valor, alCambiar, error, soloLectura = false }: { etiqueta?: string; valor: number; alCambiar: (valor: number) => void; error?: string; soloLectura?: boolean }) {
  return (
    <label className="campo-form flex flex-col gap-1.5">
      <span className="campo-rotulo flex items-end font-medium">
        <span>
          {etiqueta}
          <span aria-hidden="true"> *</span>
        </span>
      </span>
      <ConPie error={error} alerta amplio className="campo-control">
        <input
          inputMode="numeric"
          aria-invalid={error ? true : undefined}
          value={valor ? moneda(valor) : ''}
          readOnly={soloLectura}
          onChange={(e) => alCambiar(Number(e.target.value.replace(/\D/g, '').slice(0, 12)) || 0)}
          className={`campo-control con-pie-control block h-8 max-sm:h-9  w-full rounded-lg border bg-superficie px-3 tabular-nums read-only:bg-superficie-suave ${error ? 'border-error' : 'border-borde focus:border-marca'}`}
        />
      </ConPie>
    </label>
  )
}

// PRF-05: contrato, número, valor y fecha de la factura. Con "facturaId" corrige esa factura y el valor de cada uno de sus pagos.
function VentanaFactura({ contratoInicial = null, facturaId, alCerrar, alGuardar }: { contratoInicial?: string | null; facturaId?: string; alCerrar: () => void; alGuardar: (contratoId: string) => void }) {
  const datos = useAlmacen((estado) => estado.datos)
  const ejecutar = useAlmacen((estado) => estado.ejecutar)
  const hoy = diaLocal(new Date().toISOString())
  const [factura] = useState(() => datos.facturas.find((f) => f.id === facturaId))
  const [contratoId, setContratoId] = useState<string | null>(factura?.contratoId ?? contratoInicial)
  const [numero, setNumero] = useState(factura?.numero ?? '')
  const [valor, setValor] = useState(factura?.valor ?? 0)
  const [dia, setDia] = useState(factura?.fecha ?? hoy)
  const [pagos, setPagos] = useState(() => (factura?.pagos ?? []).map((p) => ({ id: p.id, valor: p.valor, fecha: p.fecha })))
  const repetida = numero.trim() ? facturaConNumero(datos, numero) : undefined
  const errorNumero = repetida && repetida.id !== factura?.id ? `Ya existe la factura ${repetida.numero}` : undefined
  const errorFecha = dia > hoy ? 'La fecha no puede ser posterior a hoy' : undefined
  const pagado = pagos.reduce((suma, p) => suma + p.valor, 0)
  const excede = valor > 0 && pagado > valor
  // El aviso va en el pago que se cambió. Si no se cambió ninguno, en el valor de la factura.
  const pagoConError = excede ? pagos.filter((p) => p.valor !== factura?.pagos.find((x) => x.id === p.id)?.valor).at(-1)?.id : undefined
  const errorValor = excede && !pagoConError ? `El valor no puede ser menor a lo pagado, ${moneda(pagado)}` : undefined
  const completa = Boolean(contratoId && numero.trim() && valor > 0 && dia && pagos.every((p) => p.valor > 0) && !errorNumero && !errorFecha && !excede)
  const titulo = factura ? 'Corregir factura' : 'Registrar factura'

  const guardar = () => {
    if (!contratoId || !completa) return
    const valores = { contratoId, numero, valor, fecha: dia }
    ejecutar((d, ctx) => (factura ? corregirFactura(d, factura.id, { ...valores, pagos }) : registrarFactura(d, ctx, valores)))
    mostrarAviso('exito', factura ? 'Factura corregida' : 'Factura registrada')
    alGuardar(contratoId)
    alCerrar()
  }

  return (
    <Ventana
      abierta
      alCerrar={alCerrar}
      titulo={titulo}
      acciones={
        <>
          <Boton variante="secundario" onPress={alCerrar}>
            Cancelar
          </Boton>
          <Boton isDisabled={!completa} onPress={guardar}>
            {factura ? 'Guardar' : titulo}
          </Boton>
        </>
      }
    >
      <div className="flex flex-col gap-4">
        <Seleccion etiqueta="Contrato" obligatorio opciones={datos.contratos.filter((c) => c.activo || c.id === factura?.contratoId).map((c) => ({ id: c.id, nombre: nombreDe(datos, c) }))} valor={contratoId} alCambiar={setContratoId} />
        <Campo nombre="numero" etiqueta="Número de factura" obligatorio valor={numero} alCambiar={setNumero} error={errorNumero} maximo={30} />
        <CampoValor valor={valor} alCambiar={setValor} error={errorValor} />
        <CampoFecha etiqueta="Fecha" obligatorio valor={dia} alCambiar={setDia} error={errorFecha} />
        {pagos.length > 0 && (
          <div className="flex flex-col gap-4 border-t border-linea pt-4">
            <h3 className="font-semibold">Pagos</h3>
            {pagos.map((p) => (
              <CampoValor key={p.id} etiqueta={`Pago registrado el ${fecha(p.fecha)}`} valor={p.valor} error={p.id === pagoConError ? `Los pagos no pueden superar ${moneda(valor)}` : undefined} alCambiar={(nuevo) => setPagos((actuales) => actuales.map((x) => (x.id === p.id ? { ...x, valor: nuevo } : x)))} />
            ))}
          </div>
        )}
      </div>
    </Ventana>
  )
}

// PRF-05: la factura, si es el pago total y el valor.
function VentanaPago({ facturaInicial, alCerrar }: { facturaInicial: string; alCerrar: () => void }) {
  const datos = useAlmacen((estado) => estado.datos)
  const ejecutar = useAlmacen((estado) => estado.ejecutar)
  const [facturaId, setFacturaId] = useState(facturaInicial)
  const [total, setTotal] = useState(true)
  const [parcial, setParcial] = useState(0)
  const factura = datos.facturas.find((f) => f.id === facturaId)
  const saldo = factura ? porCobrarDe(factura) : 0
  const valor = total ? saldo : parcial
  const error = valor > saldo ? `El pago no puede superar ${moneda(saldo)}` : undefined
  const completo = Boolean(factura && valor > 0 && !error)
  const contratoId = datos.facturas.find((f) => f.id === facturaInicial)?.contratoId ?? ''
  const pendientes = facturasDelContrato(datos, contratoId).filter((f) => porCobrarDe(f) > 0)

  const registrar = () => {
    if (!completo) return
    ejecutar((d, ctx) => registrarPagoFactura(d, ctx, facturaId, valor))
    mostrarAviso('exito', 'Pago registrado')
    alCerrar()
  }

  return (
    <Ventana
      abierta
      alCerrar={alCerrar}
      titulo="Registrar pago"
      acciones={
        <>
          <Boton variante="secundario" onPress={alCerrar}>
            Cancelar
          </Boton>
          <Boton isDisabled={!completo} onPress={registrar}>
            Registrar pago
          </Boton>
        </>
      }
    >
      <div className="flex flex-col gap-4">
        <Seleccion
          etiqueta="Factura"
          obligatorio
          opciones={pendientes.map((f) => ({ id: f.id, nombre: `${f.numero}, ${moneda(porCobrarDe(f))}` }))}
          valor={facturaId}
          alCambiar={(id) => {
            if (id) setFacturaId(id)
            setParcial(0)
          }}
        />
        <Casilla marcada={total} alCambiar={setTotal}>
          Pago total
        </Casilla>
        <CampoValor valor={valor} alCambiar={setParcial} soloLectura={total} error={error} />
      </div>
    </Ventana>
  )
}
