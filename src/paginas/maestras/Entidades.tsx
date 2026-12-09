import { useState } from 'react'
import { Plus } from 'lucide-react'
import { Link, Navigate, useParams } from 'react-router'
import { Input, Label, TextField } from 'react-aria-components'
import { BotonAdjuntar, EnlaceArchivo } from '../../componentes/Archivos'
import { AreaTexto } from '../../componentes/AreaTexto'
import { mostrarAviso } from '../../componentes/Avisos'
import { Boton } from '../../componentes/Boton'
import { Campo } from '../../componentes/Campo'
import { Casilla } from '../../componentes/Casilla'
import { Interruptor } from '../../componentes/Interruptor'
import { AccionSeccion, ListaFicha, MenuFila, SeccionFicha } from '../../componentes/PanelFicha'
import { Segmentado } from '../../componentes/Segmentado'
import { Seleccion } from '../../componentes/Seleccion'
import { Ventana } from '../../componentes/Ventana'
import { formatosPermitidos } from '../../datos/archivos'
import { crearRegistro, guardarElementoInventario, modificarRegistro, registrarMaestra } from '../../datos/acciones-maestras'
import { normalizarTexto } from '../../datos/acciones-oferta'
import { useAlmacen, useUsuarioActual } from '../../datos/almacen'
import { nuevoId } from '../../datos/acciones'
import { puede } from '../../datos/permisos'
import type { Archivo, DatoPropio, Datos, Entidad, Usuario } from '../../datos/tipos'
import { AccionesRegistro, BandaFicha, FichaMaestra, HistoricoMaestra, ListadoMaestra, PaginaFormulario, TablaFicha, type CampoSpec, type ColumnaFicha, type Valores } from './Comunes'
import { VentanaDependencia } from './Dependencias'

export const SECTORES = ['Defensa y seguridad', 'Gobierno', 'Salud', 'Educación y formación', 'Servicios públicos', 'Medio ambiente', 'Transporte', 'Otro']

// PAT-11: datos comunes que cada entidad puede nombrar a su manera.
export const DATOS_COMUNES: [string, string][] = [
  ['numeroOrdenServicio', 'Número de la orden de servicio'],
  ['fechaOrdenServicio', 'Fecha de la orden de servicio'],
  ['placa', 'Placa'],
  ['sigla', 'Sigla'],
  ['contrato', 'Contrato'],
  ['dependencia', 'Dependencia'],
  ['ordenTrabajo', 'Número de la orden de trabajo'],
]

const TIPOS_DATO: { id: DatoPropio['tipo']; nombre: string }[] = [
  { id: 'texto', nombre: 'Texto' },
  { id: 'numero', nombre: 'Número' },
  { id: 'fecha', nombre: 'Fecha' },
  { id: 'lista', nombre: 'Lista de opciones' },
  { id: 'si_no', nombre: 'Sí o no' },
]

export function Entidades() {
  const datos = useAlmacen((estado) => estado.datos)
  const usuario = useUsuarioActual()
  const [sector, setSector] = useState('todos')
  const [inventario, setInventario] = useState(false)
  if (!usuario) return null
  return (
    <>
      <ListadoMaestra<Entidad>
        titulo="Entidades"
        filas={datos.entidades}
        textoBusqueda={(e) => `${e.nombre} ${e.nombreCorto} ${e.nit} ${e.secop ?? ''}`}
        activo={(e) => e.activa}
        ruta={(e) => `/entidades/${e.id}`}
        filtros={(e) => sector === 'todos' || e.sector === sector}
        nuevo={puede(usuario, 'entidad_crear', 'crear') ? { texto: 'Nueva entidad', ruta: '/entidades/nueva' } : undefined}
        acciones={<Seleccion etiqueta="Sector" etiquetaVisible={false} opciones={[{ id: 'todos', nombre: 'Todos los sectores' }, ...SECTORES.map((s) => ({ id: s, nombre: s }))]} valor={sector} alCambiar={setSector} className="sm:w-56" />}
        accionesPagina={
          puede(usuario, 'entidad_crear', 'modificar') ? (
            <Boton variante="secundario" onPress={() => setInventario(true)}>
              Elementos de inventario
            </Boton>
          ) : undefined
        }
        marcador="Buscar por nombre, acrónimo o NIT"
        columnas={[
          { titulo: 'Nombre', valor: (e) => e.nombre, ordenar: (e) => e.nombre },
          { titulo: 'Acrónimo', valor: (e) => e.nombreCorto, ordenar: (e) => e.nombreCorto },
          { titulo: 'NIT', valor: (e) => <span className="whitespace-nowrap">{e.nit}</span> },
          { titulo: 'Sector', valor: (e) => e.sector ?? '', ordenar: (e) => e.sector ?? '' },
          { titulo: 'Contratos', valor: (e) => datos.contratos.filter((c) => c.entidadId === e.id && c.activo).length, derecha: true },
          { titulo: 'Estado', valor: (e) => (e.activa ? 'Activa' : 'Inactiva') },
        ]}
        tarjeta={(e) => ({ titulo: e.nombre, lineas: [`${e.nombreCorto}, NIT ${e.nit}`, e.sector ?? '', e.activa ? 'Activa' : 'Inactiva'] })}
      />
      {inventario && <ElementosInventario datos={datos} alCerrar={() => setInventario(false)} />}
    </>
  )
}

