import type { ReactNode } from 'react'
import { Campo } from '../../componentes/Campo'
import { Casilla } from '../../componentes/Casilla'
import { Seleccion } from '../../componentes/Seleccion'
import type { DatosVehiculo } from '../../datos/acciones-vehiculos'
import { categoriasDe } from '../../datos/procesos'
import type { Datos } from '../../datos/tipos'

export const COMBUSTIBLES = ['Gasolina', 'Diésel', 'Gas natural', 'Eléctrico', 'Híbrido']

export interface BorradorVehiculo {
  placa: string
  sigla: string
  marca: string
  linea: string
  clase: string
  modelo: string
  cilindraje: string
  color: string
  combustible: string | null
  vin: string
  motor: string
  horometro: boolean
}

export const VEHICULO_VACIO: BorradorVehiculo = { placa: '', sigla: '', marca: '', linea: '', clase: '', modelo: '', cilindraje: '', color: '', combustible: null, vin: '', motor: '', horometro: false }

export function aBorrador(v: Partial<DatosVehiculo>): BorradorVehiculo {
  return {
    placa: v.placa ?? '',
    sigla: v.sigla ?? '',
    marca: v.marca ?? '',
    linea: v.linea ?? '',
    clase: v.clase ?? '',
    modelo: v.modelo ? String(v.modelo) : '',
    cilindraje: v.cilindraje ? String(v.cilindraje) : '',
    color: v.color ?? '',
    combustible: v.combustible ?? null,
    vin: v.vin ?? '',
    motor: v.motor ?? '',
    horometro: v.horometro ?? false,
  }
}

export function aDatosVehiculo(b: BorradorVehiculo): DatosVehiculo {
  return {
    placa: b.placa,
    sigla: b.sigla || undefined,
    marca: b.marca,
    linea: b.linea,
    clase: b.clase,
    modelo: Number(b.modelo),
    cilindraje: b.cilindraje ? Number(b.cilindraje) : undefined,
    color: b.color,
    combustible: b.combustible ?? undefined,
    vin: b.vin || undefined,
    motor: b.motor || undefined,
    horometro: b.horometro,
  }
}

export function validarVehiculo(b: BorradorVehiculo): Record<string, string> {
  const errores: Record<string, string> = {}
  if (!/^[A-Za-z0-9]{5,7}$/.test(b.placa.trim())) errores.placa = 'Escriba la placa sin guiones ni espacios, entre 5 y 7 caracteres'
  if (!b.marca.trim()) errores.marca = 'Escriba la marca'
  if (!b.linea.trim()) errores.linea = 'Escriba la línea'
  if (!b.clase.trim()) errores.clase = 'Escriba la clase'
  const anio = new Date().getFullYear() + 1
  if (!/^\d{4}$/.test(b.modelo) || Number(b.modelo) < 1950 || Number(b.modelo) > anio) errores.modelo = `Escriba el modelo con cuatro dígitos, entre 1950 y ${anio}`
  if (!b.color.trim()) errores.color = 'Escriba el color'
  if (b.vin && !/^[A-HJ-NPR-Za-hj-npr-z0-9]{17}$/.test(b.vin.trim())) errores.vin = 'El VIN tiene 17 caracteres, sin las letras I, O ni Q'
  return errores
}

// Campo que repite el dato de otro vehículo, según lo que informa "duplicado".
export const campoRepetido = (campo: string): 'placa' | 'sigla' | 'vin' => (campo === 'placa' ? 'placa' : campo === 'VIN' ? 'vin' : 'sigla')

interface PropiedadesCampos {
  valor: BorradorVehiculo
  alCambiar: (cambio: Partial<BorradorVehiculo>) => void
  errores: Record<string, string>
  // Acción del pie de un campo repetido: ver el vehículo que ya tiene ese dato.
  acciones?: Partial<Record<string, ReactNode>>
}

