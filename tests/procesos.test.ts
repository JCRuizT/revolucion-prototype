import { describe, expect, it } from 'vitest'
import { crearDatosDeDemostracion } from '../src/data/demo'
import {
  alertaDeTiempo,
  alertasDe,
  alertasNoBloqueantes,
  colorSemaforo,
  condicionesDe,
  enVista,
  esSalidaSinReparacion,
  ESTADOS_OTRO_DIAGNOSTICO,
  ESTADOS_PARA_REGISTRAR_DIAGNOSTICO,
  enviadaSinRespuesta,
  etapasDe,
  lineasSinEnviar,
  faltaPasarActividades,
  gestionesPendientes,
  situacionDeEnvio,
} from '../src/data/procesos'
import { filaDe } from '../src/pages/bandeja/fila'
import { pestanaInicial } from '../src/pages/expediente/pestanas'
import { pestanasDeRuta } from '../src/pages/expediente/ruta/modelo'
import { sugerirMecanico } from '../src/data/sugerencia'
import { ajustarLinea, agregarLinea, asegurarOrden, puedeAgregarEnOrden, reemplazarItemLinea, retirarLinea, autorizarDiagnostico, cambiarTipoMantenimiento, faltaParaNacer, ordenEnBorrador, generarEnlaceDeRespuesta, enviarAlSupervisor, modoEdicionLinea, puedeResponderEnlace, supervisoresDe, registrarDiagnostico, responderPorEnlace } from '../src/data/acciones'

const ahora = new Date(2026, 10, 14, 10, 0)
const datos = crearDatosDeDemostracion(ahora)
const usuario = (id: string) => datos.usuarios.find((u) => u.id === id)!
const proceso = (consecutivo: number) => datos.procesos.find((p) => p.consecutivo === consecutivo)!
const vista = (id: string) => datos.procesos.filter((p) => enVista(datos, usuario(id), p)).map((p) => p.consecutivo).sort((a, b) => a - b)

describe('vistas de la bandeja por usuario', () => {
  it('la coordinación ve los procesos de sus sedes', () => {
    expect(vista('valentina')).not.toContain(115)
    expect(vista('valentina')).not.toContain(114)
    expect(vista('valentina')).toContain(123)
  })

  it('la asesora ve los procesos en "Ingresado" y "Listo para entrega"', () => {
    expect(vista('laura')).toEqual([117, 126])
  })

  it('la supervisora ve los procesos de sus contratos', () => {
    expect(vista('marta')).toEqual([98, 104, 109, 113, 116, 117, 119, 121, 126])
  })
})

