// Modelo interno provisional (diccionario de datos D-01 a D-40, ajustado a la especificación).

export type IdEstado =
  | 'ingresado'
  | 'habilitado'
  | 'diagnosticado'
  | 'pendiente_respuesta'
  | 'autorizado'
  | 'no_autorizado'
  | 'autorizado_parcialmente'
  | 'en_reparacion'
  | 'reparado'
  | 'en_control_calidad'
  | 'listo_entrega'
  | 'entregado'
  | 'anulado'

export interface Sede {
  id: string
  nombre: string
  tipo: 'principal' | 'satelite'
  principalId?: string
  ciudad: string
  activa: boolean
  direccion?: string
  responsable?: string
  tipoSatelite?: string
}

export interface Entidad {
  id: string
  nombre: string
  nombreCorto: string
  nit: string
  activa: boolean
  incluyeInventario: boolean
  // PAT-11: nombre que usa la entidad para los datos comunes y datos propios.
  nombres: Record<string, string>
  datosPropios: DatoPropio[]
  mostrarMecanicosEnCotizacion: boolean
  sector?: string
  secop?: string
  plantillaEntrada?: Archivo
  plantillaSalida?: Archivo
  separarEnCotizacion?: boolean
  observacionesEnCotizacion?: boolean
}

export interface DatoPropio {
  id: string
  nombre: string
  tipo: 'texto' | 'numero' | 'fecha' | 'lista' | 'si_no'
  opciones?: string[]
  obligatorio: boolean
  empiezaPor?: string
  longitudMaxima?: number
  ayuda?: string
  enCotizacion: boolean
  activo: boolean
}

export interface Dependencia {
  id: string
  entidadId: string
  nombre: string
  descripcion?: string
}

export interface Contrato {
  id: string
  numero: string
  entidadId: string
  sedeId: string
  objeto: string
  permiteNoContemplados: boolean
  permiteAjustarValor: boolean
  activo: boolean
  porcentajeAlerta: number
  // FIN-02: margen esperado del contrato, en porcentaje. Sin dato, el cuadro de control usa 30.
  margenEsperado?: number
  numeroProceso?: string
  tipoContratacion?: string
  supervisor?: string
  razonSocialContratista?: string
}

export interface Mecanico {
  id: string
  nombre: string
  nit: string
  interno: boolean
  activo: boolean
  descripcion?: string
  objeto?: string
}

export type TipoUsuario = 'taller' | 'supervisor'

export interface PermisoUsuario {
  acciones: string[]
  recibeNotificaciones: boolean
}

export interface Usuario {
  id: string
  nombres: string
  apellidos: string
  correo: string
  documento: string
  cargo: string
  tipo: TipoUsuario
  sedes: string[]
  alcanceGlobal: boolean
  contratos: string[]
  activo: boolean
  contrasena: string
  permisos: Record<string, PermisoUsuario>
  firma?: string
  inactivacion?: { motivo: string; fecha: string }
}

export interface EventoAcceso {
  id: string
  usuarioId: string
  fecha: string
  autorId: string
  elemento: string
  accion?: string
  anterior: string
  nuevo: string
  origen: string
}

export interface Vehiculo {
  id: string
  placa: string
  sigla?: string
  marca: string
  linea: string
  clase: string
  modelo: number
  color: string
  horometro: boolean
  activo: boolean
  inactivacion?: { motivo: string; fecha: string }
  vin?: string
  cilindraje?: number
  combustible?: string
  motor?: string
}

export interface Vinculacion {
  id: string
  vehiculoId: string
  contratoId: string
  categoria?: string
  dependenciaId?: string
  activa: boolean
  fecha?: string
  desvinculacion?: { fecha: string; motivo: string }
}

// Categorías de vehículo de cada contrato (Gestión de oferta económica); un contrato puede no manejarlas.
export interface Categoria {
  id: string
  contratoId: string
  nombre: string
  descripcion?: string
  activa: boolean
}

