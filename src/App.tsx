import type { ReactElement } from 'react'
import { Navigate, createBrowserRouter } from 'react-router'
import { OPCIONES_MENU } from './data/menu'
import { Marco } from './layout/Marco'
import { Bandeja } from './pages/bandeja/Bandeja'
import { OrdenCompraPagina, OrdenesCompra } from './pages/compras/OrdenesCompra'
import { FichaProveedor, FormularioProveedor, Proveedores } from './pages/compras/Proveedores'
import { Autorizaciones } from './pages/compras/Autorizaciones'
import { CuadroControl } from './pages/compras/CuadroControl'
import { GenerarOrdenes } from './pages/compras/GenerarOrdenes'
import { Cotizaciones } from './pages/compras/Solicitudes'
import { AsistenteCargue } from './pages/cargue/AsistenteCargue'
import { ParametrosContables } from './pages/contabilidad/ParametrosContables'
import { Expediente } from './pages/expediente/Expediente'
import { CortePagina, Cortes } from './pages/facturacion/Cortes'
import { Facturas } from './pages/facturacion/Facturas'
import { LiquidacionPagina, Liquidaciones } from './pages/facturacion/Liquidaciones'
import { HistorialVehiculos } from './pages/historial/HistorialVehiculos'
import { NuevoIngreso } from './pages/ingreso/NuevoIngreso'
import { Inicio } from './pages/Inicio'
import { InicioSesion } from './pages/InicioSesion'
import { PaginaOpcion } from './pages/PaginaOpcion'
import { Contratos, FichaContrato, FormularioContrato } from './pages/maestras/Contratos'
import { Dependencias } from './pages/maestras/Dependencias'
import { Entidades, FichaEntidad, FormularioEntidad } from './pages/maestras/Entidades'
import { FichaMecanico, FormularioMecanico, Mecanicos } from './pages/maestras/Mecanicos'
import { FichaSucursal, FormularioSucursal, Sucursales } from './pages/maestras/Sucursales'
import { OfertaContrato } from './pages/oferta/OfertaContrato'
import { OfertaEconomica } from './pages/oferta/OfertaEconomica'
import { RecuperarContrasena } from './pages/RecuperarContrasena'
import { RespuestaEntidad } from './pages/respuesta/RespuestaEntidad'
import { ContrasenaNueva } from './pages/ContrasenaNueva'
import { Salida } from './pages/salida/Salida'
import { FichaUsuario, PermisosIniciales } from './pages/usuarios/FichaUsuario'
import { FormularioUsuario } from './pages/usuarios/FormularioUsuario'
import { Usuarios } from './pages/usuarios/Usuarios'
import { SemaforoSaldos } from './pages/saldos/SemaforoSaldos'
import { SolicitudesAprobacion } from './pages/solicitudes/SolicitudesAprobacion'
import { FichaVehiculo } from './pages/vehiculos/FichaVehiculo'
import { NuevoVehiculo } from './pages/vehiculos/NuevoVehiculo'
import { Vehiculos } from './pages/vehiculos/Vehiculos'

const PAGINAS_MAESTRAS: Record<string, ReactElement> = {
  'solicitudes-de-aprobacion': <SolicitudesAprobacion />,
  entidades: <Entidades />,
  dependencias: <Dependencias />,
  contratos: <Contratos />,
  mecanicos: <Mecanicos />,
  sucursales: <Sucursales />,
  usuarios: <Usuarios />,
  'cortes-y-prefactura': <Cortes />,
  facturas: <Facturas />,
  'liquidacion-de-mecanicos': <Liquidaciones />,
  'catalogo-contable': <ParametrosContables seccion="catalogo" />,
  'parametros-por-contrato': <ParametrosContables seccion="contrato" />,
}

