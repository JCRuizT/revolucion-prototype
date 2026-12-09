import { useEffect, useState, type ReactNode } from 'react'
import { Pencil, Plus, X } from 'lucide-react'
import { Button, Tab, TabList, TabPanel, Tabs } from 'react-aria-components'
import { mostrarAviso } from '../../componentes/Avisos'
import { Boton } from '../../componentes/Boton'
import { Campo } from '../../componentes/Campo'
import { Casilla } from '../../componentes/Casilla'
import { Seleccion } from '../../componentes/Seleccion'
import { Ventana } from '../../componentes/Ventana'
import { useConfirmar } from '../../componentes/VentanaConfirmar'
import { useAlmacen, useUsuarioActual } from '../../datos/almacen'
import {
  asignarCosto,
  asignarEstampilla,
  contratosConConcepto,
  filasSubpresupuesto,
  guardarConcepto,
  guardarParametroGlobal,
  guardarSubpresupuesto,
  modificarCosto,
  modificarEstampilla,
  retirarCosto,
  retirarEstampilla,
  tasaAplicable,
  type ValoresConcepto,
} from '../../datos/contabilidad'
import { puede } from '../../datos/permisos'
import type { ConceptoContable, CostoTransversal, Datos, EstampillaContrato, ParametroGlobal } from '../../datos/tipos'
import { hoyLocal, moneda } from '../../utiles/formato'
import { CampoFecha, CampoNumero, fechaDia } from '../facturacion/Piezas'
import { TablaFicha } from '../maestras/Comunes'
import { AREA_DE_TEXTO, PESTANA } from '../../componentes/estilos'
import { EstadoVacio } from '../../componentes/EstadoVacio'

const porcentaje = (valor: number) => `${String(valor).replace('.', ',')} %`
const nombreContrato = (datos: Datos, id: string) => datos.contratos.find((c) => c.id === id)?.numero ?? ''
const entidadDeContrato = (datos: Datos, id: string) => datos.entidades.find((e) => e.id === datos.contratos.find((c) => c.id === id)?.entidadId)?.nombreCorto ?? ''


function BotonIcono({ etiqueta, alPresionar, children }: { etiqueta: string; alPresionar: () => void; children: ReactNode }) {
  return (
    <Button aria-label={etiqueta} onPress={alPresionar} className="inline-flex size-8 max-sm:size-9  cursor-pointer items-center justify-center rounded-lg text-marca hover:bg-marca-suave">
      {children}
    </Button>
  )
}

function FiltroContrato({ valor, alCambiar }: { valor: string; alCambiar: (valor: string) => void }) {
  const datos = useAlmacen((estado) => estado.datos)
  return <Seleccion etiqueta="Contrato" etiquetaVisible={false} opciones={[{ id: 'todos', nombre: 'Todos los contratos' }, ...datos.contratos.map((c) => ({ id: c.id, nombre: c.numero }))]} valor={valor} alCambiar={alCambiar} className="w-full sm:w-64" />
}

// Cada pestaña es una lista con su acción; solo se muestran las de la entrada del menú y las funcionalidades que el usuario tiene.
const SECCIONES = {
  catalogo: { nombre: 'Catálogo contable', pestanas: ['globales', 'conceptos'] },
  contrato: { nombre: 'Parámetros por contrato', pestanas: ['costos', 'subpresupuesto', 'estampillas'] },
}

export function ParametrosContables({ seccion }: { seccion: keyof typeof SECCIONES }) {
  const usuario = useUsuarioActual()
  const { nombre, pestanas: delaSeccion } = SECCIONES[seccion]
  useEffect(() => {
    document.title = nombre
  }, [nombre])
  const pestanas = [
    { id: 'globales', nombre: 'Parámetros globales', permiso: 'contable_globales', contenido: <PestanaGlobales /> },
    { id: 'conceptos', nombre: 'Conceptos', permiso: 'contable_conceptos', contenido: <PestanaConceptos /> },
    { id: 'costos', nombre: 'Costos transversales', permiso: 'contable_costos', contenido: <PestanaCostos /> },
    { id: 'subpresupuesto', nombre: 'Subpresupuesto', permiso: 'contable_subpresupuesto', contenido: <PestanaSubpresupuesto /> },
    { id: 'estampillas', nombre: 'Estampillas', permiso: 'contable_estampillas', contenido: <PestanaEstampillas /> },
  ].filter((p) => delaSeccion.includes(p.id) && puede(usuario, p.permiso))
  if (pestanas.length === 0) return null
  return (
    <div className="flex min-h-0 flex-1 flex-col gap-3">
      <h1 className="sr-only">{nombre}</h1>
      <Tabs className="flex min-h-0 flex-1 flex-col overflow-clip rounded-xl border border-linea bg-superficie">
        <TabList aria-label={nombre} className="pestanas-desplazables pestanas-repartidas flex shrink-0 overflow-x-auto border-b border-linea pl-2 max-sm:px-1 lg:pl-4">
          {pestanas.map((p) => (
            <Tab key={p.id} id={p.id} className={PESTANA}>
              {p.nombre}
            </Tab>
          ))}
        </TabList>
        {pestanas.map((p) => (
          <TabPanel key={p.id} id={p.id} className="flex min-h-0 flex-1 flex-col gap-3 overflow-auto px-4 py-4 outline-none lg:px-6">
            {p.contenido}
          </TabPanel>
        ))}
      </Tabs>
    </div>
  )
}

