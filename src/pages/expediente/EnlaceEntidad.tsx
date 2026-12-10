import { useState } from 'react'
import { mostrarAviso } from '../../components/Avisos'
import { Boton } from '../../components/Boton'
import { Casilla } from '../../components/Casilla'
import { Ventana } from '../../components/Ventana'
import { enviarAlSupervisor, generarEnlaceDeRespuesta, supervisoresDe } from '../../data/acciones'
import { useAlmacen } from '../../data/almacen'
import { enviadaSinRespuesta, lineasPendientesRespuesta, situacionDeEnvio, totalesDe } from '../../data/procesos'
import type { LineaOrden, Proceso } from '../../data/types'
import { moneda, nombreCompleto } from '../../utils/formato'
import { copiarAlPortapapeles } from '../../utils/portapapeles'
import { CAMPO } from '../../components/styles'

const urlDelEnlace = (codigo: string) => `${window.location.origin}/respuesta/${codigo}`

// "Enlace copiado" solo se avisa si de verdad quedó copiado. Si el navegador no deja copiar, devuelve el enlace para mostrarlo.
async function copiar(codigo: string, enviado: boolean): Promise<string | null> {
  const url = urlDelEnlace(codigo)
  const copiado = await copiarAlPortapapeles(url)
  if (copiado) mostrarAviso('exito', enviado ? 'Enviado al supervisor. Enlace copiado' : 'Enlace copiado')
  else if (enviado) mostrarAviso('exito', 'Enviado al supervisor')
  return copiado ? null : url
}

// Genera el enlace con lo elegido, o actualiza el que está sin respuesta, y lo copia. Con "enviar", además avisa al supervisor.
function entregarEnlace(procesoId: string, lineasIds: string[], enviar: boolean): Promise<string | null> {
  const { ejecutar } = useAlmacen.getState()
  ejecutar((d, ctx) => generarEnlaceDeRespuesta(d, ctx, procesoId, lineasIds))
  if (enviar) ejecutar((d, ctx) => enviarAlSupervisor(d, ctx, procesoId))
  const vigente = useAlmacen.getState().datos.procesos.find((p) => p.id === procesoId)?.envios.find((e) => !e.respondidoEn)
  return vigente ? copiar(vigente.codigo, enviar) : Promise.resolve(null)
}

