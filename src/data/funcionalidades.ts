// Catálogo de funcionalidades del prototipo (ACC-02): una por historia y, si reúne varias
// acciones, una marca por acción. Solo los módulos incluidos en el prototipo (DIS-04).
// Los nombres se muestran con el vocabulario de la interfaz (reglas 10 y 11).

export type IdGrupo = 'procesos' | 'vehiculos' | 'compras' | 'facturacion' | 'finanzas' | 'configuracion' | 'acceso'

export interface Accion {
  id: string
  nombre: string
}

export interface Funcionalidad {
  id: string
  nombre: string
  grupo: IdGrupo
  archivo: string
  acciones?: Accion[]
}

export const GRUPOS: { id: IdGrupo; nombre: string }[] = [
  { id: 'procesos', nombre: 'Procesos de vehículos' },
  { id: 'vehiculos', nombre: 'Vehículos y oferta' },
  { id: 'compras', nombre: 'Compras' },
  { id: 'facturacion', nombre: 'Facturación' },
  { id: 'finanzas', nombre: 'Finanzas' },
  { id: 'configuracion', nombre: 'Configuración' },
  { id: 'acceso', nombre: 'Control de acceso' },
]

const crearModificar: Accion[] = [
  { id: 'crear', nombre: 'Crear' },
  { id: 'modificar', nombre: 'Modificar e inactivar' },
]

