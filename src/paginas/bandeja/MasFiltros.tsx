import { SlidersHorizontal, X } from 'lucide-react'
import { Button, Checkbox, CheckboxGroup, Dialog, DialogTrigger, Heading, Label, Modal, ModalOverlay, Popover } from 'react-aria-components'
import { useState, type ReactNode } from 'react'
import { Boton } from '../../componentes/Boton'
import { ConPie } from '../../componentes/ConPie'
import { Seleccion } from '../../componentes/Seleccion'
import { ESTADOS } from '../../datos/estados'
import { NOMBRE_COLOR, type ColorSemaforo } from '../../datos/procesos'
import type { Datos, IdEstado, Usuario } from '../../datos/tipos'
import { useEscritorio } from '../../utiles/useEscritorio'
import { rangoInvalido, type Filtros } from './filtros'

interface PropiedadesMasFiltros {
  datos: Datos
  usuario: Usuario
  filtros: Filtros
  cambiar: (cambios: Partial<Filtros>) => void
  conColor: boolean
  supervisor: boolean
  total: number
  claseBoton?: string
}

function CampoFecha({ etiqueta, valor, alCambiar }: { etiqueta: string; valor: string; alCambiar: (valor: string) => void }) {
  const id = `fecha-${etiqueta}`
  return (
    <div className="flex flex-1 flex-col gap-1.5">
      <label htmlFor={id} className="font-medium">
        {etiqueta}
      </label>
      <input
        id={id}
        type="date"
        lang="es-CO"
        value={valor}
        onChange={(evento) => alCambiar(evento.target.value)}
        className="h-8 max-sm:h-9  rounded-lg border border-borde bg-superficie px-3 "
      />
    </div>
  )
}

function Contenido({ datos, usuario, filtros, cambiar, conColor, supervisor }: PropiedadesMasFiltros) {
  const todas = { id: '', nombre: 'Todas' }
  const todos = { id: '', nombre: 'Todos' }
  const entidades = datos.entidades.filter((e) => e.activa)
  const contratos = datos.contratos.filter(
    (c) => (!filtros.entidadId || c.entidadId === filtros.entidadId) && (!supervisor || usuario.contratos.includes(c.id)),
  )
  const sedes = usuario.alcanceGlobal ? datos.sedes : datos.sedes.filter((s) => usuario.sedes.includes(s.id))
  const estados = ESTADOS.filter((e) => !supervisor || e.id !== 'anulado')

  return (
    <div className="flex flex-col gap-5">
      {!supervisor && (
        <CheckboxGroup value={filtros.estados} onChange={(valores) => cambiar({ estados: valores as IdEstado[] })} className="flex flex-col gap-2">
          <Label className="font-medium">Estado</Label>
          <div className="grid grid-cols-1 gap-x-4 lg:grid-cols-2">
            {estados.map((estado) => (
              <Checkbox key={estado.id} value={estado.id} className="group flex min-h-8 max-sm:min-h-9  cursor-pointer items-center gap-3">
                <span className="flex size-5 shrink-0 items-center justify-center rounded-lg border-2 border-borde group-data-[selected]:border-marca group-data-[selected]:bg-marca">
                  <svg viewBox="0 0 18 18" aria-hidden="true" className="hidden size-3.5 fill-none stroke-white stroke-[3] group-data-[selected]:block">
                    <polyline points="3 9 7.5 13.5 15 4.5" />
                  </svg>
                </span>
                {estado.nombre}
              </Checkbox>
            ))}
          </div>
        </CheckboxGroup>
      )}
      {!supervisor && (
        <Seleccion
          etiqueta="Entidad"
          opciones={[todas, ...entidades.map((e) => ({ id: e.id, nombre: e.nombreCorto }))]}
          valor={filtros.entidadId ?? ''}
          alCambiar={(valor) => cambiar({ entidadId: valor || null, contratoId: null })}
        />
      )}
      <Seleccion
        etiqueta="Contrato"
        opciones={[todos, ...contratos.map((c) => ({ id: c.id, nombre: c.numero }))]}
        valor={filtros.contratoId ?? ''}
        alCambiar={(valor) => cambiar({ contratoId: valor || null })}
      />
      {!supervisor && sedes.length > 1 && (
        <Seleccion
          etiqueta="Sucursal"
          opciones={[todas, ...sedes.map((s) => ({ id: s.id, nombre: s.nombre }))]}
          valor={filtros.sedeId ?? ''}
          alCambiar={(valor) => cambiar({ sedeId: valor || null })}
        />
      )}
      <fieldset className="flex flex-col gap-2">
        <legend className="mb-1.5 font-medium">Fecha de ingreso</legend>
        <ConPie error={rangoInvalido(filtros) ? 'La fecha inicial no puede ser posterior a la fecha final' : undefined} suelto alerta>
        <div className="flex gap-3">
          <CampoFecha etiqueta="Desde" valor={filtros.desde} alCambiar={(desde) => cambiar({ desde })} />
          <CampoFecha etiqueta="Hasta" valor={filtros.hasta} alCambiar={(hasta) => cambiar({ hasta })} />
        </div>
        </ConPie>
      </fieldset>
      {conColor && (
        <Seleccion
          etiqueta="Color"
          opciones={[todos, ...(Object.keys(NOMBRE_COLOR) as ColorSemaforo[]).map((id) => ({ id, nombre: NOMBRE_COLOR[id] }))]}
          valor={filtros.color ?? ''}
          alCambiar={(valor) => cambiar({ color: (valor || null) as ColorSemaforo | null })}
        />
      )}
    </div>
  )
}

