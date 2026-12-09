import { Check, TriangleAlert } from 'lucide-react'
import { useState, type ReactNode } from 'react'
import { Input, Label, TextField } from 'react-aria-components'
import { EnlaceArchivo, ZonaAdjuntar } from '../../componentes/Archivos'
import { mostrarAviso } from '../../componentes/Avisos'
import { PanelAvisos } from '../../componentes/AvisosEnLinea'
import { Boton } from '../../componentes/Boton'
import { Ventana } from '../../componentes/Ventana'
import { adjuntarOrdenServicio, guardarOrdenServicio } from '../../datos/acciones'
import { useAlmacen } from '../../datos/almacen'
import { puede } from '../../datos/permisos'
import type { Archivo, Datos, Proceso, Usuario } from '../../datos/tipos'
import { fecha } from '../../utiles/formato'
import { CAMPO } from '../../componentes/estilos'

// La orden de servicio de la entidad es un dato del proceso, no del ingreso: la coordinación y el asesor la registran desde
// el encabezado del expediente, sin buscarla dentro de la pestaña Ingreso.

export function puedeEditarOrdenServicio(usuario: Usuario, proceso: Proceso): boolean {
  return usuario.tipo === 'taller' && (puede(usuario, 'autorizar_diagnostico') || puede(usuario, 'ingreso_crear')) && !['entregado', 'anulado'].includes(proceso.estado)
}

export function CampoTexto({ etiqueta, valor, alCambiar, tipo = 'text', obligatorio, ayuda }: { etiqueta: string; valor: string; alCambiar: (valor: string) => void; tipo?: string; obligatorio?: boolean; ayuda?: string }) {
  return (
    <TextField value={valor} onChange={alCambiar} type={tipo} className="campo-form flex flex-col gap-1.5">
      <Label className="campo-rotulo font-medium">
        {etiqueta}
        {obligatorio && <span aria-hidden="true"> *</span>}
      </Label>
      <Input className={`${CAMPO} campo-control`} />
      {ayuda && <span className="campo-mensaje text-sm text-texto-sec">{ayuda}</span>}
    </TextField>
  )
}

// REC-08 y PAT-11: estado y guardado de la orden de servicio, compartidos por la ventana y por el panel del expediente.
export function useOrdenServicio(datos: Datos, usuario: Usuario, proceso: Proceso, alGuardar?: () => void) {
  const ejecutar = useAlmacen((estado) => estado.ejecutar)
  const entidad = datos.entidades.find((e) => e.id === proceso.entidadId)!
  const coordinacion = puede(usuario, 'autorizar_diagnostico')
  const nombreNumero = entidad.nombres.numeroOrdenServicio ?? 'Número de la orden de servicio'
  const nombreFecha = entidad.nombres.fechaOrdenServicio ?? 'Fecha de la orden de servicio'
  const propios = entidad.datosPropios.filter((d) => d.activo)
  const [orden, setOrden] = useState(proceso.ordenServicio)
  const [nuevos, setNuevos] = useState<Archivo[]>([])
  const cambiado = JSON.stringify(orden) !== JSON.stringify(proceso.ordenServicio)
  const faltantes = propios.filter((d) => d.obligatorio && !orden.datosPropios[d.id]).map((d) => d.nombre)
  const documentos = proceso.ingreso.ordenServicio

  const guardar = () => {
    if (nuevos.length > 0) ejecutar((d, ctx) => adjuntarOrdenServicio(d, ctx, proceso.id, nuevos))
    if (cambiado) {
      const nombres: Record<string, string> = { numero: nombreNumero, fecha: nombreFecha }
      propios.forEach((d) => (nombres[d.id] = d.nombre))
      ejecutar((d, ctx) => guardarOrdenServicio(d, ctx, proceso.id, orden, nombres))
    }
    mostrarAviso('exito', nuevos.length > 0 && !cambiado ? 'Orden de servicio adjuntada' : 'Orden de servicio guardada')
    setNuevos([])
    alGuardar?.()
  }

  return { entidad, coordinacion, nombreNumero, nombreFecha, propios, orden, setOrden, nuevos, setNuevos, cambiado, faltantes, documentos, guardar }
}

