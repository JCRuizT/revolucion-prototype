import { useEffect, useMemo, useState } from 'react'
import { Navigate, useNavigate, useParams } from 'react-router'
import { Atras } from '../../componentes/Atras'
import { mostrarAviso } from '../../componentes/Avisos'
import { Boton } from '../../componentes/Boton'
import { Seleccion } from '../../componentes/Seleccion'
import { CampoNumero } from './CampoNumero'
import { useAlmacen, useUsuarioActual } from '../../datos/almacen'
import { CONDICIONES_PAGO, generarBorradores, lineasPorGenerar } from '../../datos/compras'
import type { CondicionPago } from '../../datos/tipos'
import { puede } from '../../datos/permisos'
import { moneda } from '../../utiles/formato'
import { CAMPO } from '../../componentes/estilos'

// COM-03: con la solicitud cotizada, un panel por proveedor y un botón que crea un borrador por proveedor.
export function GenerarOrdenes() {
  const { id } = useParams()
  const datos = useAlmacen((estado) => estado.datos)
  const ejecutar = useAlmacen((estado) => estado.ejecutar)
  const usuario = useUsuarioActual()
  const navegar = useNavigate()
  const solicitud = datos.solicitudes.find((s) => s.id === id)
  const lineas = useMemo(() => (solicitud ? lineasPorGenerar(datos, solicitud) : []), [datos, solicitud])
  const [tipos, setTipos] = useState<Record<string, 'R' | 'S'>>({})
  const [condiciones, setCondiciones] = useState<Record<string, CondicionPago>>({})
  const [dias, setDias] = useState<Record<string, number | undefined>>({})
  const [observaciones, setObservaciones] = useState<Record<string, string>>({})
  const [creada, setCreada] = useState(false)
  useEffect(() => {
    document.title = 'Generar órdenes de compra'
  }, [])
  if (!usuario) return null
  if (!solicitud || !puede(usuario, 'oc_gestionar') || (lineas.length === 0 && !creada)) return <Navigate to={solicitud ? `/solicitudes-de-compra/${solicitud.id}` : '/solicitudes-de-compra'} replace />
  const proceso = datos.procesos.find((p) => p.id === solicitud.procesoId)!
  const v = proceso.ingreso.vehiculo
  const entidad = datos.entidades.find((e) => e.id === proceso.entidadId)?.nombreCorto ?? ''
  const proveedores = [...new Set(lineas.map((l) => l.proveedorId))]
    .map((idProveedor) => datos.proveedores.find((p) => p.id === idProveedor)!)
    .sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'))
  const tipoDe = (lineaId: string, repuesto: boolean) => tipos[lineaId] ?? (repuesto ? 'R' : 'S')
  const condicionDe = (p: { id: string; condicionPago?: CondicionPago }) => condiciones[p.id] ?? p.condicionPago ?? CONDICIONES_PAGO[1]
  const diasDe = (p: { id: string; diasCredito?: number }) => (p.id in dias ? dias[p.id] : p.diasCredito)
  const faltanDias = proveedores.some((p) => condicionDe(p) === 'Crédito' && !diasDe(p))
  const crear = () => {
    let ids: string[] = []
    setCreada(true)
    ejecutar((d, ctx) => {
      const r = generarBorradores(
        d,
        ctx,
        proceso.id,
        lineas.map((l) => ({ lineaId: l.linea.id, proveedorId: l.proveedorId, valor: l.valor, tipo: tipoDe(l.linea.id, l.linea.tipo === 'repuesto'), cantidad: l.linea.cantidad, observaciones: observaciones[l.linea.id] ?? l.observaciones })),
        Object.fromEntries(proveedores.map((p) => [p.id, { condicionPago: condicionDe(p), diasCredito: condicionDe(p) === 'Crédito' ? diasDe(p) : undefined }])),
        solicitud.id,
      )
      ids = r.ids
      return r.datos
    })
    mostrarAviso('exito', ids.length === 1 ? 'Orden de compra creada en borrador' : `${ids.length} órdenes de compra creadas en borrador`)
    navegar(ids.length === 1 ? `/ordenes-de-compra/${ids[0]}` : '/ordenes-de-compra')
  }

  return (
    <div className="mx-auto flex w-full max-w-[80rem] flex-col gap-4">
      <Atras to={`/solicitudes-de-compra/${solicitud.id}`} texto="Cotizaciones" />
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <h1 className="titulo-pagina">{proceso.ot ? `OT ${proceso.ot.numero}` : 'Generar órdenes de compra'}</h1>
        <span className="font-semibold">{v.placa}</span>
        <span className="text-texto-sec">{`${v.marca} ${v.linea}`.trim() + `, ${entidad}`}</span>
        <Boton className="sm:ml-auto" isDisabled={faltanDias} onPress={crear}>
          {proveedores.length === 1 ? 'Crear 1 orden de compra' : `Crear ${proveedores.length} órdenes de compra`}
        </Boton>
      </div>

      {proveedores.map((p) => {
        const propias = lineas.filter((l) => l.proveedorId === p.id)
        const total = propias.reduce((s, l) => s + l.linea.cantidad * l.valor, 0)
        return (
          <section key={p.id} className="overflow-hidden rounded-xl border border-linea">
            <div className="flex flex-wrap items-center gap-x-5 gap-y-2 bg-superficie-suave px-4 py-3">
              <h2 className="text-lg font-semibold">{p.nombre}</h2>
              <Seleccion etiqueta={`Condición de pago de ${p.nombre}`} etiquetaVisible={false} opciones={CONDICIONES_PAGO.map((c) => ({ id: c, nombre: c }))} valor={condicionDe(p)} alCambiar={(c) => setCondiciones((x) => ({ ...x, [p.id]: c as CondicionPago }))} className="w-52" />
              {condicionDe(p) === 'Crédito' && (
                <div className="flex items-center gap-2">
                  <span className="whitespace-nowrap text-texto-sec">Días de crédito</span>
                  <CampoNumero etiqueta={`Días de crédito de ${p.nombre}`} maximo={3} valor={diasDe(p)} alCambiar={(v) => setDias((x) => ({ ...x, [p.id]: v }))} className="w-20" />
                </div>
              )}
              <span className="font-semibold sm:ml-auto">{moneda(total)}</span>
            </div>
            <div className="@container overflow-x-auto">
              <table className="tabla-en-fichas-media w-full min-w-[800px] table-fixed text-left">
                <colgroup>
                  <col className="w-38" />
                  <col className="w-42" />
                  <col />
                  <col className="w-14" />
                  <col className="w-26" />
                  <col className="w-26" />
                  <col className="w-30" />
                </colgroup>
                <thead>
                  <tr>
                    <th className="px-4 py-2">Tipo</th>
                    <th className="px-3 py-2">Descripción</th>
                    <th className="px-3 py-2">Observaciones del repuesto</th>
                    <th className="px-3 py-2 text-right">Cant.</th>
                    <th className="px-3 py-2 text-right">Valor unitario</th>
                    <th className="px-3 py-2 text-right">Total</th>
                    <th className="px-4 py-2">Destino</th>
                  </tr>
                </thead>
                <tbody>
                  {propias.map((l) => (
                    <tr key={l.linea.id} className="border-t border-linea align-middle">
                      <td data-rotulo="Tipo" className="px-4 py-1.5">
                        <Seleccion
                          etiqueta={`Tipo de ${l.linea.descripcion}`}
                          etiquetaVisible={false}
                          opciones={[{ id: 'R', nombre: 'Repuesto' }, { id: 'S', nombre: 'Servicio externo' }]}
                          valor={tipoDe(l.linea.id, l.linea.tipo === 'repuesto')}
                          alCambiar={(t) => setTipos((x) => ({ ...x, [l.linea.id]: t as 'R' | 'S' }))}
                        />
                      </td>
                      <td className="px-3 py-2.5 font-medium @max-[56rem]:order-first @max-[56rem]:col-span-full">{l.linea.descripcion}</td>
                      <td data-rotulo="Observaciones del repuesto" className="px-3 py-1.5 @max-[56rem]:col-span-full">
                        <input
                          aria-label={`Observaciones de ${l.linea.descripcion}`}
                          value={observaciones[l.linea.id] ?? l.observaciones ?? ''}
                          onChange={(e) => setObservaciones((x) => ({ ...x, [l.linea.id]: e.target.value }))}
                          maxLength={250}
                          className={CAMPO}
                        />
                      </td>
                      <td data-rotulo="Cant." className="px-3 py-2.5 text-right">{l.linea.cantidad}</td>
                      <td data-rotulo="Valor unitario" className="px-3 py-2.5 text-right">{moneda(l.valor)}</td>
                      <td data-rotulo="Total" className="px-3 py-2.5 text-right">{moneda(l.linea.cantidad * l.valor)}</td>
                      <td data-rotulo="Destino" className="px-4 py-2.5">Orden de trabajo</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        )
      })}
    </div>
  )
}