export interface EventoVehiculo {
  id: string
  vehiculoId: string
  fecha: string
  usuarioId: string
  descripcion: string
  anterior?: string
  nuevo?: string
  observacion?: string
}

export interface ItemOferta {
  id: string
  contratoId: string
  codigo: string
  descripcion: string
  tipo: 'repuesto' | 'mano_obra'
  categoria?: string
  unidad: string
  valorSinIva: number
  iva: number
  activo: boolean
  origen: 'original' | 'adicionado'
  maestra?: string
  fechaRegistro?: string
  soporte?: Archivo[]
  justificacion?: string
}

export interface EventoOferta {
  id: string
  contratoId: string
  itemId?: string
  fecha: string
  usuarioId: string
  tipo: 'creacion' | 'modificacion' | 'ajuste_especial' | 'inactivacion' | 'reactivacion' | 'eliminacion' | 'categoria' | 'cargue'
  descripcion: string
  anterior?: string
  nuevo?: string
  motivo?: string
  soporte?: Archivo[]
}

export interface EventoMaestra {
  id: string
  maestra: 'entidades' | 'contratos' | 'mecanicos' | 'sedes' | 'dependencias' | 'inventario' | 'proveedores'
  registroId: string
  fecha: string
  usuarioId: string
  descripcion: string
  anterior?: string
  nuevo?: string
  motivo?: string
}

export interface Cargue {
  id: string
  tipo: 'oferta' | 'vehiculos'
  contratoId: string
  fecha: string
  usuarioId: string
  archivo: string
  motivo?: string
  soporte?: Archivo[]
  totales: Record<string, number>
}

export interface ElementoInventario {
  id: string
  nombre: string
  activo: boolean
}

// Archivo guardado en IndexedDB (fotos, videos, notas de voz, soportes); aquí solo su referencia.
export interface Archivo {
  id: string
  nombre: string
  tipo: string
  fecha: string
  usuarioId: string
  observacion?: string
}

export interface Firma {
  imagen: string
  nombre: string
  documento?: string
}

export type ValorInventario = 'si' | 'no' | 'na'

export interface RegistroInventario {
  elementoId: string
  valor: ValorInventario
  observacion?: string
}

export interface DatosIngreso {
  fecha: string
  asesorId: string
  vehiculo: Pick<Vehiculo, 'placa' | 'sigla' | 'marca' | 'linea' | 'clase' | 'modelo' | 'color'>
  vehiculoNoRegistrado: boolean
  vehiculoInactivo: boolean
  kilometraje?: number
  noEnciende: boolean
  observacionNoEnciende?: string
  kilometrajeInferior?: { confirmado: true; observacion?: string; ultimo: number }
  falla: string
  observacionesConductor?: string
  ordenServicio: Archivo[]
  sinOrdenServicio: boolean
  fotos: Archivo[]
  inventario?: RegistroInventario[]
  firmaConductor: Firma
  firmaAsesor: Firma
}

export interface OrdenServicio {
  numero?: string
  fecha?: string
  datosPropios: Record<string, string>
}

export interface Diagnostico {
  id: string
  numero: number
  autorizadoPor: string
  fechaAutorizacion: string
  // Mecánico asignado al autorizar el diagnóstico: precargado con el sugerido; si se cambia, lleva justificación.
  mecanicoId: string
  mecanicoSugeridoId?: string
  origenSugerencia?: 'servicio_externo' | 'algoritmo_interno'
  justificacion?: string
  estado: 'por_registrar' | 'registrado'
  fechaRegistro?: string
  // Las fotos de la hoja del mecánico, que la coordinación administrativa sube o toma (DIA-01, 20/11/2026: sin nota de voz).
  fotos: Archivo[]
}

export type SituacionCompra = 'sin_solicitud' | 'solicitada' | 'en_cotizacion' | 'cotizada' | 'oc_aprobacion' | 'oc_aprobada' | 'recibida'

