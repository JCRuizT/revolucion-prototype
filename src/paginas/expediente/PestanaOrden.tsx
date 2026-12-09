import { useContext, useState, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { CajaAlAlto } from '../../componentes/CajaAlAlto'
import { Segmentado } from '../../componentes/Segmentado'
import { puede } from '../../datos/permisos'
import { contratoDe, lineasVigentes, totalesDe } from '../../datos/procesos'
import type { Datos, LineaOrden, Proceso, Usuario } from '../../datos/tipos'
import { fecha, moneda } from '../../utiles/formato'
import { etiquetaDiagnostico } from '../orden/oferta'
import { CuadroActividades } from './Cuadro'
import { soloCuadro } from './pestanas'
import { Dato } from './PanelDiagnostico'
import { RanuraAviso } from './ranuraAviso'
import { RanuraTitulo } from './ranuraTitulo'
import { EstadoVacio } from '../../componentes/EstadoVacio'

export const ESTADOS_CON_CUADRO = ['autorizado', 'autorizado_parcialmente', 'en_reparacion', 'reparado', 'en_control_calidad', 'listo_entrega', 'entregado']

export const TEXTO_RESPUESTA: Record<LineaOrden['respuesta'], string> = { pendiente: 'Pendiente', aprobado: 'Autorizado', rechazado: 'No autorizado' }

export function textoEstadoLinea(linea: LineaOrden): string {
  if (linea.respuesta === 'pendiente') return 'Pendiente de respuesta de la entidad'
  return TEXTO_RESPUESTA[linea.respuesta]
}

export function diagnosticoDe(proceso: Proceso, id?: string): string {
  return etiquetaDiagnostico(proceso, id)
}

interface PropiedadesOrden {
  datos: Datos
  usuario: Usuario
  proceso: Proceso
  editor?: ReactNode
}

// HAB-01 punto 2, OT-03, EJE-01, EJE-02 y SUP-01 punto 4.
export function PestanaOrden({ datos, usuario, proceso, editor }: PropiedadesOrden) {
  const coordinacion = puede(usuario, 'ot_consultar')
  const supervisor = usuario.tipo === 'supervisor'
  const conCuadro = ESTADOS_CON_CUADRO.includes(proceso.estado)
  const [vista, setVista] = useState<'orden' | 'cuadro'>(coordinacion || supervisor ? 'orden' : 'cuadro')
  const ranuraTitulo = useContext(RanuraTitulo)
  const [ranuraAviso, setRanuraAviso] = useState<HTMLElement | null>(null)

  // Mecánico y jefe de taller: solo el cuadro de actividades autorizadas (EJE-02); sin cuadro todavía, no hay nada que mostrar.
  if (soloCuadro(usuario)) {
    return proceso.ot && conCuadro ? <CuadroActividades datos={datos} usuario={usuario} proceso={proceso} /> : <EstadoVacio>Aún no hay actividades autorizadas</EstadoVacio>
  }

  // Sin orden todavía, quien puede crearla ve la hoja vacía (HAB-02). Los demás, el estado vacío. La hoja ocupa el mismo lugar antes y
  // después de crearse la orden: así no se vuelve a montar y conserva el cursor.
  if (!proceso.ot && !editor) return <EstadoVacio>Este proceso aún no tiene orden de trabajo</EstadoVacio>

  // Un solo renglón (30/11/2026): el selector a la izquierda y, a la derecha, lo que la orden tiene pendiente con la entidad. En la ruta del
  // proceso ocupa el renglón del título, para no repetir "Orden de trabajo". Allí las dos piezas son hijas directas de ese renglón y el
  // orden lo decide su ancho: si el aviso no cabe junto al botón del proceso, baja completo a un segundo renglón, sin descuadrar el botón.
  const selector = (
    <Segmentado
      etiqueta="Vista"
      opciones={[
        { id: 'orden', nombre: 'Orden de trabajo' },
        { id: 'cuadro', nombre: 'Cuadro de actividades' },
      ]}
      valor={vista}
      alCambiar={setVista}
    />
  )
  const barra =
    coordinacion && conCuadro ? (
      ranuraTitulo ? (
        <>
          <div data-barra-titulo className="order-1 flex max-w-full @max-[40rem]:w-full @max-[40rem]:flex-col">
            {selector}
          </div>
          <div ref={setRanuraAviso} className="order-2 flex w-full justify-end empty:hidden @[40rem]:order-3 @[74rem]:order-2 @[74rem]:w-auto @[74rem]:flex-1" />
        </>
      ) : (
        <div className="flex min-w-0 flex-wrap items-center justify-between gap-x-4 gap-y-2">
          <div className="flex max-sm:w-full max-sm:flex-col">{selector}</div>
          <div ref={setRanuraAviso} className="flex flex-1 justify-end empty:hidden" />
        </div>
      )
    ) : null

  return (
    <div className="flex flex-1 flex-col gap-3">
      {barra && (ranuraTitulo ? createPortal(barra, ranuraTitulo) : barra)}
      {vista === 'cuadro' && conCuadro ? (
        <CuadroActividades datos={datos} usuario={usuario} proceso={proceso} />
      ) : (
        <RanuraAviso.Provider value={ranuraAviso}>{editor ?? <OrdenSoloConsulta datos={datos} usuario={usuario} proceso={proceso} />}</RanuraAviso.Provider>
      )}
    </div>
  )
}

export function OrdenSoloConsulta({ datos, usuario, proceso }: { datos: Datos; usuario: Usuario; proceso: Proceso }) {
  const ot = proceso.ot!
  const supervisor = usuario.tipo === 'supervisor'
  const contrato = contratoDe(datos, proceso)
  const dependencia = datos.dependencias.find((d) => d.id === ot.dependenciaId)
  const vinculacion = datos.vinculaciones.find((v) => v.vehiculoId === proceso.vehiculoId && v.contratoId === ot.contratoId)
  const lineas = lineasVigentes(proceso)
  const totales = totalesDe(lineas.filter((l) => l.respuesta !== 'rechazado'), true)

  const punto = { aprobado: 'bg-exito', rechazado: 'bg-error', pendiente: 'bg-alerta-texto' }

  // Diseño "una tarjeta con totales al pie": datos del contrato en una banda, la tabla y, al pie, los totales. En escritorio la tarjeta
  // cabe en la pantalla y se desplazan solo sus filas.
  return (
    <div className="flex flex-1 flex-col gap-3">
      <CajaAlAlto minimo="lg:min-h-[24rem]">
      <section aria-label={`Orden de trabajo ${ot.numero}`} className="flex min-h-0 flex-col overflow-hidden rounded-xl border border-linea bg-superficie">
        <h2 className="shrink-0 px-4 py-2 text-lg font-semibold">{`Orden de trabajo ${ot.numero}`}</h2>
        <dl className="flex shrink-0 flex-wrap gap-x-10 gap-y-1.5 border-y border-linea bg-superficie-suave px-4 py-1.5">
          <Dato rotulo="Contrato">{contrato?.numero}</Dato>
          <Dato rotulo="Categoría">{vinculacion?.categoria ?? 'Sin categoría'}</Dato>
          <Dato rotulo="Dependencia">{dependencia?.nombre}</Dato>
          <Dato rotulo="Tipo de mantenimiento">{ot.tipoMantenimiento === 'preventivo' ? 'Preventivo' : ot.tipoMantenimiento === 'correctivo' ? 'Correctivo' : 'Sin elegir'}</Dato>
          {!supervisor && <Dato rotulo="Corte">{ot.corte ? `Corte ${ot.corte}` : 'Pendiente de corte'}</Dato>}
        </dl>
        {lineas.length === 0 ? (
          <p className="px-4 py-3 text-texto-sec">La orden de trabajo aún no tiene trabajos ni repuestos</p>
        ) : (
          <>
            {/* Celular: una línea por trabajo o repuesto; la tabla de 8 columnas no cabe. */}
            <ul className="flex flex-col divide-y divide-linea px-4 sm:hidden">
              {lineas.map((l) => (
                <li key={l.id} className="flex flex-col gap-1 py-3">
                  <div className="flex items-baseline justify-between gap-3">
                    <span className="font-medium">
                      {l.descripcion}
                      {l.origen === 'no_contemplado' && <span className="ml-2 rounded-lg bg-marca-suave px-1.5 py-0.5 text-sm font-semibold text-marca">No contemplado</span>}
                    </span>
                    <span className="shrink-0 font-medium whitespace-nowrap">{moneda(Math.round(l.cantidad * l.valorUnitario * (1 + l.iva / 100)))}</span>
                  </div>
                  <div className="flex items-center justify-between gap-3 text-sm text-texto-sec">
                    <span>{`${l.tipo === 'repuesto' ? 'Repuesto' : 'Trabajo'}, cantidad ${l.cantidad}, ${diagnosticoDe(proceso, l.diagnosticoId)}`}</span>
                    <span className="inline-flex shrink-0 items-center gap-2 font-medium text-texto" title={textoEstadoLinea(l)}>
                      <span aria-hidden="true" className={`size-2 shrink-0 rounded-full ${punto[l.respuesta]}`} />
                      {TEXTO_RESPUESTA[l.respuesta]}
                    </span>
                  </div>
                  {l.observacion && <span className="text-sm text-texto-sec">{l.observacion}</span>}
                </li>
              ))}
            </ul>
            <div className="hidden min-h-0 overflow-x-auto px-4 sm:block lg:overflow-y-auto">
              <table className="w-full min-w-[720px] text-left">
                {/* Los títulos quedan fijos al desplazarse. La raya va como sombra para que no se pierda. */}
                <thead className="text-sm font-semibold text-texto-sec [&_th]:bg-superficie [&_th]:shadow-[inset_0_-1px_0_var(--color-linea)] lg:[&_th]:sticky lg:[&_th]:top-0">
                  <tr>
                    <th className="py-2 pr-3">Descripción</th>
                    <th className="py-2 pr-3">Tipo</th>
                    <th className="py-2 pr-3 text-right">Cantidad</th>
                    <th className="py-2 pr-3 text-right">Valor unitario sin IVA</th>
                    <th className="py-2 pr-3 text-right">Total con IVA</th>
                    <th className="py-2 pr-3">Diagnóstico</th>
                    {!supervisor && <th className="py-2 pr-3">Mecánico</th>}
                    <th className="py-2">Estado</th>
                  </tr>
                </thead>
                <tbody>
                  {lineas.map((l) => (
                    <tr key={l.id} className="border-b border-linea align-top last:border-b-0">
                      <td className="py-2.5 pr-3">
                        <span className="font-medium">{l.descripcion}</span>
                        {l.origen === 'no_contemplado' && <span className="ml-2 rounded-lg bg-marca-suave px-1.5 py-0.5 text-sm font-semibold text-marca">No contemplado</span>}
                        {l.observacion && <span className="block text-sm text-texto-sec">{l.observacion}</span>}
                      </td>
                      <td className="py-2.5 pr-3">{l.tipo === 'repuesto' ? 'Repuesto' : 'Trabajo'}</td>
                      <td className="py-2.5 pr-3 text-right">{l.cantidad}</td>
                      <td className="py-2.5 pr-3 text-right whitespace-nowrap">{moneda(l.valorUnitario)}</td>
                      <td className="py-2.5 pr-3 text-right whitespace-nowrap">{moneda(Math.round(l.cantidad * l.valorUnitario * (1 + l.iva / 100)))}</td>
                      <td className="py-2.5 pr-3">{diagnosticoDe(proceso, l.diagnosticoId)}</td>
                      {!supervisor && <td className="py-2.5 pr-3">{datos.mecanicos.find((m) => m.id === l.mecanicoId)?.nombre}</td>}
                      <td className="py-2.5 font-medium whitespace-nowrap">
                        <span className="inline-flex items-center gap-2" title={textoEstadoLinea(l)}>
                          <span aria-hidden="true" className={`size-2 shrink-0 rounded-full ${punto[l.respuesta]}`} />
                          {TEXTO_RESPUESTA[l.respuesta]}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}
        <div className="shrink-0 border-t border-linea px-4 py-2">
          <Totales subtotal={totales.subtotal} iva={totales.iva} total={totales.total} sinMargen enRenglon />
        </div>
      </section>
      </CajaAlAlto>
      {ot.respuestas.length > 0 && (
        <section aria-label="Historial de aprobaciones" className="overflow-hidden rounded-xl border border-linea bg-superficie">
          <h2 className="px-4 pt-3 pb-2.5 text-lg font-semibold">Historial de aprobaciones</h2>
          <ul className="flex flex-col divide-y divide-linea border-t border-linea px-4">
            {ot.respuestas.map((r) => {
              const aprobadas = r.decisiones.filter((d) => d.decision === 'aprobado').length
              const texto = { total: 'Autorización total', parcial: `Autorización parcial (${aprobadas} de ${r.decisiones.length})`, rechazo: 'No autorización total' }[r.resultado]
              return (
                <li key={r.id} className="flex flex-wrap items-center justify-between gap-3 py-2.5">
                  <span>
                    <span className="font-semibold">{texto}</span>
                    <span className="ml-3 text-texto-sec">{fecha(r.fecha)}</span>
                  </span>
                  <span className="text-texto-sec">Respuesta por el enlace</span>
                </li>
              )
            })}
          </ul>
        </section>
      )}
    </div>
  )
}

export function Totales({ subtotal, iva, total, sinMargen = false, enRenglon = false }: { subtotal: number; iva: number; total: number; sinMargen?: boolean; enRenglon?: boolean }) {
  // En un renglón desde tableta; en celular, una cifra debajo de la otra.
  const renglon = enRenglon ? 'sm:flex sm:max-w-none sm:flex-wrap sm:justify-end sm:gap-x-3 sm:[&>dd]:mr-6 sm:[&>dd:last-child]:mr-0' : ''
  return (
    <dl className={`${sinMargen ? '' : 'mt-4'} ml-auto grid w-full max-w-xs grid-cols-[1fr_auto] gap-x-6 gap-y-1 ${renglon}`}>
      <dt className="text-texto-sec">Subtotal sin IVA</dt>
      <dd className="text-right">{moneda(subtotal)}</dd>
      <dt className="text-texto-sec">IVA</dt>
      <dd className="text-right">{moneda(iva)}</dd>
      <dt className="font-semibold">Total con IVA</dt>
      <dd className="text-right font-semibold">{moneda(total)}</dd>
    </dl>
  )
}