export const FUNCIONALIDADES: Funcionalidad[] = [
  // Procesos de vehículos
  { id: 'bandeja', nombre: 'Consultar la bandeja de procesos de vehículos', grupo: 'procesos', archivo: 'Bandeja y expediente del proceso del vehículo' },
  { id: 'expediente', nombre: 'Consultar el expediente del proceso del vehículo', grupo: 'procesos', archivo: 'Bandeja y expediente del proceso del vehículo' },
  { id: 'historial_vehiculo', nombre: 'Consultar el historial del vehículo', grupo: 'procesos', archivo: 'Bandeja y expediente del proceso del vehículo' },
  { id: 'ingreso_crear', nombre: 'Registrar el ingreso del vehículo', grupo: 'procesos', archivo: 'Ingreso del vehículo' },
  { id: 'ingreso_formatos', nombre: 'Diligenciar formularios de ingreso y salida por entidad', grupo: 'procesos', archivo: 'Ingreso del vehículo', acciones: [{ id: 'configurar', nombre: 'Configurar formatos por entidad' }, { id: 'diligenciar', nombre: 'Diligenciar ingreso y salida' }] },
  { id: 'ingreso_inventario', nombre: 'Registrar el inventario en los formularios de ingreso', grupo: 'procesos', archivo: 'Ingreso del vehículo' },
  { id: 'ingreso_firmas', nombre: 'Gestionar las firmas de los formularios de ingreso y entrega', grupo: 'procesos', archivo: 'Ingreso del vehículo' },
  { id: 'ingreso_fotos', nombre: 'Registrar las fotos del estado de ingreso del vehículo', grupo: 'procesos', archivo: 'Ingreso del vehículo' },
  { id: 'ingresos_consultar', nombre: 'Consultar ingresos', grupo: 'procesos', archivo: 'Consultar ingresos' },
  { id: 'autorizar_diagnostico', nombre: 'Autorizar diagnóstico', grupo: 'procesos', archivo: 'Consultar ingresos' },
  { id: 'ingreso_jefe_consultar', nombre: 'Consultar el ingreso del vehículo (jefe de taller)', grupo: 'procesos', archivo: 'Consultar el ingreso del vehículo' },
  { id: 'estados_historial', nombre: 'Estados del proceso del vehículo y su historial', grupo: 'procesos', archivo: 'Estados del proceso del vehículo' },
  { id: 'estados_enviar', nombre: 'Copiar el enlace de respuesta de la entidad', grupo: 'procesos', archivo: 'Orden de trabajo' },
  { id: 'estados_actividades', nombre: 'Pasar las actividades al taller', grupo: 'procesos', archivo: 'Estados del proceso del vehículo' },
  { id: 'estados_reparacion', nombre: 'Pasar el vehículo a reparación', grupo: 'procesos', archivo: 'Estados del proceso del vehículo' },
  { id: 'estados_reparado', nombre: 'Pasar el vehículo a reparado', grupo: 'procesos', archivo: 'Estados del proceso del vehículo' },
  { id: 'estados_calidad', nombre: 'Aprobar el inicio del control de calidad', grupo: 'procesos', archivo: 'Estados del proceso del vehículo' },
  { id: 'estados_listo', nombre: 'Marcar el vehículo listo para entrega', grupo: 'procesos', archivo: 'Estados del proceso del vehículo' },
  { id: 'estados_anular', nombre: 'Anular el ingreso registrado por error', grupo: 'procesos', archivo: 'Estados del proceso del vehículo' },
  { id: 'ot_crear', nombre: 'Crear la orden de trabajo', grupo: 'procesos', archivo: 'Orden de trabajo' },
  { id: 'ot_actualizar', nombre: 'Actualizar la orden de trabajo', grupo: 'procesos', archivo: 'Orden de trabajo' },
  { id: 'ot_consultar', nombre: 'Consultar órdenes de trabajo', grupo: 'procesos', archivo: 'Orden de trabajo' },
  { id: 'ot_aprobaciones', nombre: 'Consultar el historial de aprobaciones', grupo: 'procesos', archivo: 'Orden de trabajo' },
  { id: 'ot_no_contemplados', nombre: 'Registrar trabajos y repuestos no contemplados en la oferta', grupo: 'procesos', archivo: 'Orden de trabajo' },
  { id: 'ot_mecanicos', nombre: 'Asignar mecánicos a los trabajos y repuestos', grupo: 'procesos', archivo: 'Orden de trabajo' },
  { id: 'ot_cotizacion', nombre: 'Generar la cotización para autorización', grupo: 'procesos', archivo: 'Orden de trabajo' },
  { id: 'diagnosticos_consultar', nombre: 'Consultar diagnósticos', grupo: 'procesos', archivo: 'Diagnóstico' },
  { id: 'diagnostico_crear', nombre: 'Registrar el diagnóstico', grupo: 'procesos', archivo: 'Diagnóstico' },
  { id: 'diagnostico_vehiculo', nombre: 'Consultar la información del vehículo en el diagnóstico', grupo: 'procesos', archivo: 'Diagnóstico' },
  { id: 'ot_autorizadas', nombre: 'Consultar órdenes de trabajo autorizadas', grupo: 'procesos', archivo: 'Órdenes de trabajo autorizadas' },
  { id: 'cuadro_consultar', nombre: 'Consultar el cuadro de actividades autorizadas', grupo: 'procesos', archivo: 'Órdenes de trabajo autorizadas' },
  { id: 'calidad_crear', nombre: 'Registrar el control de calidad', grupo: 'procesos', archivo: 'Control de calidad' },
  { id: 'calidad_notificar', nombre: 'Avisar a la coordinación que terminó el control de calidad', grupo: 'procesos', archivo: 'Control de calidad' },
  { id: 'supervisor_consultar', nombre: 'Consultar los vehículos de mis contratos', grupo: 'procesos', archivo: 'Supervisor de la entidad' },
  { id: 'supervisor_trabajos', nombre: 'Consultar los trabajos realizados por orden de trabajo', grupo: 'procesos', archivo: 'Supervisor de la entidad' },
  { id: 'supervisor_historial', nombre: 'Consultar el historial del vehículo (supervisor)', grupo: 'procesos', archivo: 'Supervisor de la entidad' },
  { id: 'supervisor_responder', nombre: 'Responder la orden de trabajo', grupo: 'procesos', archivo: 'Supervisor de la entidad' },

  // Vehículos y oferta
  { id: 'vehiculos_consultar', nombre: 'Consultar y filtrar vehículos', grupo: 'vehiculos', archivo: 'Vehículos' },
  { id: 'vehiculo_crear', nombre: 'Crear vehículo', grupo: 'vehiculos', archivo: 'Vehículos' },
  { id: 'vehiculos_cargue', nombre: 'Cargue masivo de vehículos de un contrato', grupo: 'vehiculos', archivo: 'Vehículos' },
  { id: 'vehiculo_vincular', nombre: 'Vincular un vehículo a otro contrato', grupo: 'vehiculos', archivo: 'Vehículos' },
  { id: 'vehiculo_modificar', nombre: 'Modificar, inactivar o eliminar un vehículo', grupo: 'vehiculos', archivo: 'Vehículos', acciones: [{ id: 'modificar', nombre: 'Modificar' }, { id: 'inactivar', nombre: 'Inactivar' }, { id: 'eliminar', nombre: 'Eliminar' }] },
  { id: 'vehiculo_vinculacion', nombre: 'Modificar o desvincular la vinculación con un contrato', grupo: 'vehiculos', archivo: 'Vehículos', acciones: [{ id: 'modificar', nombre: 'Modificar la vinculación' }, { id: 'desvincular', nombre: 'Desvincular' }] },
  { id: 'vehiculo_kilometraje', nombre: 'Consultar y corregir el kilometraje del vehículo', grupo: 'vehiculos', archivo: 'Vehículos', acciones: [{ id: 'consultar', nombre: 'Consultar' }, { id: 'corregir', nombre: 'Corregir' }, { id: 'revisar', nombre: 'Revisar alertas' }] },
  { id: 'oferta_consultar', nombre: 'Buscar trabajos, repuestos y precios por contrato', grupo: 'vehiculos', archivo: 'Oferta económica' },
  { id: 'oferta_filtrar', nombre: 'Filtrar la oferta económica', grupo: 'vehiculos', archivo: 'Oferta económica' },
  { id: 'oferta_cargue', nombre: 'Cargue masivo de la oferta económica del contrato', grupo: 'vehiculos', archivo: 'Oferta económica' },
  { id: 'oferta_categorias', nombre: 'Gestionar las categorías de vehículo del contrato', grupo: 'vehiculos', archivo: 'Oferta económica', acciones: [{ id: 'crear', nombre: 'Crear' }, { id: 'modificar', nombre: 'Modificar' }, { id: 'inactivar', nombre: 'Inactivar' }] },
  { id: 'oferta_item_original', nombre: 'Registrar ítems de la oferta original', grupo: 'vehiculos', archivo: 'Oferta económica' },
  { id: 'oferta_item_nuevo', nombre: 'Incorporar ítems nuevos a la oferta', grupo: 'vehiculos', archivo: 'Oferta económica' },
  { id: 'oferta_item_modificar', nombre: 'Modificar ítem de la oferta', grupo: 'vehiculos', archivo: 'Oferta económica' },
  { id: 'oferta_item_inactivar', nombre: 'Inactivar o eliminar ítem de la oferta', grupo: 'vehiculos', archivo: 'Oferta económica', acciones: [{ id: 'inactivar', nombre: 'Inactivar' }, { id: 'eliminar', nombre: 'Eliminar' }] },
  { id: 'oferta_ajuste_especial', nombre: 'Registrar ajuste especial de precios', grupo: 'vehiculos', archivo: 'Oferta económica' },

  // Compras
  { id: 'compras_solicitud', nombre: 'Solicitar la compra de trabajos y repuestos de INTERNO', grupo: 'compras', archivo: 'Solicitud de compra' },
  { id: 'compras_cotizar', nombre: 'Cotizar solicitudes de compra', grupo: 'compras', archivo: 'Crear cotizaciones' },
  { id: 'oc_gestionar', nombre: 'Generar y enviar órdenes de compra', grupo: 'compras', archivo: 'Órdenes de compra' },
  { id: 'oc_aprobar', nombre: 'Aprobar órdenes de compra y registrar el soporte del pago', grupo: 'compras', archivo: 'Aprobar órdenes de compra y pagos' },
  { id: 'proveedores_consultar', nombre: 'Consultar proveedores', grupo: 'compras', archivo: 'Proveedores' },
  { id: 'proveedor_crear', nombre: 'Crear y modificar proveedores', grupo: 'compras', archivo: 'Proveedores', acciones: [{ id: 'crear', nombre: 'Crear' }, { id: 'modificar', nombre: 'Modificar e inactivar' }] },

  // Facturación
  { id: 'cortes_consultar', nombre: 'Consultar cortes de prefactura', grupo: 'facturacion', archivo: 'Consultar cortes de prefactura' },
  {
    id: 'cortes_gestionar',
    nombre: 'Crear cortes, descargar la prefactura y confirmarla',
    grupo: 'facturacion',
    archivo: 'Gestión de cortes y prefactura',
    acciones: [
      { id: 'crear', nombre: 'Crear cortes' },
      { id: 'descargar', nombre: 'Descargar la prefactura' },
      { id: 'prefacturar', nombre: 'Confirmar la prefactura' },
    ],
  },
  {
    id: 'facturas_registrar',
    nombre: 'Registrar las facturas de cada contrato y sus pagos',
    grupo: 'facturacion',
    archivo: 'Registro de facturas y pagos',
    acciones: [
      { id: 'factura', nombre: 'Registrar facturas' },
      { id: 'pago', nombre: 'Registrar pagos' },
      { id: 'corregir', nombre: 'Corregir facturas y pagos' },
    ],
  },
  { id: 'liquidacion_porcentajes', nombre: 'Definir el porcentaje de pago de cada mecánico por contrato', grupo: 'facturacion', archivo: 'Liquidación de pago a mecánicos' },
  {
    id: 'liquidacion_gestionar',
    nombre: 'Liquidar a los mecánicos, registrar descuentos, ajustes a favor y el soporte del pago',
    grupo: 'facturacion',
    archivo: 'Liquidación de pago a mecánicos',
    acciones: [
      { id: 'calcular', nombre: 'Crear y recalcular liquidaciones' },
      { id: 'descuentos', nombre: 'Registrar descuentos y ajustes a favor' },
      { id: 'pago', nombre: 'Registrar el soporte del pago' },
    ],
  },
  { id: 'suministros_registrar', nombre: 'Registrar elementos y repuestos entregados a los mecánicos', grupo: 'facturacion', archivo: 'Liquidación de pago a mecánicos' },

  // Finanzas
  { id: 'monitoreo', nombre: 'Monitoreo y trazabilidad operativa', grupo: 'finanzas', archivo: 'Monitoreo' },
  { id: 'saldos_semaforo', nombre: 'Consultar el semáforo de saldo del contrato', grupo: 'finanzas', archivo: 'Control de saldos' },
  { id: 'contable_globales', nombre: 'Definir los parámetros financieros globales', grupo: 'finanzas', archivo: 'Parámetros contables', acciones: [{ id: 'crear', nombre: 'Crear' }, { id: 'modificar', nombre: 'Modificar' }] },
  { id: 'contable_conceptos', nombre: 'Definir el catálogo de conceptos de costos, deducciones y erogaciones', grupo: 'finanzas', archivo: 'Parámetros contables', acciones: [{ id: 'crear', nombre: 'Crear' }, { id: 'modificar', nombre: 'Modificar' }] },
  { id: 'contable_costos', nombre: 'Asignar costos transversales a los contratos', grupo: 'finanzas', archivo: 'Parámetros contables' },
  { id: 'contable_subpresupuesto', nombre: 'Asignar el subpresupuesto de cada contrato por dependencia', grupo: 'finanzas', archivo: 'Parámetros contables' },
  { id: 'contable_estampillas', nombre: 'Asignar estampillas a los contratos', grupo: 'finanzas', archivo: 'Parámetros contables' },

  // Configuración
  { id: 'entidades_consultar', nombre: 'Consultar entidades', grupo: 'configuracion', archivo: 'Entidades' },
  { id: 'entidades_buscar', nombre: 'Búsqueda avanzada de entidades', grupo: 'configuracion', archivo: 'Entidades' },
  { id: 'entidad_crear', nombre: 'Creación de la entidad', grupo: 'configuracion', archivo: 'Entidades', acciones: crearModificar },
  { id: 'entidad_dependencia_matriz', nombre: 'Creación de la dependencia matriz', grupo: 'configuracion', archivo: 'Entidades' },
  { id: 'entidad_datos', nombre: 'Configurar los datos de la entidad', grupo: 'configuracion', archivo: 'Entidades' },
  { id: 'dependencias_consultar', nombre: 'Consultar dependencias', grupo: 'configuracion', archivo: 'Dependencias' },
  { id: 'dependencias_buscar', nombre: 'Búsqueda avanzada de dependencias', grupo: 'configuracion', archivo: 'Dependencias' },
  { id: 'dependencia_crear', nombre: 'Creación de dependencias por entidad', grupo: 'configuracion', archivo: 'Dependencias', acciones: [{ id: 'crear', nombre: 'Crear' }, { id: 'modificar', nombre: 'Modificar' }] },
  { id: 'contratos_consultar', nombre: 'Consultar contratos', grupo: 'configuracion', archivo: 'Contratos' },
  { id: 'contratos_buscar', nombre: 'Búsqueda avanzada de contratos', grupo: 'configuracion', archivo: 'Contratos' },
  { id: 'contrato_crear', nombre: 'Creación de contratos', grupo: 'configuracion', archivo: 'Contratos', acciones: crearModificar },
  { id: 'mecanicos_consultar', nombre: 'Consultar mecánicos', grupo: 'configuracion', archivo: 'Mecánicos' },
  { id: 'mecanicos_buscar', nombre: 'Búsqueda avanzada de mecánicos', grupo: 'configuracion', archivo: 'Mecánicos' },
  { id: 'mecanico_crear', nombre: 'Creación de mecánicos', grupo: 'configuracion', archivo: 'Mecánicos', acciones: crearModificar },
  { id: 'sucursales_consultar', nombre: 'Consultar sucursales y satélites', grupo: 'configuracion', archivo: 'Sucursales' },
  { id: 'sucursales_buscar', nombre: 'Consulta detallada de sucursales por jerarquía', grupo: 'configuracion', archivo: 'Sucursales' },
  { id: 'sucursal_crear', nombre: 'Creación de sucursales y satélites', grupo: 'configuracion', archivo: 'Sucursales', acciones: crearModificar },

  // Control de acceso
  { id: 'usuarios_listar', nombre: 'Búsqueda y listado de usuarios', grupo: 'acceso', archivo: 'Usuarios' },
  { id: 'usuario_crear', nombre: 'Creación de usuario', grupo: 'acceso', archivo: 'Usuarios' },
  { id: 'usuario_credenciales', nombre: 'Generación de credenciales y restablecimiento de contraseña', grupo: 'acceso', archivo: 'Usuarios' },
  { id: 'usuario_modificar', nombre: 'Modificar usuario', grupo: 'acceso', archivo: 'Usuarios' },
  { id: 'usuario_inactivar', nombre: 'Inactivar usuario', grupo: 'acceso', archivo: 'Usuarios' },
  { id: 'permisos_asignar', nombre: 'Asignar permisos a usuario', grupo: 'acceso', archivo: 'Permisos' },
  { id: 'permisos_copiar', nombre: 'Copiar permisos de otro usuario', grupo: 'acceso', archivo: 'Permisos' },
  { id: 'alcance_sede', nombre: 'Configurar el alcance por sede', grupo: 'acceso', archivo: 'Permisos' },
]

// Funcionalidades que definen una vista de la bandeja (NAV-02 punto 5; vistas por funcionalidad).
export const FUNCIONALIDADES_DE_BANDEJA = [
  'ingresos_consultar',
  'ot_consultar',
  'ingreso_jefe_consultar',
  'ot_autorizadas',
  'supervisor_consultar',
  'monitoreo',
  'diagnostico_crear',
  'ingreso_firmas',
]