describe('gestiones pendientes, condiciones y alertas', () => {
  it('autorizar diagnóstico queda bloqueado sin orden de servicio', () => {
    expect(gestionesPendientes(usuario('valentina'), proceso(126))).toEqual(['autorizar_diagnostico'])
    expect(condicionesDe(datos, 'autorizar_diagnostico', proceso(126)).map((c) => c.cumple)).toEqual([false, true])
  })

  it('cada usuario ve su gestión', () => {
    expect(gestionesPendientes(usuario('pedro'), proceso(118))).toEqual(['hacer_control_calidad'])
    expect(gestionesPendientes(usuario('laura'), proceso(117))).toEqual(['entregar_vehiculo'])
    // 20/11/2026: la coordinación administrativa registra el diagnóstico apenas se autoriza; el jefe de taller no interviene.
    expect(gestionesPendientes(usuario('valentina'), proceso(125))).toEqual(['hacer_diagnostico'])
    expect(gestionesPendientes(usuario('valentina'), proceso(124))).toEqual(['hacer_diagnostico'])
    expect(gestionesPendientes(usuario('pedro'), proceso(125))).toEqual([])
    expect(gestionesPendientes(usuario('pedro'), proceso(124))).toEqual([])
    expect(gestionesPendientes(usuario('pedro'), proceso(119))).toEqual(['terminar_reparacion'])
    // 20/11/2026: con el proceso en "Pendiente de respuesta" "Copiar enlace" sigue disponible (copia el mismo enlace).
    expect(proceso(114).estado).toBe('pendiente_respuesta')
    expect(gestionesPendientes(usuario('valentina'), proceso(114))).toEqual(['enviar_entidad'])
    expect(gestionesPendientes(usuario('marta'), proceso(121))).toEqual([])
  })

  it('alertas de la fila', () => {
    expect(alertasDe(datos, proceso(119)).pendientesRespuesta).toBe(1)
    expect(alertasDe(datos, proceso(120)).comprasSinAprobar).toBe(2)
    expect(alertasDe(datos, proceso(126)).sinOrdenServicio).toBe(true)
    expect(alertaDeTiempo(datos, proceso(121), ahora.getTime())).toEqual({ maximoHoras: 96 })
    expect(alertaDeTiempo(datos, proceso(123), ahora.getTime())).toBeNull()
  })

  it('alertas que no bloquean al terminar la reparación', () => {
    // La línea pendiente de este proceso se agregó después de la autorización y no va en ningún enlace.
    expect(alertasNoBloqueantes(datos, 'terminar_reparacion', proceso(119))).toEqual(['La orden de trabajo tiene 1 trabajo o repuesto sin enviar a la entidad'])
  })

  it('semáforo y barra de avance', () => {
    expect(colorSemaforo(proceso(126))).toBe('rojo')
    expect(colorSemaforo(proceso(119))).toBe('amarillo')
    expect(colorSemaforo(proceso(116))).toBe('verde')
    expect(etapasDe(datos, proceso(121)).map((e) => e.estado)).toEqual(['completada', 'actual', 'pendiente', 'pendiente', 'pendiente', 'pendiente'])
  })
})

