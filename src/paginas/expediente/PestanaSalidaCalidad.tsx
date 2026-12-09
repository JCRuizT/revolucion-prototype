import type { ReactNode } from 'react'
import { Check } from 'lucide-react'
import { Link } from 'react-router'
import { BotonDescarga } from '../../componentes/BotonDescarga'
import { descargarFormatoSalida } from '../../documentos/formatos'
import { puede } from '../../datos/permisos'
import { lineasAprobadas } from '../../datos/procesos'
import type { ControlCalidad, Datos, Proceso, Usuario } from '../../datos/tipos'
import { fecha, hora, kilometraje, nombreCompleto } from '../../utiles/formato'
import { BarraParte, PanelControl } from '../calidad/PanelControl'
import { Campos, FirmaVista, Seccion } from './PestanaIngreso'
import { claseBoton } from '../../componentes/estilos'
import { EstadoVacio } from '../../componentes/EstadoVacio'

const VALOR_INVENTARIO = { si: 'Sí', no: 'No', na: 'No aplica' }

// EJE-05 y EJE-06: controles de calidad; el último arriba y los anteriores de solo lectura.
export function PestanaCalidad({ datos, proceso, editor }: { datos: Datos; proceso: Proceso; editor?: ReactNode }) {
  const completos = proceso.controles.filter((c) => c.completado).sort((a, b) => b.numero - a.numero)
  if (!editor && proceso.controles.length === 0) {
    return <EstadoVacio>Todavía no hay control de calidad</EstadoVacio>
  }
  return (
    <div className="flex flex-col gap-4">
      {editor}
      {completos.map((control) => (
        <ControlSoloConsulta key={control.numero} datos={datos} proceso={proceso} control={control} />
      ))}
      {!editor && proceso.controles.filter((c) => !c.completado).map((control) => (
        <PanelControl key={control.numero} titulo={`Control de calidad ${control.numero}`}>
          <p className="border-t border-linea px-5 py-2.5 text-texto-sec">El jefe de taller está registrando este control de calidad</p>
        </PanelControl>
      ))}
    </div>
  )
}

function ControlSoloConsulta({ datos, proceso, control }: { datos: Datos; proceso: Proceso; control: ControlCalidad }) {
  const autor = datos.usuarios.find((u) => u.id === control.completado?.usuarioId)
  const linea = (id: string) => proceso.ot?.lineas.find((l) => l.id === id)
  return (
    <PanelControl
      titulo={`Control de calidad ${control.numero}`}
      nota={control.completado && `Completado el ${fecha(control.completado.fecha)} ${hora(control.completado.fecha)}${autor ? ` por ${nombreCompleto(autor)}` : ''}`}
    >
      <BarraParte>Verificación de trabajos y repuestos</BarraParte>
      <ul>
        {control.verificaciones.map((v) => {
          const l = linea(v.lineaId)
          return (
            <li key={v.lineaId} className={`grid grid-cols-1 gap-x-3.5 gap-y-1 border-t border-linea px-5 py-2.5 lg:grid-cols-[minmax(0,1fr)_90px_64px_120px_minmax(0,1fr)] lg:items-center ${v.marcada ? '' : 'bg-alerta-fondo'}`}>
              <span className="font-medium">{l?.descripcion}</span>
              <span className="hidden lg:block">{l?.tipo === 'repuesto' ? 'Repuesto' : 'Trabajo'}</span>
              <span className="hidden text-right lg:block">{l?.cantidadAprobada ?? l?.cantidad}</span>
              <span className={`font-semibold ${v.marcada ? '' : 'text-alerta-texto'}`}>{v.marcada ? 'Marcado' : 'Sin marcar'}</span>
              <span className="text-texto-sec">{v.observacion}</span>
            </li>
          )
        })}
      </ul>

      <div className="border-t border-linea bg-superficie-suave px-5 py-3">
        <Campos filas={[['Observación general', control.observacion || 'Sin observación']]} />
      </div>
    </PanelControl>
  )
}

