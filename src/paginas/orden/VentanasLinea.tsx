import { useState } from 'react'
import { Label, Radio, RadioGroup } from 'react-aria-components'
import { TriangleAlert } from 'lucide-react'
import { ZonaAdjuntar } from '../../componentes/Archivos'
import { AreaTexto } from '../../componentes/AreaTexto'
import { mostrarAviso } from '../../componentes/Avisos'
import { Boton } from '../../componentes/Boton'
import { Campo } from '../../componentes/Campo'
import { Seleccion } from '../../componentes/Seleccion'
import { Ventana } from '../../componentes/Ventana'
import { VentanaMotivo } from '../../componentes/VentanaMotivo'
import {
  agregarLinea,
  ajustarLinea,
  ajustarValorLinea,
  cambiarDependencia,
  cambiarMecanicoLineas,
  modificarNoContemplado,
  modoEdicionLinea,
  retirarLinea,
} from '../../datos/acciones'
import { useAlmacen } from '../../datos/almacen'
import { capasContrato, efectoEnElSaldo } from '../../datos/saldos'
import type { Archivo, Datos, Diagnostico, LineaOrden, Proceso, Usuario } from '../../datos/tipos'
import { fecha, moneda, monedaAbreviada } from '../../utiles/formato'
import { existeEnOferta, itemsAplicables } from './oferta'

interface Base {
  datos: Datos
  proceso: Proceso
  alCerrar: () => void
}

function totalConIva(cantidad: number, valor: number, iva: number) {
  return Math.round(cantidad * valor * (1 + iva / 100))
}

function numeroDe(texto: string): number {
  return Number(texto.replace(',', '.'))
}

// OT-01 punto 14 y FIN-06 punto 8: antes de guardar la línea se avisa si la orden supera el saldo.
export function EfectoEnElSaldo({ datos, proceso, valor }: { datos: Datos; proceso: Proceso; valor: number }) {
  if (!proceso.ot || valor <= 0) return null
  const efecto = efectoEnElSaldo(datos, proceso, valor)
  if (!efecto.supera) return null
  const dependencia = datos.dependencias.find((d) => d.id === proceso.ot?.dependenciaId)?.nombre
  const contrato = datos.contratos.find((c) => c.id === proceso.ot?.contratoId)
  return (
    <p role="alert" className="flex items-start gap-1.5 text-sm font-semibold text-alerta-texto">
      <TriangleAlert size={16} className="mt-0.5 shrink-0" aria-hidden="true" />
      {`La orden supera el saldo disponible de ${efecto.contratoSiAprueba < 0 ? `el contrato ${contrato?.numero}` : dependencia}`}
    </p>
  )
}