// REC-07 punto 1: la gerencia operativa mantiene la lista única de elementos de inventario.
function ElementosInventario({ datos, alCerrar }: { datos: Datos; alCerrar: () => void }) {
  const ejecutar = useAlmacen((estado) => estado.ejecutar)
  const [nuevo, setNuevo] = useState('')
  const [editando, setEditando] = useState<{ id: string; nombre: string } | null>(null)
  const repetido = (nombre: string, id?: string) => datos.inventario.some((e) => e.id !== id && normalizarTexto(e.nombre) === normalizarTexto(nombre))
  return (
    <Ventana abierta alCerrar={alCerrar} titulo="Elementos de inventario" ancho="mediana" acciones={<Boton onPress={alCerrar}>Cerrar</Boton>}>
      <div className="flex flex-col gap-4">
        <div className="flex items-end gap-2">
          <div className="flex-1">
            <Campo nombre="nuevo-elemento" etiqueta="Nuevo elemento" valor={nuevo} alCambiar={setNuevo} maximo={60} error={nuevo.trim() && repetido(nuevo) ? 'Ya existe ese elemento' : undefined} />
          </div>
          <Boton
            isDisabled={!nuevo.trim() || repetido(nuevo)}
            onPress={() => {
              ejecutar((d, ctx) => guardarElementoInventario(d, ctx, { nombre: nuevo, activo: true }))
              setNuevo('')
            }}
            className={nuevo.trim() && repetido(nuevo) ? 'mb-7' : ''}
          >
            <Plus size={18} aria-hidden="true" />
            Agregar
          </Boton>
        </div>
        <ul className="flex flex-col divide-y divide-linea rounded-lg border border-linea">
          {datos.inventario.map((e) => (
            <li key={e.id} className="flex flex-wrap items-center justify-between gap-2 px-3 py-2">
              {editando?.id === e.id ? (
                <div className="flex flex-1 items-center gap-2">
                  <div className="flex-1">
                    <Campo nombre={`elemento-${e.id}`} etiqueta={`Nombre de ${e.nombre}`} valor={editando.nombre} alCambiar={(nombre) => setEditando({ id: e.id, nombre })} maximo={60} />
                  </div>
                  <Boton
                    isDisabled={!editando.nombre.trim() || repetido(editando.nombre, e.id)}
                    onPress={() => {
                      ejecutar((d, ctx) => guardarElementoInventario(d, ctx, { id: e.id, nombre: editando.nombre, activo: e.activo }))
                      setEditando(null)
                    }}
                  >
                    Guardar
                  </Boton>
                </div>
              ) : (
                <>
                  <span className={e.activo ? 'font-medium' : 'text-texto-sec line-through'}>{e.nombre}</span>
                  <span className="flex gap-1">
                    <Boton variante="texto" onPress={() => setEditando({ id: e.id, nombre: e.nombre })} className="px-2!">
                      Modificar
                    </Boton>
                    <Boton variante="texto" onPress={() => ejecutar((d, ctx) => guardarElementoInventario(d, ctx, { id: e.id, nombre: e.nombre, activo: !e.activo }))} className="px-2!">
                      {e.activo ? 'Inactivar' : 'Reactivar'}
                    </Boton>
                  </span>
                </>
              )}
            </li>
          ))}
        </ul>
      </div>
    </Ventana>
  )
}

