import { useEffect, useMemo, useState } from 'react'
import { MoreHorizontal, Plus, Search, Upload } from 'lucide-react'
import { Link, Navigate, useParams, useSearchParams } from 'react-router'
import { Button, Input, Menu, MenuItem, MenuTrigger, Popover, SearchField, Tab, TabList, TabPanel, Tabs } from 'react-aria-components'
import { EnlaceArchivo } from '../../componentes/Archivos'
import { mostrarAviso } from '../../componentes/Avisos'
import { Boton } from '../../componentes/Boton'
import { ENCABEZADO_FIJO, MarcoTabla, Paginador, PieFijo } from '../../componentes/Listado'
import { Segmentado } from '../../componentes/Segmentado'
import { Seleccion } from '../../componentes/Seleccion'
import { PanelAvisos } from '../../componentes/AvisosEnLinea'
import { Ventana } from '../../componentes/Ventana'
import { VentanaMotivo } from '../../componentes/VentanaMotivo'
import { Atras } from '../../componentes/Atras'
import { cambiarEstadoCategoria, eliminarItem, inactivarItem, itemRepetido, itemUsado, normalizarTexto, reactivarItem, usoDeCategoria, valorConIva } from '../../datos/acciones-oferta'
import { useAlmacen, useUsuarioActual } from '../../datos/almacen'
import { puede } from '../../datos/permisos'
import type { Categoria, Contrato, Datos, ItemOferta, Usuario } from '../../datos/tipos'
import { fecha, fechaHora, moneda, nombreCompleto } from '../../utiles/formato'
import { useEscritorio } from '../../utiles/useEscritorio'
import { LineaDeTiempo } from '../../componentes/LineaDeTiempo'
import { AccionSeccion, MenuFila, SeccionFicha } from '../../componentes/PanelFicha'
import { TablaFicha, type ColumnaFicha } from '../maestras/Comunes'
import { ModificarItemOferta, NuevoItemOferta, VentanaCategoria } from './VentanasOferta'
import { EstadoVacio } from '../../componentes/EstadoVacio'
import { EncabezadoDeFicha } from '../../componentes/EncabezadoDeFicha'
import { BOTON_DE_ICONO, CAJA_BUSQUEDA, CAJA_FLOTANTE, CAMPO_BUSQUEDA, ICONO_BUSQUEDA, LISTA_PESTANAS, OPCION_DE_MENU, OPCION_DE_PELIGRO, PESTANA, claseBoton } from '../../componentes/estilos'

const POR_PAGINA = 25
const TODOS_VEHICULOS = '__todos__'
const TIPO = { repuesto: 'Repuesto', mano_obra: 'Mano de obra' }

export function OfertaContrato() {
  const { contratoId } = useParams()
  const datos = useAlmacen((estado) => estado.datos)
  const usuario = useUsuarioActual()
  const contrato = datos.contratos.find((c) => c.id === contratoId)
  if (!usuario) return null
  if (!puede(usuario, 'oferta_consultar')) return <Navigate to="/" replace />
  if (!contrato) return <Navigate to="/oferta-economica" replace />
  return <Pagina datos={datos} usuario={usuario} contrato={contrato} />
}

type Ventanas =
  | { tipo: 'nuevo' }
  | { tipo: 'modificar' | 'inactivar' | 'reactivar' | 'eliminar' | 'detalle'; item: ItemOferta }
  | { tipo: 'categoria'; categoria?: Categoria }
  | { tipo: 'estado_categoria'; categoria: Categoria }
  | null

