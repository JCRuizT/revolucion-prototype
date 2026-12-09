import type { ConceptoContable, CostoTransversal, EstampillaContrato, ParametroGlobal } from './types'

// Datos de demostración de los parámetros contables: valores verosímiles, inventados para la demostración.

const DIA = 24

export function construirContabilidad(hace: (horas: number) => string) {
  const fechaDia = (dias: number) => hace(dias * DIA).slice(0, 10)

  const parametrosGlobales: ParametroGlobal[] = [
    { id: 'pg-iva', nombre: 'IVA', descripcion: 'Impuesto sobre las ventas de bienes y servicios', porcentaje: 19 },
    { id: 'pg-retefuente', nombre: 'Retención en la fuente por servicios', descripcion: 'Retención sobre los servicios que el taller presta a las entidades', porcentaje: 4 },
    { id: 'pg-ica', nombre: 'Impuesto de industria y comercio de Cali', descripcion: 'Impuesto municipal sobre los ingresos del taller', porcentaje: 0.966 },
  ]

  const conceptos: ConceptoContable[] = [
    {
      id: 'cn-cultura', familia: 'Estampillas', concepto: 'Estampilla Pro Cultura', ambito: 'Contratos con entidades públicas', territorio: 'Cali', base: 'Valor del contrato antes de IVA', tasa: 1,
      fundamento: 'Acuerdo del Concejo Municipal de Cali', desde: fechaDia(700),
    },
    {
      id: 'cn-adulto', familia: 'Estampillas', concepto: 'Estampilla Pro Adulto Mayor', ambito: 'Contratos con entidades públicas', territorio: 'Cali', base: 'Valor del contrato antes de IVA', tasa: 2,
      fundamento: 'Acuerdo del Concejo Municipal de Cali', desde: fechaDia(700),
    },
    {
      id: 'cn-univalle', familia: 'Estampillas', concepto: 'Estampilla Pro Universidad del Valle', ambito: 'Contratos con entidades públicas', territorio: 'Valle del Cauca', base: 'Valor del contrato antes de IVA', tasa: 1,
      fundamento: 'Ordenanza de la Asamblea del Valle del Cauca', desde: fechaDia(700),
    },
    {
      id: 'cn-poliza', familia: 'Costos del contrato', concepto: 'Póliza de cumplimiento', ambito: 'Contrato', territorio: 'Nacional', base: 'Valor del contrato antes de IVA', tasa: 0.5,
      notas: 'Se paga a la aseguradora al iniciar el contrato', desde: fechaDia(700),
    },
    {
      id: 'cn-legalizacion', familia: 'Erogaciones', concepto: 'Gastos de legalización del contrato', ambito: 'Contrato', territorio: 'Nacional', base: 'Valor fijo', tasa: 0,
      desde: fechaDia(700),
    },
  ]

  const costosTransversales: CostoTransversal[] = [
    { id: 'ct-1', contratoId: 'c-policia', conceptoId: 'cn-poliza', concepto: 'Póliza de cumplimiento', fecha: fechaDia(180), valorSinIva: 3_200_000, notas: 'Póliza del primer año' },
    { id: 'ct-2', contratoId: 'c-policia', conceptoId: 'cn-legalizacion', concepto: 'Gastos de legalización del contrato', fecha: fechaDia(185), valorSinIva: 850_000 },
    { id: 'ct-3', contratoId: 'c-syj', conceptoId: 'cn-poliza', concepto: 'Póliza de cumplimiento', fecha: fechaDia(150), valorSinIva: 1_450_000 },
    { id: 'ct-4', contratoId: 'c-sena', conceptoId: 'cn-poliza', concepto: 'Póliza de cumplimiento', fecha: fechaDia(120), valorSinIva: 610_000 },
  ]

  const estampillas: EstampillaContrato[] = [
    { id: 'es-1', contratoId: 'c-policia', conceptoId: 'cn-cultura', concepto: 'Estampilla Pro Cultura', territorio: 'Cali', base: 'Valor del contrato antes de IVA', tasaCatalogo: 1 },
    { id: 'es-2', contratoId: 'c-policia', conceptoId: 'cn-adulto', concepto: 'Estampilla Pro Adulto Mayor', territorio: 'Cali', base: 'Valor del contrato antes de IVA', tasaCatalogo: 2, tarifaEspecial: 1.5, notas: 'Tarifa aprobada en el contrato' },
    { id: 'es-3', contratoId: 'c-syj', conceptoId: 'cn-cultura', concepto: 'Estampilla Pro Cultura', territorio: 'Cali', base: 'Valor del contrato antes de IVA', tasaCatalogo: 1 },
    { id: 'es-4', contratoId: 'c-sena', conceptoId: 'cn-univalle', concepto: 'Estampilla Pro Universidad del Valle', territorio: 'Valle del Cauca', base: 'Valor del contrato antes de IVA', tasaCatalogo: 1 },
  ]

  return { parametrosGlobales, conceptos, costosTransversales, estampillas }
}
