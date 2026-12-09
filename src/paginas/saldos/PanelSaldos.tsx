import { useState } from 'react'
import { ChevronLeft, Equal, Minus, Search, X } from 'lucide-react'
import { Button, Dialog, Heading, Input, Modal, ModalOverlay, SearchField, Tab, TabList, TabPanel, Tabs } from 'react-aria-components'
import { BarraSaldo } from '../../componentes/BarraSaldo'
import { Boton } from '../../componentes/Boton'
import { FILA_ELEGIDA } from '../../componentes/Listado'
import { useVentanaBloqueada } from '../../componentes/useVentanaBloqueada'
import { normalizarTexto } from '../../datos/acciones-oferta'
import { nombreEstado } from '../../datos/estados'
import { colorSemaforo, contratoDe, lineasVigentes, NOMBRE_COLOR, totalesDe, type ColorSemaforo } from '../../datos/procesos'
import { facturadoDelContrato } from '../../datos/facturas'
import { aporteDeLaOrden, capasContrato, enAlerta, type Capas } from '../../datos/saldos'
import type { Contrato, Datos, Proceso, Usuario } from '../../datos/tipos'
import { monedaAbreviada } from '../../utiles/formato'
import { CAMPO, PESTANA } from '../../componentes/estilos'

// FIN-06: contratos del alcance del usuario (sede del contrato o alcance global).
export function contratosDelUsuario(datos: Datos, usuario: Usuario): Contrato[] {
  return datos.contratos.filter((c) => c.activo && (usuario.alcanceGlobal || usuario.sedes.includes(c.sedeId)))
}

export function nombreContrato(datos: Datos, contrato: Contrato): string {
  return `${datos.entidades.find((e) => e.id === contrato.entidadId)?.nombreCorto ?? ''}, ${contrato.numero}`
}

export function conteoPorColor(datos: Datos, contratoId: string): Record<ColorSemaforo, number> {
  const conteo: Record<ColorSemaforo, number> = {
    rojo: 0,
    sin_color: 0,
    amarillo: 0,
    verde: 0,
  }
  for (const p of datos.procesos) {
    if (p.estado === 'anulado' || contratoDe(datos, p)?.id !== contratoId) continue
    conteo[colorSemaforo(p)]++
  }
  return conteo
}

export const ORDEN_COLORES: ColorSemaforo[] = ['rojo', 'sin_color', 'amarillo', 'verde']

const ESTILO_COLOR: Record<ColorSemaforo, string> = {
  rojo: 'bg-semaforo-rojo border-semaforo-rojo',
  sin_color: 'bg-superficie border-semaforo-gris',
  amarillo: 'bg-semaforo-ambar border-semaforo-ambar',
  verde: 'bg-semaforo-verde border-semaforo-verde',
}

export function Punto({ color }: { color: ColorSemaforo }) {
  return <span className={`inline-block size-3 shrink-0 rounded-full border-2 ${ESTILO_COLOR[color]}`} aria-hidden="true" />
}

// Alerta del contrato o de la dependencia: por ahora sin resaltado visual (pendiente de definir con el cliente);
// queda el texto "En alerta" oculto a la vista y un texto emergente.

export function TextoAlerta() {
  return <span className="sr-only">, en alerta</span>
}

function Muestra({ color, borde }: { color: string; borde: string }) {
  return <span className="size-2 shrink-0 rounded-sm border" style={{ background: color, borderColor: borde }} aria-hidden="true" />
}

function Porcentaje({ valor, total }: { valor: number; total: number }) {
  return <span className="inline-block w-10 text-right font-normal text-texto-sec">{total > 0 ? `${Math.round((valor / total) * 100)} %` : ''}</span>
}

// FIN-06 punto 3: una fila de la cuenta del contrato (presupuesto, menos ejecutado, menos comprometido, quedan).
function Capa({ nombre, valor, total, muestra, clase = '', separador = 'fino' }: { nombre: string; valor: number; total: number; muestra?: { color: string; borde: string }; clase?: string; separador?: 'fino' | 'fuerte' | 'ninguno' }) {
  const linea = separador === 'fuerte' ? 'border-b-2 border-institucional' : separador === 'fino' ? 'border-b border-linea' : ''
  return (
    <div className={`flex h-[34px] items-center justify-between ${linea} ${clase}`}>
      <span className="flex items-center gap-2">
        {muestra && <Muestra {...muestra} />}
        {nombre}
      </span>
      <span className={`flex items-center gap-3.5 whitespace-nowrap tabular-nums ${valor < 0 ? 'text-error' : ''}`}>
        {monedaAbreviada(valor)}
        <Porcentaje valor={valor} total={total} />
      </span>
    </div>
  )
}

