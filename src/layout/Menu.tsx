import {
  BookOpen,
  Building2,
  Car,
  ClipboardCheck,
  ClipboardList,
  FileSpreadsheet,
  FileText,
  HandCoins,
  HardHat,
  History,
  MapPin,
  Network,
  Receipt,
  ReceiptText,
  ShoppingCart,
  Truck,
  UserCog,
  Wallet,
  Wrench,
  type LucideIcon,
} from 'lucide-react'
import { NavLink, useLocation } from 'react-router'
import { useAlmacen, useUsuarioActual } from '../data/almacen'
import type { IdIcono } from '../data/menu'
import { menuDelUsuario } from '../data/permisos'
import { solicitudesDeAprobacion } from '../data/solicitudes'

const ICONOS: Record<IdIcono, LucideIcon> = {
  taller: Wrench,
  historial: History,
  vehiculo: Car,
  oferta: ReceiptText,
  solicitud: ClipboardList,
  compra: ShoppingCart,
  autorizar: ClipboardCheck,
  proveedor: Truck,
  saldos: Wallet,
  corte: FileSpreadsheet,
  factura: Receipt,
  liquidacion: HandCoins,
  libro: BookOpen,
  entidad: Building2,
  dependencia: Network,
  contrato: FileText,
  mecanico: HardHat,
  sucursal: MapPin,
  usuarios: UserCog,
}

// SUP-02: para el supervisor de la entidad la bandeja se llama "Vehículos de mis contratos".
export function nombreOpcion(id: string, nombre: string, tipo?: string): string {
  return id === 'vehiculos-en-proceso' && tipo === 'supervisor' ? 'Vehículos de mis contratos' : nombre
}

interface PropiedadesMenu {
  contraido?: boolean
  alElegir?: () => void
}

// NAV-02: grupos siempre visibles; todo grupo lleva su título, también cuando es el único (decisión del cliente en revisión). Contraído: isotipo e íconos (decisión de construcción).
export function Menu({ contraido = false, alElegir }: PropiedadesMenu) {
  const usuario = useUsuarioActual()
  const { pathname } = useLocation()
  const grupos = menuDelUsuario(usuario)
  const datos = useAlmacen((estado) => estado.datos)
  const porResponder = solicitudesDeAprobacion(datos, usuario).porResponder.length

  return (
    <nav aria-label="Menú principal" className="flex flex-col">
      <div className={`flex justify-center ${contraido ? 'pb-3' : 'pb-4'}`}>
        <img
          src="/marca/isotipo-blanco.png"
          alt="Revolución Motors"
          className={contraido ? 'h-5 w-auto' : 'h-10 w-auto'}
        />
      </div>
      {grupos.map((grupo) => (
        <div key={grupo.id} className="flex flex-col gap-1">
          {contraido ? (
            <hr className="mx-2 my-3 border-white/25" />
          ) : (
            <p className="grupo-menu mx-3 mt-3 mb-1 text-texto-menu-grupo">
              {grupo.nombre}
            </p>
          )}
          <ul className="flex flex-col gap-1">
            {grupo.opciones.map((opcion) => {
              const Icono = ICONOS[opcion.icono]
              const enExpediente = opcion.id === 'vehiculos-en-proceso' && pathname.startsWith('/procesos/')
              const contador = opcion.id === 'solicitudes-de-aprobacion' ? porResponder : 0
              const nombre = nombreOpcion(opcion.id, opcion.nombre, usuario?.tipo)
              return (
                <li key={opcion.id}>
                  <NavLink
                    to={opcion.ruta}
                    onClick={alElegir}
                    title={nombre}
                    aria-label={contraido ? (contador ? `${nombre}, ${contador} por responder` : nombre) : undefined}
                    className={({ isActive }) =>
                      `relative flex min-h-9 items-center gap-2.5 text-white no-underline hover:bg-white/10 ${
                        contraido ? 'justify-center px-2.5' : 'px-3'
                      } ${isActive || enExpediente ? 'bg-white/15 font-medium shadow-[inset_3px_0_0_var(--color-cian)]' : ''}`
                    }
                  >
                    <Icono size={18} className="shrink-0" aria-hidden="true" />
                    {!contraido && <span className="min-w-0 py-1 leading-tight">{nombre}</span>}
                    {contador > 0 && (
                      <span className={`rounded-full bg-white px-1.5 text-center text-sm font-semibold text-marca ${contraido ? 'absolute top-0.5 right-0.5 min-w-4' : 'ml-auto min-w-5'}`}>
                        {contador}
                      </span>
                    )}
                  </NavLink>
                </li>
              )
            })}
          </ul>
        </div>
      ))}
    </nav>
  )
}