// SAL-01 a SAL-03: formulario de salida guardado.
export function PestanaSalida({ datos, usuario, proceso, acciones, enRuta = false }: { datos: Datos; usuario: Usuario; proceso: Proceso; acciones?: ReactNode; enRuta?: boolean }) {
  const salida = proceso.salida
  if (!salida) {
    return (
      <div className="flex flex-col items-start gap-4 ">
        <p className="text-texto-sec">{proceso.estado === 'listo_entrega' ? 'El vehículo está listo para entrega' : 'El vehículo aún no ha salido del taller'}</p>
        {proceso.kmSalidaNoObligatorio && <p className="font-medium">{`Kilometraje de salida no obligatorio: ${proceso.kmSalidaNoObligatorio}`}</p>}
        {proceso.estado === 'listo_entrega' && puede(usuario, 'ingreso_firmas') && (
          <Link to={`/procesos/${proceso.id}/salida`} className={claseBoton('principal')}>
            Entregar vehículo
          </Link>
        )}
        {acciones}
      </div>
    )
  }
  const trabajos = lineasAprobadas(proceso)
  return (
    <div className="flex flex-col gap-4">
      {/* En la ruta del proceso la descarga está arriba, junto a los botones del proceso. */}
      <Seccion titulo="Salida" acciones={enRuta ? undefined : <BotonDescarga texto="Descargar formato de salida" generar={() => descargarFormatoSalida(datos, proceso)} />}>
        <p className="mb-4 flex items-center gap-2 font-semibold text-exito">
          <Check size={18} aria-hidden="true" />
          {`Firmado por ${salida.firmaAsesor.nombre} y ${salida.firmaConductor.nombre}, C.C. ${salida.firmaConductor.documento}`}
        </p>
        <Campos
          filas={[
            ['Fecha y hora de salida', `${fecha(salida.fecha)} ${hora(salida.fecha)}`],
            ['Kilometraje de salida', salida.kilometraje !== undefined ? kilometraje(salida.kilometraje) : `No obligatorio: ${proceso.kmSalidaNoObligatorio ?? ''}`],
            ['Recomendaciones', salida.recomendaciones || 'Sin recomendaciones'],
          ]}
        />
      </Seccion>
      <Seccion titulo="Trabajos realizados">
        {trabajos.length === 0 ? (
          <p className="text-texto-sec">Salida sin trabajos realizados</p>
        ) : (
          <ul className="flex flex-col gap-1">
            {trabajos.map((l) => (
              <li key={l.id} className="flex justify-between gap-4">
                <span>{l.descripcion}</span>
                <span className="text-texto-sec">{l.cantidadAprobada ?? l.cantidad}</span>
              </li>
            ))}
          </ul>
        )}
      </Seccion>
      {salida.inventario && (
        <Seccion titulo="Inventario">
          <table className="w-full text-left">
            <thead>
              <tr>
                <th className="py-2 pr-3">Elemento</th>
                <th className="py-2 pr-3">Ingreso</th>
                <th className="py-2">Salida</th>
              </tr>
            </thead>
            <tbody>
              {salida.inventario.map((r) => (
                <tr key={r.elementoId} className="border-t border-linea">
                  <td className="py-2.5 pr-3">{datos.inventario.find((e) => e.id === r.elementoId)?.nombre}</td>
                  <td className="py-2.5 pr-3 text-texto-sec">{VALOR_INVENTARIO[proceso.ingreso.inventario?.find((x) => x.elementoId === r.elementoId)?.valor ?? 'na']}</td>
                  <td className="py-2.5 font-medium">{VALOR_INVENTARIO[r.valor]}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </Seccion>
      )}
      <Seccion titulo="Firmas">
        <div className="grid gap-4 lg:grid-cols-2">
          <FirmaVista titulo="Entrega" imagen={salida.firmaAsesor.imagen} nombre={salida.firmaAsesor.nombre} documento={salida.firmaAsesor.documento} />
          <FirmaVista titulo="Recibe" imagen={salida.firmaConductor.imagen} nombre={salida.firmaConductor.nombre} documento={salida.firmaConductor.documento} />
        </div>
      </Seccion>
    </div>
  )
}