// Mismas pestañas subrayadas del expediente.
const ROTULO_SECCION ='flex h-5 items-center text-sm font-semibold text-texto-sec'
// Sin barra de desplazamiento horizontal: la tabla solo aparece cuando el espacio alcanza; si no, cada dependencia es un bloque.
const COLUMNAS_DEPENDENCIA = 'grid grid-cols-[minmax(0,1.6fr)_repeat(5,minmax(0,1fr))] items-center gap-x-2'

// Datos que comparten el panel de la bandeja y la página de Finanzas.
function datosSemaforo(datos: Datos, contrato: Contrato, proceso?: Proceso) {
  const capas = capasContrato(datos, contrato.id)
  const dependencias = datos.subpresupuestos
    .filter((s) => s.contratoId === contrato.id)
    .map((s) => ({
      dependencia: datos.dependencias.find((d) => d.id === s.dependenciaId),
      capas: capasContrato(datos, contrato.id, s.dependenciaId),
    }))
  const porMecanico = new Map<string, number>()
  for (const p of datos.procesos) {
    if (p.estado === 'anulado' || p.ot?.contratoId !== contrato.id) continue
    for (const l of lineasVigentes(p).filter((x) => x.respuesta === 'aprobado')) porMecanico.set(l.mecanicoId, (porMecanico.get(l.mecanicoId) ?? 0) + totalesDe([l], true).total)
  }
  const ordenes = datos.procesos
    .filter((p) => p.estado !== 'anulado' && contratoDe(datos, p)?.id === contrato.id)
    .sort((a, b) => ORDEN_COLORES.indexOf(colorSemaforo(a)) - ORDEN_COLORES.indexOf(colorSemaforo(b)) || b.consecutivo - a.consecutivo)
    .slice(0, 6)
  return {
    capas,
    alerta: enAlerta(contrato, capas),
    dependencias,
    porMecanico,
    conteo: conteoPorColor(datos, contrato.id),
    aporte: proceso ? aporteDeLaOrden(proceso) : undefined,
    ordenes,
  }
}
type DatosDelSemaforo = ReturnType<typeof datosSemaforo>

function BarraConAlerta({ capas, contrato, className = '' }: { capas: Capas; contrato: Contrato; className?: string }) {
  return (
    <div className={className}>
      <BarraSaldo capas={capas} alto="h-2.5" alerta={contrato.porcentajeAlerta} />
      <div className="mt-2 flex justify-between text-sm text-texto-sec">
        <span>{`Usado ${capas.usado} %`}</span>
        <span>{`Alerta al ${contrato.porcentajeAlerta} %`}</span>
      </div>
    </div>
  )
}

// FIN-07: lo realmente facturado sobre el mismo presupuesto, en una barra aparte. No cambia lo que queda del contrato.
function BarraFacturado({ capas, facturado, className = '' }: { capas: Capas; facturado: number; className?: string }) {
  const porcentaje = capas.total > 0 ? Math.round((facturado / capas.total) * 100) : 0
  const sinFactura = Math.max(0, capas.ejecutado - facturado)
  return (
    <div className={className}>
      <div role="img" aria-label={`Facturado ${monedaAbreviada(facturado)} de ${monedaAbreviada(capas.total)}`} className="flex h-2.5 w-full overflow-hidden rounded-full bg-linea">
        <span className="h-full bg-marca" style={{ width: `${Math.min(100, (facturado / Math.max(capas.total, 1)) * 100)}%` }} />
      </div>
      <div className="mt-2 flex flex-wrap justify-between gap-x-4 gap-y-1 text-sm text-texto-sec">
        <span className="flex items-center gap-1.5 whitespace-nowrap">
          <Muestra color="var(--color-marca)" borde="var(--color-marca)" />
          {`Facturado ${porcentaje} %`}
          <b className="ml-1 font-semibold text-texto tabular-nums">{monedaAbreviada(facturado)}</b>
        </span>
        <span className="whitespace-nowrap">
          Prefacturado sin factura <b className="ml-1 font-semibold text-texto tabular-nums">{monedaAbreviada(sinFactura)}</b>
        </span>
      </div>
    </div>
  )
}

