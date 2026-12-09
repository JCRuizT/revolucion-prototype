import { useState } from 'react'
import { Input, Label, TextField } from 'react-aria-components'
import { mostrarAviso } from '../../componentes/Avisos'
import { AvisoEtiqueta } from '../../componentes/AvisosEnLinea'
import { Boton } from '../../componentes/Boton'
import { Casilla } from '../../componentes/Casilla'
import { Ventana } from '../../componentes/Ventana'
import { completarControl, guardarControl } from '../../datos/acciones'
import { useAlmacen } from '../../datos/almacen'
import { lineasDelTaller } from '../../datos/procesos'
import type { ControlCalidad, Proceso, Verificacion } from '../../datos/tipos'
import { fechaHora } from '../../utiles/formato'
import { BarraParte, FILA_VERIFICACION, PanelControl } from './PanelControl'
import { CAMPO } from '../../componentes/estilos'

// EJE-05: una casilla por trabajo o repuesto, observaciones opcionales; se guarda sin completar y se puede completar con casillas sin marcar.
// Tablero "1 Una sola hoja" (16/11/2026): un panel con la verificación en filas y el cierre al pie.
export function EditorCalidad({ proceso }: { proceso: Proceso }) {
  const ejecutar = useAlmacen((estado) => estado.ejecutar)
  const lineas = lineasDelTaller(proceso)
  const enRegistro = proceso.controles.find((c) => !c.completado)
  const numero = enRegistro?.numero ?? proceso.controles.length + 1
  const [control, setControl] = useState<ControlCalidad>(
    () => enRegistro ?? { numero, verificaciones: lineas.map((l) => ({ lineaId: l.id, marcada: false })) },
  )
  const [confirmando, setConfirmando] = useState(false)
  const [guardadoEn, setGuardadoEn] = useState<string | null>(null)
  const lineaDe = (id: string) => proceso.ot?.lineas.find((l) => l.id === id)
  const sinMarcar = control.verificaciones.filter((v) => !v.marcada)

  const verificar = (lineaId: string, cambio: Partial<Verificacion>) =>
    setControl((c) => ({ ...c, verificaciones: c.verificaciones.map((v) => (v.lineaId === lineaId ? { ...v, ...cambio } : v)) }))

  const guardar = () => {
    ejecutar((d) => guardarControl(d, proceso.id, control))
    setGuardadoEn(new Date().toISOString())
    mostrarAviso('exito', `Control de calidad ${numero} guardado`)
  }

  const completar = () => {
    ejecutar((d, ctx) => completarControl(d, ctx, proceso.id, control))
    setConfirmando(false)
    mostrarAviso('exito', `Control de calidad ${numero} completado`)
  }

  return (
    <div className="flex flex-col gap-4">
      <PanelControl titulo={`Control de calidad ${numero}`} nota={guardadoEn ? `Guardado ${fechaHora(guardadoEn)}` : enRegistro ? 'En registro' : 'Nuevo'}>
        <BarraParte>Verificación de trabajos y repuestos</BarraParte>
        <ul>
          {control.verificaciones.map((v) => {
            const linea = lineaDe(v.lineaId)
            const tipo = linea?.tipo === 'repuesto' ? 'Repuesto' : 'Trabajo'
            const cantidad = linea?.cantidadAprobada ?? linea?.cantidad
            return (
              <li key={v.lineaId} className={FILA_VERIFICACION}>
                <Casilla marcada={v.marcada} alCambiar={(marcada) => verificar(v.lineaId, { marcada })}>
                  <span className="sr-only">{`Verificado: ${linea?.descripcion}`}</span>
                </Casilla>
                <div className="min-w-0">
                  <p className="font-medium">{linea?.descripcion}</p>
                  <p className="text-sm text-texto-sec lg:hidden">{`${tipo}, cantidad ${cantidad}`}</p>
                </div>
                <span className="hidden lg:block">{tipo}</span>
                <span className="hidden text-right lg:block">{cantidad}</span>
                <TextField value={v.observacion ?? ''} onChange={(observacion) => verificar(v.lineaId, { observacion: observacion || undefined })} aria-label={`Observación de ${linea?.descripcion}`} className="col-span-2 lg:col-span-1">
                  <Input placeholder="Observación (opcional)" maxLength={150} className={CAMPO} />
                </TextField>
              </li>
            )
          })}
        </ul>

        <div className="grid gap-4 border-t border-linea bg-superficie-suave px-5 py-4 lg:grid-cols-[minmax(0,1fr)_auto] lg:items-end">
          <TextField value={control.observacion ?? ''} onChange={(observacion) => setControl((c) => ({ ...c, observacion }))} className="flex flex-col gap-1.5">
            <Label className="font-medium">
              Observación general <span className="font-normal text-texto-sec">(opcional)</span>
            </Label>
            <Input maxLength={250} className={CAMPO} />
          </TextField>
          <div className="flex flex-wrap gap-3 lg:justify-end">
            <Boton variante="secundario" onPress={guardar}>
              Guardar
            </Boton>
            <Boton onPress={() => setConfirmando(true)}>Completar control de calidad</Boton>
          </div>
        </div>
      </PanelControl>

      <Ventana
        abierta={confirmando}
        alCerrar={() => setConfirmando(false)}
        titulo={`¿Completar el control de calidad ${numero}?`}
        acciones={
          <>
            <Boton variante="secundario" onPress={() => setConfirmando(false)}>
              Cancelar
            </Boton>
            <Boton onPress={completar}>{sinMarcar.length > 0 ? 'Completar de todas formas' : 'Completar'}</Boton>
          </>
        }
      >
        <div className="flex flex-col gap-3">
          {sinMarcar.length > 0 && (
            <AvisoEtiqueta aviso={`${sinMarcar.length} ${sinMarcar.length === 1 ? 'trabajo o repuesto sin marcar' : 'trabajos y repuestos sin marcar'}`}>
              <ul className="flex flex-col gap-1">
                {sinMarcar.map((v) => (
                  <li key={v.lineaId}>{lineaDe(v.lineaId)?.descripcion}</li>
                ))}
              </ul>
            </AvisoEtiqueta>
          )}
        </div>
      </Ventana>
    </div>
  )
}
