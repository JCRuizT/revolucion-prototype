import { useState } from 'react'
import { AreaTexto } from '../../componentes/AreaTexto'
import { mostrarAviso } from '../../componentes/Avisos'
import { Boton } from '../../componentes/Boton'
import { Campo } from '../../componentes/Campo'
import { Seleccion } from '../../componentes/Seleccion'
import { Ventana } from '../../componentes/Ventana'
import { normalizarTexto } from '../../datos/acciones-oferta'
import { crearRegistro, modificarRegistro } from '../../datos/acciones-maestras'
import { useAlmacen, useUsuarioActual } from '../../datos/almacen'
import { puede } from '../../datos/permisos'
import type { Datos, Dependencia } from '../../datos/tipos'
import { monedaAbreviada } from '../../utiles/formato'
import { ListadoMaestra } from './Comunes'

// Dependencias por entidad: registro pequeño (nombre, entidad y descripción) en ventana (PAT-07).
export function VentanaDependencia({ datos, dependencia, entidadId, alCerrar }: { datos: Datos; dependencia?: Dependencia; entidadId?: string; alCerrar: () => void }) {
  const ejecutar = useAlmacen((estado) => estado.ejecutar)
  const [nombre, setNombre] = useState(dependencia?.nombre ?? '')
  const [entidad, setEntidad] = useState<string | null>(dependencia?.entidadId ?? entidadId ?? null)
  const [descripcion, setDescripcion] = useState(dependencia?.descripcion ?? '')
  const repetida = Boolean(entidad && nombre.trim() && datos.dependencias.some((d) => d.id !== dependencia?.id && d.entidadId === entidad && normalizarTexto(d.nombre) === normalizarTexto(nombre)))
  const fija = Boolean(dependencia || entidadId)
  return (
    <Ventana
      abierta
      alCerrar={alCerrar}
      titulo={dependencia ? 'Modificar dependencia' : 'Nueva dependencia'}
      acciones={
        <>
          <Boton variante="secundario" onPress={alCerrar}>
            Cancelar
          </Boton>
          <Boton
            isDisabled={!nombre.trim() || !entidad || repetida}
            onPress={() => {
              const registro = { nombre: nombre.trim(), entidadId: entidad!, descripcion: descripcion.trim() || undefined }
              ejecutar((d, ctx) => (dependencia ? modificarRegistro(d, ctx, 'dependencias', dependencia.id, registro, { nombre: 'Nombre', descripcion: 'Descripción', entidadId: 'Entidad' }) : crearRegistro<Dependencia>(d, ctx, 'dependencias', registro, 'Dependencia').datos))
              mostrarAviso('exito', dependencia ? 'Dependencia guardada' : `Dependencia ${registro.nombre} creada`)
              alCerrar()
            }}
          >
            Guardar
          </Boton>
        </>
      }
    >
      <div className="flex flex-col gap-4">
        <Campo nombre="dependencia" etiqueta="Nombre de la dependencia" obligatorio valor={nombre} alCambiar={setNombre} maximo={80} error={repetida ? 'La entidad ya tiene una dependencia con ese nombre' : undefined} />
        {fija ? (
          <p>
            <span className="text-texto-sec">Entidad: </span>
            <span className="font-medium">{datos.entidades.find((e) => e.id === entidad)?.nombre}</span>
          </p>
        ) : (
          <Seleccion etiqueta="Entidad asociada" obligatorio opciones={datos.entidades.filter((e) => e.activa).map((e) => ({ id: e.id, nombre: e.nombre }))} valor={entidad} alCambiar={setEntidad} />
        )}
        <AreaTexto etiqueta="Descripción" opcional valor={descripcion} alCambiar={setDescripcion} filas={2} maximo={200} />
      </div>
    </Ventana>
  )
}

export function Dependencias() {
  const datos = useAlmacen((estado) => estado.datos)
  const usuario = useUsuarioActual()
  const [ventana, setVentana] = useState<{ dependencia?: Dependencia } | null>(null)
  if (!usuario) return null
  const entidad = (d: Dependencia) => datos.entidades.find((e) => e.id === d.entidadId)
  const subpresupuesto = (d: Dependencia) => datos.subpresupuestos.filter((s) => s.dependenciaId === d.id).reduce((t, s) => t + s.valor, 0)
  return (
    <>
      <ListadoMaestra<Dependencia>
        titulo="Dependencias"
        filas={datos.dependencias}
        textoBusqueda={(d) => `${d.nombre} ${entidad(d)?.nombre} ${entidad(d)?.nombreCorto}`}
        activo={() => true}
        nuevo={puede(usuario, 'dependencia_crear', 'crear') ? { texto: 'Nueva dependencia', alPresionar: () => setVentana({}) } : undefined}
        marcador="Buscar por dependencia o entidad"
        columnas={[
          { titulo: 'Dependencia', valor: (d) => d.nombre, ordenar: (d) => d.nombre },
          { titulo: 'Entidad', valor: (d) => entidad(d)?.nombreCorto, ordenar: (d) => entidad(d)?.nombreCorto ?? '' },
          { titulo: 'Descripción', valor: (d) => d.descripcion ?? '' },
          { titulo: 'Subpresupuesto', valor: (d) => (subpresupuesto(d) > 0 ? monedaAbreviada(subpresupuesto(d)) : 'Sin asignar'), derecha: true },
          {
            titulo: 'Acciones',
            acciones: true,
            valor: (d) =>
              puede(usuario, 'dependencia_crear', 'modificar') ? (
                <Boton variante="texto" onPress={() => setVentana({ dependencia: d })} className="px-2!">
                  Modificar
                </Boton>
              ) : null,
          },
        ]}
        tarjeta={(d) => ({ titulo: d.nombre, lineas: [entidad(d)?.nombre ?? '', d.descripcion ?? ''] })}
      />
      {ventana && <VentanaDependencia datos={datos} dependencia={ventana.dependencia} alCerrar={() => setVentana(null)} />}
    </>
  )
}