function BarraPestana({ children }: { children?: ReactNode }) {
  return (
    <div className="flex flex-wrap items-center justify-end gap-2">
      {children}
    </div>
  )
}

// ---------- Parámetros globales ----------

function PestanaGlobales() {
  const datos = useAlmacen((estado) => estado.datos)
  const usuario = useUsuarioActual()
  const [edicion, setEdicion] = useState<ParametroGlobal | 'nuevo' | null>(null)
  const crea = puede(usuario, 'contable_globales', 'crear')
  const modifica = puede(usuario, 'contable_globales', 'modificar')
  return (
    <>
      <BarraPestana>
        {crea && (
          <Boton onPress={() => setEdicion('nuevo')}>
            <Plus size={18} aria-hidden="true" />
            Nuevo parámetro
          </Boton>
        )}
      </BarraPestana>
      <TablaFicha
        marco
        filas={datos.parametrosGlobales}
        clave={(p) => p.id}
        vacio="Todavía no hay parámetros"
        columnas={[
          { titulo: 'Nombre del impuesto', celda: (p) => <span className="font-medium">{p.nombre}</span>, ajustar: true },
          { titulo: 'Descripción', celda: (p) => p.descripcion ?? '', ajustar: true },
          { titulo: 'Valor porcentual', celda: (p) => porcentaje(p.porcentaje) },
          { titulo: 'Acciones', acciones: true, celda: (p) => (modifica ? <BotonIcono etiqueta={`Modificar ${p.nombre}`} alPresionar={() => setEdicion(p)}><Pencil size={16} aria-hidden="true" /></BotonIcono> : null) },
        ]}
      />
      {edicion && <VentanaParametro inicial={edicion === 'nuevo' ? null : edicion} alCerrar={() => setEdicion(null)} />}
    </>
  )
}

function VentanaParametro({ inicial, alCerrar }: { inicial: ParametroGlobal | null; alCerrar: () => void }) {
  const datos = useAlmacen((estado) => estado.datos)
  const ejecutar = useAlmacen((estado) => estado.ejecutar)
  const [nombre, setNombre] = useState(inicial?.nombre ?? '')
  const [descripcion, setDescripcion] = useState(inicial?.descripcion ?? '')
  const [valor, setValor] = useState(inicial?.porcentaje ?? 0)
  const [intento, setIntento] = useState(false)
  const repetido = datos.parametrosGlobales.some((p) => p.id !== inicial?.id && p.nombre.trim().toLowerCase() === nombre.trim().toLowerCase())
  const errorNombre = !nombre.trim() ? 'Escriba el nombre del impuesto' : repetido ? 'Ya existe un parámetro con este nombre' : undefined
  const errorValor = valor <= 0 || valor > 100 ? 'Escriba un porcentaje entre 0 y 100' : undefined
  return (
    <Ventana
      abierta
      alCerrar={alCerrar}
      titulo={inicial ? 'Modificar parámetro global' : 'Nuevo parámetro global'}
      acciones={
        <>
          <Boton variante="secundario" onPress={alCerrar}>
            Cancelar
          </Boton>
          <Boton
            onPress={() => {
              setIntento(true)
              if (errorNombre || errorValor) return
              ejecutar((d) => guardarParametroGlobal(d, { nombre, descripcion, porcentaje: valor }, inicial?.id))
              mostrarAviso('exito', inicial ? 'Parámetro modificado' : 'Parámetro creado')
              alCerrar()
            }}
          >
            Guardar
          </Boton>
        </>
      }
    >
      <div className="flex flex-col gap-4">
        <Campo nombre="nombre" etiqueta="Nombre del impuesto" obligatorio valor={nombre} alCambiar={setNombre} maximo={80} error={intento ? errorNombre : undefined} />
        <label className="flex flex-col gap-1.5">
          <span className="font-medium">
            Descripción del impuesto <span className="font-normal text-texto-sec">(opcional)</span>
          </span>
          <textarea value={descripcion} onChange={(e) => setDescripcion(e.target.value)} rows={3} maxLength={250} className={AREA_DE_TEXTO} />
        </label>
        <label className="flex flex-col gap-1.5">
          <span className="font-medium">
            Valor porcentual <span aria-hidden="true">*</span>
          </span>
          <CampoNumero etiqueta="Valor porcentual" valor={valor} alCambiar={setValor} maximo={6} decimales error={intento ? errorValor : undefined} />
        </label>
      </div>
    </Ventana>
  )
}

