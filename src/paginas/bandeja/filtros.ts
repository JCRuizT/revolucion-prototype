import { create } from 'zustand'
import { createJSONStorage, persist } from 'zustand/middleware'
import { ESTADOS, esActivo, nombreEstado } from '../../datos/estados'
import { colorSemaforo, contratoDe, gestionesPendientes, NOMBRE_COLOR, vehiculoDe, type ColorSemaforo } from '../../datos/procesos'
import type { Datos, IdEstado, Proceso, Usuario } from '../../datos/tipos'

export type Situacion = 'activos' | 'finalizados' | 'todos'
export type ColumnaOrden = 'ot' | 'vehiculo' | 'entidad' | 'ingreso' | 'estado' | 'contrato' | 'salida'
export type Direccion = 'asc' | 'desc'

export interface Filtros {
  busqueda: string
  situacion: Situacion
  soloMisPendientes: boolean
  estados: IdEstado[]
  entidadId: string | null
  contratoId: string | null
  sedeId: string | null
  desde: string
  hasta: string
  color: ColorSemaforo | null
  orden: { columna: ColumnaOrden; direccion: Direccion }
  pagina: number
}

export const FILTROS_POR_DEFECTO: Filtros = {
  busqueda: '',
  situacion: 'activos',
  soloMisPendientes: false,
  estados: [],
  entidadId: null,
  contratoId: null,
  sedeId: null,
  desde: '',
  hasta: '',
  color: null,
  orden: { columna: 'ingreso', direccion: 'desc' },
  pagina: 1,
}

interface EstadoFiltros {
  filtros: Filtros
  cambiar: (cambios: Partial<Filtros>) => void
  restablecer: () => void
}

// BAN-06 punto 4: los filtros y el orden se conservan durante la sesión y vuelven a los valores por defecto al cerrarla.
export const useFiltrosBandeja = create<EstadoFiltros>()(
  persist(
    (set) => ({
      filtros: FILTROS_POR_DEFECTO,
      cambiar: (cambios) => set((estado) => ({ filtros: { ...estado.filtros, pagina: 1, ...cambios } })),
      restablecer: () => set({ filtros: FILTROS_POR_DEFECTO }),
    }),
    { name: 'revolucion-motors-filtros', storage: createJSONStorage(() => sessionStorage) },
  ),
)

export function rangoInvalido(filtros: Filtros): boolean {
  return Boolean(filtros.desde && filtros.hasta && filtros.desde > filtros.hasta)
}

function fechaLocal(iso: string): string {
  const d = new Date(iso)
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

export function aplicarFiltros(datos: Datos, usuario: Usuario, procesos: Proceso[], filtros: Filtros): Proceso[] {
  const texto = filtros.busqueda.trim().toUpperCase().replace(/\s+/g, '')
  const filtrados = procesos.filter((p) => {
    // Los anulados solo se consultan con el filtro de estado "Anulado" (REC-09).
    if (p.estado === 'anulado' && !filtros.estados.includes('anulado')) return false
    if (p.estado !== 'anulado') {
      if (filtros.situacion === 'activos' && !esActivo(p.estado)) return false
      if (filtros.situacion === 'finalizados' && p.estado !== 'entregado') return false
    }
    if (texto) {
      const v = vehiculoDe(datos, p)
      const placa = (v?.placa ?? p.ingreso.vehiculo.placa).toUpperCase()
      const sigla = (v?.sigla ?? p.ingreso.vehiculo.sigla ?? '').toUpperCase()
      if (!placa.includes(texto) && !sigla.replace(/\s+/g, '').includes(texto)) return false
    }
    if (filtros.soloMisPendientes && gestionesPendientes(usuario, p).length === 0) return false
    if (filtros.estados.length > 0 && !filtros.estados.includes(p.estado)) return false
    if (filtros.entidadId && p.entidadId !== filtros.entidadId) return false
    if (filtros.contratoId && contratoDe(datos, p)?.id !== filtros.contratoId) return false
    if (filtros.sedeId && p.sedeId !== filtros.sedeId) return false
    if (filtros.color && colorSemaforo(p) !== filtros.color) return false
    if (!rangoInvalido(filtros)) {
      const dia = fechaLocal(p.fechaIngreso)
      if (filtros.desde && dia < filtros.desde) return false
      if (filtros.hasta && dia > filtros.hasta) return false
    }
    return true
  })
  return ordenar(datos, filtrados, filtros.orden)
}

function valorDeOrden(datos: Datos, p: Proceso, columna: ColumnaOrden): string | number {
  switch (columna) {
    case 'ot':
      return p.ot?.numero ?? 0
    case 'vehiculo':
      return vehiculoDe(datos, p)?.placa ?? p.ingreso.vehiculo.placa
    case 'entidad':
      return datos.entidades.find((e) => e.id === p.entidadId)?.nombreCorto ?? ''
    case 'contrato':
      return contratoDe(datos, p)?.numero ?? ''
    case 'estado':
      return ESTADOS.findIndex((e) => e.id === p.estado)
    case 'salida':
      return p.salida?.fecha ?? ''
    default:
      return p.fechaIngreso
  }
}

export function ordenar(datos: Datos, procesos: Proceso[], orden: Filtros['orden']): Proceso[] {
  const factor = orden.direccion === 'asc' ? 1 : -1
  return [...procesos].sort((a, b) => {
    const va = valorDeOrden(datos, a, orden.columna)
    const vb = valorDeOrden(datos, b, orden.columna)
    if (va < vb) return -1 * factor
    if (va > vb) return 1 * factor
    return b.fechaIngreso.localeCompare(a.fechaIngreso)
  })
}

// BAN-05 punto 4: etiquetas "<Filtro>: <valor>" de los filtros aplicados.
export interface FiltroAplicado {
  id: keyof Filtros | `estado-${string}`
  texto: string
  quitar: Partial<Filtros>
}

export function filtrosAplicados(datos: Datos, filtros: Filtros): FiltroAplicado[] {
  const lista: FiltroAplicado[] = []
  for (const estado of filtros.estados) {
    lista.push({ id: `estado-${estado}`, texto: `Estado: ${nombreEstado(estado)}`, quitar: { estados: filtros.estados.filter((e) => e !== estado) } })
  }
  if (filtros.entidadId) lista.push({ id: 'entidadId', texto: `Entidad: ${datos.entidades.find((e) => e.id === filtros.entidadId)?.nombreCorto}`, quitar: { entidadId: null, contratoId: null } })
  if (filtros.contratoId) lista.push({ id: 'contratoId', texto: `Contrato: ${datos.contratos.find((c) => c.id === filtros.contratoId)?.numero}`, quitar: { contratoId: null } })
  if (filtros.sedeId) lista.push({ id: 'sedeId', texto: `Sucursal: ${datos.sedes.find((s) => s.id === filtros.sedeId)?.nombre}`, quitar: { sedeId: null } })
  if (filtros.desde) lista.push({ id: 'desde', texto: `Desde: ${filtros.desde.split('-').reverse().join('/')}`, quitar: { desde: '' } })
  if (filtros.hasta) lista.push({ id: 'hasta', texto: `Hasta: ${filtros.hasta.split('-').reverse().join('/')}`, quitar: { hasta: '' } })
  if (filtros.color) lista.push({ id: 'color', texto: `Color: ${NOMBRE_COLOR[filtros.color]}`, quitar: { color: null } })
  return lista
}