// Tablero "A. Cuentas en columna" (panel de 540 px): la cuenta suma por sí sola; "Por autorizar" queda aparte porque no se resta.
function CuentaEnColumna({ capas }: { capas: Capas }) {
  return (
    <div className="flex flex-col">
      <Capa nombre="Presupuesto del contrato" valor={capas.total} total={capas.total} clase="font-medium" />
      <Capa nombre="Menos ejecutado (prefacturado)" valor={capas.ejecutado} total={capas.total} muestra={{ color: 'var(--color-institucional)', borde: 'var(--color-institucional)' }} />
      <Capa nombre="Menos comprometido" valor={capas.comprometido} total={capas.total} muestra={{ color: 'var(--color-texto-sec)', borde: 'var(--color-texto-sec)' }} separador="fuerte" />
      <Capa nombre="Quedan (proyectado)" valor={capas.quedan} total={capas.total} muestra={{ color: 'var(--color-linea)', borde: 'var(--color-saldo-pendiente)' }} clase="h-[38px] font-semibold" separador="ninguno" />
      <div className="mt-1.5 flex items-center justify-between rounded-lg border border-dashed border-borde px-3 py-2 text-texto-sec">
        <span className="flex items-center gap-2">
          <Muestra color="var(--color-saldo-pendiente)" borde="var(--color-saldo-pendiente)" />
          Por autorizar
        </span>
        <span className="flex items-center gap-3.5 whitespace-nowrap tabular-nums">
          {monedaAbreviada(capas.porAutorizar)}
          <Porcentaje valor={capas.porAutorizar} total={capas.total} />
        </span>
      </div>
    </div>
  )
}

function CifraCuenta({ rotulo, valor, total, muestra, destacada }: { rotulo: string; valor: number; total: number; muestra?: { color: string; borde: string }; destacada?: boolean }) {
  return (
    <div className={`flex min-w-0 flex-col gap-1.5 border-linea px-5 py-3.5 [&:nth-child(even)]:border-l @[40rem]:[&:nth-child(n+2)]:border-l [&:nth-child(n+3)]:border-t @[40rem]:[&:nth-child(n+3)]:border-t-0 ${destacada ? 'bg-marca-suave' : ''}`}>
      <span className={`flex items-center gap-1.5 text-sm leading-4 font-semibold ${destacada ? 'text-texto' : 'text-texto-sec'}`}>
        {muestra && <Muestra {...muestra} />}
        {rotulo}
      </span>
      <span className={`text-xl leading-7 font-semibold tabular-nums ${valor < 0 ? 'text-error' : ''}`}>{monedaAbreviada(valor)}</span>
      <span className="text-sm text-texto-sec">{total > 0 ? `${Math.round((valor / total) * 100)} %` : ''}</span>
    </div>
  )
}

// Los operadores van sobre los divisores, como íconos con su texto para lectores de pantalla.
function Operador({ tipo, izquierda }: { tipo: 'menos' | 'igual'; izquierda: string }) {
  return (
    <span role="img" aria-label={tipo === 'menos' ? 'menos' : 'igual a'} className="absolute top-[38px] hidden size-[22px] -translate-x-1/2 items-center justify-center rounded-full border border-linea bg-superficie text-texto-sec @[40rem]:flex" style={{ left: izquierda }}>
      {tipo === 'menos' ? <Minus size={12} strokeWidth={2.5} aria-hidden="true" /> : <Equal size={12} strokeWidth={2.5} aria-hidden="true" />}
    </span>
  )
}

// Página de Finanzas: la cuenta en una tarjeta de cuatro columnas (presupuesto, menos ejecutado, menos comprometido, igual a lo que queda),
// con la barra y "Por autorizar" aparte, porque no se resta. Debe ir dentro de un contenedor con @container.
function CuentaEnTarjeta({ capas, contrato, facturado }: { capas: Capas; contrato: Contrato; facturado: number }) {
  const porcentajePorAutorizar = capas.total > 0 ? Math.round((capas.porAutorizar / capas.total) * 100) : 0
  return (
    <section aria-label="Cuenta del contrato" className="overflow-hidden rounded-xl border border-linea">
      <div className="relative">
        <div className="grid grid-cols-2 @[40rem]:grid-cols-4">
          <CifraCuenta rotulo="Presupuesto" valor={capas.total} total={capas.total} />
          <CifraCuenta rotulo="Ejecutado (prefacturado)" valor={capas.ejecutado} total={capas.total} muestra={{ color: 'var(--color-institucional)', borde: 'var(--color-institucional)' }} />
          <CifraCuenta rotulo="Comprometido" valor={capas.comprometido} total={capas.total} muestra={{ color: 'var(--color-texto-sec)', borde: 'var(--color-texto-sec)' }} />
          <CifraCuenta rotulo="Quedan (proyectado)" valor={capas.quedan} total={capas.total} muestra={{ color: 'var(--color-superficie)', borde: 'var(--color-texto-sec)' }} destacada />
        </div>
        <Operador tipo="menos" izquierda="25%" />
        <Operador tipo="menos" izquierda="50%" />
        <Operador tipo="igual" izquierda="75%" />
      </div>
      <BarraConAlerta capas={capas} contrato={contrato} className="border-t border-linea px-5 py-3.5" />
      <BarraFacturado capas={capas} facturado={facturado} className="border-t border-linea px-5 py-3.5" />
      <div className="flex items-center justify-between gap-4 border-t border-linea bg-superficie-suave px-5 py-2.5 text-texto-sec">
        <span className="flex items-center gap-2">
          <Muestra color="var(--color-saldo-pendiente)" borde="var(--color-saldo-pendiente)" />
          Por autorizar
        </span>
        <span className="whitespace-nowrap tabular-nums">
          <b className="font-semibold text-texto">{monedaAbreviada(capas.porAutorizar)}</b>
          {`  ${porcentajePorAutorizar} %`}
        </span>
      </div>
    </section>
  )
}