// ---------- Catálogo de conceptos ----------

function PestanaConceptos() {
  const datos = useAlmacen((estado) => estado.datos)
  const usuario = useUsuarioActual()
  const [edicion, setEdicion] = useState<ConceptoContable | 'nuevo' | null>(null)
  const crea = puede(usuario, 'contable_conceptos', 'crear')
  const modifica = puede(usuario, 'contable_conceptos', 'modificar')
  return (
    <>
      <BarraPestana>
        {crea && (
          <Boton onPress={() => setEdicion('nuevo')}>
            <Plus size={18} aria-hidden="true" />
            Nuevo concepto
          </Boton>
        )}
      </BarraPestana>
      <TablaFicha
        marco
        filas={datos.conceptos}
        clave={(c) => c.id}
        vacio="Todavía no hay conceptos"
        columnas={[
          { titulo: 'Concepto', celda: (c) => <span className="font-medium">{c.concepto}</span>, ajustar: true },
          { titulo: 'Familia', celda: (c) => c.familia, ajustar: true },
          { titulo: 'Ámbito', celda: (c) => c.ambito, ajustar: true },
          { titulo: 'Territorio', celda: (c) => c.territorio },
          { titulo: 'Base de cálculo', celda: (c) => c.base, ajustar: true },
          { titulo: 'Tasa', celda: (c) => porcentaje(c.tasa) },
          { titulo: 'Vigente desde', celda: (c) => fechaDia(c.desde) },
          { titulo: 'Vigente hasta', celda: (c) => (c.hasta ? fechaDia(c.hasta) : 'Sin fecha final') },
          { titulo: 'Acciones', acciones: true, celda: (c) => (modifica ? <BotonIcono etiqueta={`Modificar ${c.concepto}`} alPresionar={() => setEdicion(c)}><Pencil size={16} aria-hidden="true" /></BotonIcono> : null) },
        ]}
      />
      {edicion && <VentanaConcepto inicial={edicion === 'nuevo' ? null : edicion} alCerrar={() => setEdicion(null)} />}
    </>
  )
}