describe('enlace de respuesta de la entidad', () => {
  const ctx = { usuarioId: 'valentina', ahora: ahora.toISOString() }
  const supervisora = { usuarioId: 'marta', ahora: ahora.toISOString() }
  const enviado = generarEnlaceDeRespuesta(datos, ctx, proceso(121).id)
  const codigo = enviado.procesos.find((p) => p.consecutivo === 121)!.envios.at(-1)!.codigo
  const de = (d: typeof datos) => d.procesos.find((p) => p.consecutivo === 121)!
  const responder = (decision: 'aprobado' | 'rechazado', quitarUna = false) => {
    const lineas = de(enviado).ot!.lineas
    return responderPorEnlace(
      enviado,
      supervisora,
      codigo,
      lineas.map((l, i) => {
        const aprueba = decision === 'aprobado' && !(quitarUna && i === 0)
        return { lineaId: l.id, decision: aprueba ? 'aprobado' : 'rechazado', cantidad: aprueba ? l.cantidad : 0 }
      }),
    )
  }

  it('la gestión es copiar el enlace y exige al menos un trabajo o repuesto', () => {
    expect(proceso(121).estado).toBe('diagnosticado')
    expect(gestionesPendientes(usuario('valentina'), proceso(121))).toEqual(['enviar_entidad'])
    // Antes del primer envío también se exige el tipo de mantenimiento.
    expect(condicionesDe(datos, 'enviar_entidad', proceso(121)).map((c) => c.cumple)).toEqual([true, true])
  })

  it('al generar el enlace, el proceso pasa a "Pendiente de respuesta"', () => {
    expect(de(enviado).estado).toBe('pendiente_respuesta')
  })

  it('la autorización total pasa el proceso a "Autorizado"', () => {
    expect(de(responder('aprobado')).estado).toBe('autorizado')
  })

  it('la autorización de solo algunas líneas pasa el proceso a "Autorizado parcialmente"', () => {
    expect(de(responder('aprobado', true)).estado).toBe('autorizado_parcialmente')
  })

  it('con no autorización total el vehículo solo puede salir sin reparación', () => {
    const nuevos = responder('rechazado')
    expect(de(nuevos).estado).toBe('no_autorizado')
    expect(esSalidaSinReparacion(de(nuevos))).toBe(true)
    expect(gestionesPendientes(usuario('valentina'), de(nuevos))).toEqual(['marcar_listo'])
  })

  it('con "No autorizado" y trabajos o repuestos nuevos, se copia otro enlace solo con ellos y el proceso vuelve a "Pendiente de respuesta"', () => {
    const rechazado = responder('rechazado')
    const original = de(rechazado).ot!.lineas[0]
    const { id: _id, respuesta: _respuesta, agregadaDespuesDeAutorizar: _despues, ...base } = original
    expect(gestionesPendientes(usuario('valentina'), de(rechazado))).toEqual(['marcar_listo'])

    const conNuevo = agregarLinea(rechazado, ctx, de(rechazado).id, { ...base, descripcion: 'Trabajo nuevo del segundo diagnóstico' })
    expect(gestionesPendientes(usuario('valentina'), de(conNuevo))).toEqual(['enviar_entidad', 'marcar_listo'])
    expect(condicionesDe(conNuevo, 'enviar_entidad', de(conNuevo)).map((c) => c.cumple)).toEqual([true])

    const nuevaId = de(conNuevo).ot!.lineas.at(-1)!.id
    const reabierto = generarEnlaceDeRespuesta(conNuevo, ctx, de(conNuevo).id)
    expect(de(reabierto).estado).toBe('pendiente_respuesta')
    const envio = de(reabierto).envios.at(-1)!
    expect(envio.lineasIds).toEqual([nuevaId])
    // Lo que la entidad ya respondió se ajusta con motivo, no libremente.
    expect(modoEdicionLinea(de(reabierto), original)).toBe('con_motivo')

    // La respuesta se calcula solo con lo enviado: autorizar lo nuevo da "Autorizado" aunque lo anterior siga rechazado.
    const respondido = responderPorEnlace(reabierto, supervisora, envio.codigo, [{ lineaId: nuevaId, decision: 'aprobado', cantidad: base.cantidad }])
    expect(de(respondido).estado).toBe('autorizado')
    expect(de(respondido).ot!.lineas.find((l) => l.id === original.id)!.respuesta).toBe('rechazado')
  })

  it('con "No autorizado" sin trabajos o repuestos nuevos no se ofrece copiar el enlace', () => {
    const rechazado = responder('rechazado')
    expect(condicionesDe(rechazado, 'enviar_entidad', de(rechazado)).map((c) => c.cumple)).toEqual([false])
  })

  it('el enlace deja de servir después de la respuesta', () => {
    const respondido = responder('aprobado')
    const otra = responderPorEnlace(respondido, supervisora, codigo, [])
    expect(otra).toBe(respondido)
  })

  it('la respuesta queda a nombre del supervisor que inició sesión', () => {
    expect(de(responder('aprobado')).ot!.respuestas.at(-1)!.usuarioId).toBe('marta')
  })

  it('solo un supervisor del contrato, con el permiso, puede responder', () => {
    const decisiones = de(enviado).ot!.lineas.map((l) => ({ lineaId: l.id, decision: 'aprobado' as const, cantidad: l.cantidad }))
    for (const usuarioId of ['valentina', 'jorge', 'entidad']) {
      expect(responderPorEnlace(enviado, { ...supervisora, usuarioId }, codigo, decisiones)).toBe(enviado)
    }
    const sinPermiso = {
      ...enviado,
      usuarios: enviado.usuarios.map((u) => {
        if (u.id !== 'marta') return u
        const { supervisor_responder: _responder, ...permisos } = u.permisos
        return { ...u, permisos }
      }),
    }
    expect(responderPorEnlace(sinPermiso, supervisora, codigo, decisiones)).toBe(sinPermiso)
  })

  it('cada contrato con procesos tiene un supervisor que puede responder', () => {
    const sinSupervisor = datos.procesos
      .filter((p) => p.ot)
      .filter((p) => !datos.usuarios.some((u) => puedeResponderEnlace(datos, u, p)))
    expect(sinSupervisor.map((p) => p.consecutivo)).toEqual([])
  })
})

