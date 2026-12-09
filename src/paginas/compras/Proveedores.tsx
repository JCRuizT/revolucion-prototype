import { Navigate, useParams } from 'react-router'
import { mostrarAviso } from '../../componentes/Avisos'
import { crearRegistro, modificarRegistro } from '../../datos/acciones-maestras'
import { useAlmacen, useUsuarioActual } from '../../datos/almacen'
import { CONDICIONES_PAGO, historicoDeProveedor, novedadesDeProveedor, numeroOrdenCompra, numeroSolicitud, TEXTO_NOVEDAD } from '../../datos/compras'
import { puede } from '../../datos/permisos'
import type { CondicionPago, Proveedor } from '../../datos/tipos'
import { fecha, moneda } from '../../utiles/formato'
import { AccionesRegistro, BandaFicha, FichaMaestra, HistoricoMaestra, ListadoMaestra, PaginaFormulario, TablaFicha, type CampoSpec, type Valores } from '../maestras/Comunes'

// Proveedores de repuestos, insumos y servicios externos: datos fiscales y de contacto, y lo que ha cotizado cada uno.
const CAMPOS: CampoSpec[] = [
  { id: 'nombre', etiqueta: 'Razón social o nombre', tipo: 'texto', obligatorio: true },
  { id: 'nit', etiqueta: 'NIT o cédula', tipo: 'texto', obligatorio: true, maximo: 20 },
  { id: 'direccion', etiqueta: 'Dirección', tipo: 'texto', obligatorio: true },
  {
    id: 'telefono',
    etiqueta: 'Teléfono',
    tipo: 'texto',
    obligatorio: true,
    maximo: 10,
    validar: (v) => (/^\d{7,10}$/.test(String(v).trim()) ? undefined : 'Escriba el teléfono con 7 a 10 dígitos, sin espacios'),
  },
  {
    id: 'correos',
    etiqueta: 'Correos electrónicos',
    tipo: 'texto',
    validar: (v) => (String(v).trim() === '' || String(v).split(',').every((c) => /^\S+@\S+\.\S+$/.test(c.trim())) ? undefined : 'Escriba correos con formato válido, separados por coma'),
  },
  { id: 'contacto', etiqueta: 'Persona de contacto', tipo: 'texto' },
  { id: 'condicionPago', etiqueta: 'Condición de pago', tipo: 'seleccion', opciones: CONDICIONES_PAGO.map((c) => ({ id: c, nombre: c })) },
  { id: 'diasCredito', etiqueta: 'Días de crédito', tipo: 'numero', visible: (v) => v.condicionPago === 'Crédito', obligatorio: true, maximo: 3 },
]
const ETIQUETAS = Object.fromEntries(CAMPOS.map((c) => [c.id, c.etiqueta]))

export function Proveedores() {
  const datos = useAlmacen((estado) => estado.datos)
  const usuario = useUsuarioActual()
  if (!usuario) return null
  return (
    <ListadoMaestra<Proveedor>
      titulo="Proveedores"
      filas={datos.proveedores}
      textoBusqueda={(p) => `${p.nombre} ${p.nit} ${p.contacto ?? ''}`}
      activo={(p) => p.activo}
      ruta={(p) => `/proveedores/${p.id}`}
      nuevo={puede(usuario, 'proveedor_crear', 'crear') ? { texto: 'Nuevo proveedor', ruta: '/proveedores/nuevo' } : undefined}
      marcador="Buscar proveedor o repuesto"
      columnas={[
        { titulo: 'Razón social o nombre', valor: (p) => p.nombre, ordenar: (p) => p.nombre },
        { titulo: 'NIT o cédula', valor: (p) => <span className="whitespace-nowrap">{p.nit}</span> },
        { titulo: 'Contacto', valor: (p) => p.contacto ?? '' },
        { titulo: 'Teléfono', valor: (p) => p.telefono },
        { titulo: 'Estado', valor: (p) => (p.activo ? 'Activo' : 'Inactivo') },
      ]}
      tarjeta={(p) => ({ titulo: p.nombre, lineas: [`${p.nit}, ${p.telefono}`, p.activo ? 'Activo' : 'Inactivo'] })}
    />
  )
}