export interface LineaOrden {
  id: string
  origen: 'oferta' | 'no_contemplado'
  itemId?: string
  codigo?: string
  descripcion: string
  tipo: 'repuesto' | 'mano_obra'
  unidad: string
  cantidad: number
  valorUnitario: number
  iva: number
  diagnosticoId?: string
  mecanicoId: string
  razonCambio?: string
  observacion?: string
  respuesta: 'pendiente' | 'aprobado' | 'rechazado'
  cantidadAprobada?: number
  valorAprobado?: number
  noContemplado?: { justificacion: string; cotizaciones: Archivo[] }
  retirada?: { motivo: string; fecha: string; usuarioId: string }
  compra?: SituacionCompra
  agregadaDespuesDeAutorizar?: boolean
  // LIQ-02: el trabajo o repuesto cambió de mecánico; "ejecucionIniciada" si el cambio fue con el proceso en reparación o después.
  reasignada?: { de: string; fecha: string; ejecucionIniciada: boolean }
}

// ENT-01: el sistema calcula el resultado; "total" = Autorizado, "parcial" = Autorizado parcialmente, "rechazo" = No autorizado.
export type ResultadoRespuesta = 'total' | 'parcial' | 'rechazo'

export interface RespuestaEntidad {
  id: string
  fecha: string
  // El supervisor de la entidad que respondió.
  usuarioId: string
  envioId?: string
  resultado: ResultadoRespuesta
  decisiones: { lineaId: string; decision: 'aprobado' | 'rechazado'; cantidad: number; valor: number; propuestoCantidad: number; propuestoValor: number }[]
  observacion?: string
}

export interface OrdenTrabajo {
  numero: number
  contratoId: string
  dependenciaId: string
  // Se elige en la hoja y es obligatorio para copiar el enlace.
  tipoMantenimiento?: 'preventivo' | 'correctivo'
  situacionCobro: 'pendiente_corte' | 'en_corte' | 'prefacturada'
  corte?: number
  estadoCorte?: EstadoCorte
  creadaEn: string
  mecanicoPorDefecto?: string
  razonMecanicoPorDefecto?: string
  lineas: LineaOrden[]
  respuestas: RespuestaEntidad[]
}

// HAB-02: lo que se elige en la hoja antes de que la orden de trabajo exista. No toma número del contrato.
export type BorradorOrden = Pick<OrdenTrabajo, 'tipoMantenimiento' | 'corte' | 'mecanicoPorDefecto' | 'razonMecanicoPorDefecto'> & {
  contratoId?: string
  dependenciaId?: string
}

// ENT-01: el enlace único que la coordinación genera y copia para que la entidad responda la orden de trabajo (sin inicio de sesión, sin vencimiento).
export interface EnvioEntidad {
  id: string
  codigo: string
  fecha: string
  usuarioId: string
  lineasIds: string[]
  // Cuándo la coordinación lo envió al supervisor. Sin este dato, el enlace solo se copió.
  enviadoEn?: string
  respondidoEn?: string
}

// EJE-03: la coordinación aprueba las actividades que van al taller; el cuadro del jefe de taller se arma con lo aprobado.
export interface AprobacionActividades {
  fecha: string
  usuarioId: string
  lineasIds: string[]
}

// EJE-05: una casilla por trabajo o repuesto y una observación opcional.
export interface Verificacion {
  lineaId: string
  marcada: boolean
  observacion?: string
}

export interface ControlCalidad {
  numero: number
  verificaciones: Verificacion[]
  observacion?: string
  completado?: { fecha: string; usuarioId: string }
}

export interface Salida {
  fecha: string
  kilometraje?: number
  recomendaciones?: string
  inventario?: RegistroInventario[]
  firmaAsesor: Firma
  firmaConductor: Firma
  usuarioId: string
}