export function CamposVehiculo({ valor, alCambiar, errores, acciones }: PropiedadesCampos) {
  const mayus = (campo: keyof BorradorVehiculo) => (v: string) => alCambiar({ [campo]: v.toUpperCase() })
  return (
    <div className="flex flex-col gap-4">
      <div className="fila-campos sm:grid-cols-2 lg:grid-cols-3">
        <Campo nombre="placa" etiqueta="Placa" obligatorio valor={valor.placa} alCambiar={(v) => alCambiar({ placa: v.toUpperCase().replace(/[^A-Z0-9]/g, '') })} error={errores.placa} accionError={acciones?.placa} maximo={7} />
        <Campo nombre="sigla" etiqueta="Sigla" valor={valor.sigla} alCambiar={mayus('sigla')} error={errores.sigla} accionError={acciones?.sigla} maximo={12} descripcion="Opcional" />
        <Campo nombre="marca" etiqueta="Marca" obligatorio valor={valor.marca} alCambiar={mayus('marca')} error={errores.marca} maximo={40} />
        <Campo nombre="linea" etiqueta="Línea" obligatorio valor={valor.linea} alCambiar={mayus('linea')} error={errores.linea} maximo={40} />
        <Campo nombre="clase" etiqueta="Clase" obligatorio valor={valor.clase} alCambiar={(clase) => alCambiar({ clase })} error={errores.clase} marcador="Por ejemplo, Camioneta" maximo={40} />
        <Campo nombre="modelo" etiqueta="Modelo" obligatorio valor={valor.modelo} alCambiar={(v) => alCambiar({ modelo: v.replace(/\D/g, '') })} error={errores.modelo} modoTeclado="numeric" maximo={4} marcador="Año" />
        <Campo nombre="color" etiqueta="Color" obligatorio valor={valor.color} alCambiar={(color) => alCambiar({ color })} error={errores.color} maximo={30} />
        <Campo nombre="cilindraje" etiqueta="Cilindraje" valor={valor.cilindraje} alCambiar={(v) => alCambiar({ cilindraje: v.replace(/\D/g, '') })} modoTeclado="numeric" maximo={5} descripcion="Opcional, en c.c." />
        <Seleccion etiqueta="Tipo de combustible" opciones={COMBUSTIBLES.map((c) => ({ id: c, nombre: c }))} valor={valor.combustible} alCambiar={(combustible) => alCambiar({ combustible })} />
        <Campo nombre="vin" etiqueta="VIN" valor={valor.vin} alCambiar={mayus('vin')} error={errores.vin} accionError={acciones?.vin} maximo={17} descripcion="Opcional, 17 caracteres" />
        <Campo nombre="motor" etiqueta="Número de motor" valor={valor.motor} alCambiar={mayus('motor')} maximo={30} descripcion="Opcional" />
      </div>
      <Casilla marcada={valor.horometro} alCambiar={(horometro) => alCambiar({ horometro })}>
        Usa horómetro: registra horas de uso en lugar de kilometraje
      </Casilla>
    </div>
  )
}

export interface BorradorVinculacion {
  contratoId: string | null
  categoria: string | null
  dependenciaId: string | null
}

export function validarVinculacion(datos: Datos, b: BorradorVinculacion): Record<string, string> {
  const errores: Record<string, string> = {}
  if (!b.contratoId) errores.contrato = 'Elija el contrato'
  if (b.contratoId && categoriasDe(datos, b.contratoId).length > 0 && !b.categoria) errores.categoria = 'Elija la categoría del vehículo'
  if (!b.dependenciaId) errores.dependencia = 'Elija la dependencia'
  return errores
}

// Gestión de vehículos: la categoría muestra solo las del contrato; sin categorías, "El contrato no maneja categorías".
export function CamposVinculacion({ datos, valor, alCambiar, errores, contratos }: { datos: Datos; valor: BorradorVinculacion; alCambiar: (cambio: Partial<BorradorVinculacion>) => void; errores: Record<string, string>; contratos?: string[] }) {
  const contrato = datos.contratos.find((c) => c.id === valor.contratoId)
  const categorias = valor.contratoId ? categoriasDe(datos, valor.contratoId) : []
  const dependencias = contrato ? datos.dependencias.filter((d) => d.entidadId === contrato.entidadId) : []
  const disponibles = datos.contratos.filter((c) => c.activo && (!contratos || contratos.includes(c.id)))
  return (
    <div className="fila-campos sm:grid-cols-3">
      <Seleccion
        etiqueta="Contrato"
        obligatorio
        opciones={disponibles.map((c) => ({ id: c.id, nombre: `${c.numero}, ${datos.entidades.find((e) => e.id === c.entidadId)?.nombreCorto ?? ''}` }))}
        valor={valor.contratoId}
        alCambiar={(contratoId) => alCambiar({ contratoId, categoria: null, dependenciaId: null })}
        error={errores.contrato}
      />
      {valor.contratoId && categorias.length === 0 ? (
        <div className="campo-form flex flex-col gap-1.5">
          <span className="campo-rotulo font-medium text-texto-sec">Categoría del vehículo</span>
          <span className="campo-control flex h-8 max-sm:h-9  items-center rounded-lg border border-linea bg-superficie-suave px-4 text-texto-sec ">El contrato no maneja categorías</span>
        </div>
      ) : (
        <Seleccion
          etiqueta="Categoría del vehículo"
          obligatorio
          opciones={categorias.map((c) => ({ id: c.nombre, nombre: c.nombre }))}
          valor={valor.categoria}
          alCambiar={(categoria) => alCambiar({ categoria })}
          error={errores.categoria}
          marcador={valor.contratoId ? 'Seleccione' : 'Elija primero el contrato'}
        />
      )}
      <Seleccion
        etiqueta="Dependencia"
        obligatorio
        opciones={dependencias.map((d) => ({ id: d.id, nombre: d.nombre }))}
        valor={valor.dependenciaId}
        alCambiar={(dependenciaId) => alCambiar({ dependenciaId })}
        error={errores.dependencia}
        marcador={valor.contratoId ? 'Seleccione' : 'Elija primero el contrato'}
      />
    </div>
  )
}
