import { describe, expect, it } from 'vitest'
import { crearDatosDeDemostracion } from '../src/datos/demo'
import { menuDelUsuario, paginaDeInicio, puede, puedeAbrirRuta } from '../src/datos/permisos'

const datos = crearDatosDeDemostracion(new Date(2026, 10, 14, 10, 0))
const usuario = (id: string) => datos.usuarios.find((u) => u.id === id)

describe('permisos y menú (NAV-02)', () => {
  it('la coordinación entra a la bandeja y ve sus tres grupos', () => {
    expect(paginaDeInicio(usuario('valentina'))).toBe('/vehiculos-en-proceso')
    expect(menuDelUsuario(usuario('valentina')).map((g) => g.nombre)).toEqual([
      'Procesos de vehículos',
      'Vehículos y oferta',
      'Finanzas',
    ])
  })

  it('sin funcionalidades de la bandeja entra a la primera opción de su menú', () => {
    expect(paginaDeInicio(usuario('andres'))).toBe('/oferta-economica')
    expect(paginaDeInicio(usuario('sofia'))).toBe('/usuarios')
  })

  it('las acciones se validan una por una', () => {
    expect(puede(usuario('valentina'), 'estados_enviar')).toBe(true)
    expect(puede(usuario('laura'), 'estados_enviar')).toBe(false)
  })

  it('las opciones sin permiso quedan inaccesibles', () => {
    expect(puedeAbrirRuta(usuario('laura'), '/usuarios')).toBe(false)
    expect(puedeAbrirRuta(usuario('sofia'), '/usuarios')).toBe(true)
  })

  it('un usuario inactivo no tiene permisos', () => {
    const inactivo = { ...usuario('valentina')!, activo: false }
    expect(puede(inactivo, 'bandeja')).toBe(false)
  })
})