export interface Proceso {
  ordenBorrador?: BorradorOrden
  id: string
  consecutivo: number
  vehiculoId: string
  entidadId: string
  sedeId: string
  estado: IdEstado
  fechaIngreso: string
  fechaEstado: string
  ingreso: DatosIngreso
  ordenServicio: OrdenServicio
  alertaKilometraje: boolean
  diagnosticos: Diagnostico[]
  ot?: OrdenTrabajo
  envios: EnvioEntidad[]
  actividadesAprobadas: AprobacionActividades[]
  controles: ControlCalidad[]
  salida?: Salida
  kmSalidaNoObligatorio?: string
}

export type TipoEvento = 'estado' | 'asignacion' | 'aprobacion' | 'dependencia' | 'envio' | 'orden'

export interface EventoHistorial {
  id: string
  procesoId: string
  fecha: string
  usuarioId: string
  tipo: TipoEvento
  estadoAnterior?: IdEstado
  estadoNuevo?: IdEstado
  descripcion?: string
  anterior?: string
  nuevo?: string
  observacion?: string
  soporte?: Archivo[]
}

export interface Notificacion {
  id: string
  usuarioId: string
  fecha: string
  evento: string
  procesoId?: string
  // Adónde lleva el aviso cuando no es al expediente.
  ruta?: string
  leida: boolean
  correo?: boolean
}

export interface RegistroKilometraje {
  id: string
  vehiculoId: string
  procesoId?: string
  fecha: string
  origen: 'ingreso' | 'prueba_inicio' | 'prueba_fin' | 'salida'
  kilometraje: number
  inferior: boolean
  estadoAlerta?: 'pendiente' | 'revisada'
  usuarioId?: string
  observacion?: string
  revision?: { fecha: string; usuarioId: string; observacion: string }
  correcciones?: { fecha: string; usuarioId: string; anterior: number; nuevo: number; justificacion: string }[]
}

// COM-01 a COM-12: compras de los trabajos y repuestos asignados a "INTERNO".
export type CondicionPago = 'Anticipado' | 'Contra entrega' | 'Crédito'

export interface Proveedor {
  id: string
  nombre: string
  nit: string
  direccion: string
  telefono: string
  // Uno o varios correos. A todos llega la orden de compra al aprobarla.
  correos?: string[]
  contacto?: string
  // Condición de pago por defecto. Las órdenes nuevas la traen y se puede cambiar en cada una.
  condicionPago?: CondicionPago
  diasCredito?: number
  activo: boolean
}

export type EstadoSolicitud = 'solicitada' | 'en_cotizacion' | 'cotizada'

// COM-02: una oferta de proveedor por trabajo o repuesto. Se escribe el valor con o sin IVA y el costo es el valor sin IVA por la cantidad.
export interface RespuestaCotizacion {
  proveedorId: string
  // Valor unitario sin IVA. Es el que se compara y el que pasa a la orden de compra.
  precio?: number
  // Valor unitario tal como lo dio el proveedor.
  valorEscrito: number
  conIva: boolean
  nota?: string
}

// COM-02: lo que cotizó un proveedor en la solicitud. El soporte vale para todas sus ofertas.
export interface CotizacionProveedor {
  proveedorId: string
  soporte?: Archivo[]
}

export interface LineaSolicitud {
  lineaId: string
  respuestas: RespuestaCotizacion[]
  // Oferta elegida a mano. Sin ella queda elegida la de menor costo. La justificación es obligatoria con la elección manual.
  elegidaManual?: string
  justificacion?: { texto: string; fecha: string; usuarioId: string }
}

export interface Solicitud {
  id: string
  numero: number
  procesoId: string
  estado: EstadoSolicitud
  fecha: string
  usuarioId: string
  observacion?: string
  lineas: LineaSolicitud[]
  cotizaciones: CotizacionProveedor[]
  cotizadaEn?: string
  // COM-07: la coordinación la devolvió a cotizar.
  devuelta?: { usuarioId: string; fecha: string; motivo: string }
}

export type EstadoOrdenCompra = 'borrador' | 'en_aprobacion' | 'aprobada' | 'recibida' | 'anulada'

export type MotivoNovedad = 'equivocado' | 'defectuoso' | 'faltante'