function TablaDependencias({ contrato, dependencias, proceso }: { contrato: Contrato; dependencias: DatosDelSemaforo['dependencias']; proceso?: Proceso }) {
  return (
    <div className="@container">
      {/* Espacio angosto: cada dependencia es un bloque; espacio ancho: la tabla. */}
      <ul className="flex flex-col @[38rem]:hidden">
        {dependencias.map(({ dependencia, capas: c }) => {
          const resaltada = proceso?.ot?.dependenciaId === dependencia?.id
          const enAlertaDep = enAlerta(contrato, c)
          return (
            <li key={dependencia?.id} className={`flex flex-col gap-1.5 border-b border-linea px-1.5 py-2.5 ${resaltada ? 'rounded-lg bg-marca-suave' : ''}`}>
              <span className={resaltada ? 'font-semibold' : 'font-medium'}>
                {dependencia?.nombre}
                {enAlertaDep && <TextoAlerta />}
              </span>
              <dl className="grid grid-cols-3 gap-x-3 gap-y-1.5 text-sm tabular-nums">
                {[
                  ['Presupuesto', c.total, ''],
                  ['Ejecutado', c.ejecutado, ''],
                  ['Comprometido', c.comprometido, ''],
                  ['Por autorizar', c.porAutorizar, 'text-texto-sec'],
                  ['Quedan', c.quedan, `font-semibold ${c.quedan < 0 ? 'text-error' : ''}`],
                ].map(([nombre, valor, clase]) => (
                  <div key={nombre as string} className="flex flex-col">
                    <dt className="text-sm text-texto-sec">{nombre}</dt>
                    <dd className={clase as string}>{monedaAbreviada(valor as number)}</dd>
                  </div>
                ))}
              </dl>
            </li>
          )
        })}
      </ul>
      <div className="hidden @[38rem]:block">
        <div className={`${COLUMNAS_DEPENDENCIA} h-[30px] border-b border-borde px-1.5 text-sm font-medium text-texto-sec`}>
          <span>Nombre</span>
          <span className="text-right">Presupuesto</span>
          <span className="text-right">Ejecutado</span>
          <span className="text-right">Comprometido</span>
          <span className="text-right">Por autorizar</span>
          <span className="text-right">Quedan</span>
        </div>
        {dependencias.map(({ dependencia, capas: c }) => {
          const resaltada = proceso?.ot?.dependenciaId === dependencia?.id
          const enAlertaDep = enAlerta(contrato, c)
          return (
            <div key={dependencia?.id} title={enAlertaDep ? 'En alerta' : undefined} className={`${COLUMNAS_DEPENDENCIA} min-h-9 rounded-lg border-b border-linea px-1.5 py-1 text-sm tabular-nums ${resaltada ? 'bg-marca-suave' : ''}`}>
              <span title={dependencia?.nombre} className={`line-clamp-2 leading-4 ${resaltada ? 'font-semibold' : 'font-medium'}`}>
                {dependencia?.nombre}
                {enAlertaDep && <TextoAlerta />}
              </span>
              <span className="text-right whitespace-nowrap">{monedaAbreviada(c.total)}</span>
              <span className="text-right whitespace-nowrap">{monedaAbreviada(c.ejecutado)}</span>
              <span className="text-right whitespace-nowrap">{monedaAbreviada(c.comprometido)}</span>
              <span className="text-right whitespace-nowrap text-texto-sec">{monedaAbreviada(c.porAutorizar)}</span>
              <span className={`text-right font-semibold whitespace-nowrap ${c.quedan < 0 ? 'text-error' : ''}`}>{monedaAbreviada(c.quedan)}</span>
            </div>
          )
        })}
      </div>
    </div>
  )
}