describe('autorizar otro diagnóstico (HAB-02)', () => {
  it('se puede desde "Habilitado para diagnóstico" hasta "Listo para entrega"', () => {
    expect(ESTADOS_OTRO_DIAGNOSTICO[0]).toBe('habilitado')
    expect(ESTADOS_OTRO_DIAGNOSTICO.at(-1)).toBe('listo_entrega')
    expect(ESTADOS_OTRO_DIAGNOSTICO).toEqual(expect.arrayContaining(['no_autorizado', 'reparado', 'en_control_calidad']))
  })

  it('no se puede con el proceso "Ingresado", "Entregado" ni "Anulado"', () => {
    for (const estado of ['ingresado', 'entregado', 'anulado'] as const) expect(ESTADOS_OTRO_DIAGNOSTICO).not.toContain(estado)
  })

  it('la coordinación administrativa registra el diagnóstico autorizado en cualquiera de esos estados, incluido "Habilitado"', () => {
    expect(ESTADOS_PARA_REGISTRAR_DIAGNOSTICO).toContain('habilitado')
    expect(ESTADOS_PARA_REGISTRAR_DIAGNOSTICO).toContain('listo_entrega')
  })

  it('no existe el estado "En diagnóstico" ni "Iniciar diagnóstico"', () => {
    expect(datos.procesos.some((p) => (p.estado as string) === 'en_diagnostico')).toBe(false)
    expect(datos.tiemposMaximos).not.toHaveProperty('en_diagnostico')
  })

  it('se pueden habilitar varios diagnósticos en el mismo proceso y cargar cada uno por separado', () => {
    const ctx = { usuarioId: 'valentina', ahora: ahora.toISOString() }
    const ingresado = proceso(126)
    const sugerido = { mecanicoId: sugerirMecanico(datos, ingresado).mecanicoId }
    let d = autorizarDiagnostico(datos, ctx, ingresado.id, 'primero', sugerido)
    d = autorizarDiagnostico(d, ctx, ingresado.id, 'otro', sugerido)
    let p = d.procesos.find((x) => x.id === ingresado.id)!
    expect(p.estado).toBe('habilitado')
    expect(p.diagnosticos.map((x) => x.estado)).toEqual(['por_registrar', 'por_registrar'])
    const foto = proceso(123).diagnosticos[0].fotos[0]
    d = registrarDiagnostico(d, ctx, ingresado.id, p.diagnosticos[1].id, { fotos: [foto] })
    p = d.procesos.find((x) => x.id === ingresado.id)!
    expect(p.estado).toBe('diagnosticado')
    expect(p.diagnosticos.map((x) => x.estado)).toEqual(['por_registrar', 'registrado'])
    expect(gestionesPendientes(usuario('valentina'), p)).toContain('hacer_diagnostico')
  })

  it('el diagnóstico se asigna al mecánico sugerido; si se cambia exige justificación y la guarda', () => {
    const ctx = { usuarioId: 'valentina', ahora: ahora.toISOString() }
    const ingresado = proceso(126)
    const sugerencia = sugerirMecanico(datos, ingresado)
    expect(sugerencia).toEqual({ mecanicoId: 'daza', origen: 'servicio_externo' })

    const sinJustificar = autorizarDiagnostico(datos, ctx, ingresado.id, 'primero', { mecanicoId: 'interno' })
    expect(sinJustificar).toBe(datos)
    const vacia = autorizarDiagnostico(datos, ctx, ingresado.id, 'primero', { mecanicoId: 'interno', justificacion: '   ' })
    expect(vacia).toBe(datos)

    const cambiado = autorizarDiagnostico(datos, ctx, ingresado.id, 'primero', { mecanicoId: 'interno', justificacion: 'Daza no tiene cupo esta semana' })
    const diagnostico = cambiado.procesos.find((p) => p.id === ingresado.id)!.diagnosticos[0]
    expect(diagnostico).toMatchObject({ mecanicoId: 'interno', mecanicoSugeridoId: 'daza', origenSugerencia: 'servicio_externo', justificacion: 'Daza no tiene cupo esta semana' })
    const evento = cambiado.historial.find((h) => h.procesoId === ingresado.id && h.descripcion === 'Mecánico del diagnóstico 1')
    expect(evento?.observacion).toBe('Daza no tiene cupo esta semana')

    const aceptado = autorizarDiagnostico(datos, ctx, ingresado.id, 'primero', { mecanicoId: 'daza', justificacion: 'no hace falta' })
    expect(aceptado.procesos.find((p) => p.id === ingresado.id)!.diagnosticos[0].justificacion).toBeUndefined()
  })

  it('si el servicio externo falla, no responde o sugiere un mecánico inactivo, se usa el algoritmo interno', () => {
    const p = proceso(126)
    const activos = new Set(datos.mecanicos.filter((m) => m.activo).map((m) => m.id))
    for (const servicio of [() => { throw new Error('sin respuesta') }, () => undefined, () => 'no-existe']) {
      const s = sugerirMecanico(datos, p, servicio)
      expect(s.origen).toBe('algoritmo_interno')
      expect(activos.has(s.mecanicoId)).toBe(true)
    }
    expect(sugerirMecanico(datos, p, () => 'electroautos')).toEqual({ mecanicoId: 'electroautos', origen: 'servicio_externo' })
  })

  it('autorizar deja el diagnóstico por registrar y registrarlo pasa de "Habilitado" a "Diagnosticado" sin avisar al jefe de taller', () => {
    const ctx = { usuarioId: 'valentina', ahora: ahora.toISOString() }
    const ingresado = proceso(126)
    const habilitado = autorizarDiagnostico(datos, ctx, ingresado.id, 'primero', { mecanicoId: sugerirMecanico(datos, ingresado).mecanicoId })
    const p = habilitado.procesos.find((x) => x.id === ingresado.id)!
    expect(p.estado).toBe('habilitado')
    expect(p.diagnosticos.map((d) => d.estado)).toEqual(['por_registrar'])
    expect(gestionesPendientes(usuario('valentina'), p)).toContain('hacer_diagnostico')
    expect(habilitado.notificaciones.filter((n) => n.procesoId === ingresado.id && n.usuarioId === 'pedro' && n.evento === 'Diagnóstico autorizado')).toEqual([])

    const foto = proceso(123).diagnosticos[0].fotos[0]
    const registrado = registrarDiagnostico(habilitado, ctx, ingresado.id, p.diagnosticos[0].id, { fotos: [foto] })
    expect(registrado.procesos.find((x) => x.id === ingresado.id)!.estado).toBe('diagnosticado')
  })
})

