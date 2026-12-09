import { useState, type ReactNode } from 'react'
import { Plus, Search, TriangleAlert } from 'lucide-react'
import { Link } from 'react-router'
import { Button, Input, SearchField } from 'react-aria-components'
import { mostrarAviso } from '../../componentes/Avisos'
import { BotonDescarga } from '../../componentes/BotonDescarga'
import { Boton } from '../../componentes/Boton'
import { Casilla } from '../../componentes/Casilla'
import { ENCABEZADO_FIJO, Paginador } from '../../componentes/Listado'
import { Seleccion } from '../../componentes/Seleccion'
import { SeleccionMultiple } from '../../componentes/SeleccionMultiple'
import { Ventana } from '../../componentes/Ventana'
import { useConfirmar } from '../../componentes/VentanaConfirmar'
import { faltantesDe, guardarPermisos, NOMBRE_TIPO, nombreFuncionalidad, resumenAlcance } from '../../datos/accesos'
import { normalizarTexto } from '../../datos/acciones-oferta'
import { useAlmacen } from '../../datos/almacen'
import { FUNCIONALIDADES, GRUPOS, type Funcionalidad, type IdGrupo } from '../../datos/funcionalidades'
import type { Datos, Usuario } from '../../datos/tipos'
import { nombreCompleto } from '../../utiles/formato'
import { useEscritorio, useEscritorioAngosto } from '../../utiles/useEscritorio'
import { marcar } from './MatrizPermisos'
import { CAMPO } from '../../componentes/estilos'
import { FILA_ELEGIDA } from '../../componentes/Listado'
import { LineaDeAcciones } from '../../componentes/LineaDeAcciones'

// En escritorio angosto los nombres ocupan dos líneas y caben menos filas.
const FUNCIONES_POR_PAGINA = 9
const FUNCIONES_POR_PAGINA_ANGOSTO = 7
const USUARIOS_POR_PAGINA = 25

const delGrupo = (grupo: IdGrupo) => FUNCIONALIDADES.filter((f) => f.grupo === grupo)

function paginar<T>(lista: T[], pagina: number, porPagina: number) {
  const paginas = Math.max(1, Math.ceil(lista.length / porPagina))
  const actual = Math.min(pagina, paginas)
  const desde = (actual - 1) * porPagina
  return { filas: lista.slice(desde, desde + porPagina), pagina: actual, paginas, desde: lista.length === 0 ? 0 : desde + 1, hasta: Math.min(desde + porPagina, lista.length), total: lista.length }
}

