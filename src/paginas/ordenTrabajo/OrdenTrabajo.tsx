import { useContext, useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { Plus, X } from 'lucide-react'
import { Button } from 'react-aria-components'
import { mostrarAviso } from '../../componentes/Avisos'
import { Boton } from '../../componentes/Boton'
import { VentanaMotivo } from '../../componentes/VentanaMotivo'
import { cambiarMecanicoPorDefecto, faltaParaNacer, mecanicoSugerido, modoEdicionOrden, puedeAgregarEnOrden, puedeAjustarValor } from '../../datos/acciones'
import { useAlmacen } from '../../datos/almacen'
import { lineasSolicitables } from '../../datos/compras'
import { puede } from '../../datos/permisos'
import { contratosElegiblesConCategoria, lineasSinEnviar, lineasVigentes, type IdGestion } from '../../datos/procesos'
import { aporteDeLaOrden, capasContrato, enAlerta } from '../../datos/saldos'
import type { Datos, Diagnostico, LineaOrden, Proceso, Usuario } from '../../datos/tipos'
import { fecha } from '../../utiles/formato'
import { VentanaSolicitud } from '../expediente/PestanaCompras'
import { RanuraAviso } from '../expediente/ranuraAviso'
import { AjustarLinea, AjustarValor, CambiarDependencia, CambiarMecanico, NoContemplado, RetirarLinea } from '../orden/VentanasLinea'
import { AgregarTrabajo } from './AgregarTrabajo'
import { HojaTrabajo } from './HojaTrabajo'

type Ventana =
  | { tipo: 'no_contemplado'; diagnostico?: Diagnostico; descripcion?: string }
  | { tipo: 'modificar'; linea: LineaOrden }
  | { tipo: 'ajustar'; linea: LineaOrden; cantidad?: string }
  | { tipo: 'valor'; linea: LineaOrden }
  | { tipo: 'retirar'; linea: LineaOrden }
  | { tipo: 'mecanico'; lineas: LineaOrden[]; nuevoId?: string }
  | { tipo: 'dependencia' }
  | { tipo: 'solicitud' }
  | { tipo: 'defecto'; mecanicoId: string }
  | null

interface PropiedadesOrden {
  datos: Datos
  usuario: Usuario
  proceso: Proceso
  alGestionar: (gestion: IdGestion) => void
  // Semáforo de saldos, para quien lo tiene (se abre desde la fila de saldo de la hoja).
  alAbrirSaldos?: () => void
}

// Órdenes ya anunciadas. Las pestañas dibujan además una copia oculta del contenido y el aviso de la orden creada saldría dos veces.
const anunciadas = new Set<string>()

// Pestaña Orden de trabajo de la coordinación: la hoja a todo el ancho (20/11/2026: sin panel de consulta; el diagnóstico, el ingreso y la
// orden de servicio se consultan en sus vistas del expediente).
export function OrdenTrabajo({ datos, usuario, proceso, alGestionar, alAbrirSaldos }: PropiedadesOrden) {
  const ejecutar = useAlmacen((estado) => estado.ejecutar)
  const ot = proceso.ot!
  // Número 0: la orden aún no existe y la hoja trabaja sobre el borrador (HAB-02).
  const borrador = ot.numero === 0
  const falta = borrador ? faltaParaNacer(datos, proceso) : undefined
  const eraBorrador = useRef(borrador)
  useEffect(() => {
    const clave = `${proceso.id} ${ot.numero}`
    if (eraBorrador.current && !borrador && !anunciadas.has(clave)) {
      anunciadas.add(clave)
      mostrarAviso('exito', `Orden de trabajo ${ot.numero} creada`)
    }
    eraBorrador.current = borrador
  }, [borrador, ot.numero, proceso.id])
  const coordina = puede(usuario, 'ot_actualizar') || puede(usuario, 'ot_crear')
  const modo = coordina ? modoEdicionOrden(proceso) : 'solo_lectura'
  const agrega = coordina && puedeAgregarEnOrden(proceso)
  const [ventana, setVentana] = useState<Ventana>(null)
  const enfocarUltima = useRef(false)
  const totalAnterior = useRef(0)

  const lineas = lineasVigentes(proceso)
  // Antes del primer envío, con trabajos ya agregados, la hoja dice lo que falta para copiar el enlace.
  const faltaMantenimiento = proceso.estado === 'diagnosticado' && lineas.length > 0 && !ot.tipoMantenimiento && puede(usuario, 'estados_enviar')
  const retiradas = ot.lineas.filter((l) => l.retirada)
  const contrato = datos.contratos.find((c) => c.id === ot.contratoId)
  const dependencia = datos.dependencias.find((d) => d.id === ot.dependenciaId)
  const nombreMecanico = (id: string) => datos.mecanicos.find((m) => m.id === id)?.nombre ?? id

  // Mecánico por defecto: el sugerido; si se elige otro o no hay sugerencia, se pide la razón antes de agregar (OT-02).
  const sugerido = mecanicoSugerido(datos, proceso)
  const porDefecto = ot.mecanicoPorDefecto ?? sugerido ?? datos.mecanicos.find((m) => m.activo)?.id ?? ''
  const razonDefecto = porDefecto !== sugerido ? ot.razonMecanicoPorDefecto : undefined
  const pideRazon = porDefecto !== sugerido && !ot.razonMecanicoPorDefecto

  // Saldo del contrato y de la dependencia con lo que está por autorizar.
  const capasC = capasContrato(datos, ot.contratoId)
  const capasD = capasContrato(datos, ot.contratoId, ot.dependenciaId)
  const aporte = aporteDeLaOrden(proceso)
  const supera = { contrato: capasC.quedan - aporte.porAutorizar < 0, dependencia: capasD.quedan - aporte.porAutorizar < 0 }

  // Después de la respuesta de la entidad: respuesta de lo agregado durante la reparación. La salida sin reparación se gestiona desde el encabezado del expediente.
  const pendientesDespues = lineas.filter((l) => l.respuesta === 'pendiente' && (l.agregadaDespuesDeAutorizar || ot.respuestas.length > 0))
  const respuestaDesdeLaPestana = ['autorizado', 'autorizado_parcialmente', 'en_reparacion'].includes(proceso.estado) && pendientesDespues.length > 0 && puede(usuario, 'estados_enviar')

  // Con un enlace sin responder, "Copiar enlace" copia ese mismo: lo nuevo se envía en otro, después de la respuesta.
  const sinEnviar = lineasSinEnviar(proceso).length
  const enlaceAbierto = proceso.envios.some((e) => !e.respondidoEn)
  const porSuEstado = enlaceAbierto ? pendientesDespues.length - sinEnviar : sinEnviar || pendientesDespues.length
  const unos = porSuEstado === 1 ? '1 trabajo o repuesto' : `${porSuEstado} trabajos y repuestos`
  const textoPendiente = !enlaceAbierto && sinEnviar > 0 ? `${unos} sin enviar a la entidad` : `${unos} ${porSuEstado === 1 ? 'está pendiente' : 'están pendientes'} de la respuesta de la entidad`

  // Lo que se escribe en la hoja queda vinculado al primer diagnóstico que aún no tiene trabajos ni repuestos.
  const diagnosticosCobrables = proceso.diagnosticos.filter((d) => d.estado === 'registrado')
  const diagnosticoDestino = diagnosticosCobrables.find((d) => !lineas.some((l) => l.diagnosticoId === d.id)) ?? diagnosticosCobrables[0]

  // Acceso directo desde la hoja: solo si el contrato permite no contemplados y hay un diagnóstico registrado al que vincularlo.
  const hayDiagnosticos = proceso.diagnosticos.some((d) => d.estado === 'registrado')
  const permiteNoContemplados = Boolean(contrato?.permiteNoContemplados) && hayDiagnosticos

  // Al agregar desde la hoja, el cursor pasa a la cantidad de la línea nueva.
  const cantidadLineas = lineas.length
  const ultimaId = lineas[cantidadLineas - 1]?.id
  useEffect(() => {
    let temporizador: ReturnType<typeof setTimeout> | undefined
    if (cantidadLineas > totalAnterior.current && enfocarUltima.current) {
      // Se espera un instante: al cerrar la lista de resultados el navegador devuelve el foco al campo de búsqueda.
      temporizador = setTimeout(() => document.querySelector<HTMLInputElement>(`[data-cantidad="${ultimaId}"]`)?.focus(), 80)
    }
    enfocarUltima.current = false
    totalAnterior.current = cantidadLineas
    return () => clearTimeout(temporizador)
  }, [cantidadLineas, ultimaId])

  const pedirRazon = () => {
    if (!pideRazon) return true
    setVentana({ tipo: 'defecto', mecanicoId: porDefecto })
    return false
  }

  const cambiarPorDefecto = (id: string) => {
    if (id === porDefecto) return
    if (id === sugerido) ejecutar((d, ctx) => cambiarMecanicoPorDefecto(d, ctx, proceso.id, id))
    else setVentana({ tipo: 'defecto', mecanicoId: id })
  }

  const abrirNoContemplado = (descripcion?: string) => {
    if (pedirRazon()) setVentana({ tipo: 'no_contemplado', diagnostico: diagnosticoDestino, descripcion })
  }

  // Va en el renglón del selector de la orden (PestanaOrden).
  const ranuraAviso = useContext(RanuraAviso)
  const aviso = respuestaDesdeLaPestana ? (
    <div className="flex min-w-0 items-center justify-end gap-3 max-sm:w-full max-sm:justify-between">
      <p className="min-w-0">{textoPendiente}</p>
      <Boton onPress={() => alGestionar('enviar_entidad')}>Copiar enlace</Boton>
    </div>
  ) : null

  const despues = [
    retiradas.length > 0 && (
      <details key="retiradas" className="text-sm">
        <summary className="cursor-pointer font-medium">{`${retiradas.length} ${retiradas.length === 1 ? 'trabajo o repuesto retirado' : 'trabajos y repuestos retirados'}`}</summary>
        <ul className="mt-2 flex flex-col gap-1">
          {retiradas.map((l) => (
            <li key={l.id}>
              <span className="line-through">{l.descripcion}</span>
              <span className="text-texto-sec">{`, ${fecha(l.retirada!.fecha)}: ${l.retirada!.motivo}`}</span>
            </li>
          ))}
        </ul>
      </details>
    ),
  ].filter(Boolean)

  return (
    <>
      {aviso && (ranuraAviso ? createPortal(aviso, ranuraAviso) : aviso)}
      {faltaMantenimiento && (
        <p className="-mb-2 flex flex-wrap items-center gap-2 text-sm">
          <span className="text-texto-sec">Para copiar enlace falta:</span>
          <span className="flex items-center gap-1.5 text-error">
            <X size={16} aria-hidden="true" />
            Tipo de mantenimiento
          </span>
        </p>
      )}
      <HojaTrabajo
          datos={datos}
          borrador={
            borrador
              ? {
                  contratos: contratosElegiblesConCategoria(datos, proceso).map((c) => ({ id: c.id, nombre: c.numero })),
                  dependencias: datos.dependencias.filter((d) => d.entidadId === proceso.entidadId),
                }
              : undefined
          }
          proceso={proceso}
          modo={modo}
          coordina={coordina}
          lineas={lineas}
          contrato={contrato}
          dependencia={dependencia}
          mecanicos={datos.mecanicos.filter((m) => m.activo).map((m) => ({ id: m.id, nombre: m.nombre }))}
          porDefecto={porDefecto}
          sugerido={sugerido}
          capas={capasC}
          alertaSaldo={contrato ? enAlerta(contrato, capasC) : false}
          supera={supera}
          solicitables={puede(usuario, 'compras_solicitud') ? lineasSolicitables(datos, proceso).length : 0}
          agregar={
            agrega && falta ? (
              <p className={`flex min-h-9 items-center gap-1.5 border-b border-institucional px-4 text-sm ${falta.error ? 'text-error' : 'text-texto-sec'}`}>
                {falta.error && <X size={16} aria-hidden="true" />}
                {falta.texto}
              </p>
            ) : agrega && (
              // Un solo renglón en caja ancha: el campo para agregar y, a su lado, el acceso a lo no contemplado.
              <div data-nav-fila className="flex flex-col border-b border-institucional @[42rem]:flex-row">
                <AgregarTrabajo
                  datos={datos}
                  proceso={proceso}
                  diagnostico={diagnosticoDestino}
                  mecanicoId={porDefecto}
                  razon={razonDefecto}
                  alIntentar={pedirRazon}
                  alAgregar={() => {
                    enfocarUltima.current = true
                  }}
                  alNoContemplado={permiteNoContemplados ? abrirNoContemplado : undefined}
                />
                {permiteNoContemplados && (
                  <Button
                    data-celda
                    onPress={() => abrirNoContemplado()}
                    className="celda-excel celda-excel-entera flex h-[34px] shrink-0 cursor-pointer! items-center gap-3 border-t border-institucional px-4 text-left font-medium text-marca hover:bg-marca-suave @[42rem]:border-t-0 @[42rem]:border-l @[42rem]:px-5"
                  >
                    <Plus size={16} aria-hidden="true" />
                    No contemplado en la oferta
                  </Button>
                )}
              </div>
            )
          }
          alSolicitar={() => setVentana({ tipo: 'solicitud' })}
          alAbrirSaldos={alAbrirSaldos}
          alCambiarPorDefecto={cambiarPorDefecto}
          alCambiarMecanico={(linea, nuevoId) => setVentana({ tipo: 'mecanico', lineas: [linea], nuevoId })}
          alAjustar={(linea, cantidad) => setVentana({ tipo: 'ajustar', linea, cantidad })}
          alAjustarValor={(linea) =>
            puedeAjustarValor(datos, proceso, linea) ? setVentana({ tipo: 'valor', linea }) : mostrarAviso('error', 'El contrato no permite ajustar el valor de los conceptos de la oferta')
          }
          alRetirar={(linea) => setVentana({ tipo: 'retirar', linea })}
          alModificar={(linea) => setVentana({ tipo: 'modificar', linea })}
          alCambiarDependencia={() => setVentana({ tipo: 'dependencia' })}
          despues={despues.length > 0 ? <div className="flex flex-col gap-4 px-4 py-4">{despues}</div> : undefined}
        />

      {ventana?.tipo === 'no_contemplado' && <NoContemplado datos={datos} usuario={usuario} proceso={proceso} alCerrar={() => setVentana(null)} diagnostico={ventana.diagnostico} mecanicoId={porDefecto} razon={razonDefecto} descripcionInicial={ventana.descripcion} />}
      {ventana?.tipo === 'modificar' && <NoContemplado datos={datos} usuario={usuario} proceso={proceso} alCerrar={() => setVentana(null)} mecanicoId={ventana.linea.mecanicoId} linea={ventana.linea} />}
      {ventana?.tipo === 'ajustar' && <AjustarLinea datos={datos} proceso={proceso} alCerrar={() => setVentana(null)} linea={ventana.linea} cantidadInicial={ventana.cantidad} />}
      {ventana?.tipo === 'valor' && <AjustarValor datos={datos} proceso={proceso} alCerrar={() => setVentana(null)} linea={ventana.linea} />}
      {ventana?.tipo === 'retirar' && <RetirarLinea datos={datos} usuario={usuario} proceso={proceso} alCerrar={() => setVentana(null)} linea={ventana.linea} />}
      {ventana?.tipo === 'mecanico' && <CambiarMecanico datos={datos} usuario={usuario} proceso={proceso} alCerrar={() => setVentana(null)} lineas={ventana.lineas} nuevoInicial={ventana.nuevoId} />}
      {ventana?.tipo === 'solicitud' && <VentanaSolicitud datos={datos} proceso={proceso} alCerrar={() => setVentana(null)} />}
      {ventana?.tipo === 'dependencia' && <CambiarDependencia datos={datos} usuario={usuario} proceso={proceso} alCerrar={() => setVentana(null)} />}
      {ventana?.tipo === 'defecto' && (
        <VentanaMotivo
          abierta
          alCerrar={() => setVentana(null)}
          titulo="Mecánico por defecto"
          anterior={nombreMecanico(porDefecto)}
          nuevo={nombreMecanico(ventana.mecanicoId)}
          aviso={sugerido ? `Es diferente al sugerido (${nombreMecanico(sugerido)}).` : 'No hay mecánico sugerido para esta orden.'}
          etiquetaMotivo="Razón"
          usuarioId={usuario.id}
          alConfirmar={({ motivo }) => {
            ejecutar((d, ctx) => cambiarMecanicoPorDefecto(d, ctx, proceso.id, ventana.mecanicoId, motivo))
            setVentana(null)
          }}
        />
      )}
    </>
  )
}
