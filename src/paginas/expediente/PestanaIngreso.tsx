import type { CSSProperties, ReactNode } from 'react'
import { ConAvisos, type EntradaAviso } from '../../componentes/AvisosEnLinea'
import { Miniatura } from '../../componentes/Archivos'
import { puede } from '../../datos/permisos'
import type { Datos, Proceso, Usuario } from '../../datos/tipos'
import { fecha, hora, kilometraje, nombreCompleto } from '../../utiles/formato'
import { BotonDescarga } from '../../componentes/BotonDescarga'
import { descargarFormatoIngreso } from '../../documentos/formatos'
import { Link } from 'react-router'
import { OrdenServicioConsulta, puedeEditarOrdenServicio } from './OrdenServicio'

const VALOR_INVENTARIO = { si: 'Sí', no: 'No', na: 'No aplica' }

export function Seccion({ titulo, children, acciones }: { titulo: string; children: ReactNode; acciones?: ReactNode }) {
  return (
    <section>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-lg font-semibold">{titulo}</h2>
        {acciones}
      </div>
      {children}
    </section>
  )
}

export function Campos({ filas, columnas }: { filas: [string, ReactNode][]; columnas?: number }) {
  return (
    <dl className="rejilla-datos" style={columnas ? ({ '--cols': columnas } as CSSProperties) : undefined}>
      {filas.map(([etiqueta, valor]) => (
        <div key={etiqueta} className="flex flex-col gap-0.5">
          <dt className="text-sm text-texto-sec">{etiqueta}</dt>
          <dd className="font-medium">{valor}</dd>
        </div>
      ))}
    </dl>
  )
}

