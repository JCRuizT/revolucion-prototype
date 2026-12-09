import { createContext } from 'react'

// Renglón del título del marco de la ruta: la vista abierta puede dejar ahí su barra, y entonces el título solo lo leen los lectores de
// pantalla. Sin marco (expediente de pestañas) la barra se dibuja donde está.
export const RanuraTitulo = createContext<HTMLElement | null>(null)
