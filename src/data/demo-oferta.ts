import type { ElementoInventario, ItemOferta } from './types'

// Oferta económica de ejemplo, con descripciones y valores tomados de las ofertas de los libros de
// control de saldo. Un ítem con repuesto y mano de obra va en dos filas (PRF-01).
interface Base {
  codigo: string
  descripcion: string
  tipo: 'repuesto' | 'mano_obra'
  valor: number
  iva?: number
  unidad?: string
  categoria?: string
}

const CATALOGO: Base[] = [
  { codigo: '100', descripcion: 'DIAGNÓSTICO GENERAL DEL VEHÍCULO', tipo: 'mano_obra', valor: 95_000 },
  { codigo: '101', descripcion: 'ESCANEO COMPUTARIZADO', tipo: 'mano_obra', valor: 84_000 },
  { codigo: '110', descripcion: 'CAMBIO PASTILLAS DE FRENO DELANTERAS', tipo: 'mano_obra', valor: 85_000 },
  { codigo: '110', descripcion: 'PASTILLAS DE FRENO DELANTERAS', tipo: 'repuesto', valor: 186_000 },
  { codigo: '111', descripcion: 'RECTIFICADA DE DISCOS DE FRENO', tipo: 'mano_obra', valor: 45_000 },
  { codigo: '112', descripcion: 'CAMBIO BANDAS DE FRENO TRASERAS', tipo: 'mano_obra', valor: 92_000 },
  { codigo: '112', descripcion: 'BANDAS DE FRENO TRASERAS', tipo: 'repuesto', valor: 158_000 },
  { codigo: '120', descripcion: 'CAMBIO DE ACEITE DE MOTOR', tipo: 'mano_obra', valor: 38_000 },
  { codigo: '120', descripcion: 'ACEITE DE MOTOR 15W40', tipo: 'repuesto', valor: 62_000, unidad: 'GL', iva: 19 },
  { codigo: '121', descripcion: 'FILTRO DE ACEITE', tipo: 'repuesto', valor: 28_500 },
  { codigo: '122', descripcion: 'FILTRO DE AIRE', tipo: 'repuesto', valor: 46_000 },
  { codigo: '123', descripcion: 'FILTRO DE COMBUSTIBLE', tipo: 'repuesto', valor: 52_000 },
  { codigo: '130', descripcion: 'CAMBIO ALTERNADOR COMPLETO', tipo: 'mano_obra', valor: 84_681 },
  { codigo: '130', descripcion: 'ALTERNADOR COMPLETO', tipo: 'repuesto', valor: 517_082 },
  { codigo: '131', descripcion: 'CAMBIO ROTOR ALTERNADOR', tipo: 'mano_obra', valor: 120_487 },
  { codigo: '131', descripcion: 'ROTOR ALTERNADOR', tipo: 'repuesto', valor: 138_610 },
  { codigo: '132', descripcion: 'CAMBIO ESCOBILLAS ALTERNADOR', tipo: 'mano_obra', valor: 120_973 },
  { codigo: '132', descripcion: 'ESCOBILLAS ALTERNADOR', tipo: 'repuesto', valor: 52_768 },
  { codigo: '140', descripcion: 'CAMBIO AMORTIGUADOR DELANTERO', tipo: 'mano_obra', valor: 98_000 },
  { codigo: '140', descripcion: 'AMORTIGUADOR DELANTERO', tipo: 'repuesto', valor: 199_674, categoria: 'Camioneta (B)' },
  { codigo: '140', descripcion: 'AMORTIGUADOR DELANTERO', tipo: 'repuesto', valor: 312_400, categoria: 'Pesados' },
  { codigo: '141', descripcion: 'ALINEACIÓN', tipo: 'mano_obra', valor: 69_000 },
  { codigo: '142', descripcion: 'BALANCEO', tipo: 'mano_obra', valor: 48_000 },
  { codigo: '150', descripcion: 'CAMBIO KIT DE EMBRAGUE', tipo: 'mano_obra', valor: 380_000 },
  { codigo: '150', descripcion: 'KIT DE EMBRAGUE', tipo: 'repuesto', valor: 1_140_000 },
  { codigo: '160', descripcion: 'CAMBIO EMPAQUE CARTER DE CAJA', tipo: 'mano_obra', valor: 210_000 },
  { codigo: '160', descripcion: 'EMPAQUE CARTER DE CAJA', tipo: 'repuesto', valor: 96_000 },
  { codigo: '161', descripcion: 'ACEITE DE CAJA 80W90', tipo: 'repuesto', valor: 58_000, unidad: 'GL' },
  { codigo: '170', descripcion: 'CAMBIO BOMBA DE AGUA', tipo: 'mano_obra', valor: 180_000 },
  { codigo: '170', descripcion: 'BOMBA DE AGUA', tipo: 'repuesto', valor: 420_000 },
  { codigo: '171', descripcion: 'CAMBIO TERMOSTATO', tipo: 'mano_obra', valor: 75_000 },
  { codigo: '171', descripcion: 'TERMOSTATO', tipo: 'repuesto', valor: 96_000 },
  { codigo: '172', descripcion: 'REFRIGERANTE', tipo: 'repuesto', valor: 48_000, unidad: 'GL' },
  { codigo: '180', descripcion: 'SINCRONIZACIÓN', tipo: 'mano_obra', valor: 160_000 },
  { codigo: '181', descripcion: 'CAMBIO BATERÍA', tipo: 'mano_obra', valor: 25_000 },
  { codigo: '181', descripcion: 'BATERÍA 12V 1100', tipo: 'repuesto', valor: 520_000 },
  { codigo: '190', descripcion: 'REVISIÓN TÉCNICO-MECÁNICA LIVIANOS', tipo: 'mano_obra', valor: 309_960, iva: 0 },
  { codigo: '191', descripcion: 'REVISIÓN TÉCNICO-MECÁNICA PESADOS', tipo: 'mano_obra', valor: 472_689, iva: 0 },
  { codigo: '200', descripcion: 'DESPINCHE', tipo: 'mano_obra', valor: 33_613 },
  { codigo: '201', descripcion: 'CAMBIO LLANTA', tipo: 'mano_obra', valor: 25_000 },
  { codigo: '201', descripcion: 'LLANTA 215/75 R17.5', tipo: 'repuesto', valor: 890_000 },
]

