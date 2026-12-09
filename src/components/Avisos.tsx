import { CircleAlert, CircleCheck, TriangleAlert, X } from 'lucide-react'
import { Button } from 'react-aria-components'
import { create } from 'zustand'

type TipoAviso = 'exito' | 'error' | 'alerta'

interface Aviso {
  id: number
  tipo: TipoAviso
  texto: string
}

interface EstadoAvisos {
  avisos: Aviso[]
  cerrar: (id: number) => void
}

let siguienteId = 1

const useAvisos = create<EstadoAvisos>()((set) => ({
  avisos: [],
  cerrar: (id) => set((estado) => ({ avisos: estado.avisos.filter((aviso) => aviso.id !== id) })),
}))

// PAT-06: aviso arriba a la derecha que se cierra solo a los 5 segundos o con su botón.
export function mostrarAviso(tipo: TipoAviso, texto: string) {
  const id = siguienteId++
  useAvisos.setState((estado) => ({ avisos: [...estado.avisos, { id, tipo, texto }] }))
  window.setTimeout(() => useAvisos.getState().cerrar(id), 5000)
}

export function Avisos() {
  const avisos = useAvisos((estado) => estado.avisos)
  const cerrar = useAvisos((estado) => estado.cerrar)

  return (
    <div
      role="status"
      aria-live="polite"
      className="pointer-events-none fixed top-4 right-4 left-4 z-[60] flex flex-col items-end gap-3 lg:left-auto"
    >
      {avisos.map((aviso) => (
        <div
          key={aviso.id}
          className="aviso-entra pointer-events-auto flex w-full max-w-xs items-start gap-2 rounded-lg border border-linea bg-superficie py-2 pr-2 pl-3 text-texto shadow-flota"
        >
          {aviso.tipo === 'exito' ? (
            <CircleCheck size={16} className="mt-0.5 shrink-0 text-exito" aria-hidden="true" />
          ) : aviso.tipo === 'alerta' ? (
            <TriangleAlert size={16} className="mt-0.5 shrink-0 text-alerta-icono" aria-hidden="true" />
          ) : (
            <CircleAlert size={16} className="mt-0.5 shrink-0 text-error" aria-hidden="true" />
          )}
          <p className="min-w-0 flex-1">{aviso.texto}</p>
          <Button
            aria-label="Cerrar aviso"
            onPress={() => cerrar(aviso.id)}
            className="-my-1 flex size-7 shrink-0 cursor-pointer items-center justify-center rounded-lg text-texto-sec hover:bg-superficie-suave hover:text-texto"
          >
            <X size={16} aria-hidden="true" />
          </Button>
        </div>
      ))}
    </div>
  )
}
