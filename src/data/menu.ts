import type { IdGrupo } from './funcionalidades'

// Opciones del menú (NAV-02) incluidas en el prototipo (DIS-04), en el orden de la tabla.
export type IdIcono =
  | 'taller'
  | 'historial'
  | 'vehiculo'
  | 'oferta'
  | 'solicitud'
  | 'compra'
  | 'autorizar'
  | 'proveedor'
  | 'saldos'
  | 'corte'
  | 'factura'
  | 'liquidacion'
  | 'libro'
  | 'entidad'
  | 'dependencia'
  | 'contrato'
  | 'mecanico'
  | 'sucursal'
  | 'usuarios'

export interface OpcionMenu {
  id: string
  grupo: IdGrupo
  nombre: string
  ruta: string
  icono: IdIcono
  requiere: string[]
  // Opción propia del supervisor de la entidad: un usuario del taller no la ve aunque tenga la funcionalidad.
  soloSupervisor?: boolean
}

export const OPCIONES_MENU: OpcionMenu[] = [
  { id: 'solicitudes-de-aprobacion', grupo: 'procesos', nombre: 'Solicitudes de aprobación', ruta: '/solicitudes-de-aprobacion', icono: 'autorizar', requiere: ['supervisor_responder'], soloSupervisor: true },
  { id: 'vehiculos-en-proceso', grupo: 'procesos', nombre: 'Vehículos en proceso', ruta: '/vehiculos-en-proceso', icono: 'taller', requiere: ['bandeja'] },
  { id: 'historial-de-vehiculos', grupo: 'procesos', nombre: 'Historial de vehículos', ruta: '/historial-de-vehiculos', icono: 'historial', requiere: ['historial_vehiculo', 'supervisor_historial'] },
  { id: 'vehiculos', grupo: 'vehiculos', nombre: 'Vehículos', ruta: '/vehiculos', icono: 'vehiculo', requiere: ['vehiculos_consultar'] },
  { id: 'oferta-economica', grupo: 'vehiculos', nombre: 'Oferta económica', ruta: '/oferta-economica', icono: 'oferta', requiere: ['oferta_consultar'] },
  { id: 'solicitudes-de-compra', grupo: 'compras', nombre: 'Cotizaciones', ruta: '/solicitudes-de-compra', icono: 'solicitud', requiere: ['compras_cotizar'] },
  { id: 'ordenes-de-compra', grupo: 'compras', nombre: 'Órdenes de compra', ruta: '/ordenes-de-compra', icono: 'compra', requiere: ['oc_gestionar'] },
  { id: 'autorizaciones', grupo: 'compras', nombre: 'Autorizaciones', ruta: '/autorizaciones', icono: 'autorizar', requiere: ['oc_aprobar'] },
  { id: 'proveedores', grupo: 'compras', nombre: 'Proveedores', ruta: '/proveedores', icono: 'proveedor', requiere: ['proveedores_consultar'] },
  { id: 'cortes-y-prefactura', grupo: 'facturacion', nombre: 'Cortes y prefactura', ruta: '/cortes-y-prefactura', icono: 'corte', requiere: ['cortes_consultar', 'cortes_gestionar'] },
  { id: 'facturas', grupo: 'facturacion', nombre: 'Facturas', ruta: '/facturas', icono: 'factura', requiere: ['facturas_registrar'] },
  { id: 'liquidacion-de-mecanicos', grupo: 'facturacion', nombre: 'Liquidación de mecánicos', ruta: '/liquidacion-de-mecanicos', icono: 'liquidacion', requiere: ['liquidacion_gestionar'] },
  { id: 'semaforo-de-saldos', grupo: 'finanzas', nombre: 'Control de saldos', ruta: '/semaforo-de-saldos', icono: 'saldos', requiere: ['saldos_semaforo'] },
  { id: 'catalogo-contable', grupo: 'finanzas', nombre: 'Catálogo contable', ruta: '/catalogo-contable', icono: 'libro', requiere: ['contable_globales', 'contable_conceptos'] },
  { id: 'parametros-por-contrato', grupo: 'finanzas', nombre: 'Parámetros por contrato', ruta: '/parametros-por-contrato', icono: 'contrato', requiere: ['contable_costos', 'contable_subpresupuesto', 'contable_estampillas'] },
  { id: 'entidades', grupo: 'configuracion', nombre: 'Entidades', ruta: '/entidades', icono: 'entidad', requiere: ['entidades_consultar'] },
  { id: 'dependencias', grupo: 'configuracion', nombre: 'Dependencias', ruta: '/dependencias', icono: 'dependencia', requiere: ['dependencias_consultar'] },
  { id: 'contratos', grupo: 'configuracion', nombre: 'Contratos', ruta: '/contratos', icono: 'contrato', requiere: ['contratos_consultar'] },
  { id: 'mecanicos', grupo: 'configuracion', nombre: 'Mecánicos', ruta: '/mecanicos', icono: 'mecanico', requiere: ['mecanicos_consultar'] },
  { id: 'sucursales', grupo: 'configuracion', nombre: 'Sucursales', ruta: '/sucursales', icono: 'sucursal', requiere: ['sucursales_consultar'] },
  { id: 'usuarios', grupo: 'acceso', nombre: 'Usuarios', ruta: '/usuarios', icono: 'usuarios', requiere: ['usuarios_listar'] },
]