export interface NovedadLlegada {
  motivo: MotivoNovedad
  nota?: string
  fecha: string
  usuarioId: string
}

export interface LineaOrdenCompra {
  id: string
  lineaId: string
  tipo: 'R' | 'S'
  descripcion: string
  // Especificación completa del repuesto o servicio. Es lo único del repuesto que ve el proveedor.
  observaciones?: string
  cantidad: number
  // Valor aprobado, sin IVA. No se corrige al recibir.
  valor: number
  fechaEntrega?: string
  recibida: number
  servicioHecho?: boolean
  soporteServicio?: Archivo[]
  novedades: NovedadLlegada[]
}

export interface LlegadaOrden {
  id: string
  fecha: string
  usuarioId: string
  recibeId: string
  lineas: { id: string; cantidad: number }[]
}

export interface EnvioOrden {
  id: string
  medio: 'correo' | 'whatsapp' | 'otro'
  fecha: string
  usuarioId: string
  destinatarios: string[]
  resultado: 'enviada' | 'sin_correo' | 'fallo'
}

export interface PagoOrden {
  id: string
  fecha: string
  valor: number
  soporte: Archivo[]
  usuarioId: string
}

export interface EventoOrdenCompra {
  fecha: string
  usuarioId: string
  texto: string
  motivo?: string
}

export interface OrdenCompra {
  id: string
  // Se asigna al aprobar. El borrador no tiene número.
  numero?: number
  procesoId: string
  proveedorId: string
  estado: EstadoOrdenCompra
  fecha: string
  solicitadoPor: string
  condicionPago?: CondicionPago
  diasCredito?: number
  observaciones?: string
  lineas: LineaOrdenCompra[]
  aprobada?: { usuarioId: string; fecha: string }
  devuelta?: { usuarioId: string; fecha: string; motivo: string }
  anulada?: { usuarioId: string; fecha: string; motivo: string; aviso?: 'correo' | 'descarga' | 'ninguno' }
  envios: EnvioOrden[]
  llegadas: LlegadaOrden[]
  pagos: PagoOrden[]
  factura?: Archivo[]
  solicitudId?: string
  historial: EventoOrdenCompra[]
}

export type EstadoCorte = 'abierto' | 'prefacturado'

export interface EventoCorte {
  fecha: string
  usuarioId: string
  texto: string
  motivo?: string
  soporte?: Archivo[]
}

// PRF-03 y PRF-04: un corte pertenece a un solo contrato y se numera por contrato.
export interface Corte {
  id: string
  contratoId: string
  numero: number
  estado: EstadoCorte
  creadoEn: string
  usuarioId: string
  historial: EventoCorte[]
}

// PRF-05: factura real de un contrato y sus pagos. La prefactura confirmada no es una factura.
export interface PagoFactura {
  id: string
  valor: number
  fecha: string
  usuarioId: string
}

export interface Factura {
  id: string
  contratoId: string
  numero: string
  valor: number
  // Fecha de la factura (aaaa-mm-dd).
  fecha: string
  registradaEn: string
  usuarioId: string
  pagos: PagoFactura[]
}

// PRF-02: plantilla de prefactura de la entidad (la configura la gerencia operativa).
export interface PlantillaPrefactura {
  id: string
  entidadId: string
  nombre: string
  unArchivoPor: 'corte' | 'orden'
  unaFilaPor: 'orden' | 'linea' | 'item'
  ordenarPor: 'orden' | 'placa' | 'dependencia'
  subtotalPor: 'ninguno' | 'dependencia' | 'placa' | 'tipo'
  items: { modo: 'todos' | 'solo' | 'excepto'; maestras: string[] }
  activa: boolean
}

// LIQ-01: porcentaje de pago de un mecánico en un contrato, sobre el valor con o sin IVA.
export interface PorcentajePago {
  id: string
  contratoId: string
  mecanicoId: string
  porcentaje: number
  base: 'con_iva' | 'sin_iva'
  desde: string
  hasta?: string
}