function VentanaConcepto({ inicial, alCerrar }: { inicial: ConceptoContable | null; alCerrar: () => void }) {
  const datos = useAlmacen((estado) => estado.datos)
  const ejecutar = useAlmacen((estado) => estado.ejecutar)
  const [valores, setValores] = useState<ValoresConcepto>({
    familia: inicial?.familia ?? '',
    concepto: inicial?.concepto ?? '',
    ambito: inicial?.ambito ?? '',
    territorio: inicial?.territorio ?? '',
    base: inicial?.base ?? '',
    tasa: inicial?.tasa ?? 0,
    fundamento: inicial?.fundamento ?? '',
    desde: inicial?.desde ?? hoyLocal(),
    hasta: inicial?.hasta ?? '',
    notas: inicial?.notas ?? '',
  })
  const [aplicar, setAplicar] = useState(false)
  const [intento, setIntento] = useState(false)
  const poner = <K extends keyof ValoresConcepto>(clave: K, valor: ValoresConcepto[K]) => setValores((v) => ({ ...v, [clave]: valor }))
  const contratos = inicial ? contratosConConcepto(datos, inicial.id) : 0
  const errores = {
    familia: !valores.familia.trim() ? 'Escriba la familia' : undefined,
    concepto: !valores.concepto.trim() ? 'Escriba el concepto' : undefined,
    base: !valores.base.trim() ? 'Escriba la base de cálculo' : undefined,
    tasa: valores.tasa < 0 || valores.tasa > 100 ? 'Escriba una tasa entre 0 y 100' : undefined,
    desde: !valores.desde ? 'Elija la fecha desde la que rige' : undefined,
    hasta: valores.hasta && valores.hasta < valores.desde ? 'La fecha final no puede ser anterior a la inicial' : undefined,
  }
  const hayErrores = Object.values(errores).some(Boolean)
  const ver = <K extends keyof typeof errores>(clave: K) => (intento ? errores[clave] : undefined)
  return (
    <Ventana
      abierta
      alCerrar={alCerrar}
      titulo={inicial ? 'Modificar concepto' : 'Nuevo concepto'}
      ancho="mediana"
      acciones={
        <>
          <Boton variante="secundario" onPress={alCerrar}>
            Cancelar
          </Boton>
          <Boton
            onPress={() => {
              setIntento(true)
              if (hayErrores) return
              ejecutar((d) => guardarConcepto(d, valores, inicial?.id, aplicar))
              mostrarAviso('exito', inicial ? 'Concepto modificado' : 'Concepto creado')
              alCerrar()
            }}
          >
            Guardar
          </Boton>
        </>
      }
    >
      <div className="flex flex-col gap-4">
        <div className="fila-campos sm:grid-cols-2">
          <Campo nombre="familia" etiqueta="Familia" obligatorio valor={valores.familia} alCambiar={(v) => poner('familia', v)} maximo={60} error={ver('familia')} />
          <Campo nombre="concepto" etiqueta="Concepto" obligatorio valor={valores.concepto} alCambiar={(v) => poner('concepto', v)} maximo={80} error={ver('concepto')} />
          <Campo nombre="ambito" etiqueta="Ámbito" valor={valores.ambito} alCambiar={(v) => poner('ambito', v)} maximo={80} />
          <Campo nombre="territorio" etiqueta="Territorio" valor={valores.territorio} alCambiar={(v) => poner('territorio', v)} maximo={60} />
          <Campo nombre="base" etiqueta="Base de cálculo" obligatorio valor={valores.base} alCambiar={(v) => poner('base', v)} maximo={80} error={ver('base')} />
          <label className="campo-form flex flex-col gap-1.5">
            <span className="campo-rotulo font-medium">
              Tasa <span aria-hidden="true">*</span>
            </span>
            <CampoNumero etiqueta="Tasa" valor={valores.tasa} alCambiar={(v) => poner('tasa', v)} maximo={6} decimales error={ver('tasa')} />
          </label>
          <CampoFecha etiqueta="Vigente desde" valor={valores.desde} alCambiar={(v) => poner('desde', v)} obligatorio error={ver('desde')} />
          <CampoFecha etiqueta="Vigente hasta" valor={valores.hasta ?? ''} alCambiar={(v) => poner('hasta', v)} error={ver('hasta')} />
        </div>
        <label className="flex flex-col gap-1.5">
          <span className="font-medium">
            Fundamento normativo <span className="font-normal text-texto-sec">(opcional)</span>
          </span>
          <textarea value={valores.fundamento} onChange={(e) => poner('fundamento', e.target.value)} rows={2} maxLength={250} className={AREA_DE_TEXTO} />
        </label>
        <label className="flex flex-col gap-1.5">
          <span className="font-medium">
            Notas <span className="font-normal text-texto-sec">(opcional)</span>
          </span>
          <textarea value={valores.notas} onChange={(e) => poner('notas', e.target.value)} rows={2} maxLength={250} className={AREA_DE_TEXTO} />
        </label>
        {inicial && contratos > 0 && (
          <div className="flex flex-col gap-2 rounded-xl border border-linea px-4 py-3">
            <p>{`Este concepto está asignado a ${contratos} ${contratos === 1 ? 'contrato' : 'contratos'}`}</p>
            <Casilla marcada={aplicar} alCambiar={setAplicar}>
              Aplicar el cambio también a los contratos que ya lo tienen
            </Casilla>
          </div>
        )}
      </div>
    </Ventana>
  )
}

// ---------- Costos transversales por contrato ----------

function PestanaCostos() {
  const datos = useAlmacen((estado) => estado.datos)
  const ejecutar = useAlmacen((estado) => estado.ejecutar)
  const [contrato, setContrato] = useState('todos')
  const [edicion, setEdicion] = useState<CostoTransversal | 'nuevo' | null>(null)
  const { pedir, ventana: confirmacion } = useConfirmar()
  const filas = datos.costosTransversales.filter((c) => contrato === 'todos' || c.contratoId === contrato).sort((a, b) => b.fecha.localeCompare(a.fecha))
  return (
    <>
      <BarraPestana>
        <FiltroContrato valor={contrato} alCambiar={setContrato} />
        <Boton onPress={() => setEdicion('nuevo')}>
          <Plus size={18} aria-hidden="true" />
          Asignar costo
        </Boton>
      </BarraPestana>
      {filas.length === 0 ? (
        <EstadoVacio>No hay costos transversales con este filtro</EstadoVacio>
      ) : (
        <TablaFicha
          marco
          filas={filas}
          clave={(c) => c.id}
          vacio=""
          columnas={[
            { titulo: 'Contrato', celda: (c) => <span className="font-medium">{nombreContrato(datos, c.contratoId)}</span> },
            { titulo: 'Entidad', celda: (c) => entidadDeContrato(datos, c.contratoId) },
            { titulo: 'Concepto', celda: (c) => c.concepto, ajustar: true },
            { titulo: 'Fecha', celda: (c) => fechaDia(c.fecha) },
            { titulo: 'Valor sin IVA', celda: (c) => moneda(c.valorSinIva) },
            { titulo: 'Notas', celda: (c) => c.notas ?? '', ajustar: true },
            {
              titulo: 'Acciones',
              acciones: true,
              celda: (c) => (
                <>
                  <BotonIcono etiqueta={`Modificar el costo ${c.concepto} de ${nombreContrato(datos, c.contratoId)}`} alPresionar={() => setEdicion(c)}>
                    <Pencil size={16} aria-hidden="true" />
                  </BotonIcono>
                  <BotonIcono
                    etiqueta={`Retirar el costo ${c.concepto} de ${nombreContrato(datos, c.contratoId)}`}
                    alPresionar={() =>
                      pedir({
                        titulo: '¿Retirar el costo?',
                        texto: `${c.concepto}, ${nombreContrato(datos, c.contratoId)}.`,
                        textoConfirmar: 'Retirar',
                        alConfirmar: () => {
                          ejecutar((d) => retirarCosto(d, c.id))
                          mostrarAviso('exito', 'Costo retirado')
                        },
                      })
                    }
                  >
                    <X size={16} aria-hidden="true" />
                  </BotonIcono>
                </>
              ),
            },
          ]}
        />
      )}
      {edicion && <VentanaCosto inicial={edicion === 'nuevo' ? null : edicion} alCerrar={() => setEdicion(null)} />}
      {confirmacion}
    </>
  )
}