function BloqueMecanicos({ datos, porMecanico, className = '', enLista }: { datos: Datos; porMecanico: Map<string, number>; className?: string; enLista?: boolean }) {
  if (porMecanico.size === 0) return null
  const ordenados = [...porMecanico.entries()].sort((a, b) => b[1] - a[1])
  // En la página de Finanzas cada mecánico es una fila con su valor a la derecha, como las órdenes por color; así nunca se parte en dos renglones.
  if (enLista) {
    return (
      <div className={`flex flex-col gap-1 ${className}`}>
        <h3 className={ROTULO_SECCION}>Por mecánico (aprobado)</h3>
        <ul>
          {ordenados.map(([id, valor]) => (
            <li key={id} className="flex h-8 items-center justify-between gap-3 border-b border-linea text-sm">
              <span className="truncate font-medium">{datos.mecanicos.find((m) => m.id === id)?.nombre}</span>
              <span className="shrink-0 text-texto-sec tabular-nums">{monedaAbreviada(valor)}</span>
            </li>
          ))}
        </ul>
      </div>
    )
  }
  return (
    <div className={`flex flex-wrap items-center gap-x-3.5 gap-y-1 text-sm ${className}`}>
      <span className="text-sm font-semibold text-texto-sec">Por mecánico (aprobado)</span>
      {[...porMecanico.entries()]
        .sort((a, b) => b[1] - a[1])
        .map(([id, valor]) => (
          <span key={id}>
            <span className="font-medium">{datos.mecanicos.find((m) => m.id === id)?.nombre}</span>
            <span className="ml-[3px] text-texto-sec">{monedaAbreviada(valor)}</span>
          </span>
        ))}
    </div>
  )
}

function BloqueColores({ conteo, alVerOrdenes, unaColumna }: { conteo: Record<ColorSemaforo, number>; alVerOrdenes?: (color?: ColorSemaforo) => void; unaColumna?: boolean }) {
  return (
    <ul className={`grid grid-cols-1 gap-x-5 ${unaColumna ? '' : 'sm:grid-cols-2'}`}>
      {ORDEN_COLORES.map((color) => {
        const contenido = (
          <>
            <span className="flex items-center gap-1.5 whitespace-nowrap">
              <Punto color={color} />
              {NOMBRE_COLOR[color]}
            </span>
            <span className="font-semibold tabular-nums">{conteo[color]}</span>
          </>
        )
        // Sin órdenes de ese color, o sin lista a la que ir, la fila es solo informativa: no es un botón.
        return (
          <li key={color}>
            {alVerOrdenes && conteo[color] > 0 ? (
              <Button onPress={() => alVerOrdenes(color)} className="flex h-8 w-full cursor-pointer items-center justify-between border-b border-linea text-left hover:bg-superficie-suave">
                {contenido}
              </Button>
            ) : (
              <div className="flex h-8 w-full items-center justify-between border-b border-linea">{contenido}</div>
            )}
          </li>
        )
      })}
    </ul>
  )
}

function ListaOrdenes({ datos, ordenes, className = '' }: { datos: Datos; ordenes: Proceso[]; className?: string }) {
  if (ordenes.length === 0) return null
  return (
    <ul className={`@container ${className}`}>
      {ordenes.map((p) => {
        const color = colorSemaforo(p)
        const vehiculo = datos.vehiculos.find((v) => v.id === p.vehiculoId)
        return (
          <li key={p.id} className="grid min-h-8 grid-cols-[20px_52px_minmax(0,1fr)] items-center gap-x-2 border-b border-linea py-1 text-sm @[30rem]:grid-cols-[20px_64px_minmax(0,1fr)_minmax(0,12.5rem)]">
            <span title={NOMBRE_COLOR[color]} className="flex items-center">
              <Punto color={color} />
              <span className="sr-only">{NOMBRE_COLOR[color]}</span>
            </span>
            <span className="font-medium">{p.ot ? `OT ${p.ot.numero}` : 'Sin OT'}</span>
            <span className="break-words @[30rem]:truncate">{vehiculo ? `${vehiculo.placa} ${vehiculo.marca} ${vehiculo.linea}` : ''}</span>
            <span className="col-start-3 text-texto-sec @[30rem]:col-start-auto @[30rem]:truncate">{nombreEstado(p.estado)}</span>
          </li>
        )
      })}
    </ul>
  )
}