// REC-08: pestaña Ingreso del expediente. Sin edición después de guardar, salvo la orden de servicio.
export function PestanaIngreso({ datos, usuario, proceso }: { datos: Datos; usuario: Usuario; proceso: Proceso }) {
  const ingreso = proceso.ingreso
  const supervisor = usuario.tipo === 'supervisor'
  const asesor = datos.usuarios.find((u) => u.id === ingreso.asesorId)
  const fotos = ingreso.fotos.filter((f) => f.tipo.startsWith('image/')).length
  const videos = ingreso.fotos.length - fotos

  const estado = estadoDelVehiculo(datos, usuario, proceso)
  const avisos: EntradaAviso[] = []
  if (estado) avisos.push(estado.texto)
  if (ingreso.kilometrajeInferior) {
    avisos.push(`Kilometraje inferior al último registrado (${kilometraje(ingreso.kilometrajeInferior.ultimo)}), confirmado por el asesor${ingreso.kilometrajeInferior.observacion ? `: ${ingreso.kilometrajeInferior.observacion}` : ''}`)
  }

  const filas: [string, ReactNode][] = [
    ['Fecha y hora', `${fecha(ingreso.fecha)} ${hora(ingreso.fecha)}`],
    ...(!supervisor ? ([['Sucursal de atención', datos.sedes.find((s) => s.id === proceso.sedeId)?.nombre ?? '']] as [string, ReactNode][]) : []),
    ...(!supervisor ? ([['Asesor de servicio', asesor ? nombreCompleto(asesor) : '']] as [string, ReactNode][]) : []),
    [
      'Kilometraje',
      ingreso.noEnciende ? `El vehículo no enciende: ${ingreso.observacionNoEnciende ?? ''}` : ingreso.kilometraje !== undefined ? kilometraje(ingreso.kilometraje) : '',
    ],
  ]

  return (
    <div className="flex flex-col gap-4">
      <Seccion titulo="Datos del ingreso" acciones={<BotonDescarga texto="Descargar formato de ingreso" generar={() => descargarFormatoIngreso(datos, proceso)} />}>
        {/* PAT-06: un solo aviso va como etiqueta sobre el recuadro de los datos; varios, como panel de filas. */}
        <ConAvisos avisos={avisos}>
          {/* Las dos filas comparten las mismas cuatro columnas, así los datos quedan alineados. */}
          <div className="border-t border-linea py-3.5">
            <Campos filas={filas} columnas={4} />
            {estado?.enlace && (
              <div className="mt-3">
                <Link to={estado.enlace.ruta} className="inline-flex min-h-8 max-sm:min-h-9  items-center rounded-lg border border-alerta-texto/40 bg-superficie px-3 text-sm font-semibold text-alerta-texto no-underline">
                  {estado.enlace.nombre}
                </Link>
              </div>
            )}
          </div>
        </ConAvisos>
        <div className="border-t border-linea py-3.5">
          <Campos
            columnas={4}
            filas={[
              ['Descripción de la falla', ingreso.falla],
              ['Observaciones del conductor', ingreso.observacionesConductor || 'Sin observaciones'],
            ]}
          />
        </div>
      </Seccion>

      {!supervisor && !puedeEditarOrdenServicio(usuario, proceso) && <OrdenServicioConsulta datos={datos} proceso={proceso} />}

      <Seccion titulo="Fotos y videos" acciones={<span className="text-sm text-texto-sec">{`${fotos} ${fotos === 1 ? 'foto' : 'fotos'} y ${videos} ${videos === 1 ? 'video' : 'videos'}`}</span>}>
        <div className="flex flex-wrap gap-3">
          {ingreso.fotos.map((archivo, indice) => (
            <Miniatura key={archivo.id} archivo={archivo} etiqueta={archivo.observacion ?? `Foto ${indice + 1}`} />
          ))}
        </div>
      </Seccion>

      {ingreso.inventario && (
        <Seccion titulo="Inventario">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[340px] text-left">
              <thead>
                <tr>
                  <th className="py-2 pr-4">Elemento</th>
                  <th className="py-2 pr-4">Estado</th>
                  <th className="py-2">Observación</th>
                </tr>
              </thead>
              <tbody>
                {ingreso.inventario.map((registro) => (
                  <tr key={registro.elementoId} className="border-t border-linea">
                    <td className="py-2.5 pr-4">{datos.inventario.find((e) => e.id === registro.elementoId)?.nombre}</td>
                    <td className="py-2.5 pr-4 font-medium">{VALOR_INVENTARIO[registro.valor]}</td>
                    <td className="py-2.5 text-texto-sec">{registro.observacion}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Seccion>
      )}

      <Seccion titulo="Firmas">
        <div className="grid gap-4 lg:grid-cols-2">
          <FirmaVista titulo="Firma de quien entrega el vehículo (conductor)" imagen={ingreso.firmaConductor.imagen} nombre={ingreso.firmaConductor.nombre} documento={ingreso.firmaConductor.documento} />
          <FirmaVista titulo={`Firma de quien recibe (${ingreso.firmaAsesor.nombre})`} imagen={ingreso.firmaAsesor.imagen} nombre={ingreso.firmaAsesor.nombre} />
        </div>
      </Seccion>
    </div>
  )
}

// REC-03 y EXP-04: lo que falta para autorizar el diagnóstico se muestra junto a la acción que lo resuelve.
export function estadoDelVehiculo(datos: Datos, usuario: Usuario, proceso: Proceso): { texto: string; enlace: { ruta: string; nombre: string } | false } | null {
  if (usuario.tipo !== 'taller' || ['entregado', 'anulado'].includes(proceso.estado)) return null
  const vehiculo = datos.vehiculos.find((v) => v.id === proceso.vehiculoId)
  const vinculado = vehiculo && datos.vinculaciones.some((v) => v.vehiculoId === vehiculo.id && v.activa)
  if (vehiculo && vehiculo.activo && vinculado) return null
  const v = proceso.ingreso.vehiculo
  const texto = !vehiculo ? 'Vehículo no registrado' : !vehiculo.activo ? 'Vehículo inactivo' : 'Vehículo sin contrato activo'
  const enlace = !vehiculo
    ? puede(usuario, 'vehiculo_crear') && { ruta: `/vehiculos/nuevo?placa=${encodeURIComponent(v.placa)}${v.sigla ? `&sigla=${encodeURIComponent(v.sigla)}` : ''}`, nombre: 'Registrar vehículo' }
    : puede(usuario, 'vehiculos_consultar') && { ruta: `/vehiculos/${vehiculo.id}`, nombre: vehiculo.activo ? 'Vincular a contrato' : 'Ver vehículo' }
  return { texto, enlace }
}

export function FirmaVista({ titulo, imagen, nombre, documento }: { titulo: string; imagen: string; nombre: string; documento?: string }) {
  return (
    <figure className="flex flex-col gap-2">
      <figcaption className="text-sm text-texto-sec">{titulo}</figcaption>
      <div className="flex h-28 items-center justify-center rounded-lg border border-linea bg-superficie-suave">
        <img src={imagen} alt={`Firma de ${nombre}`} className="max-h-24 w-auto" />
      </div>
      <span className="text-sm">
        {nombre}
        {documento && <span className="text-texto-sec">{`, C.C. ${documento}`}</span>}
      </span>
    </figure>
  )
}
