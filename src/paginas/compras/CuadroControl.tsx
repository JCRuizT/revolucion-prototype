import { useEffect, useState } from 'react'
import { Navigate, useParams } from 'react-router'
import { Atras } from '../../componentes/Atras'
import { Boton } from '../../componentes/Boton'
import { VentanaMotivo } from '../../componentes/VentanaMotivo'
import { useAlmacen, useUsuarioActual } from '../../datos/almacen'
import { cotizacionEditable, cuadroDe, devolverACotizar, etapaSolicitud, numeroSolicitud, TEXTO_ESTADO_SOLICITUD, type Cuadro } from '../../datos/compras'
import { puede } from '../../datos/permisos'
import { fecha, kilometraje, moneda } from '../../utiles/formato'

const porcentaje = (valor: number | null) => (valor === null ? '' : `${valor.toLocaleString('es-CO', { minimumFractionDigits: 1, maximumFractionDigits: 1 })} %`)

function EtiquetaServicio() {
  return <span className="ml-2 text-sm font-semibold text-texto-sec">Servicio</span>
}

function Dato({ etiqueta, children }: { etiqueta: string; children: React.ReactNode }) {
  return (
    <div className="flex min-w-0 flex-col gap-0.5">
      <span className="text-sm text-texto-sec">{etiqueta}</span>
      <span className="font-semibold break-words">{children}</span>
    </div>
  )
}

function Cifra({ etiqueta, valor }: { etiqueta: string; valor: string }) {
  return (
    <div className="flex min-w-0 flex-col gap-0.5">
      <span className="text-sm whitespace-nowrap text-texto-sec">{etiqueta}</span>
      <span className="text-base font-semibold whitespace-nowrap">{valor}</span>
    </div>
  )
}

// Mitad derecha de la banda: las cifras del cuadro, sin IVA, sin color ni aviso. El margen esperado del contrato es solo referencia.
// En Cotizaciones lleva el título del margen en vivo con las ofertas elegidas.
export function CifrasDelCuadro({ cuadro, titulo }: { cuadro: Cuadro; titulo?: string }) {
  return (
    <div className="flex min-w-0 flex-1 flex-col gap-3 px-5 py-4">
      <span className="text-texto-sec">{titulo ?? 'Sin IVA'}</span>
      <div className="grid grid-cols-2 gap-x-6 gap-y-3 sm:grid-cols-[repeat(5,auto)] sm:justify-between">
        <Cifra etiqueta="Margen" valor={porcentaje(cuadro.margen)} />
        <Cifra etiqueta="Se cobra" valor={moneda(cuadro.seCobra)} />
        <Cifra etiqueta="Cuesta" valor={moneda(cuadro.cuesta)} />
        <Cifra etiqueta="Ganancia" valor={moneda(cuadro.ganancia)} />
        <Cifra etiqueta="Esperado del contrato" valor={`${cuadro.esperado} %`} />
      </div>
    </div>
  )
}

