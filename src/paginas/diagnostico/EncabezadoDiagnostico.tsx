import type { Proceso, Vehiculo } from '../../datos/tipos'

interface PropiedadesEncabezado {
  proceso: Proceso
  vehiculo?: Vehiculo
  uso: string
  // Mecánico asignado al diagnóstico al autorizarlo (solo lectura).
  mecanico?: string
}

function Dato({ rotulo, valor, normal }: { rotulo: string; valor: string; normal?: boolean }) {
  return (
    <div className="flex flex-col gap-px">
      <dt className="text-sm font-medium text-texto-sec">{rotulo}</dt>
      <dd className={normal ? '' : 'font-medium'}>{valor}</dd>
    </div>
  )
}

// Un solo recuadro con el vehículo, la falla reportada y las observaciones del conductor.
export function EncabezadoDiagnostico({ proceso, vehiculo, uso, mecanico }: PropiedadesEncabezado) {
  const v = proceso.ingreso.vehiculo
  return (
    <section aria-label="Datos del vehículo" className="flex flex-col gap-2.5 rounded-xl border border-linea bg-superficie px-4 py-3">
      <div className="flex flex-wrap items-start justify-between gap-x-8 gap-y-2">
        <div className="flex flex-col gap-0.5">
          <p className="text-xl font-semibold tracking-wide">
            {v.placa}
            {v.sigla && <span className="ml-2 text-base font-normal tracking-normal text-texto-sec">{`Sigla ${v.sigla}`}</span>}
          </p>
          <p>{`${v.marca} ${v.linea}, ${v.clase}, modelo ${v.modelo}, color ${v.color.toLowerCase()}`}</p>
        </div>
        <dl className="flex gap-8">
          <Dato rotulo={vehiculo?.horometro ? 'Horas de uso' : 'Kilometraje'} valor={uso} />
        </dl>
      </div>
      <dl className="grid grid-cols-[repeat(auto-fill,minmax(16rem,1fr))] gap-x-8 gap-y-2">
        <Dato rotulo="Falla reportada" valor={proceso.ingreso.falla} normal />
        <Dato rotulo="Observaciones del conductor" valor={proceso.ingreso.observacionesConductor || 'Sin observaciones'} normal />
        {mecanico && <Dato rotulo="Mecánico del diagnóstico" valor={mecanico} />}
      </dl>

    </section>
  )
}
