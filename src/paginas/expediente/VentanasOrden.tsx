import { useMemo, useState } from 'react'
import { mostrarAviso } from '../../componentes/Avisos'
import { Boton } from '../../componentes/Boton'
import { AreaTexto } from '../../componentes/AreaTexto'
import { Seleccion } from '../../componentes/Seleccion'
import { Ventana } from '../../componentes/Ventana'
import { autorizarDiagnostico, type ModoAutorizacion } from '../../datos/acciones'
import { useAlmacen } from '../../datos/almacen'
import { vehiculoDe } from '../../datos/procesos'
import { sugerirMecanico } from '../../datos/sugerencia'
import type { Datos, Proceso, Usuario } from '../../datos/tipos'

interface PropiedadesBase {
  datos: Datos
  usuario: Usuario
  proceso: Proceso
  alCerrar: () => void
}

function identificadorDe(datos: Datos, proceso: Proceso): string {
  const vehiculo = vehiculoDe(datos, proceso)
  return vehiculo?.placa ?? proceso.ingreso.vehiculo.placa
}

// HAB-02: confirma la autorización del primer diagnóstico (habilita la recepción) o de otro diagnóstico; queda por registrar para la coordinación administrativa, sin avisar al jefe de taller (20/11/2026).
export function AutorizarDiagnostico({ datos, proceso, alCerrar, modo }: PropiedadesBase & { modo: ModoAutorizacion }) {
  const ejecutar = useAlmacen((estado) => estado.ejecutar)
  // El mecánico llega precargado con el sugerido; si se cambia, se habilita la justificación (obligatoria).
  const sugerencia = useMemo(() => sugerirMecanico(datos, proceso), [datos, proceso])
  const [mecanicoId, setMecanicoId] = useState(sugerencia.mecanicoId)
  const [justificacion, setJustificacion] = useState('')
  const cambia = mecanicoId !== sugerencia.mecanicoId
  const opciones = datos.mecanicos.filter((m) => m.activo).map((m) => ({ id: m.id, nombre: m.id === sugerencia.mecanicoId ? `${m.nombre}, sugerido` : m.nombre }))
  const completo = Boolean(mecanicoId) && (!cambia || justificacion.trim().length > 0)
  const placa = identificadorDe(datos, proceso)
  const titulo = modo === 'otro' ? `Autorizar otro diagnóstico de ${placa}` : `Autorizar diagnóstico de ${placa}`

  const confirmar = () => {
    if (!completo) return
    ejecutar((d, ctx) => autorizarDiagnostico(d, ctx, proceso.id, modo, { mecanicoId, justificacion: cambia ? justificacion : undefined }))
    alCerrar()
    mostrarAviso('exito', modo === 'otro' ? 'Diagnóstico autorizado' : 'Diagnóstico autorizado. Ya puede subir la foto')
  }

  return (
    <Ventana
      abierta
      alCerrar={alCerrar}
      titulo={titulo}
      acciones={
        <>
          <Boton variante="secundario" onPress={alCerrar}>
            Cancelar
          </Boton>
          <Boton onPress={confirmar} isDisabled={!completo}>
            Autorizar diagnóstico
          </Boton>
        </>
      }
    >
      <div className="flex flex-col gap-4">
        <Seleccion etiqueta="Mecánico que realiza el diagnóstico" obligatorio opciones={opciones} valor={mecanicoId} alCambiar={(id) => { setMecanicoId(id); if (id === sugerencia.mecanicoId) setJustificacion('') }} />
        {cambia && <AreaTexto etiqueta="Justificación" obligatorio valor={justificacion} alCambiar={setJustificacion} filas={2} />}
      </div>
    </Ventana>
  )
}