// MAE-04: la ficha de la entidad lleva sus datos en la banda y su configuración en pestañas.
export function FichaEntidad() {
  const { id } = useParams()
  const datos = useAlmacen((estado) => estado.datos)
  const usuario = useUsuarioActual()
  const entidad = datos.entidades.find((e) => e.id === id)
  const [dependencia, setDependencia] = useState<{ id?: string } | null>(null)
  if (!usuario) return null
  if (!entidad) return <Navigate to="/entidades" replace />
  const dependencias = datos.dependencias.filter((d) => d.entidadId === entidad.id)
  const contratos = datos.contratos.filter((c) => c.entidadId === entidad.id)
  const configura = puede(usuario, 'entidad_datos')
  const conPlantillas = puede(usuario, 'ingreso_formatos', 'configurar') || configura
  const puedeAgregar = puede(usuario, 'entidad_dependencia_matriz') || puede(usuario, 'dependencia_crear', 'crear')
  return (
    <>
      <FichaMaestra
        volver="/entidades"
        textoVolver="Entidades"
        titulo={entidad.nombre}
        activo={entidad.activa}
        femenino
        acciones={<AccionesRegistro datos={datos} usuario={usuario} maestra="entidades" id={entidad.id} activo={entidad.activa} nombre={entidad.nombreCorto} rutaModificar={`/entidades/${entidad.id}/modificar`} puedeModificar={puede(usuario, 'entidad_crear', 'modificar')} />}
        banda={
          <BandaFicha
            datos={[
              ['Acrónimo', entidad.nombreCorto],
              ['NIT', entidad.nit],
              ['Sector administrativo', entidad.sector],
              ['Código SECOP', entidad.secop],
            ]}
          />
        }
        pestanas={[
          {
            id: 'dependencias',
            nombre: 'Dependencias',
            accion: puedeAgregar ? <AccionSeccion texto="Nueva dependencia" alPresionar={() => setDependencia({})} /> : undefined,
            contenido: (
              <ListaFicha
                vacio="La entidad aún no tiene dependencias."
                filas={dependencias.map((d) => ({
                  id: d.id,
                  titulo: d.nombre,
                  detalle: d.descripcion,
                  acciones:
                    puede(usuario, 'dependencia_crear', 'modificar') || puede(usuario, 'entidad_dependencia_matriz') ? (
                      <Boton variante="suave" onPress={() => setDependencia({ id: d.id })}>
                        Modificar
                      </Boton>
                    ) : undefined,
                }))}
              />
            ),
          },
          {
            id: 'contratos',
            soloTablas: true,
            nombre: 'Contratos',
            contenido: (
              <TablaFicha
                filas={contratos}
                clave={(c) => c.id}
                vacio="La entidad no tiene contratos."
                enlace={(c) => ({ a: `/contratos/${c.id}`, etiqueta: `Abrir el contrato ${c.numero}` })}
                columnas={[
                  {
                    titulo: 'Contrato',
                    celda: (c) => (
                      <Link to={`/contratos/${c.id}`} className="font-semibold text-marca no-underline hover:underline">
                        {c.numero}
                      </Link>
                    ),
                  },
                  { titulo: 'Objeto', celda: (c) => c.objeto, ajustar: true },
                  {
                    titulo: 'Estado',
                    celda: (c) => (
                      <span className="inline-flex items-center gap-2">
                        <span aria-hidden="true" className={`size-2 rounded-full ${c.activo ? 'bg-exito' : 'border-2 border-texto-sec bg-superficie'}`} />
                        {c.activo ? 'Activo' : 'Inactivo'}
                      </span>
                    ),
                  },
                ]}
              />
            ),
          },
          ...(conPlantillas ? [{ id: 'configuracion', nombre: 'Configuración', contenido: <Configuracion datos={datos} usuario={usuario} entidad={entidad} configura={configura} /> }] : []),
          { id: 'historico', soloTablas: true, nombre: 'Histórico', contenido: <HistoricoMaestra datos={datos} maestra="entidades" registroId={entidad.id} /> },
        ]}
      />
      {dependencia && <VentanaDependencia datos={datos} entidadId={entidad.id} dependencia={datos.dependencias.find((d) => d.id === dependencia.id)} alCerrar={() => setDependencia(null)} />}
    </>
  )
}

