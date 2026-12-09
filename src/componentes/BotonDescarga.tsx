import { useState } from 'react'
import { Download } from 'lucide-react'
import { mostrarAviso } from './Avisos'
import { Boton } from './Boton'

// Genera un documento y avisa si no se pudo.
export async function generarDocumento(generar: () => Promise<void>) {
  try {
    await generar()
  } catch {
    mostrarAviso('error', 'No se pudo generar el documento. Intente de nuevo.')
  }
}

// Descarga de un documento generado (formatos de ingreso y salida); muestra el avance mientras se genera.
export function BotonDescarga({ texto, generar }: { texto: string; generar: () => Promise<void> }) {
  const [generando, setGenerando] = useState(false)
  return (
    <Boton
      variante="secundario"
      isDisabled={generando}
      onPress={async () => {
        setGenerando(true)
        await generarDocumento(generar)
        setGenerando(false)
      }}
    >
      <Download size={16} aria-hidden="true" />
      {generando ? 'Generando documento' : texto}
    </Boton>
  )
}
