import { useState, type ReactNode } from 'react'
import { Boton } from './Boton'
import { Ventana } from './Ventana'

interface PropiedadesConfirmar {
  titulo: string
  children?: ReactNode
  textoConfirmar: string
  alConfirmar: () => void
  alCerrar: () => void
}

// Confirmación de toda eliminación que no pide motivo: pregunta por lo que se quita, "Cancelar" y el botón de peligro con el verbo.
// Al confirmar ejecuta la acción y cierra la ventana.
export function VentanaConfirmar({ titulo, children, textoConfirmar, alConfirmar, alCerrar }: PropiedadesConfirmar) {
  return (
    <Ventana
      abierta
      alCerrar={alCerrar}
      titulo={titulo}
      alerta
      acciones={
        <>
          <Boton variante="secundario" onPress={alCerrar}>
            Cancelar
          </Boton>
          <Boton
            variante="peligro"
            onPress={() => {
              alConfirmar()
              alCerrar()
            }}
          >
            {textoConfirmar}
          </Boton>
        </>
      }
    >
      {children && <p>{children}</p>}
    </Ventana>
  )
}

export interface PeticionConfirmar {
  titulo: string
  texto?: string
  textoConfirmar: string
  alConfirmar: () => void
}

// Guarda la eliminación pedida y devuelve la ventana de confirmación para dibujarla. "pedir" abre la ventana, "pedir(null)" no hace falta: al cerrar se limpia sola.
export function useConfirmar() {
  const [peticion, setPeticion] = useState<PeticionConfirmar | null>(null)
  const ventana = peticion && (
    <VentanaConfirmar titulo={peticion.titulo} textoConfirmar={peticion.textoConfirmar} alConfirmar={peticion.alConfirmar} alCerrar={() => setPeticion(null)}>
      {peticion.texto}
    </VentanaConfirmar>
  )
  return { pedir: setPeticion, ventana }
}
