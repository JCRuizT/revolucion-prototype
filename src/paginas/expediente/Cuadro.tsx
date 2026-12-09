import type { ReactNode } from 'react'
import { CajaAlAlto } from '../../componentes/CajaAlAlto'
import { puede } from '../../datos/permisos'
import { lineasAprobadas, lineasDelTaller } from '../../datos/procesos'
import type { Datos, Proceso, Usuario } from '../../datos/tipos'
import { moneda } from '../../utiles/formato'
import { TEXTO_COMPRA } from './VentanasGestion'

const CELDA = 'px-3 first:pl-5 last:pr-5'

// Un panel blanco sobre el fondo de la hoja, con su título arriba.
function Panel({ titulo, children }: { titulo: string; children: ReactNode }) {
  return (
    <section aria-label={titulo} className="flex min-h-0 flex-col overflow-hidden rounded-xl border border-linea bg-superficie">
      <h2 className="shrink-0 px-5 pt-3 pb-2.5 text-lg font-semibold">{titulo}</h2>
      {children}
    </section>
  )
}

// EJE-01 y EJE-02: cuadro de actividades autorizadas, armado con lo autorizado por la entidad; el jefe de taller lo ve cuando la coordinación aprobó las actividades.
// Tablero "1 Hoja en un panel" (16/11/2026): sin el aviso de pendientes de la entidad ni la columna del diagnóstico, por indicación del usuario.
// Con `enMarco` (jefe de taller en la ruta del proceso) el título lo pone el marco: solo la hoja, sin panel ni encabezado propio.
export function CuadroActividades({ datos, usuario, proceso, enMarco = false }: { datos: Datos; usuario: Usuario; proceso: Proceso; enMarco?: boolean }) {
  const supervisor = usuario.tipo === 'supervisor'
  const coordinacion = puede(usuario, 'ot_consultar')
  const verMecanico = !supervisor
  const verCompra = verMecanico
  const verValor = coordinacion || supervisor
  const lineas = coordinacion || supervisor ? lineasAprobadas(proceso) : lineasDelTaller(proceso)

  const borde = enMarco ? '' : 'border-t border-linea'
  // Escritorio: los títulos de las columnas quedan fijos mientras se desplazan las filas. La raya va como sombra para que no se pierda.
  const TITULO = `bg-superficie-suave py-1.5 font-medium lg:sticky lg:top-0 lg:shadow-[inset_0_-1px_0_var(--color-linea)] ${CELDA}`
  const hoja = (
    <>
        {lineas.length === 0 ? (
          <p className={`${borde} px-5 py-2.5 text-texto-sec`}>Aún no hay trabajos ni repuestos aprobados</p>
        ) : (
          <>
            {/* Celular: una tarjeta por trabajo o repuesto, sin desplazamiento horizontal. */}
            <ul className="sm:hidden">
              {lineas.map((l, i) => {
                const interno = datos.mecanicos.find((m) => m.id === l.mecanicoId)?.interno
                const cantidad = l.cantidadAprobada ?? l.cantidad
                const valor = (l.valorAprobado ?? l.valorUnitario) * cantidad * (1 + l.iva / 100)
                return (
                  <li key={l.id} className={`flex flex-col gap-1 px-4 py-3 ${i === 0 && enMarco ? '' : 'border-t border-linea'}`}>
                    <div className="flex items-baseline gap-3">
                      <span className="w-4 shrink-0 font-semibold">{i + 1}</span>
                      <span className="font-medium">{l.descripcion}</span>
                    </div>
                    <dl className="grid grid-cols-2 gap-x-4 gap-y-1 pl-7">
                      <div>
                        <dt className="text-sm text-texto-sec">Tipo</dt>
                        <dd>{`${l.tipo === 'repuesto' ? 'Repuesto' : 'Trabajo'}, cantidad ${cantidad}`}</dd>
                      </div>
                      {verMecanico && (
                        <div>
                          <dt className="text-sm text-texto-sec">Mecánico</dt>
                          <dd>{datos.mecanicos.find((m) => m.id === l.mecanicoId)?.nombre}</dd>
                        </div>
                      )}
                      {verCompra && interno && (
                        <div>
                          <dt className="text-sm text-texto-sec">Compra</dt>
                          <dd>{TEXTO_COMPRA[l.compra ?? 'sin_solicitud']}</dd>
                        </div>
                      )}
                      {verValor && (
                        <div>
                          <dt className="text-sm text-texto-sec">Valor total</dt>
                          <dd>{moneda(Math.round(valor))}</dd>
                        </div>
                      )}
                    </dl>
                  </li>
                )
              })}
            </ul>
          <div className={`hidden min-h-0 overflow-x-auto sm:block lg:overflow-y-auto ${borde}`}>
            <table className="w-full min-w-[640px] text-left">
              <thead>
                <tr>
                  <th className={`w-14 ${TITULO}`}>N.º</th>
                  <th className={TITULO}>Trabajo o repuesto</th>
                  <th className={TITULO}>Tipo</th>
                  <th className={`text-right ${TITULO}`}>Cantidad</th>
                  {verMecanico && <th className={TITULO}>Mecánico</th>}
                  {verCompra && <th className={TITULO}>Compra</th>}
                  {verValor && <th className={`text-right ${TITULO}`}>Valor total</th>}
                </tr>
              </thead>
              <tbody>
                {lineas.map((l, i) => {
                  const interno = datos.mecanicos.find((m) => m.id === l.mecanicoId)?.interno
                  const cantidad = l.cantidadAprobada ?? l.cantidad
                  const valor = (l.valorAprobado ?? l.valorUnitario) * cantidad * (1 + l.iva / 100)
                  return (
                    <tr key={l.id} className="border-t border-linea">
                      <td className={`py-2.5 font-semibold ${CELDA}`}>{i + 1}</td>
                      <td className={`py-2.5 font-medium ${CELDA}`}>{l.descripcion}</td>
                      <td className={`py-2.5 ${CELDA}`}>{l.tipo === 'repuesto' ? 'Repuesto' : 'Trabajo'}</td>
                      <td className={`py-2.5 text-right ${CELDA}`}>{cantidad}</td>
                      {verMecanico && <td className={`py-2.5 ${CELDA}`}>{datos.mecanicos.find((m) => m.id === l.mecanicoId)?.nombre}</td>}
                      {verCompra && <td className={`py-2.5 ${CELDA}`}>{interno ? TEXTO_COMPRA[l.compra ?? 'sin_solicitud'] : <span className="sr-only">No aplica</span>}</td>}
                      {verValor && <td className={`py-2.5 text-right whitespace-nowrap ${CELDA}`}>{moneda(Math.round(valor))}</td>}
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
          </>
        )}
    </>
  )

  return <CajaAlAlto minimo="lg:min-h-[18rem]">{enMarco ? hoja : <Panel titulo="Cuadro de actividades autorizadas">{hoja}</Panel>}</CajaAlAlto>
}
