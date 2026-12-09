import { useState } from 'react'
import { Camera } from 'lucide-react'
import { Button } from 'react-aria-components'
import { Camara } from '../../componentes/Camara'
import { ZonaAdjuntar } from '../../componentes/Archivos'
import { AreaTexto } from '../../componentes/AreaTexto'
import { PanelAvisos } from '../../componentes/AvisosEnLinea'
import { Campo } from '../../componentes/Campo'
import { Casilla } from '../../componentes/Casilla'
import { ConPie } from '../../componentes/ConPie'
import type { Datos, Usuario } from '../../datos/tipos'
import { contextoDe, textoUltimo, type Borrador, type Errores } from './borrador'
import { claseBoton } from '../../componentes/estilos'

interface PropiedadesPaso {
  datos: Datos
  usuario: Usuario
  borrador: Borrador
  cambiar: (cambio: Partial<Borrador> | ((actual: Borrador) => Partial<Borrador>)) => void
  errores: Errores
}

// REC-04: falla, observaciones, kilometraje (u horas de uso) o "El vehículo no enciende", y orden de servicio.
export function PasoFalla({ datos, usuario, borrador, cambiar, errores }: PropiedadesPaso) {
  const ctx = contextoDe(datos, borrador)
  const [camara, setCamara] = useState(false)
  const etiquetaUso = ctx.horometro ? 'Horas de uso' : 'Kilometraje'
  const mostrarAlerta = ctx.inferior && borrador.kmRevisado && ctx.ultimo

  return (
    <div className="flex flex-col gap-6">
      <AreaTexto etiqueta="Descripción de la falla" obligatorio valor={borrador.falla} alCambiar={(falla) => cambiar({ falla })} error={errores.falla} maximo={500} />
      <AreaTexto etiqueta="Observaciones del conductor" opcional valor={borrador.observaciones} alCambiar={(observaciones) => cambiar({ observaciones })} maximo={500} />

      <div className="flex flex-col gap-3">
        {!borrador.noEnciende && (
          <div className="flex flex-col gap-3">
            {/* PAT-06: el panel de avisos envuelve el campo original; no se vuelve a montar, para no perder el foco al escribir. */}
            <PanelAvisos
              alerta
              activo={Boolean(mostrarAlerta && ctx.ultimo)}
              encabezado={
            <div className="max-w-xs">
              <Campo
                nombre="kilometraje"
                etiqueta={etiquetaUso}
                obligatorio
                valor={borrador.kilometraje}
                alCambiar={(valor) => cambiar({ kilometraje: valor.replace(/[^\d]/g, ''), kmConfirmado: false })}
                alSalir={() => cambiar({ kmRevisado: true })}
                error={mostrarAlerta ? undefined : errores.kilometraje}
                modoTeclado="numeric"
                maximo={7}
                descripcion={ctx.ultimo ? `Último registrado: ${textoUltimo(ctx.ultimo, ctx.formatoUso)}` : 'Primer ingreso del vehículo'}
              />
            </div>
              }
              avisos={ctx.ultimo ? [`${ctx.horometro ? 'Las horas de uso ingresadas son menores a las últimas registradas' : 'El kilometraje ingresado es menor al último registrado'}: ${textoUltimo(ctx.ultimo, ctx.formatoUso, true)}`] : []}
              filas={[
                <ConPie key="confirmar" error={borrador.kmConfirmado ? undefined : errores.kilometraje} suelto alerta>
                  <div>
                    <Casilla marcada={borrador.kmConfirmado} alCambiar={(kmConfirmado) => cambiar({ kmConfirmado })}>
                      {ctx.horometro ? 'Confirmo que las horas de uso son correctas' : 'Confirmo que el kilometraje es correcto'}
                    </Casilla>
                  </div>
                </ConPie>,
                <AreaTexto key="observacion" etiqueta="Observación" opcional valor={borrador.observacionKm} alCambiar={(observacionKm) => cambiar({ observacionKm })} filas={2} />,
              ]}
            />
          </div>
        )}
        <Casilla marcada={borrador.noEnciende} alCambiar={(noEnciende) => cambiar({ noEnciende, kmConfirmado: false })}>
          El vehículo no enciende
        </Casilla>
        {borrador.noEnciende && (
          <AreaTexto
            etiqueta="Observación"
            obligatorio
            valor={borrador.observacionNoEnciende}
            alCambiar={(observacionNoEnciende) => cambiar({ observacionNoEnciende })}
            error={errores.observacionNoEnciende}
            descripcion={`Explique por qué no se registra ${ctx.horometro ? 'las horas de uso' : 'el kilometraje'}`}
          />
        )}
      </div>

      <div className="flex flex-col gap-2">
        <ZonaAdjuntar
          etiqueta="Orden de servicio de la entidad (opcional)"
          clase="soporte"
          archivos={borrador.ordenServicio}
          alCambiar={(ordenServicio) => cambiar({ ordenServicio })}
          usuarioId={usuario.id}
          accion={
            <Button onPress={() => setCamara(true)} className={claseBoton('secundario')}>
              <Camera size={18} aria-hidden="true" />
              Tomar foto
            </Button>
          }
        />
        <Camara abierta={camara} usuarioId={usuario.id} alCerrar={() => setCamara(false)} alCapturar={(archivo) => cambiar((actual) => ({ ordenServicio: [...actual.ordenServicio, archivo] }))} sinPermiso={() => setCamara(false)} />
      </div>
    </div>
  )
}