// COM-07: cuadro de control de la orden de trabajo, solo de consulta. El sistema lo calcula con las ofertas elegidas.
export function CuadroControl() {
  const { id } = useParams()
  const datos = useAlmacen((estado) => estado.datos)
  const ejecutar = useAlmacen((estado) => estado.ejecutar)
  const usuario = useUsuarioActual()
  const [devolviendo, setDevolviendo] = useState(false)
  const solicitud = datos.solicitudes.find((s) => s.id === id)
  useEffect(() => {
    if (solicitud) document.title = `Cuadro de control ${numeroSolicitud(solicitud.numero)}`
  }, [solicitud])
  if (!usuario) return null
  if (!solicitud || !(puede(usuario, 'compras_solicitud') || puede(usuario, 'compras_cotizar'))) return <Navigate to="/solicitudes-de-compra" replace />
  const proceso = datos.procesos.find((p) => p.id === solicitud.procesoId)!
  const cuadro = cuadroDe(datos, solicitud)
  const entidad = datos.entidades.find((e) => e.id === proceso.entidadId)?.nombreCorto ?? ''
  const contrato = datos.contratos.find((c) => c.id === proceso.ot?.contratoId)
  const subcentro = datos.dependencias.find((d) => d.id === proceso.ot?.dependenciaId)
  const v = proceso.ingreso.vehiculo
  const volver = puede(usuario, 'compras_cotizar') ? `/solicitudes-de-compra/${solicitud.id}` : `/procesos/${proceso.id}?pestana=compras`
  const proveedor = (idProveedor?: string) => datos.proveedores.find((p) => p.id === idProveedor)?.nombre ?? ''

  return (
    <div className="mx-auto flex w-full max-w-[80rem] flex-col gap-4">
      <Atras to={volver} texto={puede(usuario, 'compras_cotizar') ? 'Cotizaciones' : 'Compras'} />
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
        <h1 className="titulo-pagina ">Cuadro de control</h1>
        <span className="text-texto-sec">{[proceso.ot ? `OT ${proceso.ot.numero}` : 'Sin orden de trabajo', solicitud.estado === 'cotizada' ? etapaSolicitud(datos, solicitud) : TEXTO_ESTADO_SOLICITUD[solicitud.estado]].filter(Boolean).join('. ')}</span>
        {puede(usuario, 'compras_solicitud') && (
          <Boton variante="secundario" className="sm:ml-auto" isDisabled={solicitud.estado !== 'cotizada' || !cotizacionEditable(datos, solicitud)} ocultarSiInactivo onPress={() => setDevolviendo(true)}>
            Devolver a cotizar
          </Boton>
        )}
      </div>

      {/* Banda: a la izquierda los datos de la orden de trabajo y a la derecha las cifras del cuadro. */}
      <div className="grid overflow-hidden rounded-xl border border-linea bg-superficie md:grid-cols-2">
        <div className="flex min-w-0 flex-col gap-4 px-5 py-4">
          <div className="grid grid-cols-2 gap-x-4 gap-y-3 sm:grid-cols-3">
            <Dato etiqueta="Placa">{v.placa}</Dato>
            <Dato etiqueta="Vehículo">{`${v.marca} ${v.linea}`.trim()}</Dato>
            <Dato etiqueta="Entidad">{entidad}</Dato>
            <Dato etiqueta="Contrato">{contrato?.numero ?? ''}</Dato>
            <Dato etiqueta="Subcentro">{subcentro?.nombre ?? ''}</Dato>
            <Dato etiqueta="Solicitud">{numeroSolicitud(solicitud.numero)}</Dato>
            <Dato etiqueta="Kilometraje">{proceso.ingreso.kilometraje !== undefined ? kilometraje(proceso.ingreso.kilometraje) : ''}</Dato>
            <Dato etiqueta="Fecha de ingreso">{fecha(proceso.fechaIngreso)}</Dato>
          </div>
        </div>
        <div className="flex border-t border-linea md:border-t-0 md:border-l">
          <CifrasDelCuadro cuadro={cuadro} />
        </div>
      </div>

      {/* Computador: tabla del cuadro con su fila de totales. */}
      <div className="hidden overflow-x-auto rounded-xl border border-linea xl:block">
        <table className="w-full min-w-[920px] text-left">
          <thead>
            <tr>
              <th className="px-3 py-2">#</th>
              <th className="px-3 py-2">Trabajo o repuesto</th>
              <th className="px-3 py-2 text-right">Cant.</th>
              <th className="px-3 py-2 text-right">Valor unitario</th>
              <th className="px-3 py-2 text-right">Subtotal</th>
              <th className="px-3 py-2">Proveedor</th>
              <th className="px-3 py-2 text-right">Costo unitario</th>
              <th className="px-3 py-2 text-right">Costo total</th>
              <th className="px-3 py-2 text-right">Ganancia</th>
            </tr>
          </thead>
          <tbody>
            {cuadro.filas.map((f, i) => (
              <tr key={f.lineaId} className="border-t border-linea">
                <td className="px-3 py-2.5 text-texto-sec">{i + 1}</td>
                <td className="px-3 py-2.5 font-medium">
                  {f.descripcion}
                  {f.tipo === 'mano_obra' && <EtiquetaServicio />}
                </td>
                <td className="px-3 py-2.5 text-right">{f.cantidad}</td>
                <td className="px-3 py-2.5 text-right whitespace-nowrap">{moneda(f.valorUnitario)}</td>
                <td className="px-3 py-2.5 text-right whitespace-nowrap">{moneda(f.seCobra)}</td>
                <td className="px-3 py-2.5">{f.propio ? <span className="text-texto-sec">Trabajo propio</span> : proveedor(f.proveedorId)}</td>
                <td className="px-3 py-2.5 text-right whitespace-nowrap">{f.costoUnitario !== undefined ? moneda(f.costoUnitario) : ''}</td>
                <td className="px-3 py-2.5 text-right whitespace-nowrap">{f.cuesta !== undefined ? moneda(f.cuesta) : ''}</td>
                <td className="px-3 py-2.5 text-right whitespace-nowrap">{f.ganancia !== undefined ? moneda(f.ganancia) : ''}</td>
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr className="border-t border-linea bg-superficie-suave font-semibold">
              <td className="px-3 py-2.5" />
              <td className="px-3 py-2.5">Total</td>
              <td className="px-3 py-2.5" />
              <td className="px-3 py-2.5" />
              <td className="px-3 py-2.5 text-right whitespace-nowrap">{moneda(cuadro.seCobra)}</td>
              <td className="px-3 py-2.5" />
              <td className="px-3 py-2.5" />
              <td className="px-3 py-2.5 text-right whitespace-nowrap">{moneda(cuadro.cuesta)}</td>
              <td className="px-3 py-2.5 text-right whitespace-nowrap">{moneda(cuadro.ganancia)}</td>
            </tr>
          </tfoot>
        </table>
      </div>

      {/* Celular y tableta: una tarjeta por trabajo o repuesto. Las cifras totales están en la banda. */}
      <div className="grid items-start gap-2 md:grid-cols-2 xl:hidden">
        {cuadro.filas.map((f, i) => (
          <div key={f.lineaId} className="rounded-xl border border-linea px-3.5 py-3">
            <p className="mb-1 font-medium">
              {`${i + 1}. ${f.descripcion}`}
              {f.tipo === 'mano_obra' && <EtiquetaServicio />}
            </p>
            <dl className="grid grid-cols-[1fr_auto] gap-x-4 gap-y-1 text-sm">
              <dt className="text-texto-sec">Cantidad</dt>
              <dd className="text-right">{f.cantidad}</dd>
              <dt className="text-texto-sec">Valor unitario</dt>
              <dd className="text-right">{moneda(f.valorUnitario)}</dd>
              <dt className="text-texto-sec">Subtotal</dt>
              <dd className="text-right">{moneda(f.seCobra)}</dd>
              <dt className="text-texto-sec">Proveedor</dt>
              <dd className="text-right">{f.propio ? 'Trabajo propio' : proveedor(f.proveedorId)}</dd>
              {f.cuesta !== undefined && (
                <>
                  <dt className="text-texto-sec">Costo unitario</dt>
                  <dd className="text-right">{moneda(f.costoUnitario ?? 0)}</dd>
                  <dt className="text-texto-sec">Costo total</dt>
                  <dd className="text-right">{moneda(f.cuesta)}</dd>
                  <dt className="text-texto-sec">Ganancia</dt>
                  <dd className="text-right">{moneda(f.ganancia ?? 0)}</dd>
                </>
              )}
            </dl>
          </div>
        ))}
      </div>

      <VentanaMotivo
        abierta={devolviendo}
        alCerrar={() => setDevolviendo(false)}
        titulo="Devolver a cotizar"
        etiquetaMotivo="Motivo"
        aviso="La solicitud vuelve a En cotización"
        usuarioId={usuario.id}
        textoConfirmar="Devolver"
        alConfirmar={({ motivo }) => {
          ejecutar((d, ctx) => devolverACotizar(d, ctx, solicitud.id, motivo))
          setDevolviendo(false)
        }}
      />
    </div>
  )
}
