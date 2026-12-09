import { useEffect, useState } from 'react'
import { moneda } from '../../utiles/formato'

interface PropiedadesCampoNumero {
  etiqueta: string
  marcador?: string
  valor?: number
  alCambiar: (valor: number | undefined) => void
  // Con "dinero" la lectura se muestra con formato de moneda al salir del campo.
  maximo?: number
  deshabilitado?: boolean
  className?: string
}

// Campo numérico de las tablas de compras: valores enteros, alineados a la derecha.
export function CampoNumero({ etiqueta, marcador, valor, alCambiar, maximo = 10, deshabilitado, className = '' }: PropiedadesCampoNumero) {
  const [texto, setTexto] = useState(valor === undefined ? '' : String(valor))
  useEffect(() => setTexto(valor === undefined ? '' : String(valor)), [valor])
  return (
    <input
      aria-label={etiqueta}
      placeholder={marcador}
      inputMode="numeric"
      value={deshabilitado ? (valor === undefined ? '' : moneda(valor)) : texto}
      maxLength={maximo}
      readOnly={deshabilitado}
      onChange={(e) => {
        const limpio = e.target.value.replace(/\D/g, '')
        setTexto(limpio)
        alCambiar(limpio === '' ? undefined : Number(limpio))
      }}
      className={`campo-control h-8 max-sm:h-9 w-full min-w-0 rounded-lg border border-borde bg-superficie px-2 text-right focus:border-marca  read-only:border-transparent read-only:bg-transparent  ${className}`}
    />
  )
}
