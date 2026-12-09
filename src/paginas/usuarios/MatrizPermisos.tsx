import { useMemo, useState } from 'react'
import { ChevronDown, ChevronRight, Search, TriangleAlert } from 'lucide-react'
import { Button, Input, SearchField } from 'react-aria-components'
import { Boton } from '../../componentes/Boton'
import { Casilla } from '../../componentes/Casilla'
import { Segmentado } from '../../componentes/Segmentado'
import { dependientesDe, faltantesDe, nombreFuncionalidad } from '../../datos/accesos'
import { FUNCIONALIDADES, GRUPOS, type Funcionalidad } from '../../datos/funcionalidades'
import type { PermisoUsuario } from '../../datos/tipos'
import { CAMPO } from '../../componentes/estilos'
import { EstadoVacio } from '../../componentes/EstadoVacio'

type Permisos = Record<string, PermisoUsuario>

const sinTildes = (t: string) => t.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()

export function conPermiso(permisos: Permisos, f: Funcionalidad, accion?: string): boolean {
  const p = permisos[f.id]
  if (!p) return false
  return accion ? p.acciones.includes(accion) : true
}

export function marcar(permisos: Permisos, f: Funcionalidad, valor: boolean, accion?: string): Permisos {
  const actual = permisos[f.id]
  if (f.acciones && accion) {
    const acciones = valor ? [...new Set([...(actual?.acciones ?? []), accion])] : (actual?.acciones ?? []).filter((a) => a !== accion)
    if (acciones.length === 0) {
      const { [f.id]: _, ...resto } = permisos
      void _
      return resto
    }
    return { ...permisos, [f.id]: { acciones, recibeNotificaciones: actual?.recibeNotificaciones ?? true } }
  }
  if (!valor) {
    const { [f.id]: _, ...resto } = permisos
    void _
    return resto
  }
  return { ...permisos, [f.id]: { acciones: f.acciones?.map((a) => a.id) ?? [], recibeNotificaciones: actual?.recibeNotificaciones ?? true } }
}

// ACC-02 y ACC-05: matriz por grupos del menú y por archivo de historias, una marca por funcionalidad o por acción,
// "Recibe notificaciones" y alertas de funcionalidades relacionadas.
export function MatrizPermisos({ permisos, alCambiar, soloLectura = false }: { permisos: Permisos; alCambiar: (permisos: Permisos) => void; soloLectura?: boolean }) {
  const [busqueda, setBusqueda] = useState('')
  const [filtro, setFiltro] = useState<'todas' | 'habilitadas'>('todas')
  const [abiertos, setAbiertos] = useState<string[]>(GRUPOS.map((g) => g.id))
  const habilitadas = FUNCIONALIDADES.filter((f) => permisos[f.id]).length
  const visibles = useMemo(
    () => FUNCIONALIDADES.filter((f) => (!busqueda.trim() || sinTildes(f.nombre).includes(sinTildes(busqueda))) && (filtro === 'todas' || permisos[f.id])),
    [busqueda, filtro, permisos],
  )

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
          <SearchField value={busqueda} onChange={setBusqueda} aria-label="Buscar funcionalidad" className="relative sm:w-80">
            <Search size={18} className="pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2 text-texto-sec" aria-hidden="true" />
            <Input placeholder="Buscar funcionalidad" className={`${CAMPO} pr-3 pl-10`} />
          </SearchField>
          <Segmentado
            etiqueta="Funcionalidades"
            opciones={[
              { id: 'todas', nombre: 'Todas' },
              { id: 'habilitadas', nombre: 'Solo habilitadas' },
            ]}
            valor={filtro}
            alCambiar={setFiltro}
          />
        </div>
        <p className="font-semibold">{`${habilitadas} de ${FUNCIONALIDADES.length} habilitadas`}</p>
      </div>

      {GRUPOS.map((grupo) => {
        const delGrupo = visibles.filter((f) => f.grupo === grupo.id)
        if (delGrupo.length === 0) return null
        const total = FUNCIONALIDADES.filter((f) => f.grupo === grupo.id)
        const conMarca = total.filter((f) => permisos[f.id]).length
        const abierto = abiertos.includes(grupo.id)
        const archivos = [...new Set(delGrupo.map((f) => f.archivo))]
        return (
          <section key={grupo.id} className="border-t border-linea pt-3">
            <Button
              onPress={() => setAbiertos((a) => (a.includes(grupo.id) ? a.filter((x) => x !== grupo.id) : [...a, grupo.id]))}
              aria-expanded={abierto}
              className="flex w-full cursor-pointer items-center justify-between gap-3 px-5 py-3.5 text-left  "
            >
              <span className="flex items-center gap-2 text-lg font-semibold">
                {abierto ? <ChevronDown size={20} aria-hidden="true" /> : <ChevronRight size={20} aria-hidden="true" />}
                {grupo.nombre}
              </span>
              <span className="text-sm font-medium text-texto-sec">{`${conMarca} de ${total.length}`}</span>
            </Button>
            {abierto && (
              <div className="flex flex-col gap-4 border-t border-linea px-5 py-4">
                {archivos.map((archivo) => {
                  const funcionalidades = delGrupo.filter((f) => f.archivo === archivo)
                  const todas = funcionalidades.every((f) => (f.acciones ? f.acciones.every((a) => conPermiso(permisos, f, a.id)) : conPermiso(permisos, f)))
                  return (
                    <div key={archivo} className="flex flex-col">
                      <div className="flex items-center justify-between gap-3 border-b border-linea pb-1.5">
                        <h3 className="text-sm font-semibold text-texto-sec">{archivo}</h3>
                        {!soloLectura && (
                          <Boton
                            variante="texto"
                            className="px-2! text-sm"
                            onPress={() => {
                              let nuevos = permisos
                              for (const f of funcionalidades) {
                                if (f.acciones) for (const a of f.acciones) nuevos = marcar(nuevos, f, !todas, a.id)
                                else nuevos = marcar(nuevos, f, !todas)
                              }
                              alCambiar(nuevos)
                            }}
                          >
                            {todas ? 'Desmarcar todo' : 'Marcar todo'}
                          </Boton>
                        )}
                      </div>
                      <ul className="flex flex-col divide-y divide-linea">
                        {funcionalidades.map((f) => (
                          <FilaFuncionalidad key={f.id} f={f} permisos={permisos} alCambiar={alCambiar} soloLectura={soloLectura} />
                        ))}
                      </ul>
                    </div>
                  )
                })}
              </div>
            )}
          </section>
        )
      })}
      {visibles.length === 0 && <EstadoVacio>No hay funcionalidades que coincidan.</EstadoVacio>}
    </div>
  )
}

