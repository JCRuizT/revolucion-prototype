import { useState } from 'react'
import { ZonaAdjuntar } from '../../componentes/Archivos'
import { AreaTexto } from '../../componentes/AreaTexto'
import { mostrarAviso } from '../../componentes/Avisos'
import { Boton } from '../../componentes/Boton'
import { Casilla } from '../../componentes/Casilla'
import { Segmentado } from '../../componentes/Segmentado'
import { Seleccion } from '../../componentes/Seleccion'
import { Ventana } from '../../componentes/Ventana'
import { VentanaMotivo } from '../../componentes/VentanaMotivo'
import { useAlmacen, useUsuarioActual } from '../../datos/almacen'
import {
  anularOrden,
  cambiarFechaEntrega,
  corregirLlegada,
  etiquetaOrden,
  ordenAnulable,
  registrarEnvioOtroMedio,
  registrarLlegada,
  registrarNovedad,
  registrarPago,
  saldoDe,
  TEXTO_NOVEDAD,
  quitarPago,
  type LlegadaLinea,
} from '../../datos/compras'
import type { Archivo, Datos, LineaOrdenCompra, MotivoNovedad, OrdenCompra } from '../../datos/tipos'
import { descargarAvisoAnulacion } from '../../documentos/formatos'
import { fechaHora, moneda, nombreCompleto } from '../../utiles/formato'
import { esJefeDeTaller } from '../expediente/ruta/modelo'
import { CampoNumero } from './CampoNumero'
import { CAMPO } from '../../componentes/estilos'

const CLASE_FECHA = CAMPO

const aInput = (iso?: string) => (iso ? iso.slice(0, 10) : '')
export const deInput = (dia: string) => `${dia}T12:00:00.000Z`
const hoy = () => new Date().toISOString().slice(0, 10)

const nombreUsuario = (datos: Datos, id: string) => {
  const u = datos.usuarios.find((x) => x.id === id)
  return u ? nombreCompleto(u) : ''
}

// COM-10 punto 3: la novedad de una línea lleva el motivo y una nota opcional.
function VentanaNovedad({ linea, alGuardar, alCerrar }: { linea: LineaOrdenCompra; alGuardar: (motivo: MotivoNovedad, nota: string) => void; alCerrar: () => void }) {
  const [motivo, setMotivo] = useState<MotivoNovedad | null>(null)
  const [nota, setNota] = useState('')
  return (
    <Ventana
      abierta
      alCerrar={alCerrar}
      titulo="Registrar novedad"
      acciones={
        <>
          <Boton variante="secundario" onPress={alCerrar}>
            Cancelar
          </Boton>
          <Boton isDisabled={!motivo} onPress={() => motivo && alGuardar(motivo, nota)}>
            Guardar
          </Boton>
        </>
      }
    >
      <div className="flex flex-col gap-4">
        <p className="font-medium">{linea.descripcion}</p>
        <Seleccion etiqueta="Motivo" obligatorio opciones={(Object.keys(TEXTO_NOVEDAD) as MotivoNovedad[]).map((m) => ({ id: m, nombre: TEXTO_NOVEDAD[m] }))} valor={motivo} alCambiar={(m) => setMotivo(m as MotivoNovedad)} />
        <AreaTexto etiqueta="Nota" opcional valor={nota} alCambiar={setNota} maximo={250} />
      </div>
    </Ventana>
  )
}

