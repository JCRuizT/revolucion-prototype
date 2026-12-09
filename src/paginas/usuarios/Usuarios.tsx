import { useEffect, useState } from 'react'
import { Tab, TabList, TabPanel, Tabs } from 'react-aria-components'
import { Seleccion } from '../../componentes/Seleccion'
import { LISTA_PESTANAS, PESTANA } from '../../componentes/estilos'
import { NOMBRE_TIPO, resumenAlcance } from '../../datos/accesos'
import { useAlmacen, useUsuarioActual } from '../../datos/almacen'
import { puede } from '../../datos/permisos'
import type { TipoUsuario, Usuario } from '../../datos/tipos'
import { nombreCompleto } from '../../utiles/formato'
import { ListadoMaestra } from '../maestras/Comunes'
import { PorFuncionalidad } from './PorFuncionalidad'

// Usuarios: vistas "Por usuario" y "Por funcionalidad" (ACC-04). Cambian de vista, así que son pestañas.
export function Usuarios() {
  const datos = useAlmacen((estado) => estado.datos)
  const usuario = useUsuarioActual()
  const [vista, setVista] = useState<'usuario' | 'funcionalidad'>('usuario')
  const [tipo, setTipo] = useState('todos')
  const [sede, setSede] = useState('todas')
  useEffect(() => {
    document.title = 'Usuarios'
  }, [])
  if (!usuario) return null
  const conPermisos = puede(usuario, 'permisos_asignar')
  const contenido =
    vista === 'usuario' ? (
      <ListadoMaestra<Usuario>
        titulo="Usuarios"
        filas={datos.usuarios}
        textoBusqueda={(u) => `${u.nombres} ${u.apellidos} ${u.correo} ${u.cargo}`}
        activo={(u) => u.activo}
        ruta={(u) => `/usuarios/${u.id}`}
        filtros={(u) => (tipo === 'todos' || u.tipo === tipo) && (sede === 'todas' || u.alcanceGlobal || u.sedes.includes(sede))}
        nuevo={puede(usuario, 'usuario_crear') ? { texto: 'Nuevo usuario', ruta: '/usuarios/nuevo' } : undefined}
        acciones={
          <>
            <Seleccion etiqueta="Tipo" etiquetaVisible={false} opciones={[{ id: 'todos', nombre: 'Todos los tipos' }, ...(Object.keys(NOMBRE_TIPO) as TipoUsuario[]).map((t) => ({ id: t, nombre: NOMBRE_TIPO[t] }))]} valor={tipo} alCambiar={setTipo} className="sm:w-44" />
            <Seleccion etiqueta="Sede" etiquetaVisible={false} opciones={[{ id: 'todas', nombre: 'Todas las sedes' }, ...datos.sedes.map((s) => ({ id: s.id, nombre: s.nombre }))]} valor={sede} alCambiar={setSede} className="sm:w-44" />
          </>
        }
        marcador="Buscar por nombre, correo o cargo"
        columnas={[
          { titulo: 'Nombre', valor: (u) => nombreCompleto(u), ordenar: (u) => nombreCompleto(u) },
          { titulo: 'Correo', valor: (u) => u.correo },
          { titulo: 'Tipo', valor: (u) => NOMBRE_TIPO[u.tipo], ordenar: (u) => u.tipo },
          { titulo: 'Alcance', valor: (u) => resumenAlcance(datos, u) },
          { titulo: 'Funcionalidades', valor: (u) => Object.keys(u.permisos).length, derecha: true },
          { titulo: 'Estado', valor: (u) => (u.activo ? 'Activo' : 'Inactivo') },
        ]}
        tarjeta={(u) => ({ titulo: nombreCompleto(u), lineas: [u.correo, `${NOMBRE_TIPO[u.tipo]}, ${resumenAlcance(datos, u)}`, u.activo ? 'Activo' : 'Inactivo'] })}
      />
    ) : (
      <PorFuncionalidad datos={datos} />
    )

  if (!conPermisos) return <div className="flex min-h-0 flex-1 flex-col">{contenido}</div>
  return (
    <Tabs selectedKey={vista} onSelectionChange={(clave) => setVista(clave as 'usuario' | 'funcionalidad')} className="flex min-h-0 flex-1 flex-col gap-3">
      <TabList aria-label="Vista" className={`${LISTA_PESTANAS} shrink-0 border-b border-linea`}>
        <Tab id="usuario" className={PESTANA}>
          Por usuario
        </Tab>
        <Tab id="funcionalidad" className={PESTANA}>
          Por funcionalidad
        </Tab>
      </TabList>
      <TabPanel id={vista} className="flex min-h-0 flex-1 flex-col">
        {contenido}
      </TabPanel>
    </Tabs>
  )
}