// ACC-04: lista de funcionalidades paginada por módulo y, al lado, los usuarios que tienen la elegida.
// En escritorio la vista ocupa el alto de la pantalla; en celular y tableta la lista se abre en una ventana.
export function PorFuncionalidad({ datos }: { datos: Datos }) {
  const ejecutar = useAlmacen((estado) => estado.ejecutar)
  const escritorio = useEscritorio()
  const [elegida, setElegida] = useState('bandeja')
  const [modulo, setModulo] = useState<IdGrupo>('procesos')
  const [busqueda, setBusqueda] = useState('')
  const [paginaFunciones, setPaginaFunciones] = useState(1)
  const [busquedaUsuario, setBusquedaUsuario] = useState('')
  const [paginaUsuarios, setPaginaUsuarios] = useState(1)
  const [seleccion, setSeleccion] = useState<string[]>([])
  const [agregando, setAgregando] = useState(false)
  const [eligiendo, setEligiendo] = useState(false)
  const { pedir, ventana: confirmacion } = useConfirmar()

  const f = FUNCIONALIDADES.find((x) => x.id === elegida)!
  const conPermiso = datos.usuarios.filter((u) => u.permisos[f.id])
  const seleccionados = conPermiso.filter((u) => seleccion.includes(u.id))
  const encontrados = conPermiso.filter((u) => !busquedaUsuario.trim() || normalizarTexto(nombreCompleto(u)).includes(normalizarTexto(busquedaUsuario)))
  const usuarios = paginar(encontrados, paginaUsuarios, USUARIOS_POR_PAGINA)
  const aplicar = (u: Usuario, permisos: Usuario['permisos']) => ejecutar((d, ctx) => guardarPermisos(d, ctx, u.id, permisos, 'Vista por funcionalidad'))

  const elegir = (id: string) => {
    setElegida(id)
    setSeleccion([])
    setBusquedaUsuario('')
    setPaginaUsuarios(1)
    setEligiendo(false)
  }

  const funciones = (
    <ListaFuncionalidades
      datos={datos}
      elegida={elegida}
      alElegir={elegir}
      modulo={modulo}
      alCambiarModulo={(nuevo) => {
        setModulo(nuevo)
        setBusqueda('')
        setPaginaFunciones(1)
        // En escritorio los usuarios están a la vista: se pasa a la primera funcionalidad del módulo.
        if (escritorio) elegir(delGrupo(nuevo)[0].id)
      }}
      busqueda={busqueda}
      alBuscar={(texto) => {
        setBusqueda(texto)
        setPaginaFunciones(1)
      }}
      pagina={paginaFunciones}
      alCambiarPagina={setPaginaFunciones}
    />
  )

  const quitar = () =>
    pedir({
      titulo: seleccionados.length === 1 ? '¿Quitar el permiso a 1 usuario?' : `¿Quitar el permiso a ${seleccionados.length} usuarios?`,
      texto: f.nombre,
      textoConfirmar: 'Quitar',
      alConfirmar: () => {
        for (const u of seleccionados) aplicar(u, marcar(u.permisos, f, false))
        mostrarAviso('exito', `Permiso quitado a ${seleccionados.length} ${seleccionados.length === 1 ? 'usuario' : 'usuarios'}`)
        setSeleccion([])
      },
    })

  // Con una columna por acción hace falta más ancho para que el alcance tenga la suya.
  const alcance = f.acciones ? { columna: 'hidden @[44rem]:table-cell', bajoNombre: '@[44rem]:hidden' } : { columna: 'hidden @[34rem]:table-cell', bajoNombre: '@[34rem]:hidden' }
  const alSeleccionar = (id: string, marcado: boolean) => setSeleccion((s) => (marcado ? [...s, id] : s.filter((x) => x !== id)))
  const fila = { datos, f, aplicar, alSeleccionar }

  return (
    <div className="flex min-h-0 flex-1 flex-col lg:flex-row lg:gap-4">
      <h1 className="sr-only">Usuarios por funcionalidad</h1>
      {escritorio && <aside aria-label="Funcionalidades" className="flex w-80 shrink-0 flex-col overflow-hidden rounded-xl border border-linea xl:w-[380px]">{funciones}</aside>}

      <section aria-label={f.nombre} className="@container flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden rounded-xl border border-linea">
        <div className="flex flex-col gap-2.5 border-b border-linea px-4 py-3">
          <div>
            <h2 className="text-lg font-semibold">{f.nombre}</h2>
            <p className="text-sm text-texto-sec">{`Tienen el permiso (${conPermiso.length})`}</p>
          </div>
          <div className="flex flex-wrap items-center justify-end gap-2 lg:justify-start">
            {!escritorio ? (
              <LineaDeAcciones
                visible={
                  seleccionados.length > 0
                    ? { id: 'quitar', texto: `Quitar a los seleccionados (${seleccionados.length})`, variante: 'peligro', alPresionar: quitar }
                    : { id: 'agregar', texto: 'Agregar usuarios', icono: <Plus size={16} aria-hidden="true" />, alPresionar: () => setAgregando(true) }
                }
                resto={[
                  ...(seleccionados.length > 0 ? [{ id: 'agregar', texto: 'Agregar usuarios', alPresionar: () => setAgregando(true) }] : []),
                  { id: 'cambiar', texto: 'Cambiar funcionalidad', alPresionar: () => setEligiendo(true) },
                  { id: 'excel', texto: 'Descargar en Excel', generar: () => descargarLista(datos, f, conPermiso) },
                ]}
              />
            ) : (
              <>
                <Boton onPress={() => setAgregando(true)}>
                  <Plus size={16} aria-hidden="true" />
                  Agregar usuarios
                </Boton>
                <BotonDescarga texto="Descargar en Excel" generar={() => descargarLista(datos, f, conPermiso)} />
                {seleccionados.length > 0 && (
                  <Boton variante="peligro" onPress={quitar}>
                    {`Quitar a los seleccionados (${seleccionados.length})`}
                  </Boton>
                )}
              </>
            )}
            <Buscador
              texto="Buscar usuario"
              valor={busquedaUsuario}
              alCambiar={(texto) => {
                setBusquedaUsuario(texto)
                setPaginaUsuarios(1)
              }}
              className="sm:ml-auto sm:max-w-52 sm:min-w-40 sm:flex-1"
            />
          </div>
        </div>

        <div className="min-h-0 flex-1 overflow-auto">
          {usuarios.total === 0 ? (
            <p className="px-4 py-4 text-texto-sec">{conPermiso.length === 0 ? 'Ningún usuario tiene esta funcionalidad.' : 'Ningún usuario coincide con la búsqueda.'}</p>
          ) : escritorio ? (
            <table className="w-full text-left">
              <thead>
                <tr>
                  <th className={`${ENCABEZADO_FIJO} w-10 py-2 pl-4`}>
                    <span className="sr-only">Seleccionar</span>
                  </th>
                  <th className={`${ENCABEZADO_FIJO} px-3 py-2`}>Usuario</th>
                  <th className={`${ENCABEZADO_FIJO} px-3 py-2 ${alcance.columna}`}>Alcance</th>
                  {f.acciones?.map((a) => (
                    <th key={a.id} className={`${ENCABEZADO_FIJO} px-2 py-2`}>
                      {a.nombre}
                    </th>
                  ))}
                  <th className={`${ENCABEZADO_FIJO} w-36 px-3 py-2`}>Recibe notificaciones</th>
                </tr>
              </thead>
              <tbody>
                {usuarios.filas.map((u) => (
                  <tr key={u.id} className="border-b border-linea align-top">
                    <td className="py-1 pl-4">
                      <Casilla marcada={seleccion.includes(u.id)} alCambiar={(m) => alSeleccionar(u.id, m)}>
                        <span className="sr-only">{`Seleccionar a ${nombreCompleto(u)}`}</span>
                      </Casilla>
                    </td>
                    <td className="px-3 py-2.5">
                      <NombreUsuario {...fila} u={u}>
                        <span className={`block text-sm text-texto-sec ${alcance.bajoNombre}`}>{resumenAlcance(datos, u)}</span>
                      </NombreUsuario>
                    </td>
                    <td className={`px-3 py-2.5 text-texto-sec ${alcance.columna}`}>{resumenAlcance(datos, u)}</td>
                    {f.acciones?.map((a) => (
                      <td key={a.id} className="px-2 py-1">
                        <Casilla marcada={u.permisos[f.id].acciones.includes(a.id)} alCambiar={(v) => aplicar(u, marcar(u.permisos, f, v, a.id))}>
                          <span className="sr-only">{`${a.nombre} para ${nombreCompleto(u)}`}</span>
                        </Casilla>
                      </td>
                    ))}
                    <td className="px-3 py-1">
                      <Casilla marcada={u.permisos[f.id].recibeNotificaciones} alCambiar={(v) => aplicar(u, { ...u.permisos, [f.id]: { ...u.permisos[f.id], recibeNotificaciones: v } })}>
                        <span className="sr-only">{`Recibe notificaciones: ${nombreCompleto(u)}`}</span>
                      </Casilla>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          ) : (
            <ul>
              {usuarios.filas.map((u) => (
                <li key={u.id} className="flex items-start gap-3 border-b border-linea px-4 py-2">
                  <Casilla marcada={seleccion.includes(u.id)} alCambiar={(m) => alSeleccionar(u.id, m)}>
                    <span className="sr-only">{`Seleccionar a ${nombreCompleto(u)}`}</span>
                  </Casilla>
                  <div className="min-w-0 flex-1 py-1.5">
                    <NombreUsuario {...fila} u={u}>
                      <span className="block text-sm text-texto-sec">{resumenAlcance(datos, u)}</span>
                    </NombreUsuario>
                    <div className="flex flex-wrap gap-x-5">
                      {f.acciones?.map((a) => (
                        <Casilla key={a.id} marcada={u.permisos[f.id].acciones.includes(a.id)} alCambiar={(v) => aplicar(u, marcar(u.permisos, f, v, a.id))}>
                          {a.nombre}
                        </Casilla>
                      ))}
                      <Casilla marcada={u.permisos[f.id].recibeNotificaciones} alCambiar={(v) => aplicar(u, { ...u.permisos, [f.id]: { ...u.permisos[f.id], recibeNotificaciones: v } })}>
                        Recibe notificaciones
                      </Casilla>
                    </div>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>
        {usuarios.paginas > 1 && (
          <div className="shrink-0 border-t border-linea">
            <Paginador desde={usuarios.desde} hasta={usuarios.hasta} total={usuarios.total} pagina={usuarios.pagina} paginas={usuarios.paginas} alCambiar={setPaginaUsuarios} />
          </div>
        )}
      </section>

      {!escritorio && (
        <Ventana abierta={eligiendo} alCerrar={() => setEligiendo(false)} titulo="Cambiar funcionalidad">
          <div className="-mx-5 -my-3 flex min-h-0 flex-col">{funciones}</div>
        </Ventana>
      )}
      {confirmacion}
      {agregando && (
        <AgregarUsuarios
          datos={datos}
          f={f}
          alCerrar={() => setAgregando(false)}
          alAgregar={(ids) => {
            for (const u of datos.usuarios.filter((x) => ids.includes(x.id))) aplicar(u, marcar(u.permisos, f, true))
            mostrarAviso('exito', `Permiso agregado a ${ids.length} ${ids.length === 1 ? 'usuario' : 'usuarios'}`)
            setAgregando(false)
          }}
        />
      )}
    </div>
  )
}

function Buscador({ texto, valor, alCambiar, className = '' }: { texto: string; valor: string; alCambiar: (valor: string) => void; className?: string }) {
  return (
    <SearchField value={valor} onChange={alCambiar} aria-label={texto} className={`relative ${className}`}>
      <Search size={16} className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-texto-sec" aria-hidden="true" />
      <Input placeholder={texto} className={`${CAMPO} pr-3 pl-9`} />
    </SearchField>
  )
}

interface PropiedadesLista {
  datos: Datos
  elegida: string
  alElegir: (id: string) => void
  modulo: IdGrupo
  alCambiarModulo: (modulo: IdGrupo) => void
  busqueda: string
  alBuscar: (texto: string) => void
  pagina: number
  alCambiarPagina: (pagina: number) => void
}

function ListaFuncionalidades({ datos, elegida, alElegir, modulo, alCambiarModulo, busqueda, alBuscar, pagina, alCambiarPagina }: PropiedadesLista) {
  const porPagina = useEscritorioAngosto() ? FUNCIONES_POR_PAGINA_ANGOSTO : FUNCIONES_POR_PAGINA
  const encontradas = delGrupo(modulo).filter((x) => !busqueda.trim() || normalizarTexto(x.nombre).includes(normalizarTexto(busqueda)))
  const lista = paginar(encontradas, pagina, porPagina)
  return (
    <>
      <div className="flex flex-col gap-2 border-b border-linea p-2.5">
        <Seleccion
          etiqueta="Módulo"
          etiquetaVisible={false}
          opciones={GRUPOS.map((g) => ({ id: g.id, nombre: `${g.nombre} (${delGrupo(g.id).length})` }))}
          valor={modulo}
          alCambiar={(v) => alCambiarModulo(v as IdGrupo)}
          claseBoton="font-semibold"
        />
        <Buscador texto="Buscar en este módulo" valor={busqueda} alCambiar={alBuscar} />
      </div>
      <ul className="min-h-0 flex-1 overflow-y-auto px-1">
        {lista.filas.map((x) => {
          const actual = x.id === elegida
          return (
            <li key={x.id}>
              <Button
                onPress={() => alElegir(x.id)}
                aria-current={actual ? 'true' : undefined}
                className={`flex min-h-12 w-full cursor-pointer items-center justify-between gap-3 rounded-lg px-2.5 py-1 text-left   ${actual ? FILA_ELEGIDA : 'hover:bg-superficie-suave'}`}
              >
                <span className="min-w-0">
                  <span className={`block leading-[1.0625rem] ${actual ? 'font-semibold' : ''}`}>{x.nombre}</span>
                  <span className="block text-sm text-texto-sec">{x.archivo}</span>
                </span>
                <span className="text-texto-sec">
                  {datos.usuarios.filter((u) => u.permisos[x.id]).length}
                  <span className="sr-only"> usuarios con el permiso</span>
                </span>
              </Button>
            </li>
          )
        })}
        {lista.total === 0 && <li className="px-2.5 py-3 text-texto-sec">No hay funcionalidades que coincidan.</li>}
      </ul>
      {lista.total > 0 && (
        <div className="shrink-0 border-t border-linea">
          <Paginador desde={lista.desde} hasta={lista.hasta} total={lista.total} pagina={lista.pagina} paginas={lista.paginas} alCambiar={alCambiarPagina} />
        </div>
      )}
    </>
  )
}

// Nombre con enlace a sus permisos y, si le faltan funcionalidades relacionadas, la alerta (ACC-05).
function NombreUsuario({ u, f, aplicar, children }: { u: Usuario; f: Funcionalidad; aplicar: (u: Usuario, permisos: Usuario['permisos']) => void; children: ReactNode }) {
  const faltan = faltantesDe(u.permisos, f.id)
  return (
    <>
      <Link to={`/usuarios/${u.id}?pestana=permisos`} className="font-semibold text-texto">
        {nombreCompleto(u)}
      </Link>
      {!u.activo && <span className="ml-2 text-texto-sec">Inactivo</span>}
      {children}
      {faltan && (
        <span className="mt-1 flex items-start gap-1.5 text-sm text-alerta-texto">
          <TriangleAlert size={16} className="mt-0.5 shrink-0" aria-hidden="true" />
          <span>
            {`También necesita: ${faltan.faltan.map(nombreFuncionalidad).join(', ')}`}
            <Boton
              variante="texto"
              className="ml-1 min-h-7! max-sm:min-h-9! px-1.5! align-middle text-sm"
              onPress={() => {
                let nuevos = u.permisos
                for (const id of faltan.faltan) nuevos = marcar(nuevos, FUNCIONALIDADES.find((x) => x.id === id)!, true)
                aplicar(u, nuevos)
              }}
            >
              Marcar también
            </Boton>
          </span>
        </span>
      )}
    </>
  )
}

function AgregarUsuarios({ datos, f, alCerrar, alAgregar }: { datos: Datos; f: Funcionalidad; alCerrar: () => void; alAgregar: (ids: string[]) => void }) {
  const [ids, setIds] = useState<string[]>([])
  const candidatos = datos.usuarios.filter((u) => u.activo && !u.permisos[f.id])
  return (
    <Ventana
      abierta
      alCerrar={alCerrar}
      titulo={`Agregar usuarios a ${f.nombre.toLowerCase()}`}
      acciones={
        <>
          <Boton variante="secundario" onPress={alCerrar}>
            Cancelar
          </Boton>
          <Boton isDisabled={ids.length === 0} onPress={() => alAgregar(ids)}>
            Agregar
          </Boton>
        </>
      }
    >
      {candidatos.length === 0 ? (
        <p className="text-texto-sec">Todos los usuarios activos ya tienen esta funcionalidad.</p>
      ) : (
        <SeleccionMultiple etiqueta="Usuarios activos sin la funcionalidad" opciones={candidatos.map((u) => ({ id: u.id, nombre: nombreCompleto(u), detalle: u.cargo }))} valores={ids} alCambiar={setIds} alto="max-h-80" />
      )}
    </Ventana>
  )
}

async function descargarLista(datos: Datos, f: Funcionalidad, usuarios: Usuario[]) {
  const { Workbook } = await import('exceljs')
  const libro = new Workbook()
  const hoja = libro.addWorksheet('Usuarios')
  hoja.addRow([f.nombre]).font = { bold: true, size: 13 }
  hoja.addRow([])
  const titulos = ['Usuario', 'Correo', 'Tipo', 'Alcance', ...(f.acciones?.map((a) => a.nombre) ?? []), 'Recibe notificaciones']
  hoja.addRow(titulos).font = { bold: true }
  for (const u of usuarios) {
    hoja.addRow([nombreCompleto(u), u.correo, NOMBRE_TIPO[u.tipo], resumenAlcance(datos, u), ...(f.acciones?.map((a) => (u.permisos[f.id].acciones.includes(a.id) ? 'Sí' : 'No')) ?? []), u.permisos[f.id].recibeNotificaciones ? 'Sí' : 'No'])
  }
  hoja.columns.forEach((c) => (c.width = 28))
  const contenido = await libro.xlsx.writeBuffer()
  const url = URL.createObjectURL(new Blob([contenido as ArrayBuffer], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }))
  const enlace = document.createElement('a')
  enlace.href = url
  enlace.download = `Usuarios con ${f.nombre.toLowerCase()}.xlsx`
  enlace.click()
  window.setTimeout(() => URL.revokeObjectURL(url), 2000)
}