describe('jefe de taller sin actividades para el taller (EJE-03)', () => {
  const esperando = () => datos.procesos.find((p) => p.estado === 'autorizado_parcialmente' && p.actividadesAprobadas.length === 0)!
  const pasado = () => {
    const p = esperando()
    return { ...p, actividadesAprobadas: [{ fecha: ahora.toISOString(), usuarioId: 'valentina', lineasIds: [p.ot!.lineas.find((l) => l.respuesta === 'aprobado')!.id] }] }
  }

  it('no abre el cuadro y entra por los diagnósticos hasta que le pasan actividades', () => {
    expect(faltaPasarActividades(esperando())).toBe(true)
    expect(pestanasDeRuta(esperando(), usuario('pedro'))).not.toContain('orden')
    expect(pestanaInicial(usuario('pedro'), esperando())).toBe('diagnosticos')
  })

  it('con actividades pasadas abre el cuadro', () => {
    expect(faltaPasarActividades(pasado())).toBe(false)
    expect(pestanasDeRuta(pasado(), usuario('pedro'))).toContain('orden')
    expect(pestanaInicial(usuario('pedro'), pasado())).toBe('orden')
  })

  it('la línea bajo el estado es solo del jefe de taller', () => {
    expect(filaDe(datos, usuario('pedro'), esperando(), ahora.getTime()).notaEstado).toBe('Sin actividades para el taller')
    expect(filaDe(datos, usuario('pedro'), pasado(), ahora.getTime()).notaEstado).toBeNull()
    expect(filaDe(datos, usuario('valentina'), esperando(), ahora.getTime()).notaEstado).toBeNull()
  })
})