// LIQ-03 y LIQ-04: descuentos y ajustes a favor de una liquidación.
export interface AjusteLiquidacion {
  id: string
  tipo: 'descuento' | 'ajuste'
  concepto: string
  valor: number
  motivo: string
  soporte: Archivo[]
  fecha: string
  usuarioId: string
}

export interface OrdenLiquidada {
  procesoId: string
  // Con el porcentaje y la base que tenía el contrato al calcular.
  porcentaje: number
  base: 'con_iva' | 'sin_iva'
  lineaIds: string[]
  // Trabajos y repuestos que la persona sacó de la liquidación.
  quitadas: string[]
}

export interface Liquidacion {
  id: string
  numero: number
  mecanicoId: string
  estado: 'calculada' | 'pagada'
  fecha: string
  usuarioId: string
  calculadaEn: string
  ordenes: OrdenLiquidada[]
  ajustes: AjusteLiquidacion[]
  pago?: { fecha: string; usuarioId: string; soporte: Archivo[] }
  historial: EventoCorte[]
}

// LIQ-03: elemento del almacén o repuesto pagado por el taller que se descuenta al mecánico; no maneja existencias.
export interface Suministro {
  id: string
  procesoId: string
  lineaId: string
  tipo: 'elemento' | 'repuesto'
  descripcion: string
  cantidad: number
  costoUnitario: number
  fecha: string
  usuarioId: string
}

// Parámetros contables (D-27 a D-31).
export interface ParametroGlobal {
  id: string
  nombre: string
  descripcion?: string
  porcentaje: number
}

export interface ConceptoContable {
  id: string
  familia: string
  concepto: string
  ambito: string
  territorio: string
  base: string
  tasa: number
  fundamento?: string
  desde: string
  hasta?: string
  notas?: string
}

export interface CostoTransversal {
  id: string
  contratoId: string
  conceptoId: string
  // El nombre del concepto se copia al asignarlo: un cambio posterior en el catálogo no lo modifica.
  concepto: string
  fecha: string
  valorSinIva: number
  notas?: string
}

export interface EstampillaContrato {
  id: string
  contratoId: string
  conceptoId: string
  // Datos del catálogo copiados al asignar la estampilla.
  concepto: string
  territorio: string
  base: string
  tasaCatalogo: number
  tarifaEspecial?: number
  notas?: string
}

export interface Datos {
  plantillasPrefactura: PlantillaPrefactura[]
  porcentajesPago: PorcentajePago[]
  liquidaciones: Liquidacion[]
  suministros: Suministro[]
  parametrosGlobales: ParametroGlobal[]
  conceptos: ConceptoContable[]
  costosTransversales: CostoTransversal[]
  estampillas: EstampillaContrato[]
  proveedores: Proveedor[]
  solicitudes: Solicitud[]
  ordenesCompra: OrdenCompra[]
  sedes: Sede[]
  entidades: Entidad[]
  dependencias: Dependencia[]
  contratos: Contrato[]
  mecanicos: Mecanico[]
  usuarios: Usuario[]
  vehiculos: Vehiculo[]
  vinculaciones: Vinculacion[]
  categorias: Categoria[]
  historialVehiculos: EventoVehiculo[]
  historialOferta: EventoOferta[]
  historialMaestras: EventoMaestra[]
  historialAccesos: EventoAcceso[]
  cargues: Cargue[]
  oferta: ItemOferta[]
  inventario: ElementoInventario[]
  procesos: Proceso[]
  historial: EventoHistorial[]
  notificaciones: Notificacion[]
  kilometrajes: RegistroKilometraje[]
  cortes: Corte[]
  facturas: Factura[]
  subpresupuestos: { contratoId: string; dependenciaId: string; valor: number }[]
  prefacturado: { contratoId: string; dependenciaId: string; valor: number }[]
  tiemposMaximos: Partial<Record<IdEstado, number>>
  siguienteConsecutivo: number
  siguienteOt: Record<string, number>
  ultimaSedeUsada: Record<string, string>
}
