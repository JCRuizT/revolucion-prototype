import { useState } from 'react'
import { fecha, horasDeUso, kilometraje } from '../utiles/formato'
import { PanelAvisos } from './AvisosEnLinea'
import { Campo } from './Campo'
import { Casilla } from './Casilla'
import { ConPie } from './ConPie'

export interface Referencia {
  kilometraje: number
  fecha?: string
  ot?: number
  texto?: string
}

interface PropiedadesCampoKilometraje {
  nombre: string
  etiqueta: string
  valor: string
  alCambiar: (valor: string) => void
  referencia?: Referencia
  horometro?: boolean
  confirmado: boolean
  alConfirmar: (valor: boolean) => void
  error?: string
  obligatorio?: boolean
}

export function esInferior(valor: string, referencia?: Referencia): boolean {
  return Boolean(referencia && valor !== '' && /^\d+$/.test(valor) && Number(valor) < referencia.kilometraje)
}

// REC-04: alerta amarilla debajo del campo cuando el valor es menor al último registrado, con casilla de confirmación.
export function CampoKilometraje({ nombre, etiqueta, valor, alCambiar, referencia, horometro, confirmado, alConfirmar, error, obligatorio = true }: PropiedadesCampoKilometraje) {
  const [revisado, setRevisado] = useState(false)
  const formato = horometro ? horasDeUso : kilometraje
  const textoReferencia = referencia
    ? referencia.texto ?? `${formato(referencia.kilometraje)}${referencia.fecha ? ` (${fecha(referencia.fecha)}${referencia.ot ? `, orden de trabajo ${referencia.ot}` : ''})` : ''}`
    : undefined
  const inferior = esInferior(valor, referencia) && (revisado || Boolean(error))
  const campo = (
    <Campo
      nombre={nombre}
      etiqueta={etiqueta}
      obligatorio={obligatorio}
      valor={valor}
      alCambiar={(v) => {
        alCambiar(v.replace(/\D/g, ''))
        alConfirmar(false)
      }}
      alSalir={() => setRevisado(true)}
      modoTeclado="numeric"
      maximo={7}
      error={inferior ? undefined : error}
      descripcion={textoReferencia ? `Último registrado: ${textoReferencia}` : undefined}
    />
  )
  // PAT-06: el panel de avisos envuelve el campo original, con la casilla de confirmación como otra fila.
  return (
    <PanelAvisos
      alerta
      activo={Boolean(inferior && referencia)}
      encabezado={campo}
      avisos={[`${horometro ? 'Las horas de uso ingresadas son menores a las últimas registradas' : 'El kilometraje ingresado es menor al último registrado'}: ${textoReferencia}`]}
      filas={[
        <ConPie key="confirmar" error={confirmado ? undefined : error} suelto alerta>
          <div>
            <Casilla marcada={confirmado} alCambiar={alConfirmar}>
              {horometro ? 'Confirmo que las horas de uso son correctas' : 'Confirmo que el kilometraje es correcto'}
            </Casilla>
          </div>
        </ConPie>,
      ]}
    />
  )
}