function VentanaCosto({ inicial, alCerrar }: { inicial: CostoTransversal | null; alCerrar: () => void }) {
  const datos = useAlmacen((estado) => estado.datos)
  const ejecutar = useAlmacen((estado) => estado.ejecutar)
  const [contratoId, setContratoId] = useState<string | null>(inicial?.contratoId ?? null)
  const [conceptoId, setConceptoId] = useState<string | null>(inicial?.conceptoId ?? null)
  const [dia, setDia] = useState(inicial?.fecha ?? hoyLocal())
  const [valor, setValor] = useState(inicial?.valorSinIva ?? 0)
  const [notas, setNotas] = useState(inicial?.notas ?? '')
  const [intento, setIntento] = useState(false)
  const completo = Boolean(contratoId && conceptoId && dia && valor > 0)
  return (
    <Ventana
      abierta
      alCerrar={alCerrar}
      titulo={inicial ? 'Modificar costo transversal' : 'Asignar costo transversal'}
      acciones={
        <>
          <Boton variante="secundario" onPress={alCerrar}>
            Cancelar
          </Boton>
          <Boton
            onPress={() => {
              setIntento(true)
              if (!completo || !contratoId || !conceptoId) return
              ejecutar((d) => (inicial ? modificarCosto(d, inicial.id, { fecha: dia, valorSinIva: valor, notas }) : asignarCosto(d, { contratoId, conceptoId, fecha: dia, valorSinIva: valor, notas })))
              mostrarAviso('exito', inicial ? 'Costo modificado' : 'Costo asignado')
              alCerrar()
            }}
          >
            {inicial ? 'Guardar' : 'Asignar costo'}
          </Boton>
        </>
      }
    >
      <div className="flex flex-col gap-4">
        {inicial ? (
          <p className="font-medium">{`${nombreContrato(datos, inicial.contratoId)}, ${inicial.concepto}`}</p>
        ) : (
          <>
            <Seleccion etiqueta="Contrato" obligatorio opciones={datos.contratos.map((c) => ({ id: c.id, nombre: c.numero }))} valor={contratoId} alCambiar={setContratoId} error={intento && !contratoId ? 'Elija el contrato' : undefined} />
            {contratoId && <p className="text-sm text-texto-sec">{`Entidad: ${entidadDeContrato(datos, contratoId)}`}</p>}
            <Seleccion etiqueta="Concepto" obligatorio opciones={datos.conceptos.map((c) => ({ id: c.id, nombre: c.concepto }))} valor={conceptoId} alCambiar={setConceptoId} error={intento && !conceptoId ? 'Elija el concepto' : undefined} />
          </>
        )}
        <CampoFecha etiqueta="Fecha de la erogación" valor={dia} alCambiar={setDia} obligatorio />
        <label className="flex flex-col gap-1.5">
          <span className="font-medium">
            Valor sin IVA <span aria-hidden="true">*</span>
          </span>
          <CampoNumero etiqueta="Valor sin IVA" valor={valor} alCambiar={setValor} error={intento && valor <= 0 ? 'Escriba un valor mayor a cero' : undefined} />
        </label>
        <label className="flex flex-col gap-1.5">
          <span className="font-medium">
            Notas <span className="font-normal text-texto-sec">(opcional)</span>
          </span>
          <textarea value={notas} onChange={(e) => setNotas(e.target.value)} rows={2} maxLength={250} className={AREA_DE_TEXTO} />
        </label>
      </div>
    </Ventana>
  )
}

// ---------- Subpresupuesto por contrato y dependencia ----------