// VEH-03: página de la oferta del contrato con pestañas Ítems, Categorías, Cargues e Histórico; sin acciones para quien solo consulta.
function Pagina({ datos, usuario, contrato }: { datos: Datos; usuario: Usuario; contrato: Contrato }) {
  const ejecutar = useAlmacen((estado) => estado.ejecutar)
  const [parametros, setParametros] = useSearchParams()
  const [ventana, setVentana] = useState<Ventanas>(null)
  const pestana = parametros.get('pestana') ?? 'items'
  const entidad = datos.entidades.find((e) => e.id === contrato.entidadId)
  const cerrar = () => setVentana(null)
  // Acción de la pestaña abierta: va a la derecha de la línea de pestañas.
  const accionPestana =
    pestana === 'categorias' && puede(usuario, 'oferta_categorias', 'crear') ? (
      <AccionSeccion texto="Nueva categoría" alPresionar={() => setVentana({ tipo: 'categoria' })} />
    ) : null

  useEffect(() => {
    document.title = `Oferta ${contrato.numero}`
  }, [contrato.numero])

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-3">
      <Atras to="/oferta-economica" texto="Oferta económica" />
      <EncabezadoDeFicha
        titulo={`Oferta del contrato ${contrato.numero}`}
        subtitulo={`${entidad?.nombre}, ${contrato.objeto.toLowerCase()}`}
        acciones={
          pestana === 'items' && (puede(usuario, 'oferta_cargue') || puede(usuario, 'oferta_item_original') || puede(usuario, 'oferta_item_nuevo')) ? (
            <>
              {puede(usuario, 'oferta_cargue') && (
                <Link to={`/oferta-economica/${contrato.id}/cargue`} className={`${claseBoton('secundario')} whitespace-nowrap`}>
                  <Upload size={16} aria-hidden="true" />
                  Cargue masivo
                </Link>
              )}
              {(puede(usuario, 'oferta_item_original') || puede(usuario, 'oferta_item_nuevo')) && (
                <Boton onPress={() => setVentana({ tipo: 'nuevo' })}>
                  <Plus size={16} aria-hidden="true" />
                  Nuevo concepto
                </Boton>
              )}
            </>
          ) : undefined
        }
      />
      <Tabs selectedKey={pestana} onSelectionChange={(clave) => setParametros({ pestana: String(clave) }, { replace: true })} className="flex min-h-0 flex-1 flex-col gap-3">
        <div className="-mx-4 flex flex-col border-b border-linea px-4 sm:flex-row sm:items-end sm:justify-between sm:gap-3 lg:mx-0 lg:px-0">
          <TabList aria-label="Secciones de la oferta" className={LISTA_PESTANAS}>
            {[
              ['items', 'Conceptos'],
              ['categorias', 'Categorías'],
              ['cargues', 'Cargues'],
              ['historico', 'Histórico'],
            ].map(([id, nombre]) => (
              <Tab key={id} id={id} className={PESTANA}>
                {nombre}
              </Tab>
            ))}
          </TabList>
          {accionPestana && <div className="flex shrink-0 items-center justify-end border-linea py-1 max-sm:border-t sm:p-0 sm:pb-1">{accionPestana}</div>}
        </div>
        <TabPanel id="items" className="min-h-0 flex-1 outline-none">
          <Items datos={datos} usuario={usuario} contrato={contrato} alAccion={setVentana} />
        </TabPanel>
        <TabPanel id="categorias" className="outline-none">
          <Categorias datos={datos} usuario={usuario} contrato={contrato} alAccion={setVentana} />
        </TabPanel>
        <TabPanel id="cargues" className="outline-none">
          <Cargues datos={datos} contrato={contrato} />
        </TabPanel>
        <TabPanel id="historico" className="outline-none">
          <Historico datos={datos} contratoId={contrato.id} />
        </TabPanel>
      </Tabs>

      {ventana?.tipo === 'nuevo' && <NuevoItemOferta datos={datos} usuario={usuario} contrato={contrato} alCerrar={cerrar} />}
      {ventana?.tipo === 'modificar' && <ModificarItemOferta datos={datos} usuario={usuario} item={ventana.item} alCerrar={cerrar} />}
      {ventana?.tipo === 'detalle' && <DetalleItem datos={datos} item={ventana.item} alCerrar={cerrar} />}
      {ventana?.tipo === 'inactivar' && (
        <VentanaMotivo
          abierta
          alCerrar={cerrar}
          titulo={`Inactivar ${ventana.item.descripcion.toLowerCase()}`}
          usuarioId={usuario.id}
          peligro
          textoConfirmar="Inactivar"
          alConfirmar={({ motivo }) => {
            ejecutar((d, ctx) => inactivarItem(d, ctx, ventana.item.id, motivo))
            mostrarAviso('exito', 'Concepto inactivado')
            cerrar()
          }}
        />
      )}
      {ventana?.tipo === 'reactivar' &&
        (itemRepetido(datos, contrato.id, ventana.item, ventana.item.id) ? (
          <Aviso titulo="Reactivar concepto" texto={itemRepetido(datos, contrato.id, ventana.item, ventana.item.id)!} alCerrar={cerrar} />
        ) : (
          <VentanaMotivo
            abierta
            alCerrar={cerrar}
            titulo={`Reactivar ${ventana.item.descripcion.toLowerCase()}`}
            usuarioId={usuario.id}
            textoConfirmar="Reactivar"
            alConfirmar={({ motivo }) => {
              ejecutar((d, ctx) => reactivarItem(d, ctx, ventana.item.id, motivo))
              mostrarAviso('exito', 'Concepto reactivado')
              cerrar()
            }}
          />
        ))}
      {ventana?.tipo === 'eliminar' &&
        (itemUsado(datos, ventana.item.id) ? (
          <Aviso titulo="Eliminar concepto" texto="Ya se usó en órdenes de trabajo. Solo se puede inactivar" alCerrar={cerrar} />
        ) : (
          <VentanaMotivo
            abierta
            alCerrar={cerrar}
            titulo={`Eliminar ${ventana.item.descripcion.toLowerCase()}`}
            usuarioId={usuario.id}
            peligro
            textoConfirmar="Eliminar"
            alConfirmar={({ motivo }) => {
              ejecutar((d, ctx) => eliminarItem(d, ctx, ventana.item.id, motivo))
              mostrarAviso('exito', 'Concepto eliminado')
              cerrar()
            }}
          />
        ))}
      {ventana?.tipo === 'categoria' && <VentanaCategoria datos={datos} contratoId={contrato.id} categoria={ventana.categoria} alCerrar={cerrar} />}
      {ventana?.tipo === 'estado_categoria' && <EstadoCategoria datos={datos} contrato={contrato} categoria={ventana.categoria} alCerrar={cerrar} />}
    </div>
  )
}