// COM-10: "Llegada del pedido" con "Llegó todo", la persona que recibe, el soporte de los servicios y la novedad por línea.
// Con la orden "Recibida", "Corregir llegada" pide un motivo.
export function VentanaLlegada({ orden, correccion, alCerrar }: { orden: OrdenCompra; correccion: boolean; alCerrar: () => void }) {
  const ejecutar = useAlmacen((estado) => estado.ejecutar)
  const datos = useAlmacen((estado) => estado.datos)
  const usuario = useUsuarioActual()!
  const proveedor = datos.proveedores.find((p) => p.id === orden.proveedorId)?.nombre ?? ''
  const recibidores = datos.usuarios.filter((u) => u.activo && esJefeDeTaller(u))
  const pendientes = correccion ? orden.lineas : orden.lineas.filter((l) => l.recibida < l.cantidad)
  const [recibe, setRecibe] = useState<string | null>(null)
  const [todo, setTodo] = useState(!correccion)
  const [cantidades, setCantidades] = useState<Record<string, number | undefined>>(() => Object.fromEntries(pendientes.map((l) => [l.id, correccion ? l.recibida : l.cantidad - l.recibida])))
  const [hechos, setHechos] = useState<Record<string, boolean>>({})
  const [soportes, setSoportes] = useState<Record<string, Archivo[]>>({})
  const [motivo, setMotivo] = useState('')
  const [novedad, setNovedad] = useState<LineaOrdenCompra | null>(null)

  const servicios = pendientes.filter((l) => l.tipo === 'S')
  const cantidadDe = (l: LineaOrdenCompra) => (todo ? l.cantidad - l.recibida : (cantidades[l.id] ?? 0))
  const servicioListo = (l: LineaOrdenCompra) => l.servicioHecho || ((todo || hechos[l.id]) && ((soportes[l.id]?.length ?? 0) > 0 || (l.soporteServicio?.length ?? 0) > 0))
  const serviciosCompletos = servicios.every((s) => (!todo && !hechos[s.id] && !s.servicioHecho ? true : servicioListo(s)))
  const algo = correccion || pendientes.some((l) => (l.tipo === 'S' ? hechos[l.id] || todo : cantidadDe(l) > 0))
  const completo = (correccion ? motivo.trim().length > 0 : Boolean(recibe)) && serviciosCompletos && algo

  const guardar = () => {
    if (correccion) {
      ejecutar((d, ctx) => corregirLlegada(d, ctx, orden.id, pendientes.filter((l) => l.tipo === 'R').map((l) => ({ id: l.id, recibida: cantidades[l.id] ?? 0 })), motivo))
      mostrarAviso('exito', 'Llegada corregida')
    } else {
      const llegada: LlegadaLinea[] = pendientes.flatMap((l) =>
        l.tipo === 'S'
          ? todo || hechos[l.id]
            ? [{ id: l.id, cantidad: l.cantidad, servicioHecho: true, soporteServicio: soportes[l.id] }]
            : []
          : cantidadDe(l) > 0
            ? [{ id: l.id, cantidad: cantidadDe(l) }]
            : [],
      )
      ejecutar((d, ctx) => registrarLlegada(d, ctx, orden.id, recibe!, llegada))
      mostrarAviso('exito', 'Llegada registrada')
    }
    alCerrar()
  }

  return (
    <Ventana
      abierta
      alCerrar={alCerrar}
      titulo={correccion ? 'Corregir llegada' : 'Llegada del pedido'}
      ancho="grande"
      acciones={
        <>
          <Boton variante="secundario" onPress={alCerrar}>
            Cancelar
          </Boton>
          <Boton isDisabled={!completo} onPress={guardar}>
            {correccion ? 'Guardar corrección' : 'Guardar llegada'}
          </Boton>
        </>
      }
    >
      <div className="flex flex-col gap-4">
        <p className="text-sm text-texto-sec">{`${etiquetaOrden(orden)}, ${proveedor}`}</p>
        {!correccion && <Seleccion etiqueta="Recibe" obligatorio opciones={recibidores.map((u) => ({ id: u.id, nombre: nombreCompleto(u) }))} valor={recibe} alCambiar={setRecibe} marcador="Elegir quién recibe" />}
        {!correccion && (
          <Casilla marcada={todo} alCambiar={setTodo}>
            Llegó todo
          </Casilla>
        )}
        {(!todo || correccion) && (
          <div className="@container overflow-x-auto">
            <table className="tabla-en-fichas w-full min-w-[520px] text-left @max-[40rem]:[&_tr]:px-0">
              <thead>
                <tr>
                  <th className="py-2 pr-3">Descripción</th>
                  <th className="px-2 py-2 text-right">Pedida</th>
                  <th className="px-2 py-2">{correccion ? 'Recibida' : 'Llega ahora'}</th>
                  <th className="py-2 pl-2" />
                </tr>
              </thead>
              <tbody>
                {pendientes.map((l) => (
                  <tr key={l.id} className="border-t border-linea">
                    <td className="py-2.5 pr-3 font-medium">{l.descripcion}</td>
                    <td data-rotulo="Pedida" className="px-2 py-2.5 text-right">{l.cantidad}</td>
                    <td data-rotulo={correccion ? 'Recibida' : 'Llega ahora'} className="px-2 py-1.5">
                      {l.tipo === 'R' ? (
                        <CampoNumero etiqueta={`Cantidad recibida de ${l.descripcion}`} maximo={4} valor={cantidades[l.id]} alCambiar={(n) => setCantidades((c) => ({ ...c, [l.id]: n === undefined ? undefined : Math.min(n, l.cantidad) }))} />
                      ) : correccion ? (
                        <span className="text-texto-sec">Servicio</span>
                      ) : (
                        <Casilla marcada={Boolean(hechos[l.id])} alCambiar={(m) => setHechos((h) => ({ ...h, [l.id]: m }))}>
                          Servicio hecho
                        </Casilla>
                      )}
                    </td>
                    <td className="py-1.5 pl-2 text-right">
                      {!correccion && (
                        <Boton variante="texto" onPress={() => setNovedad(l)}>
                          Novedad
                        </Boton>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        {!correccion &&
          servicios
            .filter((l) => todo || hechos[l.id])
            .map((l) => <ZonaAdjuntar key={l.id} etiqueta={`Soporte de ${l.descripcion}`} clase="soporte" obligatorio archivos={soportes[l.id] ?? []} alCambiar={(a) => setSoportes((s) => ({ ...s, [l.id]: a }))} usuarioId={usuario.id} />)}
        {correccion && <AreaTexto etiqueta="Motivo" obligatorio valor={motivo} alCambiar={setMotivo} maximo={250} />}
      </div>
      {novedad && (
        <VentanaNovedad
          linea={novedad}
          alCerrar={() => setNovedad(null)}
          alGuardar={(m, nota) => {
            ejecutar((d, ctx) => registrarNovedad(d, ctx, orden.id, novedad.id, m, nota))
            mostrarAviso('exito', 'Novedad registrada')
            setNovedad(null)
          }}
        />
      )}
    </Ventana>
  )
}

// COM-10 punto 7: la fecha de entrega de una línea se cambia desde el paso Llegada.
export function VentanaFechaEntrega({ orden, linea, alCerrar }: { orden: OrdenCompra; linea: LineaOrdenCompra; alCerrar: () => void }) {
  const ejecutar = useAlmacen((estado) => estado.ejecutar)
  const [dia, setDia] = useState(aInput(linea.fechaEntrega))
  return (
    <Ventana
      abierta
      alCerrar={alCerrar}
      titulo="Fecha de entrega"
      acciones={
        <>
          <Boton variante="secundario" onPress={alCerrar}>
            Cancelar
          </Boton>
          <Boton
            isDisabled={!dia}
            onPress={() => {
              ejecutar((d, ctx) => cambiarFechaEntrega(d, ctx, orden.id, linea.id, deInput(dia)))
              alCerrar()
            }}
          >
            Guardar
          </Boton>
        </>
      }
    >
      <div className="flex flex-col gap-3">
        <p className="font-medium">{linea.descripcion}</p>
        <label className="flex flex-col gap-1.5">
          <span className="font-medium">Fecha de entrega</span>
          <input type="date" value={dia} onChange={(e) => setDia(e.target.value)} className={CLASE_FECHA} />
        </label>
      </div>
    </Ventana>
  )
}

// COM-11: un pago con fecha, valor y soporte obligatorio. Puede cubrir otras órdenes aprobadas del mismo proveedor.
export function VentanaPago({ orden, alCerrar }: { orden: OrdenCompra; alCerrar: () => void }) {
  const ejecutar = useAlmacen((estado) => estado.ejecutar)
  const datos = useAlmacen((estado) => estado.datos)
  const usuario = useUsuarioActual()!
  const otras = datos.ordenesCompra.filter((o) => o.id !== orden.id && o.proveedorId === orden.proveedorId && (o.estado === 'aprobada' || o.estado === 'recibida') && saldoDe(o) > 0)
  const [dia, setDia] = useState(hoy())
  const [valor, setValor] = useState<number | undefined>(saldoDe(orden))
  const [soporte, setSoporte] = useState<Archivo[]>([])
  const [aplicar, setAplicar] = useState(false)
  const [marcadas, setMarcadas] = useState<Record<string, number | undefined>>({})
  const aplicadas = aplicar ? otras.filter((o) => o.id in marcadas) : []
  const total = (valor ?? 0) + aplicadas.reduce((s, o) => s + (marcadas[o.id] ?? 0), 0)
  const valido = soporte.length > 0 && Boolean(dia) && (valor ?? 0) > 0 && (valor ?? 0) <= saldoDe(orden) && aplicadas.every((o) => (marcadas[o.id] ?? 0) > 0 && (marcadas[o.id] ?? 0) <= saldoDe(o))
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
          <Boton
            isDisabled={!valido}
            onPress={() => {
              ejecutar((d, ctx) => registrarPago(d, ctx, deInput(dia), soporte, [{ ordenId: orden.id, valor: valor! }, ...aplicadas.map((o) => ({ ordenId: o.id, valor: marcadas[o.id]! }))]))
              mostrarAviso('exito', 'Pago registrado')
              alCerrar()
            }}
          >
            Guardar
          </Boton>
        </>
      }
    >
      <div className="flex flex-col gap-4">
        <p className="text-sm text-texto-sec">{`${etiquetaOrden(orden)}, saldo ${moneda(saldoDe(orden))}`}</p>
        <div className="fila-campos sm:grid-cols-2">
          <label className="campo-form flex flex-col gap-1.5">
            <span className="campo-rotulo font-medium">Fecha del pago</span>
            <input type="date" value={dia} onChange={(e) => setDia(e.target.value)} className={`campo-control ${CLASE_FECHA}`} />
          </label>
          <div className="campo-form flex flex-col gap-1.5">
            <span className="campo-rotulo font-medium">Valor</span>
            <CampoNumero etiqueta="Valor del pago" valor={valor} alCambiar={setValor} className="text-left" />
          </div>
        </div>
        <ZonaAdjuntar etiqueta="Soporte del pago" clase="soporte" obligatorio archivos={soporte} alCambiar={setSoporte} usuarioId={usuario.id} />
        {otras.length > 0 && (
          <div className="flex flex-col gap-2">
            <Casilla marcada={aplicar} alCambiar={setAplicar}>
              Aplicar a otras órdenes de este proveedor
            </Casilla>
            {aplicar &&
              otras.map((o) => (
                <div key={o.id} className="grid grid-cols-[minmax(0,1fr)_8rem] items-center gap-3">
                  <Casilla marcada={o.id in marcadas} alCambiar={(m) => setMarcadas((x) => (m ? { ...x, [o.id]: saldoDe(o) } : Object.fromEntries(Object.entries(x).filter(([k]) => k !== o.id))))}>
                    {`${etiquetaOrden(o)}, saldo ${moneda(saldoDe(o))}`}
                  </Casilla>
                  {o.id in marcadas && <CampoNumero etiqueta={`Valor aplicado a ${etiquetaOrden(o)}`} valor={marcadas[o.id]} alCambiar={(v) => setMarcadas((x) => ({ ...x, [o.id]: v }))} />}
                </div>
              ))}
            {aplicadas.length > 0 && <p className="text-sm font-medium">{`Valor del pago ${moneda(total)}`}</p>}
          </div>
        )}
      </div>
    </Ventana>
  )
}

// COM-09 punto 4: el envío por otro medio se registra con el medio.
export function VentanaEnvioOtroMedio({ orden, alCerrar }: { orden: OrdenCompra; alCerrar: () => void }) {
  const ejecutar = useAlmacen((estado) => estado.ejecutar)
  const [medio, setMedio] = useState<'whatsapp' | 'otro'>('whatsapp')
  return (
    <Ventana
      abierta
      alCerrar={alCerrar}
      titulo="Registrar envío por otro medio"
      acciones={
        <>
          <Boton variante="secundario" onPress={alCerrar}>
            Cancelar
          </Boton>
          <Boton
            onPress={() => {
              ejecutar((d, ctx) => registrarEnvioOtroMedio(d, ctx, orden.id, medio))
              mostrarAviso('exito', 'Envío registrado')
              alCerrar()
            }}
          >
            Guardar
          </Boton>
        </>
      }
    >
      <div className="flex flex-col gap-1.5">
        <p className="font-medium">Medio</p>
        <Segmentado etiqueta="Medio" opciones={[{ id: 'whatsapp', nombre: 'WhatsApp' }, { id: 'otro', nombre: 'Otro medio' }]} valor={medio} alCambiar={setMedio} repartido />
      </div>
    </Ventana>
  )
}

// COM-04 puntos 11 y 12: la anulación pide el motivo y, si la orden ya salió al proveedor, cómo avisarle.
export function VentanaAnular({ orden, alCerrar }: { orden: OrdenCompra; alCerrar: () => void }) {
  const ejecutar = useAlmacen((estado) => estado.ejecutar)
  const datos = useAlmacen((estado) => estado.datos)
  const usuario = useUsuarioActual()!
  const [aviso, setAviso] = useState<'correo' | 'descarga' | 'ninguno'>('correo')
  const enviada = orden.envios.some((e) => e.resultado === 'enviada')
  if (!ordenAnulable(orden)) return null
  return (
    <VentanaMotivo
      abierta
      alCerrar={alCerrar}
      titulo={`Anular la orden de compra ${etiquetaOrden(orden)}`}
      etiquetaMotivo="Motivo"
      usuarioId={usuario.id}
      peligro
      textoConfirmar="Anular"
      contenido={
        enviada && (
          <Segmentado
            etiqueta="Aviso al proveedor"
            opciones={[
              { id: 'correo', nombre: 'Enviar correo de anulación' },
              { id: 'descarga', nombre: 'Descargar el aviso' },
              { id: 'ninguno', nombre: 'No avisar' },
            ]}
            valor={aviso}
            alCambiar={setAviso}
            repartido
          />
        )
      }
      alConfirmar={({ motivo }) => {
        ejecutar((d, ctx) => anularOrden(d, ctx, orden.id, motivo, enviada ? aviso : undefined))
        if (enviada && aviso === 'descarga') void descargarAvisoAnulacion(datos, orden)
        mostrarAviso('exito', 'Orden de compra anulada')
        alCerrar()
      }}
    />
  )
}

// Quitar un pago pide un motivo (COM-11 punto 6).
export function VentanaQuitarPago({ orden, pagoId, alCerrar }: { orden: OrdenCompra; pagoId: string; alCerrar: () => void }) {
  const ejecutar = useAlmacen((estado) => estado.ejecutar)
  const usuario = useUsuarioActual()!
  return (
    <VentanaMotivo
      abierta
      alCerrar={alCerrar}
      titulo="Quitar pago"
      etiquetaMotivo="Motivo"
      usuarioId={usuario.id}
      peligro
      textoConfirmar="Quitar"
      alConfirmar={({ motivo }) => {
        ejecutar((d, ctx) => quitarPago(d, ctx, orden.id, pagoId, motivo))
        mostrarAviso('exito', 'Pago quitado')
        alCerrar()
      }}
    />
  )
}

// COM-04 punto 10: fecha, evento y usuario de cada cambio de la orden.
export function VentanaHistorial({ orden, alCerrar }: { orden: OrdenCompra; alCerrar: () => void }) {
  const datos = useAlmacen((estado) => estado.datos)
  return (
    <Ventana abierta alCerrar={alCerrar} titulo="Historial de la orden de compra" ancho="mediana">
      <ol className="flex flex-col divide-y divide-linea">
        {[...orden.historial].reverse().map((e, i) => (
          <li key={i} className="flex flex-col gap-0.5 py-2 first:pt-0">
            <span className="font-medium">{e.texto}</span>
            <span className="text-sm text-texto-sec">{`${fechaHora(e.fecha)}, ${nombreUsuario(datos, e.usuarioId)}`}</span>
            {e.motivo && <span className="text-sm">{e.motivo}</span>}
          </li>
        ))}
      </ol>
    </Ventana>
  )
}