// BAN-05 punto 3: en escritorio el panel se despliega sobre la lista; en celular, a pantalla completa.
export function MasFiltros({ claseBoton = '', ...propiedades }: PropiedadesMasFiltros) {
  const escritorio = useEscritorio()
  const [abierto, setAbierto] = useState(false)
  const boton: ReactNode = (
    <Button className={`flex min-h-8 max-sm:min-h-9  cursor-pointer items-center gap-2 rounded-lg border border-borde bg-superficie px-3.5 font-medium hover:bg-superficie-suave  ${claseBoton}`}>
      <SlidersHorizontal size={18} aria-hidden="true" />
      Más filtros
    </Button>
  )

  if (escritorio) {
    return (
      <DialogTrigger>
        {boton}
        <Popover placement="bottom end" offset={8} className="max-h-[min(78vh,680px)] w-[520px] max-w-[calc(100vw-2rem)] overflow-y-auto rounded-xl border border-linea bg-superficie p-5 shadow-flota">
          <Dialog aria-label="Más filtros" className="outline-none">
            <Contenido {...propiedades} />
          </Dialog>
        </Popover>
      </DialogTrigger>
    )
  }

  return (
    <DialogTrigger isOpen={abierto} onOpenChange={setAbierto}>
      {boton}
      <ModalOverlay className="ventana-fondo fixed inset-0 z-50 bg-institucional/40">
        <Modal className="ventana-caja flex h-full w-full flex-col bg-superficie">
          <Dialog className="flex h-full flex-col outline-none">
            <div className="flex items-center justify-between border-b border-linea px-4 py-2">
              <Heading slot="title" className="text-lg font-semibold">
                Más filtros
              </Heading>
              <Button aria-label="Cerrar" onPress={() => setAbierto(false)} className="flex size-8 max-sm:size-9  cursor-pointer items-center justify-center rounded-lg">
                <X size={20} aria-hidden="true" />
              </Button>
            </div>
            <div className="flex-1 overflow-y-auto px-4 py-5">
              <Contenido {...propiedades} />
            </div>
            <div className="border-t border-linea px-4 py-3">
              <Boton className="ml-auto flex!" onPress={() => setAbierto(false)}>
                {`Ver ${propiedades.total} ${propiedades.total === 1 ? 'proceso' : 'procesos'}`}
              </Boton>
            </div>
          </Dialog>
        </Modal>
      </ModalOverlay>
    </DialogTrigger>
  )
}