describe('la orden de trabajo nace con la primera acción en la hoja', () => {
  const ctx = { usuarioId: 'valentina', ahora: ahora.toISOString() }
  const sinOrden = proceso(123)
  const de = (d: typeof datos) => d.procesos.find((p) => p.id === sinOrden.id)!
  const item = () => datos.oferta.find((i) => i.contratoId === ordenEnBorrador(datos, sinOrden).contratoId && i.activo)!
  const linea = () => ({
    origen: 'oferta' as const, itemId: item().id, codigo: item().codigo, descripcion: item().descripcion, tipo: item().tipo, unidad: item().unidad,
    cantidad: 1, valorUnitario: item().valorSinIva, iva: item().iva, diagnosticoId: sinOrden.diagnosticos[0].id, mecanicoId: 'daza',
  })

  it('en la demostración ningún proceso tiene una orden sin trabajos', () => {
    expect(datos.procesos.filter((p) => p.ot && p.ot.lineas.length === 0)).toEqual([])
    expect(sinOrden.ot).toBeUndefined()
  })

  it('en "Diagnosticado" sin orden, copiar el enlace queda pendiente y todavía no se puede', () => {
    expect(gestionesPendientes(usuario('valentina'), sinOrden)).toEqual(['enviar_entidad'])
    expect(condicionesDe(datos, 'enviar_entidad', sinOrden).map((c) => c.cumple)).toEqual([false, false])
  })

  it('elegir el mantenimiento no crea la orden ni toma número', () => {
    const elegido = cambiarTipoMantenimiento(datos, ctx, sinOrden.id, 'correctivo')
    expect(de(elegido).ot).toBeUndefined()
    expect(de(elegido).ordenBorrador?.tipoMantenimiento).toBe('correctivo')
    expect(elegido.siguienteOt).toEqual(datos.siguienteOt)
  })

  it('el primer trabajo crea la orden con el siguiente número del contrato y conserva lo elegido', () => {
    const elegido = cambiarTipoMantenimiento(datos, ctx, sinOrden.id, 'correctivo')
    const contratoId = ordenEnBorrador(elegido, de(elegido)).contratoId
    expect(faltaParaNacer(elegido, de(elegido))).toBeUndefined()
    const creada = agregarLinea(elegido, ctx, sinOrden.id, linea())
    expect(de(creada).ot?.numero).toBe(datos.siguienteOt[contratoId])
    expect(de(creada).ot?.tipoMantenimiento).toBe('correctivo')
    expect(de(creada).ot?.lineas).toHaveLength(1)
    expect(de(creada).ordenBorrador).toBeUndefined()
    expect(creada.siguienteOt[contratoId]).toBe(datos.siguienteOt[contratoId] + 1)
  })

  it('sin tipo de mantenimiento no se puede copiar el enlace', () => {
    const creada = agregarLinea(datos, ctx, sinOrden.id, linea())
    expect(condicionesDe(creada, 'enviar_entidad', de(creada)).map((c) => c.cumple)).toEqual([true, false])
    const completa = cambiarTipoMantenimiento(creada, ctx, sinOrden.id, 'preventivo')
    expect(condicionesDe(completa, 'enviar_entidad', de(completa)).map((c) => c.cumple)).toEqual([true, true])
  })

  it('fuera de "Habilitado" y "Diagnosticado" no nace ninguna orden', () => {
    const ingresado = proceso(126)
    expect(asegurarOrden(datos, ctx, ingresado.id)).toBe(datos)
  })
})

