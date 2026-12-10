import { describe, expect, it } from 'vitest'
import { enviarAlSupervisor, generarEnlaceDeRespuesta, responderPorEnlace } from '../src/data/acciones'
import { crearDatosDeDemostracion } from '../src/data/demo'
import { menuDelUsuario, paginaDeInicio } from '../src/data/permisos'
import { solicitudesDeAprobacion } from '../src/data/solicitudes'

const ahora = new Date('2026-12-10T15:00:00')
const datos = crearDatosDeDemostracion(ahora)
const usuario = (id: string) => datos.usuarios.find((u) => u.id === id)!
const id = datos.procesos.find((p) => p.consecutivo === 121)!.id
const coordinacion = { usuarioId: 'valentina', ahora: ahora.toISOString() }
const conEnlace = generarEnlaceDeRespuesta(datos, coordinacion, id)
const enviado = enviarAlSupervisor(conEnlace, coordinacion, id)
const esta = (d: typeof datos, quien: string, lista: 'porResponder' | 'respondidas') => solicitudesDeAprobacion(d, usuario(quien))[lista].some((s) => s.proceso.id === id)

describe('solicitudes de aprobación (SUP-05)', () => {
  it('es la primera opción del menú del supervisor y el taller no la ve', () => {
    expect(menuDelUsuario(usuario('marta'))[0].opciones[0].id).toBe('solicitudes-de-aprobacion')
    expect(menuDelUsuario(usuario('valentina')).flatMap((g) => g.opciones).some((o) => o.id === 'solicitudes-de-aprobacion')).toBe(false)
  })

  it('es la pantalla con la que entra el supervisor', () => {
    expect(paginaDeInicio(usuario('marta'))).toBe('/solicitudes-de-aprobacion')
    expect(paginaDeInicio(usuario('valentina'))).toBe('/vehiculos-en-proceso')
  })

  it('aparece solo cuando la coordinación la envía, no al copiar el enlace', () => {
    expect(esta(conEnlace, 'marta', 'porResponder')).toBe(false)
    expect(esta(enviado, 'marta', 'porResponder')).toBe(true)
  })

  it('no aparece al supervisor de otro contrato ni a la coordinación', () => {
    expect(esta(enviado, 'jorge', 'porResponder')).toBe(false)
    expect(esta(enviado, 'valentina', 'porResponder')).toBe(false)
  })

  it('al responderla pasa a "Respondidas"', () => {
    const envio = enviado.procesos.find((p) => p.id === id)!.envios.at(-1)!
    const respondido = responderPorEnlace(enviado, { usuarioId: 'marta', ahora: ahora.toISOString() }, envio.codigo, envio.lineasIds.map((lineaId) => ({ lineaId, decision: 'aprobado', cantidad: 1 })))
    expect(esta(respondido, 'marta', 'porResponder')).toBe(false)
    expect(esta(respondido, 'marta', 'respondidas')).toBe(true)
  })
})
