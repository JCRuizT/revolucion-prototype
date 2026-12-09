import type { ReactNode } from 'react'
import { Miniatura } from '../../../componentes/Archivos'
import { ConAvisos, type EntradaAviso } from '../../../componentes/AvisosEnLinea'
import { Boton } from '../../../componentes/Boton'
import { tieneOrdenServicio } from '../../../datos/procesos'
import type { Datos, Proceso } from '../../../datos/tipos'
import { fechaHora, kilometraje } from '../../../utiles/formato'
import { FirmaVista } from '../PestanaIngreso'

const VALOR_INVENTARIO = { si: 'Sí', no: 'No', na: 'No aplica' }

function Bloque({ titulo, derecha, ultimo = false, conDivisor = false, children }: { titulo: string; derecha?: ReactNode; ultimo?: boolean; conDivisor?: boolean; children: ReactNode }) {
  return (
    <section className={`px-5 py-3.5 ${!ultimo ? 'border-b border-linea' : conDivisor ? 'border-b border-linea @[44rem]:border-b-0' : ''} ${conDivisor ? '@[44rem]:border-r' : ''}`}>
      <div className="mb-2.5 flex items-baseline justify-between gap-3">
        <h3 className="text-lg font-semibold">{titulo}</h3>
        {derecha}
      </div>
      {children}
    </section>
  )
}

function Fila({ rotulo, children }: { rotulo: string; children: ReactNode }) {
  return (
    <div className="grid gap-x-3 gap-y-0.5 sm:grid-cols-[9.5rem_minmax(0,1fr)]">
      <dt className="text-texto-sec">{rotulo}</dt>
      <dd>{children}</dd>
    </div>
  )
}

// REC-08: vista Ingreso del expediente en la ruta del proceso. Datos, fotos y videos, inventario y firmas, sin edición.
export function IngresoRuta({ datos, proceso, alAbrirOrdenServicio }: { datos: Datos; proceso: Proceso; alAbrirOrdenServicio?: () => void }) {
  const ingreso = proceso.ingreso
  const fotos = ingreso.fotos.filter((f) => f.tipo.startsWith('image/')).length
  const videos = ingreso.fotos.length - fotos
  const adjunta = tieneOrdenServicio(proceso)
  const avisos: EntradaAviso[] = []
  if (ingreso.kilometrajeInferior) {
    avisos.push(`Kilometraje inferior al último registrado (${kilometraje(ingreso.kilometrajeInferior.ultimo)}), confirmado por el asesor${ingreso.kilometrajeInferior.observacion ? `: ${ingreso.kilometrajeInferior.observacion}` : ''}`)
  }

  return (
    <div className="@container">
      <div className="grid @[44rem]:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)]">
        <Bloque titulo="Datos del ingreso" conDivisor>
          <ConAvisos avisos={avisos}>
            <dl className="flex flex-col gap-2">
              <Fila rotulo="Fecha y hora">
                <span className="font-medium">{fechaHora(ingreso.fecha)}</span>
              </Fila>
              <Fila rotulo="Kilometraje">
                <span className="font-medium">
                  {ingreso.noEnciende ? `El vehículo no enciende: ${ingreso.observacionNoEnciende ?? ''}` : ingreso.kilometraje !== undefined ? kilometraje(ingreso.kilometraje) : ''}
                </span>
              </Fila>
              <Fila rotulo="Falla reportada">{ingreso.falla}</Fila>
              <Fila rotulo="Observaciones del conductor">{ingreso.observacionesConductor || 'Sin observaciones'}</Fila>
              <Fila rotulo="Orden de servicio">
                <span className="flex flex-wrap items-center gap-x-3 gap-y-1">
                  <span className={`font-medium ${adjunta ? '' : 'text-alerta-texto'}`}>{adjunta ? 'Adjunta' : 'Sin adjuntar'}</span>
                  {/* Sin la orden, el botón para adjuntarla está entre los botones del proceso (arriba a la derecha); aquí solo se ofrece para verla o modificarla. */}
                  {adjunta && alAbrirOrdenServicio && (
                    <Boton variante="secundario" onPress={alAbrirOrdenServicio} className="min-h-7! whitespace-nowrap">
                      Ver o modificar
                    </Boton>
                  )}
                </span>
              </Fila>
            </dl>
          </ConAvisos>
        </Bloque>
        <Bloque titulo="Fotos y videos" derecha={<span className="text-texto-sec">{`${fotos} ${fotos === 1 ? 'foto' : 'fotos'} y ${videos} ${videos === 1 ? 'video' : 'videos'}`}</span>}>
          <div className="flex flex-wrap gap-2">
            {ingreso.fotos.map((archivo, indice) => (
              <Miniatura key={archivo.id} archivo={archivo} etiqueta={archivo.observacion ?? `Foto ${indice + 1}`} tamano="size-16" />
            ))}
          </div>
        </Bloque>
      </div>
      <div className="grid @[44rem]:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)]">
        <Bloque titulo="Inventario" conDivisor ultimo>
          {ingreso.inventario ? (
            <dl className="flex flex-col gap-1.5">
              {ingreso.inventario.map((registro) => (
                <div key={registro.elementoId} className="flex items-baseline justify-between gap-4">
                  <dt>
                    {datos.inventario.find((e) => e.id === registro.elementoId)?.nombre}
                    {registro.observacion && <span className="block text-sm text-texto-sec">{registro.observacion}</span>}
                  </dt>
                  <dd className="shrink-0 font-medium">{VALOR_INVENTARIO[registro.valor]}</dd>
                </div>
              ))}
            </dl>
          ) : (
            <p className="text-texto-sec">Este ingreso se registró sin inventario</p>
          )}
        </Bloque>
        <Bloque titulo="Firmas" ultimo>
          <div className="grid gap-4 sm:grid-cols-2">
            <FirmaVista titulo="Firma de quien entrega el vehículo (conductor)" imagen={ingreso.firmaConductor.imagen} nombre={ingreso.firmaConductor.nombre} documento={ingreso.firmaConductor.documento} />
            <FirmaVista titulo={`Firma de quien recibe (${ingreso.firmaAsesor.nombre})`} imagen={ingreso.firmaAsesor.imagen} nombre={ingreso.firmaAsesor.nombre} />
          </div>
        </Bloque>
      </div>
    </div>
  )
}
