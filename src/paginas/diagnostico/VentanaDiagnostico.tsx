import { useState } from 'react'
import { mostrarAviso } from '../../componentes/Avisos'
import { Boton } from '../../componentes/Boton'
import { irAlPrimerError } from '../../componentes/ConPie'
import { Ventana } from '../../componentes/Ventana'
import { registrarDiagnostico } from '../../datos/acciones'
import { useAlmacen } from '../../datos/almacen'
import { vehiculoDe } from '../../datos/procesos'
import type { Datos, Diagnostico, Proceso, Usuario } from '../../datos/tipos'
import { horasDeUso, kilometraje } from '../../utiles/formato'
import { EncabezadoDiagnostico } from './EncabezadoDiagnostico'
import { RegistroDiagnostico, type RegistroEditable } from './RegistroDiagnostico'

interface PropiedadesVentanaDiagnostico {
  datos: Datos
  usuario: Usuario
  proceso: Proceso
  diagnostico: Diagnostico
  alCerrar: () => void
}

// DIA-01 (20/11/2026): el cargue del diagnóstico es una ventana sobre el expediente, no una vista aparte. La coordinación administrativa
// sube o toma la foto de la hoja del mecánico; al guardar, el proceso sigue abierto en el expediente.
export function VentanaDiagnostico({ datos, usuario, proceso, diagnostico, alCerrar }: PropiedadesVentanaDiagnostico) {
  const ejecutar = useAlmacen((estado) => estado.ejecutar)
  const actualizacion = diagnostico.estado === 'registrado'
  const [registro, setRegistro] = useState<RegistroEditable>({ fotos: diagnostico.fotos })
  const [intentado, setIntentado] = useState(false)
  const [cambios, setCambios] = useState(false)
  const [saliendo, setSaliendo] = useState(false)
  const vehiculo = vehiculoDe(datos, proceso)
  const kilometros = proceso.ingreso.kilometraje
  const uso = kilometros !== undefined ? (vehiculo?.horometro ? horasDeUso(kilometros) : kilometraje(kilometros)) : 'No enciende'
  const mecanico = datos.mecanicos.find((m) => m.id === diagnostico.mecanicoId)?.nombre

  const validar = () => {
    const encontrados: Record<string, string> = {}
    if (registro.fotos.length === 0) encontrados.fotos = 'Agregue al menos una foto del diagnóstico'
    return encontrados
  }
  // Una vez que se intenta guardar, los errores se actualizan solos a medida que se corrige cada dato.
  const errores = intentado ? validar() : {}

  const cambiarRegistro = (cambio: Partial<RegistroEditable>) => {
    setCambios(true)
    setRegistro((actual) => ({ ...actual, ...cambio }))
  }

  const pedirCerrar = () => (cambios ? setSaliendo(true) : alCerrar())

  const guardar = () => {
    setIntentado(true)
    if (Object.keys(validar()).length > 0) return irAlPrimerError()
    ejecutar((d, ctx) => registrarDiagnostico(d, ctx, proceso.id, diagnostico.id, { fotos: registro.fotos }))
    alCerrar()
    mostrarAviso('exito', actualizacion ? `Diagnóstico ${diagnostico.numero} actualizado` : `Diagnóstico ${diagnostico.numero} registrado`)
  }

  return (
    <>
      <Ventana
        abierta
        alCerrar={pedirCerrar}
        titulo={`${actualizacion ? 'Editar diagnóstico' : 'Cargar diagnóstico'} ${diagnostico.numero}`}
        ancho="grande"
        acciones={
          <>
            <Boton variante="secundario" onPress={pedirCerrar}>
              Cancelar
            </Boton>
            <Boton onPress={guardar}>{actualizacion ? 'Guardar cambios' : 'Cargar diagnóstico'}</Boton>
          </>
        }
      >
        <div className="flex flex-col gap-3">
          <EncabezadoDiagnostico proceso={proceso} vehiculo={vehiculo} uso={uso} mecanico={mecanico} />
          <RegistroDiagnostico registro={registro} usuarioId={usuario.id} errores={errores} alCambiar={cambiarRegistro} />
        </div>
      </Ventana>

      <Ventana
        abierta={saliendo}
        alCerrar={() => setSaliendo(false)}
        titulo="Salir sin guardar"
        alerta
        acciones={
          <>
            <Boton variante="secundario" onPress={() => setSaliendo(false)}>
              Cancelar
            </Boton>
            <Boton variante="peligro" onPress={alCerrar}>
              Salir
            </Boton>
          </>
        }
      >
        <p>Se perderá lo que registró. ¿Desea salir?</p>
      </Ventana>
    </>
  )
}
