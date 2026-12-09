import { Navigate, useParams } from 'react-router'
import { mostrarAviso } from '../../componentes/Avisos'
import { crearRegistro, modificarRegistro } from '../../datos/acciones-maestras'
import { useAlmacen, useUsuarioActual } from '../../datos/almacen'
import { puede } from '../../datos/permisos'
import type { Mecanico } from '../../datos/tipos'
import { AccionesRegistro, AvisoNoInactivable, BandaFicha, FichaMaestra, HistoricoMaestra, ListadoMaestra, PaginaFormulario, type CampoSpec, type Valores } from './Comunes'

// Configuración de mecánicos: nombre o razón social, NIT o cédula, descripción y objeto (MAE-01).
const CAMPOS: CampoSpec[] = [
  { id: 'nombre', etiqueta: 'Nombre o razón social', tipo: 'texto', obligatorio: true },
  { id: 'nit', etiqueta: 'NIT o cédula', tipo: 'texto', obligatorio: true, maximo: 20 },
  { id: 'descripcion', etiqueta: 'Descripción', tipo: 'area' },
  { id: 'objeto', etiqueta: 'Objeto o concepto', tipo: 'area' },
]
const ETIQUETAS = Object.fromEntries(CAMPOS.map((c) => [c.id, c.etiqueta]))

export function Mecanicos() {
  const datos = useAlmacen((estado) => estado.datos)
  const usuario = useUsuarioActual()
  if (!usuario) return null
  return (
    <ListadoMaestra<Mecanico>
      titulo="Mecánicos"
      filas={datos.mecanicos}
      textoBusqueda={(m) => `${m.nombre} ${m.nit}`}
      activo={(m) => m.activo}
      ruta={(m) => `/mecanicos/${m.id}`}
      nuevo={puede(usuario, 'mecanico_crear', 'crear') ? { texto: 'Nuevo mecánico', ruta: '/mecanicos/nuevo' } : undefined}
      marcador="Buscar por nombre o NIT"
      columnas={[
        { titulo: 'Nombre o razón social', valor: (m) => m.nombre, ordenar: (m) => m.nombre },
        { titulo: 'NIT o cédula', valor: (m) => <span className="whitespace-nowrap">{m.nit}</span>, ordenar: (m) => m.nit },
        { titulo: 'Descripción', valor: (m) => m.descripcion ?? '' },
        { titulo: 'Estado', valor: (m) => (m.activo ? 'Activo' : 'Inactivo') },
      ]}
      tarjeta={(m) => ({ titulo: m.nombre, lineas: [m.nit, m.descripcion ?? '', m.activo ? 'Activo' : 'Inactivo'] })}
    />
  )
}

export function FichaMecanico() {
  const { id } = useParams()
  const datos = useAlmacen((estado) => estado.datos)
  const usuario = useUsuarioActual()
  const mecanico = datos.mecanicos.find((m) => m.id === id)
  if (!usuario) return null
  if (!mecanico) return <Navigate to="/mecanicos" replace />
  return (
    <FichaMaestra
      volver="/mecanicos"
      textoVolver="Mecánicos"
      titulo={mecanico.nombre}
      subtitulo={mecanico.interno ? 'Personal técnico propio del taller' : undefined}
      activo={mecanico.activo}
      acciones={<AccionesRegistro datos={datos} usuario={usuario} maestra="mecanicos" id={mecanico.id} activo={mecanico.activo} nombre={mecanico.nombre} rutaModificar={`/mecanicos/${mecanico.id}/modificar`} puedeModificar={puede(usuario, 'mecanico_crear', 'modificar')} noInactivable={mecanico.interno} />}
      banda={
        <>
          <BandaFicha
            datos={[
              ['Nombre o razón social', mecanico.nombre],
              ['NIT o cédula', mecanico.nit],
              ['Descripción', mecanico.descripcion],
              ['Objeto o concepto', mecanico.objeto],
            ]}
          />
          {mecanico.interno && (
            <div className="border-t border-linea px-4 py-3 lg:px-6">
              <AvisoNoInactivable texto="INTERNO no se puede inactivar" />
            </div>
          )}
        </>
      }
      pestanas={[{ id: 'historico', soloTablas: true, nombre: 'Histórico', contenido: <HistoricoMaestra datos={datos} maestra="mecanicos" registroId={mecanico.id} /> }]}
    />
  )
}

export function FormularioMecanico() {
  const { id } = useParams()
  const datos = useAlmacen((estado) => estado.datos)
  const ejecutar = useAlmacen((estado) => estado.ejecutar)
  const usuario = useUsuarioActual()
  const mecanico = datos.mecanicos.find((m) => m.id === id)
  if (!usuario) return null
  if (!puede(usuario, 'mecanico_crear', mecanico ? 'modificar' : 'crear')) return <Navigate to="/mecanicos" replace />
  const repetido = (nit: string) => datos.mecanicos.some((m) => m.id !== mecanico?.id && m.nit.replace(/\D/g, '') === nit.replace(/\D/g, ''))
  const campos = CAMPOS.map((c) => (c.id === 'nit' ? { ...c, validar: (v: string | boolean) => (repetido(String(v)) ? 'Ya existe un mecánico con ese NIT o cédula' : undefined) } : c))
  const inicial: Valores = { nombre: mecanico?.nombre ?? '', nit: mecanico?.nit ?? '', descripcion: mecanico?.descripcion ?? '', objeto: mecanico?.objeto ?? '' }
  return (
    <PaginaFormulario
      titulo={mecanico ? `Modificar ${mecanico.nombre}` : 'Nuevo mecánico'}
      volver={mecanico ? `/mecanicos/${mecanico.id}` : '/mecanicos'}
      textoVolver={mecanico ? mecanico.nombre : 'Mecánicos'}
      campos={campos}
      inicial={inicial}
      alGuardar={(v) => {
        const registro = { nombre: String(v.nombre).trim().toUpperCase(), nit: String(v.nit).trim(), descripcion: String(v.descripcion).trim() || undefined, objeto: String(v.objeto).trim() || undefined }
        if (mecanico) {
          ejecutar((d, ctx) => modificarRegistro(d, ctx, 'mecanicos', mecanico.id, registro, ETIQUETAS))
          mostrarAviso('exito', 'Mecánico guardado')
          return `/mecanicos/${mecanico.id}`
        }
        let nuevo = ''
        ejecutar((d, ctx) => {
          const r = crearRegistro<Mecanico>(d, ctx, 'mecanicos', { ...registro, interno: false, activo: true }, 'Mecánico')
          nuevo = r.id
          return r.datos
        })
        mostrarAviso('exito', `Mecánico ${registro.nombre} creado`)
        return `/mecanicos/${nuevo}`
      }}
    />
  )
}