export function FichaProveedor() {
  const { id } = useParams()
  const datos = useAlmacen((estado) => estado.datos)
  const usuario = useUsuarioActual()
  const proveedor = datos.proveedores.find((p) => p.id === id)
  if (!usuario) return null
  if (!proveedor) return <Navigate to="/proveedores" replace />
  const historico = historicoDeProveedor(datos, proveedor.id)
  const novedades = novedadesDeProveedor(datos, proveedor.id)
  return (
    <FichaMaestra
      volver="/proveedores"
      textoVolver="Proveedores"
      titulo={proveedor.nombre}
      activo={proveedor.activo}
      acciones={<AccionesRegistro datos={datos} usuario={usuario} maestra="proveedores" id={proveedor.id} activo={proveedor.activo} nombre={proveedor.nombre} rutaModificar={`/proveedores/${proveedor.id}/modificar`} puedeModificar={puede(usuario, 'proveedor_crear', 'modificar')} />}
      banda={
        <>
          <BandaFicha
            datos={[
              ['Razón social o nombre', proveedor.nombre],
              ['NIT o cédula', proveedor.nit],
              ['Dirección', proveedor.direccion],
              ['Teléfono', proveedor.telefono],
              ['Correos electrónicos', (proveedor.correos ?? []).join(', ')],
              ['Persona de contacto', proveedor.contacto],
              ['Condición de pago', proveedor.condicionPago === 'Crédito' && proveedor.diasCredito ? `Crédito, ${proveedor.diasCredito} días` : (proveedor.condicionPago ?? '')],
            ]}
          />
        </>
      }
      pestanas={[
        {
          id: 'cotizaciones',
          soloTablas: true,
          nombre: 'Cotizaciones',
          contador: historico.length,
          contenido: (
            <div className="flex flex-col gap-4">
              <TablaFicha
                filas={historico}
                clave={(h) => `${h.solicitud.id}-${h.item}`}
                vacio="Este proveedor todavía no ha respondido cotizaciones"
                columnas={[
                  { titulo: 'Solicitud', celda: (h) => numeroSolicitud(h.solicitud.numero) },
                  { titulo: 'Fecha', celda: (h) => fecha(h.solicitud.cotizadaEn ?? h.solicitud.fecha) },
                  { titulo: 'Trabajo o repuesto', celda: (h) => h.item, ajustar: true },
                  { titulo: 'Valor unitario', celda: (h) => (h.respuesta.precio ? moneda(h.respuesta.precio) : '') },
                  { titulo: 'Nota', celda: (h) => h.respuesta.nota ?? '', ajustar: true },
                  { titulo: 'Resultado', celda: (h) => (h.elegido ? 'Elegido' : 'No elegido') },
                ]}
              />
              {novedades.length > 0 && (
                <TablaFicha
                  filas={novedades}
                  clave={(n) => `${n.orden.id}-${n.descripcion}-${n.novedad.fecha}`}
                  vacio=""
                  columnas={[
                    { titulo: 'Novedad', celda: (n) => TEXTO_NOVEDAD[n.novedad.motivo] },
                    { titulo: 'Fecha', celda: (n) => fecha(n.novedad.fecha) },
                    { titulo: 'Orden de compra', celda: (n) => (n.orden.numero ? numeroOrdenCompra(n.orden.numero) : 'Sin número') },
                    { titulo: 'Trabajo o repuesto', celda: (n) => n.descripcion, ajustar: true },
                    { titulo: 'Nota', celda: (n) => n.novedad.nota ?? '', ajustar: true },
                  ]}
                />
              )}
            </div>
          ),
        },
        { id: 'historico', soloTablas: true, nombre: 'Histórico', contenido: <HistoricoMaestra datos={datos} maestra="proveedores" registroId={proveedor.id} /> },
      ]}
    />
  )
}

export function FormularioProveedor() {
  const { id } = useParams()
  const datos = useAlmacen((estado) => estado.datos)
  const ejecutar = useAlmacen((estado) => estado.ejecutar)
  const usuario = useUsuarioActual()
  const proveedor = datos.proveedores.find((p) => p.id === id)
  if (!usuario) return null
  if (!puede(usuario, 'proveedor_crear', proveedor ? 'modificar' : 'crear')) return <Navigate to="/proveedores" replace />
  const repetido = (nit: string) => datos.proveedores.some((p) => p.id !== proveedor?.id && p.nit.replace(/\D/g, '') === nit.replace(/\D/g, ''))
  const campos = CAMPOS.map((c) => (c.id === 'nit' ? { ...c, validar: (v: string | boolean) => (repetido(String(v)) ? 'Ya existe un proveedor con ese NIT o cédula' : undefined) } : c))
  const inicial: Valores = { nombre: proveedor?.nombre ?? '', nit: proveedor?.nit ?? '', direccion: proveedor?.direccion ?? '', telefono: proveedor?.telefono ?? '', correos: (proveedor?.correos ?? []).join(', '), condicionPago: proveedor?.condicionPago ?? '', diasCredito: proveedor?.diasCredito ? String(proveedor.diasCredito) : '', contacto: proveedor?.contacto ?? '' }
  return (
    <PaginaFormulario
      titulo={proveedor ? `Modificar ${proveedor.nombre}` : 'Nuevo proveedor'}
      volver={proveedor ? `/proveedores/${proveedor.id}` : '/proveedores'}
      textoVolver={proveedor ? proveedor.nombre : 'Proveedores'}
      campos={campos}
      inicial={inicial}
      alGuardar={(v) => {
        const registro = {
          nombre: String(v.nombre).trim(),
          nit: String(v.nit).trim(),
          direccion: String(v.direccion).trim(),
          telefono: String(v.telefono).trim(),
          correos: String(v.correos).split(',').map((c) => c.trim()).filter(Boolean),
          condicionPago: (String(v.condicionPago) || undefined) as CondicionPago | undefined,
          diasCredito: v.condicionPago === 'Crédito' ? Number(v.diasCredito) : undefined,
          contacto: String(v.contacto).trim() || undefined,
        }
        if (proveedor) {
          ejecutar((d, ctx) => modificarRegistro(d, ctx, 'proveedores', proveedor.id, registro, ETIQUETAS))
          mostrarAviso('exito', 'Proveedor guardado')
          return `/proveedores/${proveedor.id}`
        }
        let nuevo = ''
        ejecutar((d, ctx) => {
          const r = crearRegistro<Proveedor>(d, ctx, 'proveedores', { ...registro, activo: true }, 'Proveedor')
          nuevo = r.id
          return r.datos
        })
        mostrarAviso('exito', `Proveedor ${registro.nombre} creado`)
        return `/proveedores/${nuevo}`
      }}
    />
  )
}