// REC-08 y PAT-11: ventana de la orden de servicio. Documento adjunto, marca de la coordinación, número y fecha con el nombre de la
// entidad y sus datos propios. La abren la cinta de la ruta, el encabezado, el panel de consulta de la orden de trabajo y la vista Ingreso.
export function VentanaOrdenServicio({ datos, usuario, proceso, alCerrar }: { datos: Datos; usuario: Usuario; proceso: Proceso; alCerrar: () => void }) {
  const { entidad, coordinacion, nombreNumero, nombreFecha, propios, orden, setOrden, nuevos, setNuevos, cambiado, faltantes, documentos, guardar } = useOrdenServicio(datos, usuario, proceso, alCerrar)
  const adjunta = documentos.length + nuevos.length > 0

  return (
    <Ventana
      abierta
      alCerrar={alCerrar}
      titulo="Orden de servicio de la entidad"
      ancho="pequena"
      acciones={
        <>
          <Boton variante="secundario" onPress={alCerrar}>
            Cancelar
          </Boton>
          <Boton isDisabled={!cambiado && nuevos.length === 0} onPress={guardar}>
            Guardar
          </Boton>
        </>
      }
    >
      <div className="flex flex-col gap-3.5">
        <div className="flex items-start justify-between gap-3">
          <div className="flex flex-wrap gap-x-6 gap-y-1">
            {documentos.map((archivo) => (
              <EnlaceArchivo key={archivo.id} archivo={archivo} />
            ))}
          </div>
          {adjunta ? (
            <span className="ml-auto inline-flex items-center gap-1 font-medium whitespace-nowrap text-exito">
              <Check size={16} aria-hidden="true" />
              Adjunta
            </span>
          ) : (
            <span className="ml-auto inline-flex items-center gap-1 font-medium whitespace-nowrap text-alerta-texto">
              <TriangleAlert size={16} aria-hidden="true" />
              Sin adjuntar
            </span>
          )}
        </div>
        <ZonaAdjuntar etiqueta={`Adjunte la orden de servicio de ${entidad.nombreCorto}`} clase="soporte" archivos={nuevos} alCambiar={setNuevos} usuarioId={usuario.id} />
        {coordinacion && (
          <>
            <CampoTexto etiqueta={nombreNumero} valor={orden.numero ?? ''} alCambiar={(numero) => setOrden({ ...orden, numero })} />
            <CampoTexto etiqueta={nombreFecha} tipo="date" valor={orden.fecha?.slice(0, 10) ?? ''} alCambiar={(valor) => setOrden({ ...orden, fecha: valor ? new Date(`${valor}T12:00:00`).toISOString() : undefined })} />
            {propios.map((dato) => (
              <CampoTexto
                key={dato.id}
                etiqueta={dato.nombre}
                obligatorio={dato.obligatorio}
                ayuda={dato.ayuda}
                tipo={dato.tipo === 'numero' ? 'number' : dato.tipo === 'fecha' ? 'date' : 'text'}
                valor={orden.datosPropios[dato.id] ?? ''}
                alCambiar={(valor) => setOrden({ ...orden, datosPropios: { ...orden.datosPropios, [dato.id]: valor } })}
              />
            ))}
            {faltantes.length > 0 && <PanelAvisos avisos={[`Falta: ${faltantes.join(', ')}`]} />}
          </>
        )}
      </div>
    </Ventana>
  )
}

// Solo lectura, para quien no puede editarla (jefe de taller, gerencia, o proceso ya cerrado).
export function OrdenServicioConsulta({ datos, proceso }: { datos: Datos; proceso: Proceso }): ReactNode {
  const entidad = datos.entidades.find((e) => e.id === proceso.entidadId)!
  const nombreNumero = entidad.nombres.numeroOrdenServicio ?? 'Número de la orden de servicio'
  const nombreFecha = entidad.nombres.fechaOrdenServicio ?? 'Fecha de la orden de servicio'
  const documentos = proceso.ingreso.ordenServicio
  return (
    <section className="flex flex-col gap-3">
      <h2 className="text-lg font-semibold">Orden de servicio de la entidad</h2>
      <div className="flex flex-wrap gap-x-6 gap-y-1">
        {documentos.length > 0 ? documentos.map((archivo) => <EnlaceArchivo key={archivo.id} archivo={archivo} />) : <span className="text-texto-sec">Sin orden de servicio adjunta</span>}
      </div>
      <dl className="rejilla-datos">
        {[
          [nombreNumero, proceso.ordenServicio.numero ?? 'Sin registrar'] as [string, ReactNode],
          [nombreFecha, proceso.ordenServicio.fecha ? fecha(proceso.ordenServicio.fecha) : 'Sin registrar'],
          ...entidad.datosPropios.filter((d) => d.activo).map((d) => [d.nombre, proceso.ordenServicio.datosPropios[d.id] || 'Sin registrar'] as [string, ReactNode]),
        ].map(([etiqueta, valor]) => (
          <div key={String(etiqueta)} className="flex flex-col gap-0.5">
            <dt className="text-sm text-texto-sec">{etiqueta}</dt>
            <dd className="font-medium">{valor}</dd>
          </div>
        ))}
      </dl>
    </section>
  )
}
