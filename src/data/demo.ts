import { INVENTARIO, crearOferta } from './demo-oferta'
import { construirCompras } from './demo-compras'
import { construirContabilidad } from './demo-contabilidad'
import { construirFacturacion } from './demo-facturacion'
import { FUNCIONALIDADES } from './funcionalidades'
import type {
  Archivo,
  ControlCalidad,
  Datos,
  Dependencia,
  Diagnostico,
  Entidad,
  EventoHistorial,
  IdEstado,
  ItemOferta,
  LineaOrden,
  Mecanico,
  Notificacion,
  PermisoUsuario,
  Proceso,
  RegistroKilometraje,
  RespuestaEntidad,
  Sede,
  SituacionCompra,
  EnvioEntidad,
  AprobacionActividades,
  Usuario,
  Vehiculo,
  Vinculacion,
  Contrato,
} from './types'

// Datos de demostración (DIS-03). Entidades, contratos, dependencias, vehículos e ítems basados en los
// libros de control de saldo; las personas son inventadas. Las fechas se calculan desde el momento de crearlos.

export const CONTRASENA_DEMO = 'Taller2026'

// Supervisor con usuario de cada entidad: es quien responde por el enlace.
const SUPERVISOR_DE: Record<string, string> = { policia: 'marta', syj: 'jorge', sena: 'diana', emcali: 'ricardo', cvc: 'paola' }

export const RECORRIDO: IdEstado[] = [
  'ingresado',
  'habilitado',
  'diagnosticado',
  'pendiente_respuesta',
  'autorizado',
  'en_reparacion',
  'reparado',
  'en_control_calidad',
  'listo_entrega',
  'entregado',
]