export const enrutador = createBrowserRouter([
  { path: '/ingresar', element: <InicioSesion /> },
  { path: '/respuesta/:codigo', element: <RespuestaEntidad /> },
  { path: '/recuperar-contrasena', element: <RecuperarContrasena /> },
  { path: '/restablecer-contrasena', element: <ContrasenaNueva /> },
  {
    path: '/',
    element: <Marco />,
    children: [
      { index: true, element: <Inicio /> },
      ...OPCIONES_MENU.map((opcion) => ({
        path: opcion.ruta.slice(1),
        element: opcion.id === 'vehiculos-en-proceso' ? <Bandeja /> : opcion.id === 'historial-de-vehiculos' ? <HistorialVehiculos /> : opcion.id === 'vehiculos' ? <Vehiculos /> : opcion.id === 'oferta-economica' ? <OfertaEconomica /> : opcion.id === 'semaforo-de-saldos' ? <SemaforoSaldos /> : opcion.id === 'solicitudes-de-compra' ? <Cotizaciones /> : opcion.id === 'autorizaciones' ? <Autorizaciones /> : opcion.id === 'ordenes-de-compra' ? <OrdenesCompra /> : opcion.id === 'proveedores' ? <Proveedores /> : PAGINAS_MAESTRAS[opcion.id] ?? <PaginaOpcion titulo={opcion.nombre} />,
      })),
      { path: 'procesos/:id', element: <Expediente /> },
      { path: 'cortes-y-prefactura/:id', element: <CortePagina /> },
      { path: 'liquidacion-de-mecanicos/:id', element: <LiquidacionPagina /> },
      { path: 'solicitudes-de-compra/:id', element: <Cotizaciones /> },
      { path: 'solicitudes-de-compra/:id/cuadro', element: <CuadroControl /> },
      { path: 'solicitudes-de-compra/:id/generar-ordenes', element: <GenerarOrdenes /> },
      { path: 'ordenes-de-compra/:id', element: <OrdenCompraPagina /> },
      { path: 'proveedores/nuevo', element: <FormularioProveedor /> },
      { path: 'proveedores/:id', element: <FichaProveedor /> },
      { path: 'proveedores/:id/modificar', element: <FormularioProveedor /> },
      { path: 'ingresos/nuevo', element: <NuevoIngreso /> },
      { path: 'procesos/:id/salida', element: <Salida /> },
      { path: 'vehiculos/nuevo', element: <NuevoVehiculo /> },
      { path: 'vehiculos/cargue', element: <AsistenteCargue tipo="vehiculos" /> },
      { path: 'vehiculos/:id', element: <FichaVehiculo /> },
      { path: 'oferta-economica/:contratoId', element: <OfertaContrato /> },
      { path: 'oferta-economica/:contratoId/cargue', element: <AsistenteCargue tipo="oferta" /> },
      { path: 'entidades/nueva', element: <FormularioEntidad /> },
      { path: 'entidades/:id', element: <FichaEntidad /> },
      { path: 'entidades/:id/modificar', element: <FormularioEntidad /> },
      { path: 'contratos/nuevo', element: <FormularioContrato /> },
      { path: 'contratos/:id', element: <FichaContrato /> },
      { path: 'contratos/:id/modificar', element: <FormularioContrato /> },
      { path: 'mecanicos/nuevo', element: <FormularioMecanico /> },
      { path: 'mecanicos/:id', element: <FichaMecanico /> },
      { path: 'mecanicos/:id/modificar', element: <FormularioMecanico /> },
      { path: 'sucursales/nueva', element: <FormularioSucursal /> },
      { path: 'sucursales/:id', element: <FichaSucursal /> },
      { path: 'sucursales/:id/modificar', element: <FormularioSucursal /> },
      { path: 'usuarios/nuevo', element: <FormularioUsuario /> },
      { path: 'usuarios/:id', element: <FichaUsuario /> },
      { path: 'usuarios/:id/modificar', element: <FormularioUsuario /> },
      { path: 'usuarios/:id/permisos-iniciales', element: <PermisosIniciales /> },
      { path: '*', element: <Navigate to="/" replace /> },
    ],
  },
])