function guardarEntidad(datos: Datos, ctx: Parameters<typeof registrarMaestra>[1], entidadId: string, cambio: Partial<Entidad>, descripcion: string, anterior?: string, nuevo?: string): Datos {
  const nuevos: Datos = { ...datos, entidades: datos.entidades.map((e) => (e.id === entidadId ? { ...e, ...cambio } : e)) }
  return registrarMaestra(nuevos, ctx, { maestra: 'entidades', registroId: entidadId, descripcion, anterior, nuevo })
}

type SeccionConfiguracion = 'nombres' | 'propios' | 'cotizacion' | 'plantillas'

// MAE-04 y PAT-11: Nombres, Datos propios, Cotización y Plantillas con un selector; la acción de Datos propios va en la línea del selector.
function Configuracion({ datos, usuario, entidad, configura }: { datos: Datos; usuario: Usuario; entidad: Entidad; configura: boolean }) {
  const secciones: { id: SeccionConfiguracion; nombre: string }[] = [
    ...(configura
      ? [
          { id: 'nombres' as const, nombre: 'Nombres' },
          { id: 'propios' as const, nombre: 'Datos propios' },
          { id: 'cotizacion' as const, nombre: 'Cotización' },
        ]
      : []),
    { id: 'plantillas', nombre: 'Plantillas' },
  ]
  const [seccion, setSeccion] = useState<SeccionConfiguracion>(secciones[0].id)
  const [editando, setEditando] = useState<{ dato?: DatoPropio } | null>(null)
  return (
    <div className="flex flex-col gap-4 px-4 py-4 lg:px-6">
      {secciones.length > 1 && (
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="max-w-full min-w-0 max-sm:w-full">
            <Segmentado etiqueta="Configuración de la entidad" opciones={secciones} valor={seccion} alCambiar={setSeccion} />
          </div>
          {seccion === 'propios' && <AccionSeccion texto="Nuevo dato" alPresionar={() => setEditando({})} />}
        </div>
      )}
      {seccion === 'nombres' && <Nombres entidad={entidad} />}
      {seccion === 'propios' && <DatosPropios datos={datos} usuario={usuario} entidad={entidad} editando={editando} setEditando={setEditando} />}
      {seccion === 'cotizacion' && <Cotizacion entidad={entidad} />}
      {seccion === 'plantillas' && <Plantillas datos={datos} usuario={usuario} entidad={entidad} />}
    </div>
  )
}