describe('lo enviado a la entidad queda fijo y lo nuevo queda sin enviar', () => {
  const ctx = { usuarioId: 'valentina', ahora: ahora.toISOString() }
  const id = proceso(121).id
  const de = (d: typeof datos) => d.procesos.find((p) => p.id === id)!
  const enviado = generarEnlaceDeRespuesta(datos, ctx, id)
  const primera = () => de(enviado).ot!.lineas[0]
  const nueva = () => {
    const { id: _id, respuesta: _respuesta, agregadaDespuesDeAutorizar: _despues, ...base } = primera()
    return agregarLinea(enviado, ctx, id, { ...base, descripcion: 'Trabajo agregado después de enviar' })
  }

  it('antes del primer envío nada figura como sin enviar ni está fijo', () => {
    expect(lineasSinEnviar(proceso(121))).toEqual([])
    expect(enviadaSinRespuesta(proceso(121), proceso(121).ot!.lineas[0])).toBe(false)
  })

  it('de una línea enviada no cambia la cantidad ni el concepto y no se retira', () => {
    const l = primera()
    expect(enviadaSinRespuesta(de(enviado), l)).toBe(true)
    expect(ajustarLinea(enviado, ctx, id, l.id, { cantidad: l.cantidad + 5 })).toBe(enviado)
    expect(retirarLinea(enviado, ctx, id, l.id, 'Prueba')).toBe(enviado)
    const otro = datos.oferta.find((i) => i.id !== l.itemId)!
    expect(reemplazarItemLinea(enviado, ctx, id, l.id, otro)).toBe(enviado)
  })

  it('la observación de una línea enviada sí se puede escribir', () => {
    const l = primera()
    const conNota = ajustarLinea(enviado, ctx, id, l.id, { cantidad: l.cantidad, observacion: 'Falla de seguridad' })
    expect(de(conNota).ot!.lineas[0].observacion).toBe('Falla de seguridad')
  })

  it('lo agregado después queda sin enviar, no va en el enlace y se puede cambiar y retirar', () => {
    const conNueva = nueva()
    const l = lineasSinEnviar(de(conNueva))[0]
    expect(l.descripcion).toBe('Trabajo agregado después de enviar')
    expect(de(conNueva).envios.at(-1)!.lineasIds).not.toContain(l.id)
    expect(de(ajustarLinea(conNueva, ctx, id, l.id, { cantidad: 4 })).ot!.lineas.at(-1)!.cantidad).toBe(4)
    expect(lineasSinEnviar(de(retirarLinea(conNueva, ctx, id, l.id)))).toEqual([])
  })

  it('en "Reparado" se siguen agregando trabajos y repuestos, y desde "En control de calidad" no', () => {
    const enReparacion = proceso(119)
    expect(puedeAgregarEnOrden(enReparacion)).toBe(true)
    expect(puedeAgregarEnOrden({ ...enReparacion, estado: 'reparado' })).toBe(true)
    expect(puedeAgregarEnOrden({ ...enReparacion, estado: 'en_control_calidad' })).toBe(false)
  })
})

describe('elegir qué se envía a la entidad (ENT-01)', () => {
  const ctx = { usuarioId: 'valentina', ahora: ahora.toISOString() }
  const supervisora = { usuarioId: 'marta', ahora: ahora.toISOString() }
  const id = proceso(121).id
  const de = (d: typeof datos) => d.procesos.find((p) => p.id === id)!
  const [primera, ...resto] = proceso(121).ot!.lineas.map((l) => l.id)
  const parcial = generarEnlaceDeRespuesta(datos, ctx, id, [primera])
  const envio = () => de(parcial).envios.at(-1)!
  const autorizar = (lineas: string[]) => lineas.map((lineaId) => ({ lineaId, decision: 'aprobado' as const, cantidad: 1 }))

  it('el enlace lleva solo lo elegido y lo demás queda sin enviar', () => {
    expect(envio().lineasIds).toEqual([primera])
    expect(lineasSinEnviar(de(parcial)).map((l) => l.id)).toEqual(resto)
    expect(de(parcial).estado).toBe('pendiente_respuesta')
  })

  it('sin elegir nada no se genera el enlace', () => {
    expect(generarEnlaceDeRespuesta(datos, ctx, id, [])).toBe(datos)
  })

  it('mientras no hay respuesta se agrega y se quita en el mismo enlace', () => {
    const conOtra = generarEnlaceDeRespuesta(parcial, ctx, id, [primera, resto[0]])
    expect(de(conOtra).envios).toHaveLength(de(parcial).envios.length)
    expect(de(conOtra).envios.at(-1)!.codigo).toBe(envio().codigo)
    expect(de(conOtra).envios.at(-1)!.lineasIds).toEqual([primera, resto[0]])
    const cambiada = generarEnlaceDeRespuesta(conOtra, ctx, id, [resto[0]])
    expect(de(cambiada).envios.at(-1)!.lineasIds).toEqual([resto[0]])
    expect(lineasSinEnviar(de(cambiada)).map((l) => l.id)).toContain(primera)
  })

  it('copiar sin cambiar la selección no modifica nada', () => {
    expect(generarEnlaceDeRespuesta(parcial, ctx, id, [primera])).toBe(parcial)
  })

  it('no se acepta una respuesta sobre algo distinto de lo que lleva el enlace', () => {
    const conOtra = generarEnlaceDeRespuesta(parcial, ctx, id, [primera, resto[0]])
    expect(responderPorEnlace(conOtra, supervisora, envio().codigo, autorizar([primera]))).toBe(conOtra)
  })

  it('lo respondido no se vuelve a enviar y lo que faltaba va en un enlace nuevo', () => {
    const respondido = responderPorEnlace(parcial, supervisora, envio().codigo, autorizar([primera]))
    const otro = generarEnlaceDeRespuesta(respondido, ctx, id, [primera, ...resto])
    expect(de(otro).envios.at(-1)!.codigo).not.toBe(envio().codigo)
    expect(de(otro).envios.at(-1)!.lineasIds).toEqual(resto)
  })
})

