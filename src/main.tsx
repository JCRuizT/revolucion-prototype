import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { RouterProvider } from 'react-router'
import { enrutador } from './App'
import { Avisos } from './componentes/Avisos'
import './estilos.css'

const raiz = document.getElementById('raiz')
if (!raiz) throw new Error('No se encontró el elemento raíz')

createRoot(raiz).render(
  <StrictMode>
    <RouterProvider router={enrutador} />
    <Avisos />
  </StrictMode>,
)