// OT-01 punto 12 y PRF-01: no contemplado con tipo, descripción, cantidad, valor, IVA, justificación, diagnóstico y tres cotizaciones.
export function NoContemplado({ datos, usuario, proceso, alCerrar, diagnostico, mecanicoId, razon, descripcionInicial = '', linea }: Base & { usuario: Usuario; diagnostico?: Diagnostico; mecanicoId: string; razon?: string; descripcionInicial?: string; linea?: LineaOrden }) {
  const ejecutar = useAlmacen((estado) => estado.ejecutar)
  const diagnosticos = proceso.diagnosticos.filter((d) => d.estado === 'registrado')
  // Con "linea" la ventana modifica ese no contemplado: abre con lo registrado y guarda sobre la misma línea.
  const [tipo, setTipo] = useState<'mano_obra' | 'repuesto' | null>(linea?.tipo ?? null)
  const [descripcion, setDescripcion] = useState(linea?.descripcion ?? descripcionInicial)
  const [cantidad, setCantidad] = useState(linea ? String(linea.cantidad).replace('.', ',') : '1')
  const [valor, setValor] = useState(linea ? String(linea.valorUnitario) : '')
  const [iva, setIva] = useState(String(linea?.iva ?? 19))
  const [justificacion, setJustificacion] = useState(linea?.noContemplado?.justificacion ?? '')
  const [diagnosticoId, setDiagnosticoId] = useState<string | null>(linea?.diagnosticoId ?? diagnostico?.id ?? null)
  const [cotizaciones, setCotizaciones] = useState<Archivo[]>(linea?.noContemplado?.cotizaciones ?? [])
  const existente = existeEnOferta(itemsAplicables(datos, proceso), descripcion)
  const nCantidad = numeroDe(cantidad)
  const nValor = Number(valor)
  const nIva = Number(iva)
  const ivaValido = iva !== '' && nIva >= 0 && nIva <= 100
  const completo = Boolean(tipo && descripcion.trim() && !existente && nCantidad > 0 && nValor > 0 && ivaValido && justificacion.trim() && diagnosticoId && cotizaciones.length >= 3)
  const total = nCantidad > 0 && nValor > 0 && ivaValido ? totalConIva(nCantidad, nValor, nIva) : 0

  return (
    <Ventana
      abierta
      alCerrar={alCerrar}
      titulo={linea ? 'Modificar no contemplado en la oferta' : 'No contemplado en la oferta'}
      ancho="mediana"
      acciones={
        <>
          <Boton variante="secundario" onPress={alCerrar}>
            Cancelar
          </Boton>
          <Boton
            isDisabled={!completo}
            onPress={() => {
              if (linea) {
                ejecutar((d, ctx) =>
                  modificarNoContemplado(d, ctx, proceso.id, linea.id, {
                    descripcion: descripcion.trim(),
                    tipo: tipo!,
                    cantidad: nCantidad,
                    valorUnitario: nValor,
                    iva: nIva,
                    diagnosticoId: diagnosticoId ?? undefined,
                    noContemplado: { justificacion: justificacion.trim(), cotizaciones },
                  }),
                )
                mostrarAviso('exito', 'Cambios guardados')
                alCerrar()
                return
              }
              ejecutar((d, ctx) =>
                agregarLinea(d, ctx, proceso.id, {
                  origen: 'no_contemplado',
                  descripcion: descripcion.trim(),
                  tipo: tipo!,
                  unidad: 'UN',
                  cantidad: nCantidad,
                  valorUnitario: nValor,
                  iva: nIva,
                  diagnosticoId: diagnosticoId ?? undefined,
                  mecanicoId,
                  razonCambio: razon,
                  noContemplado: { justificacion: justificacion.trim(), cotizaciones },
                }),
              )
              mostrarAviso('exito', 'No contemplado agregado. Queda pendiente de soporte')
              alCerrar()
            }}
          >
            {linea ? 'Guardar' : 'Agregar'}
          </Boton>
        </>
      }
    >
      <div className="flex flex-col gap-4">
        <p className="text-texto-sec">Confirme que la oferta no tenga un concepto equivalente</p>
        <RadioGroup value={tipo} onChange={(v) => setTipo(v as 'mano_obra' | 'repuesto')} isRequired orientation="horizontal" className="flex flex-col gap-1.5">
          <Label className="font-medium">
            Tipo<span aria-hidden="true"> *</span>
          </Label>
          <div className="flex gap-6">
            {[
              ['mano_obra', 'Trabajo'],
              ['repuesto', 'Repuesto'],
            ].map(([id, nombre]) => (
              <Radio key={id} value={id} className="group flex min-h-8 max-sm:min-h-9  cursor-pointer items-center gap-2">
                <span className="flex size-5 items-center justify-center rounded-full border-2 border-borde group-data-[selected]:border-marca">
                  <span className="hidden size-2.5 rounded-full bg-marca group-data-[selected]:block" />
                </span>
                {nombre}
              </Radio>
            ))}
          </div>
        </RadioGroup>
        <Campo
          nombre="descripcion"
          etiqueta="Descripción"
          obligatorio
          valor={descripcion}
          alCambiar={setDescripcion}
          maximo={120}
          error={existente ? `Ya existe en la oferta como ${existente.codigo} ${existente.descripcion}. Agréguelo desde la oferta.` : undefined}
        />
        <div className="fila-campos sm:grid-cols-3">
          <Campo nombre="cantidad-nc" etiqueta="Cantidad" obligatorio valor={cantidad} alCambiar={(v) => setCantidad(v.replace(/[^\d,.]/g, ''))} modoTeclado="numeric" maximo={6} />
          <Campo nombre="valor-nc" etiqueta="Valor propuesto sin IVA" obligatorio valor={valor} alCambiar={(v) => setValor(v.replace(/\D/g, ''))} modoTeclado="numeric" maximo={11} descripcion={nValor > 0 ? moneda(nValor) : 'Valor unitario en pesos'} />
          <Campo nombre="iva-nc" etiqueta="IVA (%)" obligatorio valor={iva} alCambiar={(v) => setIva(v.replace(/\D/g, ''))} modoTeclado="numeric" maximo={3} error={iva !== '' && !ivaValido ? 'Entre 0 y 100' : undefined} />
        </div>
        <AreaTexto etiqueta="Justificación técnica" obligatorio valor={justificacion} alCambiar={setJustificacion} />
        <Seleccion etiqueta="Diagnóstico de origen" obligatorio opciones={diagnosticos.map((d) => ({ id: d.id, nombre: `Diagnóstico ${d.numero}, ${fecha(d.fechaRegistro ?? d.fechaAutorizacion)}` }))} valor={diagnosticoId} alCambiar={setDiagnosticoId} />
        <ZonaAdjuntar etiqueta={`Cotizaciones (${Math.min(cotizaciones.length, 3)} de 3)`} clase="soporte" obligatorio archivos={cotizaciones} alCambiar={setCotizaciones} usuarioId={usuario.id} />
        {total > 0 && (
          <>
            <p className="text-right">
              <span className="text-texto-sec">Total con IVA: </span>
              <span className="font-semibold">{moneda(total)}</span>
            </p>
          </>
        )}
      </div>
    </Ventana>
  )
}

