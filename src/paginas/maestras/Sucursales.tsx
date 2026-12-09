import { Link, Navigate, useParams, useSearchParams } from 'react-router'
import { mostrarAviso } from '../../componentes/Avisos'
import { crearRegistro, modificarRegistro } from '../../datos/acciones-maestras'
import { useAlmacen, useUsuarioActual } from '../../datos/almacen'
import { esActivo } from '../../datos/estados'
import { puede } from '../../datos/permisos'
import type { Sede } from '../../datos/tipos'
import { AccionesRegistro, BandaFicha, FichaMaestra, HistoricoMaestra, ListadoMaestra, PaginaFormulario, TablaFicha, type CampoSpec, type Valores } from './Comunes'
import { claseBoton } from '../../componentes/estilos'

export const TIPOS_SATELITE = ['Taller pequeño', 'Serviteca propia', 'Taller tercerizado especializado']

// Configuración de sucursales: principales y satélites (Monitoreo y consulta van en la misma opción, AMB-21).
export function Sucursales() {
  const datos = useAlmacen((estado) => estado.datos)
  const usuario = useUsuarioActual()
  if (!usuario) return null
  const principal = (s: Sede) => datos.sedes.find((x) => x.id === s.principalId)?.nombre
  return (
    <ListadoMaestra<Sede>
      titulo="Sucursales"
      filas={datos.sedes}
      textoBusqueda={(s) => `${s.nombre} ${s.ciudad} ${principal(s) ?? ''}`}
      activo={(s) => s.activa}
      ruta={(s) => `/sucursales/${s.id}`}
      nuevo={puede(usuario, 'sucursal_crear', 'crear') ? { texto: 'Nueva sucursal', ruta: '/sucursales/nueva' } : undefined}
      accionesPagina={
        puede(usuario, 'sucursal_crear', 'crear') ? (
          <Link to="/sucursales/nueva?tipo=satelite" className={claseBoton('secundario')}>
            Nuevo satélite
          </Link>
        ) : undefined
      }
      marcador="Buscar por nombre o ciudad"
      columnas={[
        { titulo: 'Nombre', valor: (s) => s.nombre, ordenar: (s) => s.nombre },
        { titulo: 'Tipo', valor: (s) => (s.tipo === 'principal' ? 'Principal' : `Satélite de ${principal(s)}`), ordenar: (s) => `${s.principalId ?? s.id}${s.tipo}` },
        { titulo: 'Ciudad', valor: (s) => s.ciudad, ordenar: (s) => s.ciudad },
        { titulo: 'Responsable', valor: (s) => s.responsable ?? '' },
        { titulo: 'En curso', valor: (s) => datos.procesos.filter((p) => p.sedeId === s.id && esActivo(p.estado)).length, derecha: true },
        { titulo: 'Estado', valor: (s) => (s.activa ? 'Activa' : 'Inactiva') },
      ]}
      tarjeta={(s) => ({ titulo: s.nombre, lineas: [s.tipo === 'principal' ? `Principal, ${s.ciudad}` : `Satélite de ${principal(s)}`, s.activa ? 'Activa' : 'Inactiva'] })}
    />
  )
}

export function FichaSucursal() {
  const { id } = useParams()
  const datos = useAlmacen((estado) => estado.datos)
  const usuario = useUsuarioActual()
  const sede = datos.sedes.find((s) => s.id === id)
  if (!usuario) return null
  if (!sede) return <Navigate to="/sucursales" replace />
  const principal = datos.sedes.find((s) => s.id === sede.principalId)
  const satelites = datos.sedes.filter((s) => s.principalId === sede.id)
  const contratos = datos.contratos.filter((c) => c.sedeId === (sede.tipo === 'principal' ? sede.id : sede.principalId))
  const enCurso = datos.procesos.filter((p) => p.sedeId === sede.id && esActivo(p.estado))
  const usuarios = datos.usuarios.filter((u) => u.sedes.includes(sede.id))
  const historico = datos.historialMaestras.filter((e) => e.maestra === 'sedes' && e.registroId === sede.id).length
  return (
    <FichaMaestra
      volver="/sucursales"
      textoVolver="Sucursales"
      titulo={sede.nombre}
      activo={sede.activa}
      femenino
      acciones={<AccionesRegistro datos={datos} usuario={usuario} maestra="sedes" id={sede.id} activo={sede.activa} nombre={sede.nombre} rutaModificar={`/sucursales/${sede.id}/modificar`} puedeModificar={puede(usuario, 'sucursal_crear', 'modificar')} />}
      banda={
        <BandaFicha
          datos={[
            ['Tipo', sede.tipo === 'principal' ? 'Principal' : 'Satélite'],
            ...(sede.tipo === 'satelite' ? ([['Sucursal principal', principal?.nombre], ['Tipo de unidad satélite', sede.tipoSatelite]] as [string, string | undefined][]) : []),
            ['Ciudad', sede.ciudad],
            ['Dirección', sede.direccion],
            ['Responsable', sede.responsable],
          ]}
          cifras={[
            ['Procesos en curso', enCurso.length],
            ['Contratos que atiende', contratos.length],
            ['Usuarios con esta sede', usuarios.length],
          ]}
        />
      }
      pestanas={[
        ...(sede.tipo === 'principal'
          ? [
              {
                id: 'satelites',
                soloTablas: true,
                nombre: 'Satélites',
                contador: satelites.length,
                contenido: (
                  <TablaFicha
                    filas={satelites}
                    clave={(s) => s.id}
                    vacio="Sin satélites."
                    ruta={(s) => `/sucursales/${s.id}`}
                    columnas={[
                      {
                        titulo: 'Nombre',
                        celda: (s) => (
                          <Link to={`/sucursales/${s.id}`} className="font-semibold text-texto">
                            {s.nombre}
                          </Link>
                        ),
                      },
                      { titulo: 'Tipo de unidad', celda: (s) => s.tipoSatelite ?? '' },
                      { titulo: 'Ciudad', celda: (s) => s.ciudad },
                      { titulo: 'Dirección', celda: (s) => s.direccion ?? '', ajustar: true },
                      { titulo: 'Responsable', celda: (s) => s.responsable ?? '' },
                      { titulo: 'Estado', celda: (s) => (s.activa ? 'Activa' : 'Inactiva') },
                    ]}
                  />
                ),
              },
            ]
          : []),
        {
          id: 'contratos',
          soloTablas: true,
          nombre: 'Contratos',
          contador: contratos.length,
          contenido: (
            <TablaFicha
              filas={contratos}
              clave={(c) => c.id}
              vacio="Sin contratos."
              ruta={(c) => `/contratos/${c.id}`}
              columnas={[
                {
                  titulo: 'Contrato',
                  celda: (c) => (
                    <Link to={`/contratos/${c.id}`} className="font-semibold text-texto">
                      {c.numero}
                    </Link>
                  ),
                },
                { titulo: 'Entidad', celda: (c) => datos.entidades.find((e) => e.id === c.entidadId)?.nombreCorto ?? '' },
              ]}
            />
          ),
        },
        { id: 'historico', soloTablas: true, nombre: 'Histórico', contador: historico, contenido: <HistoricoMaestra datos={datos} maestra="sedes" registroId={sede.id} /> },
      ]}
    />
  )
}