// Hoja de dos columnas: el nombre general y, al lado, la celda con el nombre que usa la entidad. Una barra al pie cuenta los cambios.
function Nombres({ entidad }: { entidad: Entidad }) {
  const ejecutar = useAlmacen((estado) => estado.ejecutar)
  const [valores, setValores] = useState<Record<string, string>>(entidad.nombres)
  const distinto = (id: string) => (valores[id] ?? '').trim() !== (entidad.nombres[id] ?? '').trim()
  const cambios = DATOS_COMUNES.filter(([id]) => distinto(id)).length
  const guardar = () => {
    const limpio = Object.fromEntries(Object.entries(valores).filter(([, v]) => v.trim()).map(([k, v]) => [k, v.trim()]))
    ejecutar((d, ctx) => {
      let nuevos = d
      for (const [id, general] of DATOS_COMUNES) {
        if ((limpio[id] ?? '') !== (entidad.nombres[id] ?? '')) nuevos = guardarEntidad(nuevos, ctx, entidad.id, { nombres: limpio }, `Nombre de ${general.toLowerCase()}`, entidad.nombres[id] || 'Nombre general', limpio[id] || 'Nombre general')
      }
      return nuevos
    })
    setValores(limpio)
    mostrarAviso('exito', 'Nombres guardados')
  }
  return (
    <section className="@container flex w-full min-w-0 flex-col gap-3">
      <h2 className="sr-only">Nombres que usa la entidad</h2>
      <div className="overflow-clip rounded-xl border border-linea">
        <div className="hidden border-b border-linea bg-superficie-suave text-sm font-medium text-texto-sec @xl:grid @xl:grid-cols-[22rem_minmax(0,1fr)]">
          <span className="px-4 py-2">Nombre general</span>
          <span className="border-l border-linea px-4 py-2">Nombre que usa la entidad</span>
        </div>
        {DATOS_COMUNES.map(([id, general]) => (
          <TextField key={id} value={valores[id] ?? ''} onChange={(v) => setValores((x) => ({ ...x, [id]: v }))} className="flex flex-col border-b border-linea @xl:grid @xl:grid-cols-[22rem_minmax(0,1fr)]">
            <Label className="flex items-center px-4 pt-2 @xl:min-h-10 @xl:py-0">{general}</Label>
            <Input
              maxLength={60}
              placeholder="Igual al nombre general"
              className={`h-10 w-full border-linea px-4 text-base text-texto outline-none placeholder:text-texto-sec focus:outline-2 focus:-outline-offset-2 focus:outline-marca @xl:border-l ${distinto(id) ? 'bg-marca-suave' : 'bg-superficie'}`}
            />
          </TextField>
        ))}
        <div className="flex flex-wrap items-center justify-between gap-3 bg-superficie-suave px-4 py-2.5">
          <span className="text-texto-sec">{cambios === 0 ? 'Sin cambios por guardar' : cambios === 1 ? '1 cambio sin guardar' : `${cambios} cambios sin guardar`}</span>
          <div className="flex gap-2">
            <Boton variante="secundario" isDisabled={cambios === 0} onPress={() => setValores(entidad.nombres)}>
              Descartar
            </Boton>
            <Boton isDisabled={cambios === 0} onPress={guardar}>
              Guardar
            </Boton>
          </div>
        </div>
      </div>
    </section>
  )
}

function DatosPropios({ datos, usuario, entidad, editando, setEditando }: { datos: Datos; usuario: Usuario; entidad: Entidad; editando: { dato?: DatoPropio } | null; setEditando: (v: { dato?: DatoPropio } | null) => void }) {
  const ejecutar = useAlmacen((estado) => estado.ejecutar)
  const conValores = (id: string) => datos.procesos.some((p) => p.entidadId === entidad.id && p.ordenServicio.datosPropios[id])
  const cambiarEstado = (d: DatoPropio) => {
    ejecutar((x, ctx) => guardarEntidad(x, ctx, entidad.id, { datosPropios: entidad.datosPropios.map((y) => (y.id === d.id ? { ...y, activo: !y.activo } : y)) }, `Dato propio ${d.activo ? 'inactivado' : 'reactivado'}: ${d.nombre}`))
    mostrarAviso('exito', d.activo ? 'Dato inactivado' : 'Dato reactivado')
  }
  const columnas: ColumnaFicha<DatoPropio>[] = [
    { titulo: 'Nombre', celda: (d) => <span className={d.activo ? 'font-semibold' : 'font-medium line-through'}>{d.nombre}</span> },
    { titulo: 'Tipo', celda: (d) => TIPOS_DATO.find((t) => t.id === d.tipo)?.nombre ?? '' },
    { titulo: 'Obligatorio', celda: (d) => (d.obligatorio ? 'Sí' : 'No') },
    { titulo: 'En la cotización', celda: (d) => (d.enCotizacion ? 'Sí' : 'No') },
    { titulo: 'Estado', celda: (d) => (d.activo ? 'Activo' : 'Inactivo') },
    {
      titulo: 'Acciones',
      acciones: true,
      celda: (d) => (
        <>
          <Boton variante="suave" onPress={() => setEditando({ dato: d })}>
            Editar
          </Boton>
          <MenuFila etiqueta={`Más acciones de ${d.nombre}`} acciones={[{ id: 'estado', texto: d.activo ? 'Inactivar' : 'Reactivar', alElegir: () => cambiarEstado(d) }]} />
        </>
      ),
    },
  ]
  return (
    <SeccionFicha titulo="Datos propios" ancho="max-w-none" centrada={false} tituloVisible={false}>
      <TablaFicha marco columnas={columnas} filas={entidad.datosPropios} clave={(d) => d.id} vacio="La entidad no tiene datos propios." claseFila={(d) => (d.activo ? '' : 'text-texto-sec')} />
      {editando && <VentanaDatoPropio usuario={usuario} entidad={entidad} dato={editando.dato} tipoBloqueado={editando.dato ? conValores(editando.dato.id) : false} alCerrar={() => setEditando(null)} />}
    </SeccionFicha>
  )
}