// ENT-01: la coordinación marca qué recibe la entidad entre lo que no tiene respuesta, y solo copia el enlace o además lo envía al
// supervisor. Con un enlace abierto salen marcados los que ya lleva; sin enlace abierto, todos.
export function VentanaEnviar({ proceso, alCerrar, alNoPoderCopiar }: { proceso: Proceso; alCerrar: () => void; alNoPoderCopiar: (enlace: string) => void }) {
  const datos = useAlmacen((estado) => estado.datos)
  const supervisores = supervisoresDe(datos, proceso)
  const pendientes = lineasPendientesRespuesta(proceso)
  const enEnlace = pendientes.filter((l) => enviadaSinRespuesta(proceso, l))
  const enviadas = pendientes.filter((l) => situacionDeEnvio(proceso, l) === 'enviada')
  const sinEnviar = pendientes.filter((l) => situacionDeEnvio(proceso, l) === 'sin_enviar')
  const [marcadas, setMarcadas] = useState<string[]>(() => (enEnlace.length > 0 ? enEnlace : pendientes).map((l) => l.id))
  const elegidas = pendientes.filter((l) => marcadas.includes(l.id))
  const quitadas = enEnlace.filter((l) => !marcadas.includes(l.id)).length
  const marcar = (id: string, marcada: boolean) => setMarcadas((actual) => (marcada ? [...actual, id] : actual.filter((x) => x !== id)))

  const confirmar = (enviar: boolean) => {
    void entregarEnlace(proceso.id, marcadas, enviar).then((enlace) => enlace && alNoPoderCopiar(enlace))
    alCerrar()
  }

  const grupo = (titulo: string, lineas: LineaOrden[]) =>
    lineas.length > 0 && (
      <section aria-label={titulo}>
        <h3 className="mb-1 text-sm font-semibold text-texto-sec">{titulo}</h3>
        <ul className="divide-y divide-linea rounded-lg border border-linea">
          {lineas.map((l) => (
            <li key={l.id} className="flex items-center justify-between gap-3 px-3 py-1.5">
              <Casilla marcada={marcadas.includes(l.id)} alCambiar={(marcada) => marcar(l.id, marcada)}>
                <span className="block font-medium">{l.descripcion}</span>
                <span className="block text-sm text-texto-sec">{`${l.cantidad} x ${moneda(l.valorUnitario)} sin IVA`}</span>
              </Casilla>
              <span className="shrink-0 tabular-nums">{moneda(totalesDe([l]).total)}</span>
            </li>
          ))}
        </ul>
      </section>
    )

  return (
    <Ventana
      abierta
      alCerrar={alCerrar}
      titulo="Enviar al supervisor"
      ancho="mediana"
      acciones={
        <>
          <Boton variante="secundario" onPress={alCerrar}>
            Cancelar
          </Boton>
          <Boton variante={supervisores.length > 0 ? 'secundario' : undefined} isDisabled={elegidas.length === 0} onPress={() => confirmar(false)}>
            Copiar enlace
          </Boton>
          {supervisores.length > 0 && (
            <Boton isDisabled={elegidas.length === 0} onPress={() => confirmar(true)}>
              Enviar y copiar
            </Boton>
          )}
        </>
      }
    >
      <div className="flex flex-col gap-4">
        {supervisores.length > 0 ? (
          <dl className="flex gap-3">
            <dt className="text-texto-sec">Para</dt>
            <dd className="min-w-0">
              {supervisores.map((u) => (
                <p key={u.id} className="break-words">
                  <span className="font-medium">{nombreCompleto(u)}</span> <span className="text-texto-sec">{u.correo}</span>
                </p>
              ))}
            </dd>
          </dl>
        ) : (
          <p className="text-alerta-texto">El contrato no tiene un supervisor con usuario</p>
        )}
        {pendientes.length > 1 && (
          <div className="px-3">
            <Casilla marcada={elegidas.length === pendientes.length} alCambiar={(todas) => setMarcadas(todas ? pendientes.map((l) => l.id) : [])}>
              Marcar todos
            </Casilla>
          </div>
        )}
        {grupo('Sin enviar', sinEnviar)}
        {grupo('Enviados sin respuesta', enviadas)}
        <div className="flex flex-wrap justify-between gap-2 font-semibold">
          <span>{`${elegidas.length} de ${pendientes.length} seleccionados`}</span>
          <span>{`Total con IVA ${moneda(totalesDe(elegidas).total)}`}</span>
        </div>
        {quitadas > 0 && elegidas.length > 0 && (
          <p className="text-alerta-texto">{quitadas === 1 ? '1 trabajo o repuesto dejará de verse en el enlace' : `${quitadas} trabajos y repuestos dejarán de verse en el enlace`}</p>
        )}
      </div>
    </Ventana>
  )
}

// Solo cuando el navegador no deja copiar: el enlace queda seleccionado para copiarlo a mano.
export function VentanaEnlaceSinCopiar({ enlace, alCerrar }: { enlace: string; alCerrar: () => void }) {
  return (
    <Ventana abierta alCerrar={alCerrar} titulo="Copie el enlace" acciones={<Boton onPress={alCerrar}>Cerrar</Boton>}>
      <label className="flex flex-col gap-1.5">
        <span className="font-medium">Enlace para la entidad</span>
        <input
          readOnly
          autoFocus
          value={enlace}
          onFocus={(evento) => evento.target.select()}
          className={CAMPO}
        />
        <span className="text-sm text-texto-sec">El navegador no permitió copiarlo. Selecciónelo y cópielo</span>
      </label>
    </Ventana>
  )
}