function PestanaSubpresupuesto() {
  const datos = useAlmacen((estado) => estado.datos)
  const [contrato, setContrato] = useState('todos')
  const [edicion, setEdicion] = useState<{ contratoId: string; dependenciaId: string } | 'nuevo' | null>(null)
  const filas = filasSubpresupuesto(datos)
    .filter((f) => contrato === 'todos' || f.contratoId === contrato)
    .sort((a, b) => nombreContrato(datos, a.contratoId).localeCompare(nombreContrato(datos, b.contratoId)))
  return (
    <>
      <BarraPestana>
        <FiltroContrato valor={contrato} alCambiar={setContrato} />
        <Boton onPress={() => setEdicion('nuevo')}>
          <Plus size={18} aria-hidden="true" />
          Asignar subpresupuesto
        </Boton>
      </BarraPestana>
      <TablaFicha
        marco
        filas={filas}
        clave={(f) => `${f.contratoId}-${f.dependenciaId}`}
        vacio="No hay subpresupuestos con este filtro"
        columnas={[
          { titulo: 'Contrato', celda: (f) => <span className="font-medium">{nombreContrato(datos, f.contratoId)}</span> },
          { titulo: 'Entidad', celda: (f) => entidadDeContrato(datos, f.contratoId) },
          { titulo: 'Dependencia', celda: (f) => datos.dependencias.find((d) => d.id === f.dependenciaId)?.nombre ?? '', ajustar: true },
          { titulo: 'Valor asignado con IVA', celda: (f) => moneda(f.asignado) },
          { titulo: 'Consumido', celda: (f) => moneda(f.consumido) },
          { titulo: 'Saldo', celda: (f) => <span className={f.saldo < 0 ? 'font-semibold text-error' : ''}>{moneda(f.saldo)}</span> },
          { titulo: 'Ejecución', celda: (f) => `${new Intl.NumberFormat('es-CO', { maximumFractionDigits: 1 }).format(f.ejecucion)} %` },
          {
            titulo: 'Acciones',
            acciones: true,
            celda: (f) => (
              <BotonIcono etiqueta={`Modificar el subpresupuesto de ${datos.dependencias.find((d) => d.id === f.dependenciaId)?.nombre}`} alPresionar={() => setEdicion({ contratoId: f.contratoId, dependenciaId: f.dependenciaId })}>
                <Pencil size={16} aria-hidden="true" />
              </BotonIcono>
            ),
          },
        ]}
      />
      {edicion && <VentanaSubpresupuesto inicial={edicion === 'nuevo' ? null : edicion} alCerrar={() => setEdicion(null)} />}
    </>
  )
}

function VentanaSubpresupuesto({ inicial, alCerrar }: { inicial: { contratoId: string; dependenciaId: string } | null; alCerrar: () => void }) {
  const datos = useAlmacen((estado) => estado.datos)
  const ejecutar = useAlmacen((estado) => estado.ejecutar)
  const [contratoId, setContratoId] = useState<string | null>(inicial?.contratoId ?? null)
  const [dependenciaId, setDependenciaId] = useState<string | null>(inicial?.dependenciaId ?? null)
  const actual = datos.subpresupuestos.find((s) => s.contratoId === contratoId && s.dependenciaId === dependenciaId)
  const [valor, setValor] = useState(datos.subpresupuestos.find((s) => s.contratoId === inicial?.contratoId && s.dependenciaId === inicial?.dependenciaId)?.valor ?? 0)
  const [intento, setIntento] = useState(false)
  const entidadId = datos.contratos.find((c) => c.id === contratoId)?.entidadId
  const dependencias = datos.dependencias.filter((d) => d.entidadId === entidadId)
  return (
    <Ventana
      abierta
      alCerrar={alCerrar}
      titulo={inicial ? 'Modificar subpresupuesto' : 'Asignar subpresupuesto'}
      acciones={
        <>
          <Boton variante="secundario" onPress={alCerrar}>
            Cancelar
          </Boton>
          <Boton
            onPress={() => {
              setIntento(true)
              if (!contratoId || !dependenciaId || valor <= 0) return
              ejecutar((d) => guardarSubpresupuesto(d, contratoId, dependenciaId, valor))
              mostrarAviso('exito', inicial || actual ? 'Subpresupuesto modificado' : 'Subpresupuesto asignado')
              alCerrar()
            }}
          >
            Guardar
          </Boton>
        </>
      }
    >
      <div className="flex flex-col gap-4">
        {inicial ? (
          <p className="font-medium">{`${nombreContrato(datos, inicial.contratoId)}, ${datos.dependencias.find((d) => d.id === inicial.dependenciaId)?.nombre}`}</p>
        ) : (
          <>
            <Seleccion
              etiqueta="Contrato"
              obligatorio
              opciones={datos.contratos.map((c) => ({ id: c.id, nombre: c.numero }))}
              valor={contratoId}
              alCambiar={(id) => {
                setContratoId(id)
                setDependenciaId(null)
              }}
              error={intento && !contratoId ? 'Elija el contrato' : undefined}
            />
            {contratoId && <p className="text-sm text-texto-sec">{`Entidad: ${entidadDeContrato(datos, contratoId)}`}</p>}
            <Seleccion etiqueta="Dependencia" obligatorio opciones={dependencias.map((d) => ({ id: d.id, nombre: d.nombre }))} valor={dependenciaId} alCambiar={setDependenciaId} error={intento && !dependenciaId ? 'Elija la dependencia' : undefined} />
            {actual && <p className="text-sm text-texto-sec">{`Esta dependencia ya tiene ${moneda(actual.valor)} asignados. Al guardar se reemplaza el valor.`}</p>}
          </>
        )}
        <label className="flex flex-col gap-1.5">
          <span className="font-medium">
            Valor asignado con IVA <span aria-hidden="true">*</span>
          </span>
          <CampoNumero etiqueta="Valor asignado con IVA" valor={valor} alCambiar={setValor} maximo={14} error={intento && valor <= 0 ? 'Escriba un valor mayor a cero' : undefined} />
        </label>
      </div>
    </Ventana>
  )
}

