import { useEffect, useState } from 'react'
import { Link, Navigate, useNavigate, useSearchParams } from 'react-router'
import { Atras } from '../../componentes/Atras'
import { mostrarAviso } from '../../componentes/Avisos'
import { Boton } from '../../componentes/Boton'
import { ACCION_DEL_PIE, irAlPrimerError } from '../../componentes/ConPie'
import { crearVehiculo, duplicado } from '../../datos/acciones-vehiculos'
import { useAlmacen, useUsuarioActual } from '../../datos/almacen'
import { puede } from '../../datos/permisos'
import { aDatosVehiculo, campoRepetido, CamposVehiculo, CamposVinculacion, validarVehiculo, validarVinculacion, VEHICULO_VACIO, type BorradorVehiculo, type BorradorVinculacion } from './FormularioVehiculo'
import { claseBoton } from '../../componentes/estilos'
import { BarraDeAcciones } from '../../componentes/BarraDeAcciones'

// Gestión de vehículos: crear el vehículo con su vinculación al contrato. Registro grande en página propia (PAT-07).
export function NuevoVehiculo() {
  const datos = useAlmacen((estado) => estado.datos)
  const ejecutar = useAlmacen((estado) => estado.ejecutar)
  const usuario = useUsuarioActual()
  const navegar = useNavigate()
  const [parametros] = useSearchParams()
  const [vehiculo, setVehiculo] = useState<BorradorVehiculo>(() => ({ ...VEHICULO_VACIO, placa: parametros.get('placa') ?? '', sigla: parametros.get('sigla') ?? '' }))
  const [vinculacion, setVinculacion] = useState<BorradorVinculacion>({ contratoId: null, categoria: null, dependenciaId: null })
  const [errores, setErrores] = useState<Record<string, string>>({})
  const [repetido, setRepetido] = useState<{ campo: string; valor: string; vehiculoId: string } | null>(null)

  useEffect(() => {
    document.title = 'Nuevo vehículo'
  }, [])

  if (!usuario) return null
  if (!puede(usuario, 'vehiculo_crear')) return <Navigate to="/vehiculos" replace />

  const guardar = () => {
    const encontrados = { ...validarVehiculo(vehiculo), ...validarVinculacion(datos, vinculacion) }
    setErrores(encontrados)
    if (Object.keys(encontrados).length > 0) {
      setRepetido(null)
      return irAlPrimerError()
    }
    const datosVehiculo = aDatosVehiculo(vehiculo)
    const existente = duplicado(datos, { ...datosVehiculo, placa: datosVehiculo.placa.toUpperCase() })
    if (existente) {
      setRepetido(existente)
      setErrores({ [campoRepetido(existente.campo)]: `Ya existe un vehículo con la ${existente.campo} ${existente.valor}` })
      return irAlPrimerError()
    }
    let nuevoId = ''
    ejecutar((d, ctx) => {
      const resultado = crearVehiculo(d, ctx, datosVehiculo, { contratoId: vinculacion.contratoId!, categoria: vinculacion.categoria ?? undefined, dependenciaId: vinculacion.dependenciaId ?? undefined })
      nuevoId = resultado.vehiculoId
      return resultado.datos
    })
    const contrato = datos.contratos.find((c) => c.id === vinculacion.contratoId)
    mostrarAviso('exito', `Vehículo ${vehiculo.placa.toUpperCase()} creado y vinculado al contrato ${contrato?.numero}`)
    navegar(`/vehiculos/${nuevoId}`)
  }

  return (
    <div className="mx-auto flex w-full max-w-[60rem] flex-1 flex-col gap-4">
      <div className="flex flex-col gap-1">
        <Atras to="/vehiculos" texto="Vehículos" />
        <h1 className="titulo-pagina">Nuevo vehículo</h1>
      </div>

      <section>
        <h2 className="mb-4 text-lg font-semibold">Datos del vehículo</h2>
        <CamposVehiculo
          valor={vehiculo}
          alCambiar={(cambio) => setVehiculo((v) => ({ ...v, ...cambio }))}
          errores={errores}
          acciones={repetido ? { [campoRepetido(repetido.campo)]: <Link to={`/vehiculos/${repetido.vehiculoId}`} className={ACCION_DEL_PIE}>Ver vehículo</Link> } : undefined}
        />
      </section>
      <section className="border-t border-linea pt-5">
        <h2 className="mb-4 text-lg font-semibold">Vinculación al contrato</h2>
        <CamposVinculacion datos={datos} valor={vinculacion} alCambiar={(cambio) => setVinculacion((v) => ({ ...v, ...cambio }))} errores={errores} />
      </section>

      <BarraDeAcciones className="mt-auto">
        <Link to="/vehiculos" className={claseBoton('secundario')}>
          Cancelar
        </Link>
        <Boton onPress={guardar}>Guardar</Boton>
      </BarraDeAcciones>
    </div>
  )
}