// FIN-06 punto 3: semáforo de un contrato en el panel de 540 px de la bandeja (tablero "A. Cuentas en columna").
export function SemaforoContrato({ datos, contrato, proceso, alVerOrdenes, conTitulo }: { datos: Datos; contrato: Contrato; proceso?: Proceso; alVerOrdenes?: (color?: ColorSemaforo) => void; conTitulo?: boolean }) {
  const { capas, alerta, dependencias, porMecanico, conteo, aporte, ordenes } = datosSemaforo(datos, contrato, proceso)
  return (
    <div className="flex flex-col">
      {conTitulo && <TituloContrato texto={nombreContrato(datos, contrato)} alerta={alerta} />}
      {proceso?.ot && aporte && <p className="mt-2 font-medium text-marca-oscuro">{`Esta orden (OT ${proceso.ot.numero}): ${monedaAbreviada(aporte.comprometido)} comprometido, dependencia ${datos.dependencias.find((d) => d.id === proceso.ot?.dependenciaId)?.nombre ?? ''}`}</p>}
      <BarraConAlerta capas={capas} contrato={contrato} className="mt-4" />
      <BarraFacturado capas={capas} facturado={facturadoDelContrato(datos, contrato.id)} className="mt-4" />
      <div className="mt-4">
        <CuentaEnColumna capas={capas} />
      </div>

      <h3 className={`mt-5 ${ROTULO_SECCION}`}>Por dependencia</h3>
      <TablaDependencias contrato={contrato} dependencias={dependencias} proceso={proceso} />

      <BloqueMecanicos datos={datos} porMecanico={porMecanico} className="mt-3.5" />

      <h3 className={`mt-5 ${ROTULO_SECCION}`}>Órdenes por color</h3>
      <BloqueColores conteo={conteo} alVerOrdenes={alVerOrdenes} />
      <ListaOrdenes datos={datos} ordenes={ordenes} className="mt-2" />
      {alVerOrdenes && (
        <div className="mt-4 flex justify-end">
          <Boton onPress={() => alVerOrdenes()}>Ver sus órdenes</Boton>
        </div>
      )}
    </div>
  )
}

// Página Semáforo de saldos en escritorio (tablero "N. Cuenta en una sola línea"): el detalle usa todo el ancho que deja la lista.
export function DetalleContrato({ datos, contrato, alVerOrdenes }: { datos: Datos; contrato: Contrato; alVerOrdenes: (color?: ColorSemaforo) => void }) {
  const { capas, alerta, dependencias, porMecanico, conteo, ordenes } = datosSemaforo(datos, contrato)
  const totalOrdenes = ORDEN_COLORES.reduce((suma, color) => suma + conteo[color], 0)
  return (
    <section aria-label="Semáforo del contrato" className="@container flex min-w-0 flex-col gap-4">
      <div className="flex items-center justify-between gap-4">
        <TituloContrato texto={nombreContrato(datos, contrato)} alerta={alerta} />
        <Boton onPress={() => alVerOrdenes()}>Ver sus órdenes</Boton>
      </div>
      {/* Tablero "W. Dos pestañas": cada pestaña cabe en una pantalla, así la página no se alarga con contratos de muchas dependencias u órdenes. */}
      <Tabs className="flex flex-col gap-5">
        <TabList aria-label="Secciones del semáforo" className="flex gap-6 border-b border-linea">
          <Tab id="cuenta" className={PESTANA}>
            Cuenta y dependencias
          </Tab>
          <Tab id="ordenes" className={PESTANA}>
            Órdenes y mecánicos
            <span className="ml-2 rounded-full bg-superficie-suave px-2 text-sm font-semibold text-texto tabular-nums">{totalOrdenes}</span>
          </Tab>
        </TabList>
        <TabPanel id="cuenta" className="flex flex-col gap-5 outline-none">
          <CuentaEnTarjeta capas={capas} contrato={contrato} facturado={facturadoDelContrato(datos, contrato.id)} />
          <div className="flex flex-col gap-1">
            <h3 className={ROTULO_SECCION}>Por dependencia</h3>
            <TablaDependencias contrato={contrato} dependencias={dependencias} />
          </div>
        </TabPanel>
        <TabPanel id="ordenes" className="grid gap-x-10 gap-y-5 outline-none @[44rem]:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
          <div className="flex flex-col gap-4">
            <div className="flex flex-col gap-1">
              <h3 className={ROTULO_SECCION}>Órdenes por color</h3>
              <BloqueColores conteo={conteo} alVerOrdenes={alVerOrdenes} unaColumna />
            </div>
            <BloqueMecanicos datos={datos} porMecanico={porMecanico} enLista />
          </div>
          <div className="flex flex-col gap-1">
            <h3 className={ROTULO_SECCION}>Órdenes del contrato</h3>
            <ListaOrdenes datos={datos} ordenes={ordenes} />
          </div>
        </TabPanel>
      </Tabs>
    </section>
  )
}