function VentanaDatoPropio({ entidad, dato, tipoBloqueado, alCerrar }: { usuario: Usuario; entidad: Entidad; dato?: DatoPropio; tipoBloqueado: boolean; alCerrar: () => void }) {
  const ejecutar = useAlmacen((estado) => estado.ejecutar)
  const [nombre, setNombre] = useState(dato?.nombre ?? '')
  const [tipo, setTipo] = useState<DatoPropio['tipo'] | null>(dato?.tipo ?? null)
  const [opciones, setOpciones] = useState(dato?.opciones?.join(', ') ?? '')
  const [obligatorio, setObligatorio] = useState(dato?.obligatorio ?? false)
  const [empiezaPor, setEmpiezaPor] = useState(dato?.empiezaPor ?? '')
  const [longitud, setLongitud] = useState(dato?.longitudMaxima ? String(dato.longitudMaxima) : '')
  const [ayuda, setAyuda] = useState(dato?.ayuda ?? '')
  const [enCotizacion, setEnCotizacion] = useState(dato?.enCotizacion ?? false)
  const repetido = entidad.datosPropios.some((d) => d.id !== dato?.id && normalizarTexto(d.nombre) === normalizarTexto(nombre))
  const completo = nombre.trim() && tipo && !repetido && (tipo !== 'lista' || opciones.split(',').filter((o) => o.trim()).length >= 2)
  return (
    <Ventana
      abierta
      alCerrar={alCerrar}
      titulo={dato ? `Editar ${dato.nombre}` : 'Nuevo dato propio'}
      acciones={
        <>
          <Boton variante="secundario" onPress={alCerrar}>
            Cancelar
          </Boton>
          <Boton
            isDisabled={!completo}
            onPress={() => {
              const nuevo: DatoPropio = {
                id: dato?.id ?? nuevoId('dp'),
                nombre: nombre.trim(),
                tipo: tipo!,
                opciones: tipo === 'lista' ? opciones.split(',').map((o) => o.trim()).filter(Boolean) : undefined,
                obligatorio,
                empiezaPor: empiezaPor.trim() || undefined,
                longitudMaxima: longitud ? Number(longitud) : undefined,
                ayuda: ayuda.trim() || undefined,
                enCotizacion,
                activo: dato?.activo ?? true,
              }
              ejecutar((d, ctx) =>
                guardarEntidad(d, ctx, entidad.id, { datosPropios: dato ? entidad.datosPropios.map((x) => (x.id === dato.id ? nuevo : x)) : [...entidad.datosPropios, nuevo] }, dato ? `Dato propio modificado: ${nuevo.nombre}` : `Dato propio creado: ${nuevo.nombre}`),
              )
              mostrarAviso('exito', dato ? 'Dato guardado' : 'Dato creado')
              alCerrar()
            }}
          >
            Guardar
          </Boton>
        </>
      }
    >
      <div className="flex flex-col gap-4">
        <Campo nombre="dato-nombre" etiqueta="Nombre" obligatorio valor={nombre} alCambiar={setNombre} maximo={60} error={repetido ? 'La entidad ya tiene un dato con ese nombre' : undefined} />
        <div className={tipoBloqueado ? 'pointer-events-none opacity-60' : ''}>
          <Seleccion etiqueta="Tipo" obligatorio opciones={TIPOS_DATO} valor={tipo} alCambiar={(t) => setTipo(t as DatoPropio['tipo'])} />
        </div>
        {tipoBloqueado && <p className="-mt-2 text-sm text-texto-sec">El tipo no se puede cambiar porque el dato ya tiene valores registrados.</p>}
        {tipo === 'lista' && <Campo nombre="dato-opciones" etiqueta="Opciones" obligatorio valor={opciones} alCambiar={setOpciones} descripcion="Separadas por comas, al menos dos" maximo={300} />}
        {(tipo === 'texto' || tipo === 'numero') && (
          <div className="fila-campos sm:grid-cols-2">
            <Campo nombre="dato-empieza" etiqueta="Empieza por" valor={empiezaPor} alCambiar={setEmpiezaPor} maximo={12} descripcion="Opcional" />
            <Campo nombre="dato-longitud" etiqueta="Longitud máxima" valor={longitud} alCambiar={(v) => setLongitud(v.replace(/\D/g, ''))} modoTeclado="numeric" maximo={3} descripcion="Opcional" />
          </div>
        )}
        <AreaTexto etiqueta="Texto de ayuda" opcional valor={ayuda} alCambiar={setAyuda} filas={2} maximo={150} />
        <Casilla marcada={obligatorio} alCambiar={setObligatorio}>
          Obligatorio
        </Casilla>
        <Casilla marcada={enCotizacion} alCambiar={setEnCotizacion}>
          Se muestra en la cotización
        </Casilla>
      </div>
    </Ventana>
  )
}