function Aviso({ titulo, texto, alCerrar }: { titulo: string; texto: string; alCerrar: () => void }) {
  return (
    <Ventana abierta alCerrar={alCerrar} titulo={titulo} alerta acciones={<Boton onPress={alCerrar}>Entendido</Boton>}>
      <PanelAvisos avisos={[texto]} />
    </Ventana>
  )
}

function Items({ datos, usuario, contrato, alAccion }: { datos: Datos; usuario: Usuario; contrato: Contrato; alAccion: (v: Ventanas) => void }) {
  const escritorio = useEscritorio()
  const [busqueda, setBusqueda] = useState('')
  const [categoria, setCategoria] = useState('todas')
  const [tipo, setTipo] = useState('todos')
  const [origen, setOrigen] = useState('todos')
  const [estado, setEstado] = useState<'activos' | 'inactivos' | 'todos'>('activos')
  const [pagina, setPagina] = useState(0)
  const categorias = datos.categorias.filter((c) => c.contratoId === contrato.id)
  const items = useMemo(
    () =>
      datos.oferta
        .filter((i) => i.contratoId === contrato.id)
        .filter((i) => !busqueda.trim() || normalizarTexto(`${i.codigo} ${i.descripcion} ${i.maestra ?? ''}`).includes(normalizarTexto(busqueda)))
        .filter((i) => categoria === 'todas' || (categoria === TODOS_VEHICULOS ? !i.categoria : i.categoria === categoria))
        .filter((i) => tipo === 'todos' || i.tipo === tipo)
        .filter((i) => origen === 'todos' || i.origen === origen)
        .filter((i) => (estado === 'todos' ? true : estado === 'activos' ? i.activo : !i.activo))
        .sort((a, b) => a.codigo.localeCompare(b.codigo, 'es', { numeric: true }) || a.tipo.localeCompare(b.tipo)),
    [datos.oferta, contrato.id, busqueda, categoria, tipo, origen, estado],
  )
  useEffect(() => setPagina(0), [busqueda, categoria, tipo, origen, estado])
  const paginas = Math.max(1, Math.ceil(items.length / POR_PAGINA))
  const visibles = items.slice(pagina * POR_PAGINA, (pagina + 1) * POR_PAGINA)

  const hasta = Math.min((pagina + 1) * POR_PAGINA, items.length)

  return (
    <div className="flex h-full min-h-0 flex-col gap-3">
      <div className="flex flex-wrap items-center gap-2">
        <SearchField value={busqueda} onChange={setBusqueda} aria-label="Buscar en la oferta" className={`${CAJA_BUSQUEDA} xl:w-64 2xl:w-72`}>
          <Search size={16} className={ICONO_BUSQUEDA} aria-hidden="true" />
          <Input placeholder="Buscar por descripción o código" className={CAMPO_BUSQUEDA} />
        </SearchField>
        {categorias.length > 0 && (
          <Seleccion
            etiqueta="Categoría"
            etiquetaVisible={false}
            opciones={[{ id: 'todas', nombre: 'Todas las categorías' }, { id: TODOS_VEHICULOS, nombre: 'Todos los vehículos' }, ...categorias.map((c) => ({ id: c.nombre, nombre: c.nombre }))]}
            valor={categoria}
            alCambiar={setCategoria}
            className="max-sm:min-w-44 max-sm:flex-1 sm:w-48"
          />
        )}
        <Seleccion etiqueta="Tipo" etiquetaVisible={false} opciones={[{ id: 'todos', nombre: 'Todos los tipos' }, { id: 'repuesto', nombre: 'Repuesto' }, { id: 'mano_obra', nombre: 'Mano de obra' }]} valor={tipo} alCambiar={setTipo} className="max-sm:min-w-44 max-sm:flex-1 sm:w-40" />
        <Seleccion etiqueta="Origen" etiquetaVisible={false} opciones={[{ id: 'todos', nombre: 'Todos los orígenes' }, { id: 'original', nombre: 'Oferta original' }, { id: 'adicionado', nombre: 'Adicionado a la oferta' }]} valor={origen} alCambiar={setOrigen} className="max-sm:min-w-44 max-sm:flex-1 sm:w-48" />
        <Segmentado
          etiqueta="Estado"
          opciones={[
            { id: 'activos', nombre: 'Activos' },
            { id: 'inactivos', nombre: 'Inactivos' },
            { id: 'todos', nombre: 'Todos' },
          ]}
          valor={estado}
          alCambiar={setEstado}
        />
      </div>
      {!escritorio && <p className="text-sm text-texto-sec">{`${items.length} ${items.length === 1 ? 'concepto' : 'conceptos'}`}</p>}
      {items.length === 0 ? (
        <EstadoVacio>No hay conceptos con estos filtros.</EstadoVacio>
      ) : escritorio ? (
        <MarcoTabla pie={<Paginador desde={pagina * POR_PAGINA + 1} hasta={hasta} total={items.length} pagina={pagina + 1} paginas={paginas} alCambiar={(p) => setPagina(p - 1)} />}>
          <table className="w-full text-left text-sm [&_td]:px-2 [&_th]:px-2 [&_th]:whitespace-nowrap [&_tr>*:first-child]:pl-4 xl:[&_td]:px-3 xl:[&_th]:px-3">
            <thead>
              <tr>
                <th className={`${ENCABEZADO_FIJO} px-4 py-2`}>Código</th>
                <th className={`${ENCABEZADO_FIJO} px-3 py-2`}>Descripción en la oferta</th>
                <th className={`${ENCABEZADO_FIJO} px-3 py-2`}>Tipo</th>
                <th className={`${ENCABEZADO_FIJO} px-3 py-2`}>Categoría</th>
                <th className={`${ENCABEZADO_FIJO} px-3 py-2`}>Unidad</th>
                <th className={`${ENCABEZADO_FIJO} px-3 py-2 text-right`}>Valor sin IVA</th>
                <th className={`${ENCABEZADO_FIJO} px-3 py-2 text-right`}>IVA</th>
                <th className={`${ENCABEZADO_FIJO} px-3 py-2 text-right`}>Valor con IVA</th>
                <th className={`${ENCABEZADO_FIJO} px-3 py-2`}>Origen</th>
                <th className={`${ENCABEZADO_FIJO} px-3 py-2`}>Estado</th>
                <th className={`${ENCABEZADO_FIJO} px-3 py-2`}>
                  <span className="sr-only">Acciones</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {visibles.map((i) => (
                <tr key={i.id} className={`border-t border-linea ${i.activo ? '' : 'text-texto-sec'}`}>
                  <td className="px-4 py-2.5">{i.codigo}</td>
                  <td className="min-w-56 px-3 py-2.5 font-medium">{i.descripcion}</td>
                  <td className="px-3 py-2.5 whitespace-nowrap">{TIPO[i.tipo]}</td>
                  <td className="px-3 py-2.5 2xl:whitespace-nowrap">{i.categoria ?? 'Todos los vehículos'}</td>
                  <td className="px-3 py-2.5">{i.unidad}</td>
                  <td className="px-3 py-2.5 text-right whitespace-nowrap">{moneda(i.valorSinIva)}</td>
                  <td className="px-3 py-2.5 text-right whitespace-nowrap">{`${i.iva} %`}</td>
                  <td className="px-3 py-2.5 text-right whitespace-nowrap">{moneda(valorConIva(i.valorSinIva, i.iva))}</td>
                  <td className="px-3 py-2.5">{i.origen === 'original' ? 'Original' : 'Adicionado'}</td>
                  <td className="px-3 py-2.5">{i.activo ? 'Activo' : 'Inactivo'}</td>
                  <td className="px-3 py-1">
                    <AccionesItem item={i} usuario={usuario} alAccion={alAccion} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </MarcoTabla>
      ) : (
        <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          {visibles.map((i) => (
            <li key={i.id} className="flex items-start justify-between gap-2 rounded-xl border border-linea bg-superficie px-4 py-3">
              <div className="flex flex-col gap-0.5">
                <span className="font-semibold">{`${i.codigo} ${i.descripcion}`}</span>
                <span className="text-sm text-texto-sec">{`${TIPO[i.tipo]}, ${i.categoria ?? 'todos los vehículos'}, ${i.unidad}`}</span>
                <span className="font-medium">{`${moneda(valorConIva(i.valorSinIva, i.iva))} con IVA`}</span>
                <span className="text-sm text-texto-sec">{`${i.origen === 'original' ? 'Original' : 'Adicionado'}, ${i.activo ? 'activo' : 'inactivo'}`}</span>
              </div>
              <AccionesItem item={i} usuario={usuario} alAccion={alAccion} />
            </li>
          ))}
        </ul>
      )}
      {!escritorio && paginas > 1 && (
        <PieFijo>
          <Paginador desde={pagina * POR_PAGINA + 1} hasta={hasta} total={items.length} pagina={pagina + 1} paginas={paginas} alCambiar={(p) => setPagina(p - 1)} />
        </PieFijo>
      )}
    </div>
  )
}

function AccionesItem({ item, usuario, alAccion }: { item: ItemOferta; usuario: Usuario; conAcciones?: boolean; alAccion: (v: Ventanas) => void }) {
  const opciones: [string, string, boolean][] = [
    ['detalle', 'Ver detalle e histórico', true],
    ['modificar', 'Modificar', item.activo && (puede(usuario, 'oferta_item_modificar') || puede(usuario, 'oferta_ajuste_especial'))],
    ['inactivar', 'Inactivar', item.activo && puede(usuario, 'oferta_item_inactivar', 'inactivar')],
    ['reactivar', 'Reactivar', !item.activo && puede(usuario, 'oferta_item_inactivar', 'inactivar')],
    ['eliminar', 'Eliminar', puede(usuario, 'oferta_item_inactivar', 'eliminar')],
  ]
  const disponibles = opciones.filter(([, , ok]) => ok)
  return (
    <MenuTrigger>
      <Button aria-label={`Acciones de ${item.descripcion}`} className={BOTON_DE_ICONO}>
        <MoreHorizontal size={18} aria-hidden="true" />
      </Button>
      <Popover placement="bottom end" className={`min-w-52 ${CAJA_FLOTANTE}`}>
        <Menu className="outline-none" onAction={(clave) => alAccion({ tipo: clave as 'detalle', item })}>
          {disponibles.map(([id, nombre]) => (
            <MenuItem key={id} id={id} className={`${OPCION_DE_MENU} ${id === 'eliminar' ? `${OPCION_DE_PELIGRO} not-first:border-t not-first:border-linea` : ''}`}>
              {nombre}
            </MenuItem>
          ))}
        </Menu>
      </Popover>
    </MenuTrigger>
  )
}

function DetalleItem({ datos, item, alCerrar }: { datos: Datos; item: ItemOferta; alCerrar: () => void }) {
  const eventos = datos.historialOferta.filter((e) => e.itemId === item.id).sort((a, b) => a.fecha.localeCompare(b.fecha))
  const cargue = datos.cargues.find((c) => c.tipo === 'oferta' && c.contratoId === item.contratoId)
  return (
    <Ventana abierta alCerrar={alCerrar} titulo={item.descripcion} ancho="mediana" acciones={<Boton onPress={alCerrar}>Cerrar</Boton>}>
      <div className="flex flex-col gap-4">
        <dl className="grid grid-cols-[repeat(auto-fill,minmax(16rem,1fr))] gap-x-6 gap-y-2">
          {[
            ['Código', item.codigo],
            ['Concepto de la maestra', item.maestra ?? 'Sin registrar'],
            ['Tipo', TIPO[item.tipo]],
            ['Categoría', item.categoria ?? 'Todos los vehículos'],
            ['Valor con IVA', moneda(valorConIva(item.valorSinIva, item.iva))],
            ['Origen', item.origen === 'original' ? 'Oferta original' : 'Adicionado a la oferta'],
            ['Registrado', item.fechaRegistro ? `${fecha(item.fechaRegistro)}, registro individual` : cargue ? `${fecha(cargue.fecha)}, cargue ${cargue.archivo}` : 'Cargue inicial'],
            ['Usado en órdenes de trabajo', itemUsado(datos, item.id) ? 'Sí' : 'No'],
          ].map(([e, v]) => (
            <div key={e} className="flex flex-col">
              <dt className="text-sm text-texto-sec">{e}</dt>
              <dd className="font-medium">{v}</dd>
            </div>
          ))}
        </dl>
        {item.soporte && item.soporte.length > 0 && (
          <div className="flex flex-col gap-1">
            <span className="text-sm text-texto-sec">Soporte</span>
            {item.soporte.map((a) => (
              <EnlaceArchivo key={a.id} archivo={a} />
            ))}
          </div>
        )}
        <div>
          <h3 className="mb-2 font-semibold">Histórico</h3>
          {eventos.length === 0 ? <p className="text-texto-sec">Sin cambios desde su registro.</p> : <ListaEventos datos={datos} eventos={eventos} />}
        </div>
      </div>
    </Ventana>
  )
}

function ListaEventos({ datos, eventos }: { datos: Datos; eventos: Datos['historialOferta'] }) {
  return (
    <ul className="flex flex-col divide-y divide-linea">
      {eventos.map((e) => {
        const autor = datos.usuarios.find((u) => u.id === e.usuarioId)
        return (
          <li key={e.id} className="flex flex-col gap-0.5 py-2.5">
            <span className="text-sm text-texto-sec">{`${fechaHora(e.fecha)}${autor ? `, ${nombreCompleto(autor)}` : ''}`}</span>
            <span className="font-medium">
              {e.tipo === 'ajuste_especial' && <span className="mr-2 rounded-lg bg-alerta-fondo px-1.5 py-0.5 text-sm font-semibold text-alerta-texto">Ajuste especial</span>}
              {e.descripcion}
              {e.anterior !== undefined && <span className="font-normal">{`: de ${e.anterior} a ${e.nuevo}`}</span>}
            </span>
            {e.motivo && <span className="text-sm text-texto-sec">{e.motivo}</span>}
            {e.soporte?.map((a) => (
              <EnlaceArchivo key={a.id} archivo={a} />
            ))}
          </li>
        )
      })}
    </ul>
  )
}

function Categorias({ datos, usuario, contrato, alAccion }: { datos: Datos; usuario: Usuario; contrato: Contrato; alAccion: (v: Ventanas) => void }) {
  const categorias = datos.categorias.filter((c) => c.contratoId === contrato.id)
  const modifica = puede(usuario, 'oferta_categorias', 'modificar')
  const inactiva = puede(usuario, 'oferta_categorias', 'inactivar')
  const conDescripcion = categorias.some((c) => c.descripcion)
  const columnas: ColumnaFicha<Categoria>[] = [
    {
      titulo: 'Categoría',
      celda: (c) => (
        <span className="font-semibold">
          {c.nombre}
          {!c.activa && <span className="ml-2 text-sm font-normal text-texto-sec">Inactiva</span>}
        </span>
      ),
    },
    ...(conDescripcion ? [{ titulo: 'Descripción', celda: (c: Categoria) => c.descripcion ?? '', ajustar: true }] : []),
    { titulo: 'Vehículos', celda: (c) => usoDeCategoria(datos, contrato.id, c.nombre).vehiculos },
    { titulo: 'Conceptos activos', celda: (c) => usoDeCategoria(datos, contrato.id, c.nombre).items },
    ...(modifica || inactiva
      ? [
          {
            titulo: 'Acciones',
            acciones: true,
            celda: (c: Categoria) => (
              <>
                {modifica && (
                  <Boton variante="suave" onPress={() => alAccion({ tipo: 'categoria', categoria: c })}>
                    Modificar
                  </Boton>
                )}
                {inactiva && <MenuFila etiqueta={`Más acciones de ${c.nombre}`} acciones={[{ id: 'estado', texto: c.activa ? 'Inactivar' : 'Reactivar', alElegir: () => alAccion({ tipo: 'estado_categoria', categoria: c }) }]} />}
              </>
            ),
          },
        ]
      : []),
  ]
  return (
    <SeccionFicha titulo="Categorías de vehículo" ancho="max-w-none" centrada={false} tituloVisible={false}>
      <TablaFicha marco columnas={columnas} filas={categorias} clave={(c) => c.id} vacio="El contrato no maneja categorías" claseFila={(c) => (c.activa ? '' : 'text-texto-sec')} />
    </SeccionFicha>
  )
}

function EstadoCategoria({ datos, contrato, categoria, alCerrar }: { datos: Datos; contrato: Contrato; categoria: Categoria; alCerrar: () => void }) {
  const ejecutar = useAlmacen((estado) => estado.ejecutar)
  const uso = usoDeCategoria(datos, contrato.id, categoria.nombre)
  if (categoria.activa && (uso.vehiculos > 0 || uso.items > 0)) {
    return <Aviso titulo={`Inactivar ${categoria.nombre}`} texto={`La categoría tiene ${uso.vehiculos} vehículos y ${uso.items} conceptos activos`} alCerrar={alCerrar} />
  }
  return (
    <Ventana
      abierta
      alCerrar={alCerrar}
      titulo={`${categoria.activa ? 'Inactivar' : 'Reactivar'} ${categoria.nombre}`}
      acciones={
        <>
          <Boton variante="secundario" onPress={alCerrar}>
            Cancelar
          </Boton>
          <Boton
            onPress={() => {
              ejecutar((d, ctx) => cambiarEstadoCategoria(d, ctx, categoria.id, !categoria.activa))
              mostrarAviso('exito', categoria.activa ? 'Categoría inactivada' : 'Categoría reactivada')
              alCerrar()
            }}
          >
            {categoria.activa ? 'Inactivar' : 'Reactivar'}
          </Boton>
        </>
      }
    >
    </Ventana>
  )
}

function Cargues({ datos, contrato }: { datos: Datos; contrato: Contrato }) {
  const cargues = datos.cargues.filter((c) => c.tipo === 'oferta' && c.contratoId === contrato.id).sort((a, b) => b.fecha.localeCompare(a.fecha))
  return (
    <SeccionFicha titulo="Cargues de la oferta" ancho="max-w-4xl" tituloVisible={false}>
      {cargues.length === 0 ? (
        <p className="py-4 text-texto-sec">El contrato aún no tiene cargues.</p>
      ) : (
        <div className="pt-4">
          <LineaDeTiempo
            etiqueta="Cargues de la oferta"
            eventos={cargues.map((c) => {
              const autor = datos.usuarios.find((u) => u.id === c.usuarioId)
              return {
                id: c.id,
                fecha: c.fecha,
                contenido: (
                  <div className="flex flex-wrap items-start justify-between gap-x-6 gap-y-3">
                    <div className="flex min-w-0 flex-col items-start gap-0.5">
                      <span className="font-semibold break-words">{c.archivo}</span>
                      <span className="text-sm text-texto-sec">{[autor ? nombreCompleto(autor) : '', c.motivo].filter(Boolean).join(', ')}</span>
                      {c.soporte?.map((a) => (
                        <EnlaceArchivo key={a.id} archivo={a} />
                      ))}
                    </div>
                    <dl className="flex gap-5 text-right">
                      {[
                        ['creados', c.totales.creados ?? 0],
                        ['modificados', c.totales.modificados ?? 0],
                        ['sin cambios', c.totales.sinCambios ?? 0],
                      ].map(([rotulo, valor]) => (
                        <div key={rotulo} className="flex flex-col-reverse">
                          <dt className="text-sm text-texto-sec">{rotulo}</dt>
                          <dd className="font-semibold">{valor}</dd>
                        </div>
                      ))}
                    </dl>
                  </div>
                ),
              }
            })}
          />
        </div>
      )}
    </SeccionFicha>
  )
}

function Historico({ datos, contratoId }: { datos: Datos; contratoId: string }) {
  const eventos = datos.historialOferta.filter((e) => e.contratoId === contratoId).sort((a, b) => b.fecha.localeCompare(a.fecha))
  return (
    <SeccionFicha titulo="Histórico de la oferta" ancho="max-w-4xl" tituloVisible={false}>
      {eventos.length === 0 ? (
        <EstadoVacio>Sin cambios registrados desde el cargue inicial.</EstadoVacio>
      ) : (
        <div className="pt-4">
          <LineaDeTiempo
            etiqueta="Histórico de la oferta"
            eventos={eventos.map((e) => {
              const autor = datos.usuarios.find((u) => u.id === e.usuarioId)
              return {
                id: e.id,
                fecha: e.fecha,
                contenido: (
                  <div className="flex flex-col items-start gap-1">
                    <div className="flex w-full flex-wrap items-baseline justify-between gap-x-4 gap-y-0.5">
                      <span className="min-w-0 font-semibold break-words">
                        {e.descripcion}
                        {e.tipo === 'ajuste_especial' && <span className="ml-2 text-sm font-semibold text-alerta-texto">Ajuste especial</span>}
                      </span>
                      {autor && <span className="text-sm text-texto-sec">{nombreCompleto(autor)}</span>}
                    </div>
                    {e.anterior !== undefined && <span>{`Cambió de ${e.anterior} a ${e.nuevo}`}</span>}
                    {e.motivo && <span className="text-sm text-texto-sec">{e.motivo}</span>}
                    {e.soporte?.map((a) => (
                      <EnlaceArchivo key={a.id} archivo={a} />
                    ))}
                  </div>
                ),
              }
            })}
          />
        </div>
      )}
    </SeccionFicha>
  )
}