// OT-03 puntos 2 y 4: ajuste de cantidad y observación; con motivo después de la autorización.
export function AjustarLinea({ proceso, alCerrar, linea, cantidadInicial }: Base & { linea: LineaOrden; cantidadInicial?: string }) {
  const ejecutar = useAlmacen((estado) => estado.ejecutar)
  const conMotivo = modoEdicionLinea(proceso, linea) === 'con_motivo'
  const [cantidad, setCantidad] = useState(cantidadInicial ?? String(linea.cantidad))
  const [observacion, setObservacion] = useState(linea.observacion ?? '')
  const [motivo, setMotivo] = useState('')
  const n = numeroDe(cantidad)
  const aumenta = conMotivo && n > linea.cantidad
  const completo = n > 0 && !aumenta && (!conMotivo || motivo.trim().length > 0)
  return (
    <Ventana
      abierta
      alCerrar={alCerrar}
      titulo={`Ajustar ${linea.descripcion.toLowerCase()}`}
      acciones={
        <>
          <Boton variante="secundario" onPress={alCerrar}>
            Cancelar
          </Boton>
          <Boton
            isDisabled={!completo}
            onPress={() => {
              ejecutar((d, ctx) => ajustarLinea(d, ctx, proceso.id, linea.id, { cantidad: n, observacion: observacion.trim() || undefined }, conMotivo ? motivo.trim() : undefined))
              mostrarAviso('exito', 'Trabajo o repuesto ajustado')
              alCerrar()
            }}
          >
            Guardar
          </Boton>
        </>
      }
    >
      <div className="flex flex-col gap-4">
        <div className="fila-campos sm:grid-cols-[10rem_1fr]">
          <Campo nombre="cantidad-ajuste" etiqueta="Cantidad" obligatorio valor={cantidad} alCambiar={(v) => setCantidad(v.replace(/[^\d,.]/g, ''))} modoTeclado="numeric" maximo={6} error={aumenta ? 'Solo puede reducirlo. Para aumentar, agregue otro trabajo o repuesto' : undefined} />
          <Campo nombre="observacion-ajuste" etiqueta="Observación" valor={observacion} alCambiar={setObservacion} maximo={150} descripcion="Opcional" />
        </div>
        {n > 0 && (
          <p>
            <span className="text-texto-sec">Total con IVA: </span>
            <span className="font-semibold">{moneda(totalConIva(n, linea.valorUnitario, linea.iva))}</span>
          </p>
        )}
        {conMotivo && <AreaTexto etiqueta="Motivo" obligatorio valor={motivo} alCambiar={setMotivo} />}
      </div>
    </Ventana>
  )
}