function Cotizacion({ entidad }: { entidad: Entidad }) {
  const ejecutar = useAlmacen((estado) => estado.ejecutar)
  const opciones: [keyof Entidad, string][] = [
    ['separarEnCotizacion', 'Separar repuestos y mano de obra'],
    ['observacionesEnCotizacion', 'Mostrar observaciones de los trabajos y repuestos'],
    ['mostrarMecanicosEnCotizacion', 'Mostrar mecánicos asignados'],
  ]
  return (
    <SeccionFicha titulo="Presentación de la cotización para autorización" ancho="max-w-2xl" centrada={false}>
      <div className="mt-1 flex flex-col divide-y divide-linea">
        {opciones.map(([campo, nombre]) => (
          <Interruptor
            key={campo}
            marcado={Boolean(entidad[campo])}
            alCambiar={(valor) => {
              ejecutar((d, ctx) => guardarEntidad(d, ctx, entidad.id, { [campo]: valor }, nombre, entidad[campo] ? 'Sí' : 'No', valor ? 'Sí' : 'No'))
              mostrarAviso('exito', 'Cotización guardada')
            }}
          >
            {nombre}
          </Interruptor>
        ))}
      </div>
    </SeccionFicha>
  )
}

// MAE-04 punto 5 y REC-01: plantillas de entrada y salida con la marca "Incluye inventario".
function Plantillas({ datos, usuario, entidad }: { datos: Datos; usuario: Usuario; entidad: Entidad }) {
  const ejecutar = useAlmacen((estado) => estado.ejecutar)
  const guardar = (campo: 'plantillaEntrada' | 'plantillaSalida', archivos: Archivo[]) => {
    ejecutar((d, ctx) => guardarEntidad(d, ctx, entidad.id, { [campo]: archivos[0] }, campo === 'plantillaEntrada' ? 'Plantilla de entrada' : 'Plantilla de salida', entidad[campo]?.nombre ?? 'Formato general del taller', archivos[0]?.nombre ?? 'Formato general del taller'))
    mostrarAviso('exito', 'Plantilla guardada')
  }
  void datos
  return (
    <SeccionFicha titulo="Plantillas de entrada y salida" ancho="max-w-4xl" centrada={false}>
      <div className="mt-2 flex flex-col divide-y divide-linea">
        {(['plantillaEntrada', 'plantillaSalida'] as const).map((campo) => {
          const archivo = entidad[campo]
          return (
            <div key={campo} className="flex flex-col gap-2 py-4 @xl:grid @xl:grid-cols-[12rem_minmax(0,1fr)_auto] @xl:items-center @xl:gap-5">
              <span className="font-semibold">{campo === 'plantillaEntrada' ? 'Plantilla de entrada' : 'Plantilla de salida'}</span>
              <div className="flex min-w-0 flex-col items-start">
                {archivo ? (
                  <EnlaceArchivo archivo={archivo} />
                ) : (
                  <>
                    <span className="text-texto-sec">Formato general del taller</span>
                    <span className="text-sm text-texto-sec">{formatosPermitidos('plantilla')}</span>
                  </>
                )}
              </div>
              <div className="flex flex-wrap items-center gap-2 @xl:justify-end">
                {archivo ? (
                  <Boton variante="suave" onPress={() => guardar(campo, [])}>
                    Usar el formato general
                  </Boton>
                ) : (
                  <BotonAdjuntar texto="Adjuntar plantilla" clase="plantilla" usuarioId={usuario.id} alAdjuntar={(a) => guardar(campo, [a])} />
                )}
              </div>
            </div>
          )
        })}
        <Interruptor
          marcado={entidad.incluyeInventario}
          alCambiar={(valor) => {
            ejecutar((d, ctx) => guardarEntidad(d, ctx, entidad.id, { incluyeInventario: valor }, 'Incluye inventario', entidad.incluyeInventario ? 'Sí' : 'No', valor ? 'Sí' : 'No'))
            mostrarAviso('exito', 'Cambio guardado')
          }}
        >
          <span className="font-semibold">Incluye inventario</span>
        </Interruptor>
      </div>
    </SeccionFicha>
  )
}

