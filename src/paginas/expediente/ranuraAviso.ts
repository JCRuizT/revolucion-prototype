import { createContext } from 'react'

// Lugar, junto al selector de la orden de trabajo, para lo que la hoja tiene pendiente con la entidad. Sin selector se dibuja sobre la hoja.
export const RanuraAviso = createContext<HTMLElement | null>(null)