// OT-03 punto 4 (valor): ajuste del valor unitario de una línea aprobada, con motivo; solo si el contrato lo permite o la línea es no contemplada.
export function AjustarValor({ proceso, alCerrar, linea }: Base & { linea: LineaOrden }) {
  const ejecutar = useAlmacen((estado) => estado.ejecutar)
  const [valor, setValor] = useState(String(linea.valorUnitario))
  const [motivo, setMotivo] = useState('')
  const n = Number(valor)
  const completo = n > 0 && n !== linea.valorUnitario && motivo.trim().length > 0
  return (
    <Ventana
      abierta
      alCerrar={alCerrar}
      titulo={`Ajustar el valor de ${linea.descripcion.toLowerCase()}`}
      acciones={
        <>
          <Boton variante="secundario" onPress={alCerrar}>
            Cancelar
          </Boton>
          <Boton
            isDisabled={!completo}
            onPress={() => {
              ejecutar((d, ctx) => ajustarValorLinea(d, ctx, proceso.id, linea.id, n, motivo.trim()))
              mostrarAviso('exito', 'Valor ajustado')
              alCerrar()
            }}
          >
            Guardar
          </Boton>
        </>
      }
    >
      <div className="flex flex-col gap-4">
        <p className="text-sm text-texto-sec">{`Valor aprobado actual: ${moneda(linea.valorUnitario)} sin IVA`}</p>
        <div className="sm:w-56">
          <Campo nombre="valor-ajuste" etiqueta="Valor unitario sin IVA" obligatorio valor={valor} alCambiar={(v) => setValor(v.replace(/\D/g, ''))} modoTeclado="numeric" maximo={9} />
        </div>
        {n > 0 && (
          <p>
            <span className="text-texto-sec">Total con IVA: </span>
            <span className="font-semibold">{moneda(totalConIva(linea.cantidadAprobada ?? linea.cantidad, n, linea.iva))}</span>
          </p>
        )}
        <AreaTexto etiqueta="Motivo" obligatorio valor={motivo} alCambiar={setMotivo} />
      </div>
    </Ventana>
  )
}

export function RetirarLinea({ usuario, proceso, alCerrar, linea }: Base & { usuario: Usuario; linea: LineaOrden }) {
  const ejecutar = useAlmacen((estado) => estado.ejecutar)
  const conMotivo = modoEdicionLinea(proceso, linea) === 'con_motivo'
  const confirmar = (motivo?: string) => {
    ejecutar((d, ctx) => retirarLinea(d, ctx, proceso.id, linea.id, motivo))
    mostrarAviso('exito', 'Trabajo o repuesto retirado')
    alCerrar()
  }
  if (conMotivo) {
    return (
      <VentanaMotivo
        abierta
        alCerrar={alCerrar}
        titulo={`Retirar ${linea.descripcion.toLowerCase()}`}
        usuarioId={usuario.id}
        peligro
        textoConfirmar="Retirar"
        alConfirmar={({ motivo }) => confirmar(motivo)}
      />
    )
  }
  return (
    <Ventana
      abierta
      alCerrar={alCerrar}
      titulo={`¿Retirar ${linea.descripcion.toLowerCase()}?`}
      alerta
      acciones={
        <>
          <Boton variante="secundario" onPress={alCerrar}>
            Cancelar
          </Boton>
          <Boton variante="peligro" onPress={() => confirmar()}>
            Retirar
          </Boton>
        </>
      }
    >
    </Ventana>
  )
}