describe('enviar al supervisor (ENT-01)', () => {
  const ctx = { usuarioId: 'valentina', ahora: ahora.toISOString() }
  const id = proceso(121).id
  const conEnlace = generarEnlaceDeRespuesta(datos, ctx, id)
  const codigo = conEnlace.procesos.find((p) => p.id === id)!.envios.at(-1)!.codigo
  const enviado = enviarAlSupervisor(conEnlace, ctx, id)
  const avisos = enviado.notificaciones.slice(conEnlace.notificaciones.length)

  it('avisa solo al supervisor del contrato, también por correo, y el aviso abre la orden', () => {
    expect(avisos.map((n) => [n.usuarioId, n.ruta, n.correo])).toEqual([['marta', `/respuesta/${codigo}`, true]])
  })

  it('marca cada trabajo o repuesto según se haya copiado o enviado', () => {
    const situacion = (d: typeof datos) => {
      const p = d.procesos.find((x) => x.id === id)!
      return situacionDeEnvio(p, p.ot!.lineas[0])
    }
    expect([situacion(datos), situacion(conEnlace), situacion(enviado)]).toEqual(['sin_enviar', 'enlace_copiado', 'enviada'])
  })

  it('queda en el historial a quién se envió', () => {
    expect(enviado.historial.at(-1)!.descripcion).toBe('Orden de trabajo enviada a Marta Ruiz')
  })

  it('sin enlace no hay nada que enviar', () => {
    expect(enviarAlSupervisor(datos, ctx, id)).toBe(datos)
  })

  it('sin supervisor con usuario activo no se envía', () => {
    const sinSupervisor = { ...conEnlace, usuarios: conEnlace.usuarios.map((u) => (u.id === 'marta' ? { ...u, activo: false } : u)) }
    expect(supervisoresDe(sinSupervisor, sinSupervisor.procesos.find((p) => p.id === id)!)).toEqual([])
    expect(enviarAlSupervisor(sinSupervisor, ctx, id)).toBe(sinSupervisor)
  })
})

describe('un solo enlace abierto por orden', () => {
  const ctx = { usuarioId: 'valentina', ahora: ahora.toISOString() }

  it('volver a copiar mientras la entidad no responde no genera otro enlace, en cualquier estado', () => {
    const una = generarEnlaceDeRespuesta(datos, ctx, proceso(119).id)
    expect(una.procesos.find((p) => p.consecutivo === 119)!.envios.filter((e) => !e.respondidoEn)).toHaveLength(1)
    expect(generarEnlaceDeRespuesta(una, ctx, proceso(119).id)).toBe(una)
  })

  it('en la demostración solo quedan enlaces abiertos en lo que está pendiente de respuesta', () => {
    const abiertos = datos.procesos.filter((p) => p.envios.some((e) => !e.respondidoEn)).map((p) => p.estado)
    expect(abiertos.filter((estado) => estado !== 'pendiente_respuesta')).toEqual([])
  })
})