function firma(trazo: string): string {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="240" height="80" viewBox="0 0 240 80"><path d="${trazo}" fill="none" stroke="#001a33" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"/></svg>`
  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`
}

const FIRMAS = {
  laura: firma('M12 52 C 30 12, 48 70, 70 38 S 104 18, 120 48 C 132 66, 150 30, 170 36 S 214 58, 228 30'),
  conductor1: firma('M14 40 C 34 70, 52 10, 78 44 S 120 70, 140 30 L 160 52 C 176 26, 200 64, 226 40'),
  conductor2: firma('M16 58 C 40 20, 60 20, 72 50 C 84 74, 108 18, 132 42 S 186 40, 224 24'),
}

const PERMISOS_SUPERVISOR = ['bandeja', 'expediente', 'supervisor_consultar', 'supervisor_trabajos', 'supervisor_historial', 'supervisor_responder']

function permitir(...ids: string[]): Record<string, PermisoUsuario> {
  const permisos: Record<string, PermisoUsuario> = {}
  for (const id of ids) {
    const funcionalidad = FUNCIONALIDADES.find((f) => f.id === id)
    if (!funcionalidad) throw new Error(`Funcionalidad desconocida: ${id}`)
    permisos[id] = { acciones: funcionalidad.acciones?.map((accion) => accion.id) ?? [], recibeNotificaciones: true }
  }
  return permisos
}

interface EspecificacionLinea {
  codigo: string
  tipo: 'mano_obra' | 'repuesto'
  cantidad?: number
  mecanicoId: string
  respuesta?: 'pendiente' | 'aprobado' | 'rechazado'
  compra?: SituacionCompra
  despuesDeAutorizar?: boolean
  noContemplado?: { descripcion: string; valor: number; justificacion: string }
}

interface EspecificacionProceso {
  consecutivo: number
  vehiculoId: string
  entidadId: string
  sedeId: string
  estado: IdEstado
  ingresoHace: number
  estadoHace: number
  kilometraje: number
  falla: string
  observaciones?: string
  sinOrdenServicio?: boolean
  alertaKilometraje?: boolean
  diagnostico?: { mecanicoId: string; registrado: boolean }
  ot?: { numero: number; dependenciaId: string; tipo?: 'preventivo' | 'correctivo'; situacion: 'pendiente_corte' | 'en_corte' | 'prefacturada'; corte?: number; lineas: EspecificacionLinea[] }
  terminados?: string[]
  controlCompleto?: boolean
}

export function crearDatosDeDemostracion(ahora: Date = new Date()): Datos {
  const hace = (horas: number) => new Date(ahora.getTime() - horas * 3_600_000).toISOString()

  const sedes: Sede[] = [
    { id: 'cali-norte', nombre: 'Cali Norte', tipo: 'principal', ciudad: 'Cali', activa: true, direccion: 'Calle 9 No. 63A-05', responsable: 'Valentina Ríos' },
    { id: 'cali-sur', nombre: 'Cali Sur', tipo: 'principal', ciudad: 'Cali', activa: true, direccion: 'Carrera 100 No. 16-20', responsable: 'Mónica Arango' },
    { id: 'yumbo', nombre: 'Satélite Yumbo', tipo: 'satelite', principalId: 'cali-norte', ciudad: 'Yumbo', activa: true, direccion: 'Calle 15 No. 4-32, Yumbo', responsable: 'Pedro Castaño', tipoSatelite: 'Serviteca propia' },
  ]

  const entidades: Entidad[] = [
    {
      id: 'policia', nombre: 'Policía Metropolitana de Cali', nombreCorto: 'Policía', nit: '900.112.334-1', activa: true, incluyeInventario: true, sector: 'Defensa y seguridad', secop: 'CO1.BDOS.4471205',
      nombres: { numeroOrdenServicio: 'Orden SIGEA', fechaOrdenServicio: 'Fecha SIGEA' }, mostrarMecanicosEnCotizacion: false,
      datosPropios: [{ id: 'nro-ot-policia', nombre: 'Nro. orden de trabajo de la entidad', tipo: 'texto', obligatorio: false, empiezaPor: 'PE-', ayuda: 'Por ejemplo, PE-MECAL-2026-1164', enCotizacion: true, activo: true }],
    },
    { id: 'syj', nombre: 'Secretaría de Seguridad y Justicia de Cali', nombreCorto: 'Seguridad y Justicia', nit: '890.399.011-3', activa: true, incluyeInventario: true, sector: 'Gobierno', secop: 'CO1.BDOS.4502318', nombres: { numeroOrdenServicio: 'Orden SIGEA', fechaOrdenServicio: 'Fecha SIGEA' }, datosPropios: [], mostrarMecanicosEnCotizacion: false },
    {
      id: 'emcali', nombre: 'EMCALI', nombreCorto: 'EMCALI', nit: '890.399.003-4', activa: true, incluyeInventario: false, sector: 'Servicios públicos', separarEnCotizacion: true,
      nombres: { numeroOrdenServicio: 'Orden No.', dependencia: 'Gerencia' }, mostrarMecanicosEnCotizacion: true,
      datosPropios: [
        { id: 'aviso', nombre: 'Aviso No.', tipo: 'numero', obligatorio: true, enCotizacion: true, activo: true },
        { id: 'solped', nombre: 'Solped', tipo: 'numero', obligatorio: false, enCotizacion: false, activo: true },
      ],
    },
    { id: 'cvc', nombre: 'Corporación Autónoma Regional del Valle del Cauca', nombreCorto: 'CVC', nit: '890.399.002-7', activa: true, incluyeInventario: false, sector: 'Medio ambiente', nombres: {}, datosPropios: [], mostrarMecanicosEnCotizacion: false },
    { id: 'sena', nombre: 'SENA Regional Valle', nombreCorto: 'SENA', nit: '899.999.034-1', activa: true, incluyeInventario: false, sector: 'Educación y formación', nombres: {}, datosPropios: [], mostrarMecanicosEnCotizacion: false },
  ]

  const dependencias: Dependencia[] = [
    { id: 'mecal', entidadId: 'policia', nombre: 'MECAL' },
    { id: 'polfa', entidadId: 'policia', nombre: 'POLFA' },
    { id: 'gudmo', entidadId: 'policia', nombre: 'GUDMO' },
    { id: 'justicia-paz', entidadId: 'policia', nombre: 'Justicia y Paz' },
    { id: 'syj-secretaria', entidadId: 'syj', nombre: 'Secretaría de Seguridad y Justicia' },
    { id: 'bapom', entidadId: 'syj', nombre: 'BAPOM' },
    { id: 'emavi', entidadId: 'syj', nombre: 'EMAVI' },
    { id: 'emcali-energia', entidadId: 'emcali', nombre: 'Gerencia de Energía' },
    { id: 'emcali-acueducto', entidadId: 'emcali', nombre: 'Gerencia de Acueducto y Alcantarillado' },
    { id: 'cvc-administrativa', entidadId: 'cvc', nombre: 'Dirección Administrativa' },
    { id: 'sena-ceai', entidadId: 'sena', nombre: 'Centro CEAI' },
  ]

  const contratos: Contrato[] = [
    { id: 'c-policia', numero: '11-9-10016-2026 LOTE 1', entidadId: 'policia', sedeId: 'cali-norte', objeto: 'Mantenimiento preventivo y correctivo del parque automotor', permiteNoContemplados: true, permiteAjustarValor: false, activo: true, porcentajeAlerta: 80, margenEsperado: 30, numeroProceso: 'MC-PONAL-2026-018', tipoContratacion: 'Licitación pública', supervisor: 'Marta Ruiz', razonSocialContratista: 'Revolución Motors S.A.S.' },
    { id: 'c-syj', numero: '4161.010.26.1.854.2026', entidadId: 'syj', sedeId: 'cali-norte', objeto: 'Mantenimiento del parque automotor de la Secretaría', permiteNoContemplados: true, permiteAjustarValor: true, activo: true, porcentajeAlerta: 80, margenEsperado: 40, numeroProceso: '4161.010.32.1.0098-2026', tipoContratacion: 'Selección abreviada', supervisor: 'Jorge Paredes', razonSocialContratista: 'Revolución Motors S.A.S.' },
    { id: 'c-sena', numero: 'CO1.PCCNTR.4512-2026', entidadId: 'sena', sedeId: 'cali-norte', objeto: 'Mantenimiento de vehículos del SENA Regional Valle', permiteNoContemplados: false, permiteAjustarValor: false, activo: true, porcentajeAlerta: 85, supervisor: 'Diana Ocampo' },
    { id: 'c-emcali', numero: '500-GA-CS-0112-2026', entidadId: 'emcali', sedeId: 'cali-sur', objeto: 'Mantenimiento de vehículos livianos y pesados', permiteNoContemplados: true, permiteAjustarValor: false, activo: true, porcentajeAlerta: 80, supervisor: 'Ricardo Salazar' },
    { id: 'c-cvc', numero: 'CVC-0187-2026', entidadId: 'cvc', sedeId: 'cali-sur', objeto: 'Mantenimiento de la flota de la corporación', permiteNoContemplados: false, permiteAjustarValor: false, activo: true, porcentajeAlerta: 80, supervisor: 'Paola Mina' },
  ]

  const mecanicos: Mecanico[] = [
    { id: 'interno', nombre: 'INTERNO', nit: '901.456.789-0', interno: true, activo: true, descripcion: 'Personal técnico propio del taller', objeto: 'Diagnósticos y reparaciones con técnicos propios' },
    { id: 'daza', nombre: 'DAZA', nit: '16.789.432', interno: false, activo: true, descripcion: 'Mecánica general y frenos', objeto: 'Diagnóstico y reparación de vehículos livianos y camionetas' },
    { id: 'full-torque', nombre: 'FULL TORQUE', nit: '901.223.115-6', interno: false, activo: true, descripcion: 'Motor y transmisión', objeto: 'Reparación de motores y cajas' },
    { id: 'electroautos', nombre: 'ELECTROAUTOS DEL VALLE', nit: '900.874.552-2', interno: false, activo: true, descripcion: 'Sistema eléctrico y electrónico', objeto: 'Diagnóstico y reparación eléctrica' },
  ]

  const usuarios: Usuario[] = [
    {
      id: 'valentina', nombres: 'Valentina', apellidos: 'Ríos', correo: 'valentina.rios@revolucion-motors.com', documento: '1.144.052.318', cargo: 'Coordinación administrativa',
      tipo: 'taller', sedes: ['cali-norte', 'yumbo'], alcanceGlobal: false, contratos: [], activo: true, contrasena: CONTRASENA_DEMO,
      permisos: permitir(
        'bandeja', 'expediente', 'historial_vehiculo', 'ingresos_consultar', 'autorizar_diagnostico', 'estados_historial', 'estados_enviar',
        'estados_actividades', 'estados_calidad', 'estados_listo', 'estados_anular', 'ot_crear', 'ot_actualizar', 'ot_consultar',
        'ot_aprobaciones', 'ot_no_contemplados', 'ot_mecanicos', 'ot_cotizacion', 'diagnosticos_consultar', 'diagnostico_crear', 'diagnostico_vehiculo',
        'cuadro_consultar', 'vehiculos_consultar', 'vehiculo_crear', 'vehiculos_cargue', 'vehiculo_vincular', 'vehiculo_modificar',
        'vehiculo_vinculacion', 'vehiculo_kilometraje', 'oferta_consultar', 'oferta_filtrar', 'oferta_cargue', 'oferta_categorias',
        'oferta_item_original', 'oferta_item_nuevo', 'oferta_item_modificar', 'oferta_item_inactivar', 'saldos_semaforo', 'compras_solicitud',
      ),
    },
    {
      id: 'rosa', nombres: 'Rosa', apellidos: 'Velasco', correo: 'rosa.velasco@revolucion-motors.com', documento: '29.876.540', cargo: 'Almacenista',
      tipo: 'taller', sedes: [], alcanceGlobal: true, contratos: [], activo: true, contrasena: CONTRASENA_DEMO,
      permisos: permitir('compras_cotizar', 'oc_gestionar', 'proveedores_consultar', 'proveedor_crear', 'suministros_registrar'),
    },
    {
      id: 'hernan', nombres: 'Hernán', apellidos: 'Quintero', correo: 'hernan.quintero@revolucion-motors.com', documento: '16.612.388', cargo: 'Jefe de compras',
      tipo: 'taller', sedes: [], alcanceGlobal: true, contratos: [], activo: true, contrasena: CONTRASENA_DEMO,
      permisos: permitir('oc_aprobar'),
    },
    {
      id: 'esteban', nombres: 'Esteban', apellidos: 'Cárdenas', correo: 'esteban.cardenas@revolucion-motors.com', documento: '1.144.331.062', cargo: 'Facturador',
      tipo: 'taller', sedes: [], alcanceGlobal: true, contratos: [], activo: true, contrasena: CONTRASENA_DEMO,
      permisos: permitir('cortes_consultar', 'cortes_gestionar', 'facturas_registrar', 'liquidacion_porcentajes', 'liquidacion_gestionar'),
    },
    {
      id: 'mauricio', nombres: 'Mauricio', apellidos: 'Ospina', correo: 'mauricio.ospina@revolucion-motors.com', documento: '16.801.447', cargo: 'Contador',
      tipo: 'taller', sedes: [], alcanceGlobal: true, contratos: [], activo: true, contrasena: CONTRASENA_DEMO,
      permisos: permitir('contable_globales', 'contable_conceptos', 'contable_costos', 'contable_subpresupuesto', 'contable_estampillas'),
    },
    {
      id: 'laura', nombres: 'Laura', apellidos: 'Gómez', correo: 'laura.gomez@revolucion-motors.com', documento: '1.130.674.205', cargo: 'Asesora de servicio',
      tipo: 'taller', sedes: ['cali-norte'], alcanceGlobal: false, contratos: [], activo: true, contrasena: CONTRASENA_DEMO, firma: FIRMAS.laura,
      permisos: permitir('bandeja', 'expediente', 'historial_vehiculo', 'ingreso_crear', 'ingreso_formatos', 'ingreso_inventario', 'ingreso_firmas', 'ingreso_fotos'),
    },
    {
      id: 'pedro', nombres: 'Pedro', apellidos: 'Castaño', correo: 'pedro.castano@revolucion-motors.com', documento: '16.932.441', cargo: 'Jefe de taller',
      tipo: 'taller', sedes: ['cali-norte'], alcanceGlobal: false, contratos: [], activo: true, contrasena: CONTRASENA_DEMO,
      permisos: permitir('bandeja', 'expediente', 'historial_vehiculo', 'ingreso_jefe_consultar', 'diagnosticos_consultar', 'ot_autorizadas', 'cuadro_consultar', 'estados_reparacion', 'estados_reparado', 'calidad_crear', 'calidad_notificar'),
    },
    {
      id: 'marta', nombres: 'Marta', apellidos: 'Ruiz', correo: 'marta.ruiz@policia.gov.co', documento: '31.987.220', cargo: 'Supervisora',
      tipo: 'supervisor', sedes: [], alcanceGlobal: false, contratos: ['c-policia'], activo: true, contrasena: CONTRASENA_DEMO,
      permisos: permitir(...PERMISOS_SUPERVISOR),
    },
    {
      id: 'jorge', nombres: 'Jorge', apellidos: 'Paredes', correo: 'jorge.paredes@cali.gov.co', documento: '94.512.763', cargo: 'Supervisor',
      tipo: 'supervisor', sedes: [], alcanceGlobal: false, contratos: ['c-syj'], activo: true, contrasena: CONTRASENA_DEMO,
      permisos: permitir(...PERMISOS_SUPERVISOR),
    },
    {
      id: 'diana', nombres: 'Diana', apellidos: 'Ocampo', correo: 'diana.ocampo@sena.edu.co', documento: '66.874.129', cargo: 'Supervisora',
      tipo: 'supervisor', sedes: [], alcanceGlobal: false, contratos: ['c-sena'], activo: true, contrasena: CONTRASENA_DEMO,
      permisos: permitir(...PERMISOS_SUPERVISOR),
    },
    {
      id: 'ricardo', nombres: 'Ricardo', apellidos: 'Salazar', correo: 'ricardo.salazar@emcali.com.co', documento: '16.683.540', cargo: 'Supervisor',
      tipo: 'supervisor', sedes: [], alcanceGlobal: false, contratos: ['c-emcali'], activo: true, contrasena: CONTRASENA_DEMO,
      permisos: permitir(...PERMISOS_SUPERVISOR),
    },
    {
      id: 'paola', nombres: 'Paola', apellidos: 'Mina', correo: 'paola.mina@cvc.gov.co', documento: '1.144.052.318', cargo: 'Supervisora',
      tipo: 'supervisor', sedes: [], alcanceGlobal: false, contratos: ['c-cvc'], activo: true, contrasena: CONTRASENA_DEMO,
      permisos: permitir(...PERMISOS_SUPERVISOR),
    },
    {
      id: 'andres', nombres: 'Andrés', apellidos: 'Mejía', correo: 'andres.mejia@revolucion-motors.com', documento: '79.845.112', cargo: 'Gerencia operativa',
      tipo: 'taller', sedes: [], alcanceGlobal: true, contratos: [], activo: true, contrasena: CONTRASENA_DEMO,
      permisos: permitir(
        'entidades_consultar', 'entidades_buscar', 'entidad_crear', 'entidad_dependencia_matriz', 'entidad_datos', 'dependencias_consultar',
        'dependencias_buscar', 'dependencia_crear', 'contratos_consultar', 'contratos_buscar', 'contrato_crear', 'mecanicos_consultar',
        'mecanicos_buscar', 'mecanico_crear', 'sucursales_consultar', 'sucursales_buscar', 'sucursal_crear', 'ingreso_formatos',
        'oferta_consultar', 'oferta_filtrar', 'oferta_item_modificar', 'oferta_ajuste_especial',
      ),
    },
    {
      id: 'camilo', nombres: 'Camilo', apellidos: 'Duarte', correo: 'camilo.duarte@revolucion-motors.com', documento: '16.745.093', cargo: 'Gerencia general',
      tipo: 'taller', sedes: [], alcanceGlobal: true, contratos: [], activo: true, contrasena: CONTRASENA_DEMO,
      permisos: permitir('bandeja', 'expediente', 'monitoreo', 'saldos_semaforo', 'sucursales_consultar'),
    },
    {
      id: 'sofia', nombres: 'Sofía', apellidos: 'Herrera', correo: 'sofia.herrera@revolucion-motors.com', documento: '1.107.331.908', cargo: 'Administración de acceso',
      tipo: 'taller', sedes: [], alcanceGlobal: true, contratos: [], activo: true, contrasena: CONTRASENA_DEMO,
      permisos: permitir('usuarios_listar', 'usuario_crear', 'usuario_credenciales', 'usuario_modificar', 'usuario_inactivar', 'permisos_asignar', 'permisos_copiar', 'alcance_sede'),
    },
  ]

  const vehiculos: Vehiculo[] = [
    { id: 'v-kgg655', placa: 'KGG655', sigla: '27-4134', marca: 'CHEVROLET', linea: 'D-MAX', clase: 'Camioneta', modelo: 2022, color: 'Blanco', horometro: false, activo: true },
    { id: 'v-vzr820', placa: 'VZR820', sigla: '27-0440', marca: 'CHEVROLET', linea: 'NPR', clase: 'Grúa cama baja', modelo: 2009, color: 'Blanco', horometro: false, activo: true },
    { id: 'v-sle010', placa: 'SLE010', sigla: '27-0043', marca: 'CHEVROLET', linea: 'NPR', clase: 'Camión estacas', modelo: 2008, color: 'Blanco', horometro: false, activo: true },
    { id: 'v-cqy371', placa: 'CQY371', sigla: '27-0008', marca: 'TOYOTA', linea: 'PRADO', clase: 'Camioneta', modelo: 2009, color: 'Verde', horometro: false, activo: true },
    { id: 'v-ion098', placa: 'ION098', sigla: '27-0446', marca: 'CHEVROLET', linea: 'NPR', clase: 'Buseta', modelo: 2010, color: 'Blanco', horometro: false, activo: true },
    { id: 'v-xyk001', placa: 'XYK001', sigla: '24-1549', marca: 'CHEVROLET', linea: 'KODIAK', clase: 'Camión estacas', modelo: 2007, color: 'Blanco', horometro: false, activo: true },
    { id: 'v-onl296', placa: 'ONL296', marca: 'RENAULT', linea: 'DUSTER', clase: 'Camioneta', modelo: 2023, color: 'Blanco', horometro: false, activo: true },
    { id: 'v-kys390', placa: 'KYS390', marca: 'NISSAN', linea: 'FRONTIER', clase: 'Camioneta', modelo: 2021, color: 'Blanco', horometro: false, activo: true },
    { id: 'v-onk727', placa: 'ONK727', marca: 'TOYOTA', linea: 'HILUX', clase: 'Camioneta', modelo: 2022, color: 'Gris', horometro: false, activo: true },
    { id: 'v-onk387', placa: 'ONK387', marca: 'CHEVROLET', linea: 'D-MAX', clase: 'Camioneta', modelo: 2019, color: 'Blanco', horometro: false, activo: true },
    { id: 'v-ojy080', placa: 'OJY080', marca: 'VOLKSWAGEN', linea: 'AMAROK', clase: 'Camioneta', modelo: 2020, color: 'Plata', horometro: false, activo: true },
    { id: 'v-ojx219', placa: 'OJX219', marca: 'CHEVROLET', linea: 'NPR', clase: 'Camión', modelo: 2019, color: 'Blanco', horometro: false, activo: true },
    { id: 'v-htr455', placa: 'HTR455', marca: 'MITSUBISHI', linea: 'L200', clase: 'Camioneta', modelo: 2020, color: 'Blanco', horometro: false, activo: true },
    { id: 'v-ock552', placa: 'OCK552', marca: 'TOYOTA', linea: 'FORTUNER', clase: 'Camioneta', modelo: 2021, color: 'Negro', horometro: false, activo: true },
    {
      id: 'v-ksr214', placa: 'KSR214', sigla: '27-3310', marca: 'NISSAN', linea: 'PATROL', clase: 'Campero', modelo: 2016, color: 'Blanco', horometro: false, activo: false,
      inactivacion: { motivo: 'Vehículo en trámite de baja', fecha: hace(24 * 40) },
    },
    { id: 'v-oqt518', placa: 'OQT518', marca: 'CATERPILLAR', linea: '416F', clase: 'Retroexcavadora', modelo: 2018, color: 'Amarillo', horometro: true, activo: true },
  ]

  const vinculaciones: Vinculacion[] = [
    { id: 'vi-1', vehiculoId: 'v-kgg655', contratoId: 'c-policia', fecha: hace(24 * 200), categoria: 'Camioneta (B)', dependenciaId: 'mecal', activa: true },
    { id: 'vi-2', vehiculoId: 'v-vzr820', contratoId: 'c-policia', fecha: hace(24 * 200), categoria: 'Pesados', dependenciaId: 'mecal', activa: true },
    { id: 'vi-3', vehiculoId: 'v-sle010', contratoId: 'c-policia', fecha: hace(24 * 200), categoria: 'Pesados', dependenciaId: 'mecal', activa: true },
    { id: 'vi-4', vehiculoId: 'v-cqy371', contratoId: 'c-policia', fecha: hace(24 * 200), categoria: 'Camioneta (B)', dependenciaId: 'polfa', activa: true },
    { id: 'vi-5', vehiculoId: 'v-ion098', contratoId: 'c-policia', fecha: hace(24 * 200), categoria: 'Pesados', dependenciaId: 'polfa', activa: true },
    { id: 'vi-6', vehiculoId: 'v-xyk001', contratoId: 'c-policia', fecha: hace(24 * 200), categoria: 'Pesados', dependenciaId: 'gudmo', activa: true },
    { id: 'vi-7', vehiculoId: 'v-onl296', contratoId: 'c-syj', fecha: hace(24 * 200), categoria: 'Camioneta', dependenciaId: 'syj-secretaria', activa: true },
    { id: 'vi-8', vehiculoId: 'v-kys390', contratoId: 'c-syj', fecha: hace(24 * 200), categoria: 'Camioneta', dependenciaId: 'bapom', activa: true },
    { id: 'vi-9', vehiculoId: 'v-onk727', contratoId: 'c-syj', fecha: hace(24 * 200), categoria: 'Camioneta', dependenciaId: 'emavi', activa: true },
    { id: 'vi-10', vehiculoId: 'v-onk387', contratoId: 'c-sena', fecha: hace(24 * 200), categoria: 'Camioneta', dependenciaId: 'sena-ceai', activa: true },
    { id: 'vi-11', vehiculoId: 'v-ojy080', contratoId: 'c-sena', fecha: hace(24 * 200), categoria: 'Camioneta', dependenciaId: 'sena-ceai', activa: true },
    { id: 'vi-12', vehiculoId: 'v-ojx219', contratoId: 'c-emcali', fecha: hace(24 * 200), categoria: 'Pesados', dependenciaId: 'emcali-acueducto', activa: true },
    { id: 'vi-13', vehiculoId: 'v-htr455', contratoId: 'c-emcali', fecha: hace(24 * 200), categoria: 'Livianos', dependenciaId: 'emcali-energia', activa: true },
    { id: 'vi-14', vehiculoId: 'v-ock552', contratoId: 'c-cvc', fecha: hace(24 * 200), dependenciaId: 'cvc-administrativa', activa: true },
    { id: 'vi-15', vehiculoId: 'v-ksr214', contratoId: 'c-policia', fecha: hace(24 * 200), categoria: 'Campero (A)', dependenciaId: 'mecal', activa: false },
    { id: 'vi-16', vehiculoId: 'v-oqt518', contratoId: 'c-emcali', fecha: hace(24 * 200), categoria: 'Pesados', dependenciaId: 'emcali-acueducto', activa: true },
  ]

  const oferta = crearOferta()

  const especificaciones: EspecificacionProceso[] = [
    {
      consecutivo: 126, vehiculoId: 'v-kgg655', entidadId: 'policia', sedeId: 'cali-norte', estado: 'ingresado', ingresoHace: 0.4, estadoHace: 0.4, kilometraje: 84_250,
      falla: 'Ruido al frenar y testigo de ABS encendido', observaciones: 'El conductor indica que el ruido aumenta en bajada', sinOrdenServicio: true,
    },
    {
      consecutivo: 125, vehiculoId: 'v-onl296', entidadId: 'syj', sedeId: 'cali-norte', estado: 'habilitado', ingresoHace: 3, estadoHace: 1.2, kilometraje: 48_210,
      falla: 'Pierde potencia en subida', alertaKilometraje: true,
      diagnostico: { mecanicoId: 'daza', registrado: false },
    },
    {
      consecutivo: 124, vehiculoId: 'v-onk387', entidadId: 'sena', sedeId: 'cali-norte', estado: 'habilitado', ingresoHace: 53, estadoHace: 50, kilometraje: 135_733,
      falla: 'Testigo de motor encendido', diagnostico: { mecanicoId: 'daza', registrado: false },
    },
    {
      consecutivo: 123, vehiculoId: 'v-ojy080', entidadId: 'sena', sedeId: 'yumbo', estado: 'diagnosticado', ingresoHace: 30, estadoHace: 6, kilometraje: 98_400,
      falla: 'Vibración en la dirección',
      diagnostico: {
        mecanicoId: 'daza', registrado: true
      },
    },
    {
      consecutivo: 122, vehiculoId: 'v-kys390', entidadId: 'syj', sedeId: 'cali-norte', estado: 'no_autorizado', ingresoHace: 40, estadoHace: 10, kilometraje: 61_870,
      falla: 'Cambio de aceite y revisión general',
      diagnostico: { mecanicoId: 'full-torque', registrado: true },
      ot: {
        numero: 206, dependenciaId: 'bapom', tipo: 'preventivo', situacion: 'en_corte', corte: 3,
        lineas: [
          { codigo: '120', tipo: 'mano_obra', mecanicoId: 'full-torque', respuesta: 'rechazado' },
          { codigo: '120', tipo: 'repuesto', cantidad: 2, mecanicoId: 'interno', respuesta: 'rechazado' },
          { codigo: '121', tipo: 'repuesto', mecanicoId: 'interno', respuesta: 'rechazado' },
        ],
      },
    },
    {
      consecutivo: 121, vehiculoId: 'v-vzr820', entidadId: 'policia', sedeId: 'cali-norte', estado: 'diagnosticado', ingresoHace: 120, estadoHace: 100, kilometraje: 215_496,
      falla: 'Fuga de aceite en la caja y frenos traseros débiles',
      diagnostico: {
        mecanicoId: 'daza', registrado: true,
      },
      ot: {
        numero: 179, dependenciaId: 'mecal', tipo: 'correctivo', situacion: 'en_corte', corte: 6,
        lineas: [
          { codigo: '160', tipo: 'mano_obra', mecanicoId: 'daza' },
          { codigo: '160', tipo: 'repuesto', mecanicoId: 'interno' },
          { codigo: '161', tipo: 'repuesto', cantidad: 3, mecanicoId: 'interno' },
          { codigo: '112', tipo: 'mano_obra', mecanicoId: 'daza' },
          { codigo: '112', tipo: 'repuesto', mecanicoId: 'interno' },
          { codigo: 'NC', tipo: 'mano_obra', mecanicoId: 'daza', noContemplado: { descripcion: 'Soldadura y refuerzo del soporte de la plataforma', valor: 650_000, justificacion: 'El soporte presenta fisura que compromete la carga de la grúa. No existe concepto equivalente en la oferta' } },
        ],
      },
    },
    {
      consecutivo: 120, vehiculoId: 'v-onk727', entidadId: 'syj', sedeId: 'cali-norte', estado: 'autorizado_parcialmente', ingresoHace: 150, estadoHace: 5, kilometraje: 72_015,
      falla: 'Frenos largos',
      diagnostico: { mecanicoId: 'daza', registrado: true },
      ot: {
        numero: 205, dependenciaId: 'emavi', tipo: 'correctivo', situacion: 'en_corte', corte: 3,
        lineas: [
          { codigo: '110', tipo: 'mano_obra', mecanicoId: 'daza', respuesta: 'aprobado' },
          { codigo: '110', tipo: 'repuesto', mecanicoId: 'interno', respuesta: 'aprobado', compra: 'cotizada' },
          { codigo: '111', tipo: 'mano_obra', cantidad: 2, mecanicoId: 'interno', respuesta: 'aprobado', compra: 'oc_aprobacion' },
          { codigo: '141', tipo: 'mano_obra', mecanicoId: 'daza', respuesta: 'rechazado' },
        ],
      },
    },
    {
      consecutivo: 119, vehiculoId: 'v-cqy371', entidadId: 'policia', sedeId: 'cali-norte', estado: 'en_reparacion', ingresoHace: 220, estadoHace: 70, kilometraje: 205_110,
      falla: 'Recalentamiento del motor',
      diagnostico: { mecanicoId: 'daza', registrado: true },
      ot: {
        numero: 178, dependenciaId: 'polfa', tipo: 'correctivo', situacion: 'en_corte', corte: 6,
        lineas: [
          { codigo: '170', tipo: 'mano_obra', mecanicoId: 'daza', respuesta: 'aprobado' },
          { codigo: '170', tipo: 'repuesto', mecanicoId: 'interno', respuesta: 'aprobado', compra: 'oc_aprobada' },
          { codigo: '171', tipo: 'mano_obra', mecanicoId: 'daza', respuesta: 'aprobado' },
          { codigo: '171', tipo: 'repuesto', mecanicoId: 'interno', respuesta: 'aprobado', compra: 'oc_aprobada' },
          { codigo: '172', tipo: 'repuesto', cantidad: 2, mecanicoId: 'interno', respuesta: 'aprobado', compra: 'recibida' },
          { codigo: '160', tipo: 'repuesto', mecanicoId: 'interno', respuesta: 'aprobado', compra: 'en_cotizacion' },
          { codigo: '161', tipo: 'repuesto', cantidad: 3, mecanicoId: 'interno', respuesta: 'aprobado', compra: 'en_cotizacion' },
          { codigo: '112', tipo: 'repuesto', mecanicoId: 'interno', respuesta: 'aprobado', compra: 'solicitada' },
          { codigo: '181', tipo: 'repuesto', mecanicoId: 'interno', respuesta: 'aprobado', compra: 'cotizada' },
          { codigo: '131', tipo: 'repuesto', mecanicoId: 'interno', respuesta: 'aprobado', compra: 'cotizada' },
          { codigo: '180', tipo: 'mano_obra', mecanicoId: 'full-torque', respuesta: 'aprobado' },
          { codigo: '101', tipo: 'mano_obra', mecanicoId: 'interno', respuesta: 'pendiente', despuesDeAutorizar: true },
        ],
      },
      terminados: ['full-torque', 'interno'],
    },
    {
      consecutivo: 118, vehiculoId: 'v-onk387', entidadId: 'sena', sedeId: 'cali-norte', estado: 'en_control_calidad', ingresoHace: 260, estadoHace: 6, kilometraje: 131_020,
      falla: 'Mantenimiento preventivo de 130.000 km',
      diagnostico: { mecanicoId: 'interno', registrado: true },
      ot: {
        numero: 44, dependenciaId: 'sena-ceai', tipo: 'preventivo', situacion: 'pendiente_corte',
        lineas: [
          { codigo: '120', tipo: 'mano_obra', mecanicoId: 'interno', respuesta: 'aprobado' },
          { codigo: '120', tipo: 'repuesto', cantidad: 2, mecanicoId: 'interno', respuesta: 'aprobado', compra: 'recibida' },
          { codigo: '121', tipo: 'repuesto', mecanicoId: 'interno', respuesta: 'aprobado', compra: 'recibida' },
          { codigo: '122', tipo: 'repuesto', mecanicoId: 'interno', respuesta: 'aprobado', compra: 'recibida' },
          { codigo: '123', tipo: 'repuesto', mecanicoId: 'interno', respuesta: 'aprobado', compra: 'recibida' },
        ],
      },
      terminados: ['interno'],
    },
    {
      consecutivo: 117, vehiculoId: 'v-sle010', entidadId: 'policia', sedeId: 'cali-norte', estado: 'listo_entrega', ingresoHace: 300, estadoHace: 2, kilometraje: 188_340,
      falla: 'El embrague patina',
      diagnostico: { mecanicoId: 'daza', registrado: true },
      ot: {
        numero: 177, dependenciaId: 'mecal', tipo: 'correctivo', situacion: 'en_corte', corte: 6,
        lineas: [
          { codigo: '150', tipo: 'mano_obra', mecanicoId: 'daza', respuesta: 'aprobado' },
          { codigo: '150', tipo: 'repuesto', mecanicoId: 'interno', respuesta: 'aprobado', compra: 'recibida' },
        ],
      },
      terminados: ['daza', 'interno'],
      controlCompleto: true,
    },
    {
      consecutivo: 116, vehiculoId: 'v-ion098', entidadId: 'policia', sedeId: 'cali-norte', estado: 'entregado', ingresoHace: 420, estadoHace: 120, kilometraje: 156_870,
      falla: 'Revisión técnico-mecánica',
      diagnostico: { mecanicoId: 'interno', registrado: true },
      ot: {
        numero: 176, dependenciaId: 'polfa', tipo: 'preventivo', situacion: 'prefacturada', corte: 5,
        lineas: [{ codigo: '191', tipo: 'mano_obra', mecanicoId: 'interno', respuesta: 'aprobado' }],
      },
      terminados: ['interno'],
      controlCompleto: true,
    },
    {
      consecutivo: 115, vehiculoId: 'v-ojx219', entidadId: 'emcali', sedeId: 'cali-sur', estado: 'reparado', ingresoHace: 180, estadoHace: 40, kilometraje: 98_120,
      falla: 'Llantas traseras lisas',
      diagnostico: { mecanicoId: 'interno', registrado: true },
      ot: {
        numero: 112, dependenciaId: 'emcali-acueducto', tipo: 'correctivo', situacion: 'pendiente_corte',
        lineas: [
          { codigo: '201', tipo: 'mano_obra', cantidad: 2, mecanicoId: 'interno', respuesta: 'aprobado' },
          { codigo: '201', tipo: 'repuesto', cantidad: 2, mecanicoId: 'interno', respuesta: 'aprobado', compra: 'recibida' },
        ],
      },
    },
    {
      consecutivo: 114, vehiculoId: 'v-ock552', entidadId: 'cvc', sedeId: 'cali-sur', estado: 'pendiente_respuesta', ingresoHace: 96, estadoHace: 20, kilometraje: 54_300,
      falla: 'Ruido en la suspensión delantera',
      diagnostico: { mecanicoId: 'electroautos', registrado: true },
      ot: {
        numero: 31, dependenciaId: 'cvc-administrativa', tipo: 'correctivo', situacion: 'pendiente_corte',
        lineas: [
          { codigo: '140', tipo: 'mano_obra', cantidad: 2, mecanicoId: 'electroautos' },
          { codigo: '140', tipo: 'repuesto', cantidad: 2, mecanicoId: 'interno' },
          { codigo: '141', tipo: 'mano_obra', mecanicoId: 'electroautos' },
        ],
      },
    },
    // Ingresos anteriores ya entregados, para el historial de vehículos (SUP-03).
    {
      consecutivo: 109, vehiculoId: 'v-ion098', entidadId: 'policia', sedeId: 'cali-norte', estado: 'entregado', ingresoHace: 24 * 64, estadoHace: 24 * 61, kilometraje: 150_200,
      falla: 'Frenos largos al detenerse',
      diagnostico: { mecanicoId: 'daza', registrado: true },
      ot: {
        numero: 160, dependenciaId: 'polfa', tipo: 'correctivo', situacion: 'prefacturada', corte: 5,
        lineas: [
          { codigo: '110', tipo: 'mano_obra', mecanicoId: 'daza', respuesta: 'aprobado' },
          { codigo: '110', tipo: 'repuesto', mecanicoId: 'interno', respuesta: 'aprobado', compra: 'recibida' },
        ],
      },
      terminados: ['daza', 'interno'],
      controlCompleto: true,
    },
    {
      consecutivo: 104, vehiculoId: 'v-kgg655', entidadId: 'policia', sedeId: 'cali-norte', estado: 'entregado', ingresoHace: 24 * 56, estadoHace: 24 * 54, kilometraje: 79_900,
      falla: 'Mantenimiento preventivo de los 80.000 km',
      diagnostico: { mecanicoId: 'interno', registrado: true },
      ot: {
        numero: 151, dependenciaId: 'mecal', tipo: 'preventivo', situacion: 'prefacturada', corte: 5,
        lineas: [
          { codigo: '120', tipo: 'mano_obra', mecanicoId: 'interno', respuesta: 'aprobado' },
          { codigo: '120', tipo: 'repuesto', cantidad: 2, mecanicoId: 'interno', respuesta: 'aprobado', compra: 'recibida' },
          { codigo: '121', tipo: 'repuesto', mecanicoId: 'interno', respuesta: 'aprobado', compra: 'recibida' },
        ],
      },
      terminados: ['interno'],
      controlCompleto: true,
    },
    {
      consecutivo: 98, vehiculoId: 'v-kgg655', entidadId: 'policia', sedeId: 'cali-norte', estado: 'entregado', ingresoHace: 24 * 122, estadoHace: 24 * 118, kilometraje: 74_300,
      falla: 'Ruido en la suspensión delantera',
      diagnostico: { mecanicoId: 'daza', registrado: true },
      ot: {
        numero: 132, dependenciaId: 'mecal', tipo: 'correctivo', situacion: 'prefacturada', corte: 5,
        lineas: [
          { codigo: '140', tipo: 'mano_obra', cantidad: 2, mecanicoId: 'daza', respuesta: 'aprobado' },
          { codigo: '140', tipo: 'repuesto', cantidad: 2, mecanicoId: 'interno', respuesta: 'aprobado', compra: 'recibida' },
        ],
      },
      terminados: ['daza', 'interno'],
      controlCompleto: true,
    },
    {
      consecutivo: 113, vehiculoId: 'v-xyk001', entidadId: 'policia', sedeId: 'cali-norte', estado: 'anulado', ingresoHace: 26, estadoHace: 25, kilometraje: 312_450,
      falla: 'Cambio de llantas',
    },
  ]

  const historial: EventoHistorial[] = []
  const kilometrajes: RegistroKilometraje[] = [
    { id: 'km-prev-1', vehiculoId: 'v-onl296', fecha: hace(24 * 40), origen: 'salida', kilometraje: 84_210, inferior: false },
    { id: 'km-prev-2', vehiculoId: 'v-kgg655', fecha: hace(24 * 43), origen: 'salida', kilometraje: 83_900, inferior: false },
    { id: 'km-prev-3', vehiculoId: 'v-ksr214', fecha: hace(24 * 62), origen: 'salida', kilometraje: 161_340, inferior: false },
    { id: 'km-prev-4', vehiculoId: 'v-oqt518', fecha: hace(24 * 21), origen: 'salida', kilometraje: 4_812, inferior: false },
  ]
  let contadorArchivo = 0
  const archivo = (nombre: string, tipo: string, horas: number, usuarioId: string, extra: Partial<Archivo> = {}): Archivo => ({
    id: `demo-${++contadorArchivo}`,
    nombre,
    tipo,
    fecha: hace(horas),
    usuarioId,
    ...extra,
  })

  const buscarItem = (contratoId: string, codigo: string, tipo: string, categoria?: string): ItemOferta => {
    const candidatos = oferta.filter((i) => i.contratoId === contratoId && i.codigo === codigo && i.tipo === tipo)
    const item = candidatos.find((i) => i.categoria === categoria) ?? candidatos.find((i) => !i.categoria) ?? candidatos[0]
    if (!item) throw new Error(`Ítem ${codigo} ${tipo} no está en la oferta de ${contratoId}`)
    return item
  }

  const procesos: Proceso[] = especificaciones.map((e) => {
    const id = `p-${e.consecutivo}`
    const vehiculo = vehiculos.find((v) => v.id === e.vehiculoId)!
    const entidad = entidades.find((x) => x.id === e.entidadId)!
    const vinculacion = vinculaciones.find((v) => v.vehiculoId === e.vehiculoId)!
    const hasta = (estado: IdEstado) => RECORRIDO.slice(0, RECORRIDO.indexOf(estado) + 1)
    const posicion = (s: IdEstado) => (s === 'no_autorizado' || s === 'autorizado_parcialmente' ? RECORRIDO.indexOf('autorizado') : RECORRIDO.indexOf(s))
    const decisionesEjemplo = e.ot?.lineas.filter((l) => !l.despuesDeAutorizar) ?? []
    const parcial = decisionesEjemplo.some((l) => l.respuesta === 'rechazado') && decisionesEjemplo.some((l) => l.respuesta !== 'rechazado')
    const estadoRespuesta: IdEstado = e.estado === 'no_autorizado' ? 'no_autorizado' : parcial ? 'autorizado_parcialmente' : 'autorizado'
    const camino: IdEstado[] =
      e.estado === 'anulado'
        ? ['ingresado', 'anulado']
        : e.estado === 'no_autorizado' || e.estado === 'autorizado_parcialmente'
          ? [...hasta('pendiente_respuesta'), e.estado]
          : hasta(e.estado).map((s) => (s === 'autorizado' ? estadoRespuesta : s))
    const horaDe = (estado: IdEstado) => {
      const paso = camino.indexOf(estado)
      if (paso < 0) return undefined
      const fraccion = camino.length === 1 ? 0 : paso / (camino.length - 1)
      return e.ingresoHace - (e.ingresoHace - e.estadoHace) * fraccion
    }

    camino.forEach((estado, paso) => {
      const usuarioId: string = ({ ingresado: 'laura', entregado: 'laura', diagnosticado: 'valentina', en_reparacion: 'pedro', reparado: 'pedro', autorizado: SUPERVISOR_DE[e.entidadId], no_autorizado: SUPERVISOR_DE[e.entidadId], autorizado_parcialmente: SUPERVISOR_DE[e.entidadId] } as Record<string, string>)[estado] ?? 'valentina'
      historial.push({
        id: `h-${e.consecutivo}-${paso}`, procesoId: id, fecha: hace(horaDe(estado)!), usuarioId, tipo: 'estado',
        estadoAnterior: paso === 0 ? undefined : camino[paso - 1], estadoNuevo: estado,
        observacion: estado === 'anulado' ? 'Ingreso registrado con la placa equivocada' : undefined,
      })
    })

    kilometrajes.push({ id: `km-${e.consecutivo}`, vehiculoId: e.vehiculoId, procesoId: id, fecha: hace(e.ingresoHace), origen: 'ingreso', kilometraje: e.kilometraje, inferior: Boolean(e.alertaKilometraje), estadoAlerta: e.alertaKilometraje ? 'pendiente' : undefined })

    const fotos = Array.from({ length: 6 }, (_, i) =>
      archivo(`ingreso-${vehiculo.placa}-${i + 1}.jpg`, 'image/jpeg', e.ingresoHace, 'laura', i === 1 ? { observacion: 'Rayón en la puerta trasera derecha' } : {}),
    )

    const diagnosticos: Diagnostico[] = []
    if (e.diagnostico) {
      const hAutorizado = horaDe('habilitado') ?? e.ingresoHace
      const hRegistro = horaDe('diagnosticado')
      historial.push({ id: `h-${e.consecutivo}-asig`, procesoId: id, fecha: hace(hAutorizado), usuarioId: 'valentina', tipo: 'asignacion', descripcion: 'Diagnóstico 1 autorizado' })
      diagnosticos.push({
        id: `${id}-d1`, numero: 1, autorizadoPor: 'valentina', fechaAutorizacion: hace(hAutorizado),
        mecanicoId: e.diagnostico.mecanicoId, mecanicoSugeridoId: e.diagnostico.mecanicoId, origenSugerencia: 'servicio_externo',
        estado: e.diagnostico.registrado ? 'registrado' : 'por_registrar', fechaRegistro: e.diagnostico.registrado && hRegistro !== undefined ? hace(hRegistro) : undefined,
        fotos: e.diagnostico.registrado ? [1, 2, 3].map((n) => archivo(`diagnostico-${n}.jpg`, 'image/jpeg', hRegistro ?? 1, 'valentina')) : [],
      })
    }

    let ot: Proceso['ot']
    const envios: EnvioEntidad[] = []
    const actividades: AprobacionActividades[] = []
    const controles: ControlCalidad[] = []
    if (e.ot) {
      const contratoId = vinculacion.contratoId
      const estadoIndice = posicion(e.estado)
      const autorizado = estadoIndice >= posicion('autorizado')
      const lineas: LineaOrden[] = e.ot.lineas.map((l, i) => {
        const diagnosticoId = `${id}-d1`
        const respuesta = l.respuesta ?? (autorizado ? 'aprobado' : 'pendiente')
        if (l.noContemplado) {
          return {
            id: `${id}-l${i + 1}`, origen: 'no_contemplado', descripcion: l.noContemplado.descripcion, tipo: l.tipo, unidad: 'UN', cantidad: l.cantidad ?? 1,
            valorUnitario: l.noContemplado.valor, iva: 19, diagnosticoId, mecanicoId: l.mecanicoId, respuesta,
            noContemplado: { justificacion: l.noContemplado.justificacion, cotizaciones: [1, 2, 3].map((n) => archivo(`cotizacion-${n}.pdf`, 'application/pdf', e.estadoHace + 2, 'valentina')) },
          }
        }
        const item = buscarItem(contratoId, l.codigo, l.tipo, vinculacion.categoria)
        const esInterno = mecanicos.find((m) => m.id === l.mecanicoId)?.interno
        return {
          id: `${id}-l${i + 1}`, origen: 'oferta', itemId: item.id, codigo: item.codigo, descripcion: item.descripcion, tipo: item.tipo, unidad: item.unidad,
          cantidad: l.cantidad ?? 1, valorUnitario: item.valorSinIva, iva: item.iva, diagnosticoId, mecanicoId: l.mecanicoId, respuesta,
          cantidadAprobada: respuesta === 'aprobado' ? (l.cantidad ?? 1) : undefined, valorAprobado: respuesta === 'aprobado' ? item.valorSinIva : undefined,
          compra: esInterno && respuesta === 'aprobado' ? (l.compra ?? 'sin_solicitud') : undefined,
          agregadaDespuesDeAutorizar: l.despuesDeAutorizar,
        }
      })
      // La orden de trabajo nace con el primer trabajo o repuesto, ya en "Diagnosticado".
      const hOrden = (horaDe('diagnosticado') ?? horaDe('habilitado') ?? e.ingresoHace) - 0.01
      const respuestas: RespuestaEntidad[] = []
      const enviadas = lineas.filter((l) => !l.agregadaDespuesDeAutorizar)
      if (estadoIndice >= posicion('pendiente_respuesta') && enviadas.length > 0) {
        const hEnvio = horaDe('pendiente_respuesta') ?? e.estadoHace + 1
        envios.push({ id: `${id}-e1`, codigo: `demo-${e.consecutivo}`, fecha: hace(hEnvio), usuarioId: 'valentina', lineasIds: enviadas.map((l) => l.id), enviadoEn: hace(hEnvio) })
        historial.push({ id: `h-${e.consecutivo}-env`, procesoId: id, fecha: hace(hEnvio), usuarioId: 'valentina', tipo: 'envio', descripcion: 'Enlace de respuesta generado para la entidad' })
      }
      if (autorizado) {
        const aprobadas = enviadas.filter((l) => l.respuesta === 'aprobado').length
        const hRespuesta = horaDe(estadoRespuesta)!
        const resultado: 'total' | 'parcial' | 'rechazo' = aprobadas === enviadas.length ? 'total' : aprobadas === 0 ? 'rechazo' : 'parcial'
        respuestas.push({
          id: `${id}-r1`, fecha: hace(hRespuesta), usuarioId: SUPERVISOR_DE[e.entidadId], envioId: `${id}-e1`, resultado,
          decisiones: enviadas.map((l) => ({ lineaId: l.id, decision: l.respuesta === 'aprobado' ? 'aprobado' : 'rechazado', cantidad: l.respuesta === 'aprobado' ? l.cantidad : 0, valor: l.valorUnitario, propuestoCantidad: l.cantidad, propuestoValor: l.valorUnitario })),
        })
        if (envios[0]) envios[0] = { ...envios[0], respondidoEn: hace(hRespuesta) }
        historial.push({ id: `h-${e.consecutivo}-apr`, procesoId: id, fecha: hace(hRespuesta), usuarioId: SUPERVISOR_DE[e.entidadId], tipo: 'aprobacion', descripcion: resultado === 'total' ? 'Autorización total' : resultado === 'rechazo' ? 'No autorización total' : `Autorización parcial (${aprobadas} de ${enviadas.length})` })
      }
      historial.push({ id: `h-${e.consecutivo}-ot`, procesoId: id, fecha: hace(hOrden), usuarioId: 'valentina', tipo: 'orden', descripcion: `Orden de trabajo ${e.ot.numero} creada` })
      ot = {
        numero: e.ot.numero, contratoId, dependenciaId: e.ot.dependenciaId, tipoMantenimiento: e.ot.tipo as 'preventivo' | 'correctivo', situacionCobro: e.ot.situacion, corte: e.ot.corte,
        estadoCorte: e.ot.corte ? (e.ot.situacion === 'prefacturada' ? 'prefacturado' : 'abierto') : undefined,
        creadaEn: hace(hOrden), mecanicoPorDefecto: e.diagnostico?.mecanicoId, razonMecanicoPorDefecto: 'Es el mecánico que hizo el diagnóstico', lineas, respuestas,
      }

      if (estadoIndice >= posicion('en_reparacion')) {
        const hActividades = (horaDe('en_reparacion') ?? e.estadoHace) + 1
        actividades.push({ fecha: hace(hActividades), usuarioId: 'valentina', lineasIds: lineas.filter((l) => l.respuesta === 'aprobado' && !l.agregadaDespuesDeAutorizar).map((l) => l.id) })
      }

      if (estadoIndice >= posicion('en_control_calidad')) {
        const hControl = horaDe('en_control_calidad')!
        const completo = e.controlCompleto ?? false
        controles.push({
          numero: 1,
          verificaciones: lineas.filter((l) => l.respuesta === 'aprobado').map((l) => ({ lineaId: l.id, marcada: completo })),
          completado: completo ? { fecha: hace(hControl - 1.5), usuarioId: 'pedro' } : undefined,
        })
      }
    }

    const salida =
      e.estado === 'entregado'
        ? {
            fecha: hace(e.estadoHace), kilometraje: e.kilometraje + 18, recomendaciones: 'Revisar la presión de las llantas cada semana',
            inventario: INVENTARIO.map((x) => ({ elementoId: x.id, valor: x.id === 'radio' ? ('na' as const) : ('si' as const) })),
            firmaAsesor: { imagen: FIRMAS.laura, nombre: 'Laura Gómez', documento: '1.130.674.205' },
            firmaConductor: { imagen: FIRMAS.conductor2, nombre: 'Héctor Valencia', documento: '16.278.904' }, usuarioId: 'laura',
          }
        : undefined
    if (salida) kilometrajes.push({ id: `km-${e.consecutivo}-s`, vehiculoId: e.vehiculoId, procesoId: id, fecha: salida.fecha, origen: 'salida', kilometraje: salida.kilometraje, inferior: false })

    const proceso: Proceso = {
      id, consecutivo: e.consecutivo, vehiculoId: e.vehiculoId, entidadId: e.entidadId, sedeId: e.sedeId, estado: e.estado,
      fechaIngreso: hace(e.ingresoHace), fechaEstado: hace(e.estadoHace),
      ingreso: {
        fecha: hace(e.ingresoHace), asesorId: 'laura',
        vehiculo: { placa: vehiculo.placa, sigla: vehiculo.sigla, marca: vehiculo.marca, linea: vehiculo.linea, clase: vehiculo.clase, modelo: vehiculo.modelo, color: vehiculo.color },
        vehiculoNoRegistrado: false, vehiculoInactivo: false, kilometraje: e.kilometraje, noEnciende: false,
        kilometrajeInferior: e.alertaKilometraje ? { confirmado: true, ultimo: 84_210, observacion: 'El conductor confirma el valor del tablero' } : undefined,
        falla: e.falla, observacionesConductor: e.observaciones,
        ordenServicio: e.sinOrdenServicio ? [] : [archivo(`orden-servicio-${vehiculo.placa}.pdf`, 'application/pdf', e.ingresoHace, 'laura')],
        sinOrdenServicio: Boolean(e.sinOrdenServicio), fotos,
        inventario: entidad.incluyeInventario ? INVENTARIO.map((x) => ({ elementoId: x.id, valor: x.id === 'radio' ? ('na' as const) : ('si' as const) })) : undefined,
        firmaConductor: { imagen: FIRMAS.conductor1, nombre: 'Héctor Valencia', documento: '16.278.904' },
        firmaAsesor: { imagen: FIRMAS.laura, nombre: 'Laura Gómez', documento: '1.130.674.205' },
      },
      ordenServicio: {
        numero: e.sinOrdenServicio ? undefined : e.entidadId === 'policia' ? `J${400 + e.consecutivo}` : `OS-${2000 + e.consecutivo}`,
        fecha: e.sinOrdenServicio ? undefined : hace(e.ingresoHace + 20),
        datosPropios: e.entidadId === 'policia' && !e.sinOrdenServicio ? { 'nro-ot-policia': `PE-MECAL-2026-${1100 + e.consecutivo}` } : {},
      },
      alertaKilometraje: Boolean(e.alertaKilometraje),
      diagnosticos, ot, envios, actividadesAprobadas: actividades, controles, salida,
    }
    return proceso
  })

  const notificaciones: Notificacion[] = [
    { id: 'n-1', usuarioId: 'valentina', fecha: hace(0.4), evento: 'Nuevo ingreso', procesoId: 'p-126', leida: false },
    { id: 'n-2', usuarioId: 'valentina', fecha: hace(3), evento: 'Alerta de kilometraje', procesoId: 'p-125', leida: false },
    { id: 'n-4', usuarioId: 'valentina', fecha: hace(3), evento: 'Alerta de tiempo', procesoId: 'p-121', leida: true },
    { id: 'n-6', usuarioId: 'pedro', fecha: hace(70), evento: 'Inicio de la reparación', procesoId: 'p-119', leida: true },
    { id: 'n-7', usuarioId: 'valentina', fecha: hace(2), evento: 'Alerta de tiempo', procesoId: 'p-124', leida: false },
    { id: 'n-10', usuarioId: 'valentina', fecha: hace(5), evento: 'Respuesta de la entidad', procesoId: 'p-120', leida: false },
    { id: 'n-9', usuarioId: 'laura', fecha: hace(2), evento: 'Vehículo listo para entrega', procesoId: 'p-117', leida: false },
  ]

  return {
    ...construirCompras(procesos, hace, archivo),
    ...construirContabilidad(hace),
    sedes, entidades, dependencias, contratos, mecanicos, usuarios, vehiculos, vinculaciones, oferta, inventario: INVENTARIO,
    // CVC no maneja categorías: sus ítems aplican a todos los vehículos del contrato.
    categorias: [
      { id: 'cat-1', contratoId: 'c-policia', nombre: 'Campero (A)', activa: true },
      { id: 'cat-2', contratoId: 'c-policia', nombre: 'Camioneta (B)', activa: true },
      { id: 'cat-3', contratoId: 'c-policia', nombre: 'Pesados', activa: true },
      { id: 'cat-4', contratoId: 'c-syj', nombre: 'Camioneta', activa: true },
      { id: 'cat-5', contratoId: 'c-sena', nombre: 'Camioneta', activa: true },
      { id: 'cat-6', contratoId: 'c-emcali', nombre: 'Livianos', activa: true },
      { id: 'cat-7', contratoId: 'c-emcali', nombre: 'Pesados', activa: true },
    ],
    historialVehiculos: [],
    historialOferta: [],
    historialMaestras: [],
    historialAccesos: [],
    // Cargue inicial de la oferta de cada contrato (VEH-03, pestaña Cargues).
    cargues: contratos.map((c, i) => ({
      id: `cargue-${c.id}`, tipo: 'oferta' as const, contratoId: c.id, fecha: hace(24 * (210 + i * 3)), usuarioId: 'valentina', archivo: `Oferta ${c.numero}.xlsx`,
      totales: { creados: oferta.filter((o) => o.contratoId === c.id).length, modificados: 0, sinCambios: 0 },
    })),
    historial, notificaciones, kilometrajes,
    // Cortes, plantillas de prefactura, porcentajes de pago, liquidaciones y suministros (Facturación); las órdenes reflejan el estado de su corte.
    ...construirFacturacion(procesos, hace, archivo),
    // Datos de ejemplo de solo lectura para el semáforo de saldos (DIS-04, FIN-06).
    subpresupuestos: [
      { contratoId: 'c-policia', dependenciaId: 'mecal', valor: 120_000_000 },
      { contratoId: 'c-policia', dependenciaId: 'polfa', valor: 90_000_000 },
      { contratoId: 'c-policia', dependenciaId: 'gudmo', valor: 60_000_000 },
      { contratoId: 'c-policia', dependenciaId: 'justicia-paz', valor: 12_600_000 },
      { contratoId: 'c-syj', dependenciaId: 'syj-secretaria', valor: 80_000_000 },
      { contratoId: 'c-syj', dependenciaId: 'bapom', valor: 40_000_000 },
      { contratoId: 'c-syj', dependenciaId: 'emavi', valor: 30_000_000 },
      { contratoId: 'c-sena', dependenciaId: 'sena-ceai', valor: 45_000_000 },
      { contratoId: 'c-emcali', dependenciaId: 'emcali-energia', valor: 70_000_000 },
      { contratoId: 'c-emcali', dependenciaId: 'emcali-acueducto', valor: 90_000_000 },
      { contratoId: 'c-cvc', dependenciaId: 'cvc-administrativa', valor: 50_000_000 },
    ],
    prefacturado: [
      { contratoId: 'c-policia', dependenciaId: 'mecal', valor: 98_500_000 },
      { contratoId: 'c-policia', dependenciaId: 'polfa', valor: 66_000_000 },
      { contratoId: 'c-policia', dependenciaId: 'gudmo', valor: 19_000_000 },
      { contratoId: 'c-policia', dependenciaId: 'justicia-paz', valor: 6_500_000 },
      { contratoId: 'c-syj', dependenciaId: 'syj-secretaria', valor: 69_500_000 },
      { contratoId: 'c-syj', dependenciaId: 'bapom', valor: 27_500_000 },
      { contratoId: 'c-syj', dependenciaId: 'emavi', valor: 25_800_000 },
      { contratoId: 'c-sena', dependenciaId: 'sena-ceai', valor: 17_500_000 },
      { contratoId: 'c-emcali', dependenciaId: 'emcali-energia', valor: 22_000_000 },
      { contratoId: 'c-emcali', dependenciaId: 'emcali-acueducto', valor: 31_000_000 },
      { contratoId: 'c-cvc', dependenciaId: 'cvc-administrativa', valor: 12_000_000 },
    ],
    tiemposMaximos: {
      ingresado: 24, habilitado: 48, diagnosticado: 96, autorizado: 24,
      en_reparacion: 120, en_control_calidad: 24, listo_entrega: 48,
    },
    siguienteConsecutivo: 127,
    siguienteOt: { 'c-policia': 180, 'c-syj': 207, 'c-sena': 45, 'c-emcali': 113, 'c-cvc': 32 },
    ultimaSedeUsada: {},
  }
}

// Orden de los usuarios en "Ver como" (DIS-03).
export const ORDEN_VER_COMO = ['valentina', 'laura', 'pedro', 'rosa', 'hernan', 'esteban', 'mauricio', 'marta', 'jorge', 'diana', 'ricardo', 'paola', 'camilo', 'andres', 'sofia']