// OT-02 puntos 4 a 6: cambio del mecánico de una línea o de las seleccionadas, con razón obligatoria.
export function CambiarMecanico({ datos, usuario, proceso, alCerrar, lineas, nuevoInicial, alTerminar }: Base & { usuario: Usuario; lineas: LineaOrden[]; nuevoInicial?: string; alTerminar?: () => void }) {
  const ejecutar = useAlmacen((estado) => estado.ejecutar)
  const [nuevo, setNuevo] = useState<string | null>(nuevoInicial ?? null)
  const nombre = (id?: string | null) => datos.mecanicos.find((m) => m.id === id)?.nombre ?? ''
  const anteriores = [...new Set(lineas.map((l) => l.mecanicoId))]
  const anterior = anteriores.map(nombre).join(', ')
  const despuesDeReparar = ['en_reparacion', 'en_control_calidad', 'listo_entrega', 'entregado'].includes(proceso.estado)
  const titulo = lineas.length === 1 ? `Cambiar mecánico de ${lineas[0].descripcion.toLowerCase()}` : `Cambiar mecánico de ${lineas.length} trabajos y repuestos`
  return (
    <VentanaMotivo
      abierta
      alCerrar={alCerrar}
      titulo={titulo}
      anterior={anterior}
      nuevo={
        <Seleccion
          etiqueta="Nuevo mecánico"
          etiquetaVisible={false}
          opciones={datos.mecanicos.filter((m) => m.activo).map((m) => ({ id: m.id, nombre: m.nombre }))}
          valor={nuevo}
          alCambiar={setNuevo}
        />
      }
      aviso={despuesDeReparar && nuevo ? `Se liquidará a ${nombre(nuevo)}` : undefined}
      etiquetaMotivo="Razón del cambio"
      usuarioId={usuario.id}
      confirmarHabilitado={Boolean(nuevo) && !(anteriores.length === 1 && anteriores[0] === nuevo)}
      alConfirmar={({ motivo }) => {
        if (!nuevo) return
        ejecutar((d, ctx) => cambiarMecanicoLineas(d, ctx, proceso.id, lineas.map((l) => l.id), nuevo, motivo))
        mostrarAviso('exito', `Mecánico cambiado a ${nombre(nuevo)}`)
        alTerminar?.()
        alCerrar()
      }}
    />
  )
}

export function CambiarDependencia({ datos, usuario, proceso, alCerrar }: Base & { usuario: Usuario }) {
  const ejecutar = useAlmacen((estado) => estado.ejecutar)
  const ot = proceso.ot!
  const [nueva, setNueva] = useState<string | null>(null)
  const opciones = datos.subpresupuestos
    .filter((s) => s.contratoId === ot.contratoId)
    .map((s) => {
      const capas = capasContrato(datos, ot.contratoId, s.dependenciaId)
      return { id: s.dependenciaId, nombre: `${datos.dependencias.find((d) => d.id === s.dependenciaId)?.nombre}, quedan ${monedaAbreviada(capas.quedan)}` }
    })
  return (
    <VentanaMotivo
      abierta
      alCerrar={alCerrar}
      titulo="Cambiar dependencia"
      anterior={datos.dependencias.find((d) => d.id === ot.dependenciaId)?.nombre ?? ''}
      nuevo={<Seleccion etiqueta="Nueva dependencia" etiquetaVisible={false} opciones={opciones.filter((o) => o.id !== ot.dependenciaId)} valor={nueva} alCambiar={setNueva} />}
      usuarioId={usuario.id}
      confirmarHabilitado={Boolean(nueva)}
      alConfirmar={({ motivo }) => {
        if (!nueva) return
        ejecutar((d, ctx) => cambiarDependencia(d, ctx, proceso.id, nueva, motivo))
        mostrarAviso('exito', 'Dependencia cambiada')
        alCerrar()
      }}
    />
  )
}