// ---------- Estampillas por contrato ----------

function PestanaEstampillas() {
  const datos = useAlmacen((estado) => estado.datos)
  const ejecutar = useAlmacen((estado) => estado.ejecutar)
  const [contrato, setContrato] = useState('todos')
  const [edicion, setEdicion] = useState<EstampillaContrato | 'nueva' | null>(null)
  const { pedir, ventana: confirmacion } = useConfirmar()
  const filas = datos.estampillas.filter((e) => contrato === 'todos' || e.contratoId === contrato)
  return (
    <>
      <BarraPestana>
        <FiltroContrato valor={contrato} alCambiar={setContrato} />
        <Boton onPress={() => setEdicion('nueva')}>
          <Plus size={18} aria-hidden="true" />
          Asignar estampilla
        </Boton>
      </BarraPestana>
      {filas.length === 0 ? (
        <EstadoVacio>No hay estampillas con este filtro</EstadoVacio>
      ) : (
        <TablaFicha
          marco
          filas={filas}
          clave={(e) => e.id}
          vacio=""
          columnas={[
            { titulo: 'Contrato', celda: (e) => <span className="font-medium">{nombreContrato(datos, e.contratoId)}</span> },
            { titulo: 'Entidad', celda: (e) => entidadDeContrato(datos, e.contratoId) },
            { titulo: 'Concepto', celda: (e) => e.concepto, ajustar: true },
            { titulo: 'Territorio', celda: (e) => e.territorio },
            { titulo: 'Base de cálculo', celda: (e) => e.base, ajustar: true },
            { titulo: 'Tasa del catálogo', celda: (e) => porcentaje(e.tasaCatalogo) },
            { titulo: 'Tarifa especial', celda: (e) => (e.tarifaEspecial !== undefined ? porcentaje(e.tarifaEspecial) : '') },
            { titulo: 'Tasa aplicable', celda: (e) => <span className="font-semibold">{porcentaje(tasaAplicable(e))}</span> },
            { titulo: 'Notas', celda: (e) => e.notas ?? '', ajustar: true },
            {
              titulo: 'Acciones',
              acciones: true,
              celda: (e) => (
                <>
                  <BotonIcono etiqueta={`Modificar la estampilla ${e.concepto} de ${nombreContrato(datos, e.contratoId)}`} alPresionar={() => setEdicion(e)}>
                    <Pencil size={16} aria-hidden="true" />
                  </BotonIcono>
                  <BotonIcono
                    etiqueta={`Retirar la estampilla ${e.concepto} de ${nombreContrato(datos, e.contratoId)}`}
                    alPresionar={() =>
                      pedir({
                        titulo: '¿Retirar la estampilla?',
                        texto: `${e.concepto}, ${nombreContrato(datos, e.contratoId)}.`,
                        textoConfirmar: 'Retirar',
                        alConfirmar: () => {
                          ejecutar((d) => retirarEstampilla(d, e.id))
                          mostrarAviso('exito', 'Estampilla retirada')
                        },
                      })
                    }
                  >
                    <X size={16} aria-hidden="true" />
                  </BotonIcono>
                </>
              ),
            },
          ]}
        />
      )}
      {edicion && <VentanaEstampilla inicial={edicion === 'nueva' ? null : edicion} alCerrar={() => setEdicion(null)} />}
      {confirmacion}
    </>
  )
}