// Título del contrato: con fondo ámbar suave si está en alerta.
export function TituloContrato({ texto, alerta }: { texto: string; alerta: boolean }) {
  return (
    <h2 className="text-lg font-semibold">
      {texto}
      {alerta && <TextoAlerta />}
    </h2>
  )
}

// Anillo del % usado con la marca del % de alerta (rediseño de la lista de la página de Finanzas).
function marcaDelAnillo(porcentaje: number, radio: number) {
  const angulo = (Math.min(Math.max(porcentaje, 0), 100) / 100) * 2 * Math.PI
  return { x: 20 + radio * Math.sin(angulo), y: 20 - radio * Math.cos(angulo) }
}

export function AnilloUso({ usado, alerta, claseFondo = 'stroke-linea' }: { usado: number; alerta: number; claseFondo?: string }) {
  const dentro = marcaDelAnillo(alerta, 12)
  const fuera = marcaDelAnillo(alerta, 20)
  return (
    <span className="relative block size-11 shrink-0">
      <svg viewBox="0 0 40 40" role="img" aria-label={`${usado} % usado, alerta al ${alerta} %`} className="size-11">
        <circle cx="20" cy="20" r="16" fill="none" strokeWidth="4" className={claseFondo} />
        <circle cx="20" cy="20" r="16" fill="none" strokeWidth="4" pathLength="100" strokeDasharray={`${Math.min(usado, 100)} 100`} transform="rotate(-90 20 20)" className="stroke-institucional" />
        <line x1={dentro.x} y1={dentro.y} x2={fuera.x} y2={fuera.y} strokeWidth="2" className="stroke-alerta-texto" />
      </svg>
      <span aria-hidden="true" className="absolute inset-0 flex items-center justify-center text-sm font-semibold tabular-nums">
        {usado}
      </span>
    </span>
  )
}

// Fila de la lista de contratos de la página de Finanzas: anillo, entidad y lo que queda; el número del contrato nunca se recorta.
export function FilaContratoRiel({ datos, contrato, capas, alAbrir, activo }: { datos: Datos; contrato: Contrato; capas: Capas; alAbrir: () => void; activo?: boolean }) {
  const alerta = enAlerta(contrato, capas)
  return (
    <Button onPress={alAbrir} aria-current={activo ? 'true' : undefined} className={`grid w-full cursor-pointer grid-cols-[44px_minmax(0,1fr)] items-center gap-x-3 px-3 py-2.5 text-left   ${activo ? FILA_ELEGIDA : 'hover:bg-superficie-suave'}`}>
      <AnilloUso usado={capas.usado} alerta={contrato.porcentajeAlerta} claseFondo={activo ? 'stroke-superficie' : 'stroke-linea'} />
      <span className="flex min-w-0 flex-col gap-0.5">
        <span className="flex items-baseline justify-between gap-2">
          <span className="truncate font-semibold">
            {datos.entidades.find((e) => e.id === contrato.entidadId)?.nombreCorto ?? ''}
            {alerta && <TextoAlerta />}
          </span>
          <span className={`shrink-0 font-semibold tabular-nums ${capas.quedan < 0 ? 'text-error' : ''}`}>{monedaAbreviada(capas.quedan)}</span>
        </span>
        <span className="flex items-baseline justify-between gap-2 text-sm text-texto-sec">
          <span className="min-w-0 [overflow-wrap:anywhere]">{contrato.numero}</span>
          <span className="shrink-0">quedan</span>
        </span>
      </span>
    </Button>
  )
}

export function FilaContrato({ datos, contrato, capas, alAbrir, activo }: { datos: Datos; contrato: Contrato; capas: Capas; alAbrir: () => void; activo?: boolean }) {
  const alerta = enAlerta(contrato, capas)
  return (
    // Tablero "G. Filas con lo que queda": entidad y número en dos renglones, lo que queda y el % usado a la derecha, barra con la marca de alerta.
    <Button onPress={alAbrir} aria-current={activo ? 'true' : undefined} className={`flex w-full cursor-pointer flex-col gap-2.5 px-3 py-3.5 text-left   ${activo ? FILA_ELEGIDA : 'hover:bg-superficie-suave'}`}>
      <span className="flex items-start justify-between gap-3">
        <span className="flex min-w-0 flex-col gap-0.5">
          <span className="truncate font-semibold">
            {datos.entidades.find((e) => e.id === contrato.entidadId)?.nombreCorto ?? ''}
            {alerta && <TextoAlerta />}
          </span>
          <span className="truncate text-texto-sec">{contrato.numero}</span>
        </span>
        <span className="flex shrink-0 flex-col items-end gap-0.5 tabular-nums">
          <span>
            <span className="text-texto-sec">Quedan </span>
            <span className={`font-semibold ${capas.quedan < 0 ? 'text-error' : ''}`}>{monedaAbreviada(capas.quedan)}</span>
          </span>
          <span className="text-texto-sec">{`${capas.usado} % usado`}</span>
        </span>
      </span>
      <BarraSaldo capas={capas} alto="h-2" alerta={contrato.porcentajeAlerta} className="my-[3px]" />
    </Button>
  )
}