function FilaFuncionalidad({ f, permisos, alCambiar, soloLectura }: { f: Funcionalidad; permisos: Permisos; alCambiar: (p: Permisos) => void; soloLectura: boolean }) {
  const permiso = permisos[f.id]
  const faltantes = permiso ? faltantesDe(permisos, f.id) : undefined
  const [verDependientes, setVerDependientes] = useState(false)
  const [quitada, setQuitada] = useState<string[]>([])
  return (
    <li className="flex flex-col gap-1 py-2.5">
      <div className="flex flex-col gap-1 lg:flex-row lg:items-center lg:justify-between lg:gap-4">
        <span className={permiso ? 'font-medium' : ''}>{f.nombre}</span>
        <div className="flex flex-wrap items-center gap-x-5">
          {f.acciones ? (
            f.acciones.map((a) => (
              <Casilla
                key={a.id}
                marcada={conPermiso(permisos, f, a.id)}
                deshabilitada={soloLectura}
                alCambiar={(valor) => {
                  if (!valor) setQuitada(dependientesDe(permisos, f.id))
                  alCambiar(marcar(permisos, f, valor, a.id))
                }}
              >
                {a.nombre}
              </Casilla>
            ))
          ) : (
            <Casilla
              marcada={Boolean(permiso)}
              deshabilitada={soloLectura}
              alCambiar={(valor) => {
                if (!valor) setQuitada(dependientesDe(permisos, f.id))
                else setQuitada([])
                alCambiar(marcar(permisos, f, valor))
              }}
            >
              Permiso
            </Casilla>
          )}
          <Casilla
            marcada={Boolean(permiso?.recibeNotificaciones)}
            deshabilitada={soloLectura || !permiso}
            alCambiar={(valor) => permiso && alCambiar({ ...permisos, [f.id]: { ...permiso, recibeNotificaciones: valor } })}
          >
            Recibe notificaciones
          </Casilla>
        </div>
      </div>
      {!soloLectura && faltantes && (
        <p className="flex flex-wrap items-center gap-2 text-sm text-alerta-texto">
          <TriangleAlert size={16} className="shrink-0" aria-hidden="true" />
          {`Se usa desde ${faltantes.pantalla}. También necesita: ${faltantes.faltan.map(nombreFuncionalidad).join(', ')}`}
          <Boton
            variante="texto"
            className="px-2! text-sm"
            onPress={() => {
              let nuevos = permisos
              for (const id of faltantes.faltan) {
                const req = FUNCIONALIDADES.find((x) => x.id === id)
                if (req) nuevos = marcar(nuevos, req, true)
              }
              alCambiar(nuevos)
            }}
          >
            Marcar también
          </Boton>
        </p>
      )}
      {!soloLectura && !permiso && quitada.filter((id) => permisos[id]).length > 0 && (
        <div className="flex flex-col gap-1 text-sm text-alerta-texto">
          <p className="flex flex-wrap items-center gap-2">
            <TriangleAlert size={16} className="shrink-0" aria-hidden="true" />
            {(() => {
              const lista = quitada.filter((id) => permisos[id]).map(nombreFuncionalidad)
              return `Sin esta funcionalidad no podrá usar: ${lista.slice(0, 2).join(', ')}${lista.length > 2 ? ` y ${lista.length - 2} más` : ''}`
            })()}
            <Boton variante="texto" className="px-2! text-sm" onPress={() => setVerDependientes((v) => !v)}>
              {verDependientes ? 'Ocultar' : 'Ver'}
            </Boton>
          </p>
          {verDependientes && (
            <ul className="list-disc pl-8">
              {quitada
                .filter((id) => permisos[id])
                .map((id) => (
                  <li key={id}>{nombreFuncionalidad(id)}</li>
                ))}
            </ul>
          )}
        </div>
      )}
    </li>
  )
}