function VentanaEstampilla({ inicial, alCerrar }: { inicial: EstampillaContrato | null; alCerrar: () => void }) {
  const datos = useAlmacen((estado) => estado.datos)
  const ejecutar = useAlmacen((estado) => estado.ejecutar)
  const [contratoId, setContratoId] = useState<string | null>(inicial?.contratoId ?? null)
  const [conceptoId, setConceptoId] = useState<string | null>(inicial?.conceptoId ?? null)
  const [especial, setEspecial] = useState(inicial?.tarifaEspecial ?? 0)
  const [tieneEspecial, setTieneEspecial] = useState(inicial?.tarifaEspecial !== undefined)
  const [notas, setNotas] = useState(inicial?.notas ?? '')
  const [intento, setIntento] = useState(false)
  const concepto = datos.conceptos.find((c) => c.id === conceptoId)
  const repetida = !inicial && datos.estampillas.some((e) => e.contratoId === contratoId && e.conceptoId === conceptoId)
  const tarifa = tieneEspecial ? especial : undefined
  const aplicable = tarifa ?? inicial?.tasaCatalogo ?? concepto?.tasa
  return (
    <Ventana
      abierta
      alCerrar={alCerrar}
      titulo={inicial ? 'Modificar estampilla' : 'Asignar estampilla'}
      acciones={
        <>
          <Boton variante="secundario" onPress={alCerrar}>
            Cancelar
          </Boton>
          <Boton
            onPress={() => {
              setIntento(true)
              if (!contratoId || !conceptoId || repetida || (tieneEspecial && (especial <= 0 || especial > 100))) return
              ejecutar((d) => (inicial ? modificarEstampilla(d, inicial.id, { tarifaEspecial: tarifa, notas }) : asignarEstampilla(d, { contratoId, conceptoId, tarifaEspecial: tarifa, notas })))
              mostrarAviso('exito', inicial ? 'Estampilla modificada' : 'Estampilla asignada')
              alCerrar()
            }}
          >
            {inicial ? 'Guardar' : 'Asignar estampilla'}
          </Boton>
        </>
      }
    >
      <div className="flex flex-col gap-4">
        {inicial ? (
          <p className="font-medium">{`${nombreContrato(datos, inicial.contratoId)}, ${inicial.concepto}`}</p>
        ) : (
          <>
            <Seleccion etiqueta="Contrato" obligatorio opciones={datos.contratos.map((c) => ({ id: c.id, nombre: c.numero }))} valor={contratoId} alCambiar={setContratoId} error={intento && !contratoId ? 'Elija el contrato' : undefined} />
            {contratoId && <p className="text-sm text-texto-sec">{`Entidad: ${entidadDeContrato(datos, contratoId)}`}</p>}
            <Seleccion etiqueta="Estampilla o tributo" obligatorio opciones={datos.conceptos.map((c) => ({ id: c.id, nombre: c.concepto }))} valor={conceptoId} alCambiar={setConceptoId} error={intento && !conceptoId ? 'Elija el concepto' : repetida ? 'Este contrato ya tiene esta estampilla' : undefined} />
          </>
        )}
        {(concepto || inicial) && (
          <dl className="grid grid-cols-[auto_1fr] gap-x-6 gap-y-1.5 rounded-xl border border-linea px-4 py-3">
            <dt className="text-sm text-texto-sec">Territorio</dt>
            <dd className="font-medium">{inicial?.territorio ?? concepto?.territorio}</dd>
            <dt className="text-sm text-texto-sec">Base de cálculo</dt>
            <dd className="font-medium">{inicial?.base ?? concepto?.base}</dd>
            <dt className="text-sm text-texto-sec">Tasa del catálogo</dt>
            <dd className="font-medium">{porcentaje(inicial?.tasaCatalogo ?? concepto?.tasa ?? 0)}</dd>
            <dt className="text-sm text-texto-sec">Tasa aplicable</dt>
            <dd className="font-semibold">{aplicable !== undefined ? porcentaje(aplicable) : ''}</dd>
          </dl>
        )}
        <Casilla marcada={tieneEspecial} alCambiar={setTieneEspecial}>
          Este contrato tiene una tarifa especial aprobada
        </Casilla>
        {tieneEspecial && (
          <label className="flex flex-col gap-1.5">
            <span className="font-medium">
              Tarifa especial <span aria-hidden="true">*</span>
            </span>
            <CampoNumero etiqueta="Tarifa especial" valor={especial} alCambiar={setEspecial} maximo={6} decimales error={intento && (especial <= 0 || especial > 100) ? 'Escriba una tarifa entre 0 y 100' : undefined} />
          </label>
        )}
        <label className="flex flex-col gap-1.5">
          <span className="font-medium">
            Notas <span className="font-normal text-texto-sec">(opcional)</span>
          </span>
          <textarea value={notas} onChange={(e) => setNotas(e.target.value)} rows={2} maxLength={250} className={AREA_DE_TEXTO} />
        </label>
      </div>
    </Ventana>
  )
}