// FIN-06 puntos 2 y 3: panel lateral con los contratos del más usado al menos usado y el semáforo de cada uno.
export function PanelSaldos({
  datos,
  usuario,
  abierto,
  alCerrar,
  contratoId: contratoInicial,
  proceso,
  alVerOrdenes,
}: {
  datos: Datos
  usuario: Usuario
  abierto: boolean
  alCerrar: () => void
  contratoId?: string | null
  proceso?: Proceso
  alVerOrdenes?: (contratoId: string, color?: ColorSemaforo) => void
}) {
  const [elegido, setElegido] = useState<string | null>(contratoInicial ?? null)
  const [busqueda, setBusqueda] = useState('')
  const { propsFondo, propsVentana, claseRebote } = useVentanaBloqueada()
  const contrato = datos.contratos.find((c) => c.id === (elegido ?? contratoInicial))
  const alertaContrato = contrato ? enAlerta(contrato, capasContrato(datos, contrato.id)) : false
  const lista = contratosDelUsuario(datos, usuario)
    .map((c) => ({ contrato: c, capas: capasContrato(datos, c.id) }))
    .filter(({ contrato: c }) => !busqueda.trim() || normalizarTexto(nombreContrato(datos, c)).includes(normalizarTexto(busqueda)))
    .sort((a, b) => b.capas.usado - a.capas.usado)

  return (
    <ModalOverlay isOpen={abierto} onOpenChange={(abrir) => !abrir && alCerrar()} className="ventana-fondo fixed inset-0 z-40 flex justify-end bg-institucional/30" {...propsFondo}>
      <Modal {...propsVentana} className={`ventana-caja flex h-full w-full origin-right flex-col bg-superficie shadow-flota sm:max-w-[540px] ${claseRebote}`}>
        <Dialog className="flex h-full flex-col outline-none">
          <div className="flex items-center justify-between gap-2 border-b border-linea px-5 py-3">
            <div className="flex min-w-0 items-center gap-1">
              {contrato && !contratoInicial && (
                <Button aria-label="Volver a los contratos" onPress={() => setElegido(null)} className="-ml-2 flex size-8 max-sm:size-9  cursor-pointer items-center justify-center rounded-lg text-texto-sec hover:bg-superficie-suave">
                  <ChevronLeft size={20} aria-hidden="true" />
                </Button>
              )}
              <Heading slot="title" className="truncate text-lg font-semibold">
                {contrato ? nombreContrato(datos, contrato) : 'Saldos de mis contratos'}
                {contrato && alertaContrato && <TextoAlerta />}
              </Heading>
            </div>
            <Button aria-label="Cerrar" onPress={alCerrar} className="-mr-2 flex size-8 max-sm:size-9  shrink-0 cursor-pointer items-center justify-center rounded-lg text-texto-sec hover:bg-superficie-suave">
              <X size={20} aria-hidden="true" />
            </Button>
          </div>
          <div className="min-h-0 flex-1 overflow-y-auto px-6 py-4">
            {contrato ? (
              <SemaforoContrato
                datos={datos}
                contrato={contrato}
                proceso={proceso}
                alVerOrdenes={
                  alVerOrdenes
                    ? (color) => {
                        alVerOrdenes(contrato.id, color)
                        alCerrar()
                      }
                    : undefined
                }
              />
            ) : (
              <div className="flex flex-col gap-3">
                <SearchField value={busqueda} onChange={setBusqueda} aria-label="Buscar contrato" className="relative">
                  <Search size={18} className="pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2 text-texto-sec" aria-hidden="true" />
                  <Input placeholder="Buscar contrato" className={`${CAMPO} pr-3 pl-10`} />
                </SearchField>
                <p className="text-sm text-texto-sec">Del más usado al menos usado</p>
                <ul className="flex flex-col border-b border-linea">
                  {lista.map(({ contrato: c, capas }) => (
                    <li key={c.id} className="border-t border-linea">
                      <FilaContrato datos={datos} contrato={c} capas={capas} alAbrir={() => setElegido(c.id)} />
                    </li>
                  ))}
                </ul>
                {lista.length === 0 && <p className="text-texto-sec">No hay contratos que coincidan.</p>}
              </div>
            )}
          </div>
        </Dialog>
      </Modal>
    </ModalOverlay>
  )
}