const FACTOR_POR_CONTRATO: Record<string, number> = {
  'c-policia': 1,
  'c-syj': 1.04,
  'c-sena': 0.97,
  'c-emcali': 1.06,
  'c-cvc': 1.02,
}

export function crearOferta(): ItemOferta[] {
  const items: ItemOferta[] = []
  for (const [contratoId, factor] of Object.entries(FACTOR_POR_CONTRATO)) {
    // Solo la Policía maneja categorías en su oferta; en los demás contratos el ítem aplica a todos los vehículos.
    const conCategorias = contratoId === 'c-policia'
    const vistos = new Set<string>()
    CATALOGO.forEach((base, indice) => {
      const clave = `${base.codigo}-${base.tipo}`
      if (!conCategorias && vistos.has(clave)) return
      vistos.add(clave)
      const categoria = conCategorias ? base.categoria : undefined
      items.push({
        id: `${contratoId}-${indice}`,
        contratoId,
        codigo: base.codigo,
        descripcion: base.descripcion,
        tipo: base.tipo,
        categoria,
        unidad: base.unidad ?? 'UN',
        valorSinIva: Math.round(base.valor * factor),
        iva: base.iva ?? 19,
        activo: true,
        origen: 'original',
        maestra: base.descripcion,
      })
    })
  }
  return items
}

export const INVENTARIO: ElementoInventario[] = [
  { id: 'gato', nombre: 'Gato', activo: true },
  { id: 'repuesto', nombre: 'Llanta de repuesto', activo: true },
  { id: 'herramienta', nombre: 'Herramienta', activo: true },
  { id: 'extintor', nombre: 'Extintor', activo: true },
  { id: 'botiquin', nombre: 'Botiquín', activo: true },
  { id: 'triangulos', nombre: 'Triángulos', activo: true },
  { id: 'radio', nombre: 'Radio', activo: true },
  { id: 'tapetes', nombre: 'Tapetes', activo: true },
  { id: 'documentos', nombre: 'Documentos del vehículo', activo: true },
]