export function FormularioSucursal() {
  const { id } = useParams()
  const [parametros] = useSearchParams()
  const datos = useAlmacen((estado) => estado.datos)
  const ejecutar = useAlmacen((estado) => estado.ejecutar)
  const usuario = useUsuarioActual()
  const sede = datos.sedes.find((s) => s.id === id)
  const satelite = sede ? sede.tipo === 'satelite' : parametros.get('tipo') === 'satelite'
  if (!usuario) return null
  if (!puede(usuario, 'sucursal_crear', sede ? 'modificar' : 'crear')) return <Navigate to="/sucursales" replace />
  const principales = datos.sedes.filter((s) => s.tipo === 'principal' && (s.activa || s.id === sede?.principalId)).map((s) => ({ id: s.id, nombre: s.nombre }))
  const campos: CampoSpec[] = [
    { id: 'nombre', etiqueta: satelite ? 'Nombre del satélite' : 'Nombre de la sucursal', tipo: 'texto', obligatorio: true, validar: (v) => (datos.sedes.some((s) => s.id !== sede?.id && s.nombre.toLowerCase() === String(v).trim().toLowerCase()) ? 'Ya existe una sucursal con ese nombre' : undefined) },
    ...(satelite
      ? ([
          { id: 'principalId', etiqueta: 'Sucursal principal asociada', tipo: 'seleccion', obligatorio: true, opciones: principales },
          { id: 'tipoSatelite', etiqueta: 'Tipo de unidad satélite', tipo: 'seleccion', obligatorio: true, opciones: TIPOS_SATELITE.map((t) => ({ id: t, nombre: t })) },
        ] as CampoSpec[])
      : []),
    { id: 'ciudad', etiqueta: 'Ciudad', tipo: 'texto', obligatorio: true, maximo: 60 },
    { id: 'direccion', etiqueta: 'Dirección', tipo: 'texto', obligatorio: true },
    { id: 'responsable', etiqueta: 'Responsable o administrador', tipo: 'texto', obligatorio: true },
  ]
  const etiquetas = Object.fromEntries(campos.map((c) => [c.id, c.etiqueta]))
  const inicial: Valores = { nombre: sede?.nombre ?? '', principalId: sede?.principalId ?? '', tipoSatelite: sede?.tipoSatelite ?? '', ciudad: sede?.ciudad ?? '', direccion: sede?.direccion ?? '', responsable: sede?.responsable ?? '' }
  return (
    <PaginaFormulario
      titulo={sede ? `Modificar ${sede.nombre}` : satelite ? 'Nuevo satélite' : 'Nueva sucursal'}
      volver={sede ? `/sucursales/${sede.id}` : '/sucursales'}
      textoVolver={sede ? sede.nombre : 'Sucursales'}
      campos={campos}
      inicial={inicial}
      alGuardar={(v) => {
        const registro = {
          nombre: String(v.nombre).trim(),
          ciudad: String(v.ciudad).trim(),
          direccion: String(v.direccion).trim(),
          responsable: String(v.responsable).trim(),
          ...(satelite ? { principalId: String(v.principalId), tipoSatelite: String(v.tipoSatelite) } : {}),
        }
        if (sede) {
          ejecutar((d, ctx) => modificarRegistro(d, ctx, 'sedes', sede.id, registro, etiquetas, (campo, valor) => (campo === 'principalId' ? (datos.sedes.find((s) => s.id === valor)?.nombre ?? 'Vacío') : valor === undefined || valor === '' ? 'Vacío' : String(valor))))
          mostrarAviso('exito', 'Sucursal guardada')
          return `/sucursales/${sede.id}`
        }
        let nuevo = ''
        ejecutar((d, ctx) => {
          const r = crearRegistro<Sede>(d, ctx, 'sedes', { ...registro, tipo: satelite ? 'satelite' : 'principal', activa: true }, satelite ? 'Satélite' : 'Sucursal')
          nuevo = r.id
          return r.datos
        })
        mostrarAviso('exito', `${satelite ? 'Satélite' : 'Sucursal'} ${registro.nombre} creada`)
        return `/sucursales/${nuevo}`
      }}
    />
  )
}