export function FormularioEntidad() {
  const { id } = useParams()
  const datos = useAlmacen((estado) => estado.datos)
  const ejecutar = useAlmacen((estado) => estado.ejecutar)
  const usuario = useUsuarioActual()
  const entidad = datos.entidades.find((e) => e.id === id)
  if (!usuario) return null
  if (!puede(usuario, 'entidad_crear', entidad ? 'modificar' : 'crear')) return <Navigate to="/entidades" replace />
  const campos: CampoSpec[] = [
    { id: 'nombre', etiqueta: 'Nombre', tipo: 'texto', obligatorio: true, validar: (v) => (datos.entidades.some((e) => e.id !== entidad?.id && normalizarTexto(e.nombre) === normalizarTexto(String(v))) ? 'Ya existe una entidad con ese nombre' : undefined) },
    { id: 'nombreCorto', etiqueta: 'Acrónimo', tipo: 'texto', obligatorio: true, maximo: 30 },
    { id: 'nit', etiqueta: 'NIT', tipo: 'texto', obligatorio: true, maximo: 20, validar: (v) => (datos.entidades.some((e) => e.id !== entidad?.id && e.nit.replace(/\D/g, '') === String(v).replace(/\D/g, '')) ? 'Ya existe una entidad con ese NIT' : undefined) },
    { id: 'sector', etiqueta: 'Sector administrativo', tipo: 'seleccion', obligatorio: true, opciones: SECTORES.map((s) => ({ id: s, nombre: s })) },
    { id: 'secop', etiqueta: 'Código SECOP', tipo: 'texto', maximo: 40 },
  ]
  const etiquetas = Object.fromEntries(campos.map((c) => [c.id, c.etiqueta]))
  const inicial: Valores = { nombre: entidad?.nombre ?? '', nombreCorto: entidad?.nombreCorto ?? '', nit: entidad?.nit ?? '', sector: entidad?.sector ?? '', secop: entidad?.secop ?? '' }
  return (
    <PaginaFormulario
      titulo={entidad ? `Modificar ${entidad.nombreCorto}` : 'Nueva entidad'}
      volver={entidad ? `/entidades/${entidad.id}` : '/entidades'}
      textoVolver={entidad ? entidad.nombreCorto : 'Entidades'}
      campos={campos}
      inicial={inicial}
      alGuardar={(v) => {
        const registro = { nombre: String(v.nombre).trim(), nombreCorto: String(v.nombreCorto).trim(), nit: String(v.nit).trim(), sector: String(v.sector), secop: String(v.secop).trim() || undefined }
        if (entidad) {
          ejecutar((d, ctx) => modificarRegistro(d, ctx, 'entidades', entidad.id, registro, etiquetas))
          mostrarAviso('exito', 'Entidad guardada')
          return `/entidades/${entidad.id}`
        }
        let nuevo = ''
        ejecutar((d, ctx) => {
          const r = crearRegistro<Entidad>(d, ctx, 'entidades', { ...registro, activa: true, incluyeInventario: false, nombres: {}, datosPropios: [], mostrarMecanicosEnCotizacion: false }, 'Entidad')
          nuevo = r.id
          return r.datos
        })
        mostrarAviso('exito', `Entidad ${registro.nombreCorto} creada`)
        return `/entidades/${nuevo}`
      }}
    />
  )
}
