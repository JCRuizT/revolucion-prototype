import { Link, Navigate, useParams } from 'react-router'
import { mostrarAviso } from '../../componentes/Avisos'
import { crearRegistro, modificarRegistro } from '../../datos/acciones-maestras'
import { useAlmacen, useUsuarioActual } from '../../datos/almacen'
import { puede } from '../../datos/permisos'
import { capasContrato } from '../../datos/saldos'
import type { Contrato } from '../../datos/tipos'
import { monedaAbreviada } from '../../utiles/formato'
import { AccionesRegistro, BandaFicha, FichaMaestra, HistoricoMaestra, ListadoMaestra, PaginaFormulario, type CampoSpec, type Valores } from './Comunes'

export const TIPOS_CONTRATACION = ['Licitación pública', 'Selección abreviada', 'Concurso de méritos', 'Contratación directa', 'Mínima cuantía']

// Configuración de contratos: los campos de la creación de la maestra de contratos.
export function Contratos() {
  const datos = useAlmacen((estado) => estado.datos)
  const usuario = useUsuarioActual()
  if (!usuario) return null
  const entidad = (c: Contrato) => datos.entidades.find((e) => e.id === c.entidadId)
  return (
    <ListadoMaestra<Contrato>
      titulo="Contratos"
      filas={datos.contratos}
      textoBusqueda={(c) => `${c.numero} ${c.numeroProceso ?? ''} ${entidad(c)?.nombre} ${entidad(c)?.nombreCorto} ${c.objeto}`}
      activo={(c) => c.activo}
      ruta={(c) => `/contratos/${c.id}`}
      nuevo={puede(usuario, 'contrato_crear', 'crear') ? { texto: 'Nuevo contrato', ruta: '/contratos/nuevo' } : undefined}
      marcador="Buscar por número, entidad u objeto"
      columnas={[
        { titulo: 'Número de contrato', valor: (c) => c.numero, ordenar: (c) => c.numero },
        { titulo: 'Entidad', valor: (c) => entidad(c)?.nombreCorto, ordenar: (c) => entidad(c)?.nombreCorto ?? '' },
        { titulo: 'Objeto', valor: (c) => <span className="line-clamp-2">{c.objeto}</span> },
        { titulo: 'Sucursal', valor: (c) => datos.sedes.find((s) => s.id === c.sedeId)?.nombre, ordenar: (c) => c.sedeId },
        { titulo: 'Estado', valor: (c) => (c.activo ? 'Activo' : 'Inactivo') },
      ]}
      tarjeta={(c) => ({ titulo: c.numero, lineas: [entidad(c)?.nombre ?? '', c.objeto, c.activo ? 'Activo' : 'Inactivo'] })}
    />
  )
}

export function FichaContrato() {
  const { id } = useParams()
  const datos = useAlmacen((estado) => estado.datos)
  const usuario = useUsuarioActual()
  const contrato = datos.contratos.find((c) => c.id === id)
  if (!usuario) return null
  if (!contrato) return <Navigate to="/contratos" replace />
  const entidad = datos.entidades.find((e) => e.id === contrato.entidadId)
  const vehiculos = datos.vinculaciones.filter((v) => v.contratoId === contrato.id && v.activa).length
  const capas = capasContrato(datos, contrato.id)
  return (
    <FichaMaestra
      volver="/contratos"
      textoVolver="Contratos"
      titulo={`Contrato ${contrato.numero}`}
      subtitulo={entidad?.nombre}
      activo={contrato.activo}
      acciones={<AccionesRegistro datos={datos} usuario={usuario} maestra="contratos" id={contrato.id} activo={contrato.activo} nombre={`Contrato ${contrato.numero}`} rutaModificar={`/contratos/${contrato.id}/modificar`} puedeModificar={puede(usuario, 'contrato_crear', 'modificar')} />}
      banda={
        <BandaFicha
          datos={[
            ['Número de contrato', contrato.numero],
            ['Número de proceso', contrato.numeroProceso],
            ['Objeto del contrato', contrato.objeto],
            ['Tipo de contratación', contrato.tipoContratacion],
            ['Entidad que contrata', entidad?.nombre],
            ['NIT de la entidad', entidad?.nit],
            ['Supervisor o interventor', contrato.supervisor],
            ['Sucursal que lo atiende', datos.sedes.find((s) => s.id === contrato.sedeId)?.nombre],
            ['Permite trabajos y repuestos no contemplados en la oferta', contrato.permiteNoContemplados ? 'Sí' : 'No'],
            ['Permite ajustar el valor de los conceptos de la oferta', contrato.permiteAjustarValor ? 'Sí' : 'No'],
            ['Razón social del contratista', contrato.razonSocialContratista],
            ['Alerta del saldo desde', `${contrato.porcentajeAlerta} % usado`],
          ]}
          cifras={[
            ['Vehículos vinculados', vehiculos],
            [
              'Conceptos activos de la oferta',
              <Link key="oferta" to={`/oferta-economica/${contrato.id}`} className="text-texto">
                {datos.oferta.filter((i) => i.contratoId === contrato.id && i.activo).length}
              </Link>,
            ],
            ['Presupuesto', monedaAbreviada(capas.total)],
          ]}
        />
      }
      pestanas={[{ id: 'historico', soloTablas: true, nombre: 'Histórico', contenido: <HistoricoMaestra datos={datos} maestra="contratos" registroId={contrato.id} /> }]}
    />
  )
}

export function FormularioContrato() {
  const { id } = useParams()
  const datos = useAlmacen((estado) => estado.datos)
  const ejecutar = useAlmacen((estado) => estado.ejecutar)
  const usuario = useUsuarioActual()
  const contrato = datos.contratos.find((c) => c.id === id)
  if (!usuario) return null
  if (!puede(usuario, 'contrato_crear', contrato ? 'modificar' : 'crear')) return <Navigate to="/contratos" replace />
  const campos: CampoSpec[] = [
    { id: 'numero', etiqueta: 'Número de contrato', tipo: 'texto', obligatorio: true, validar: (v) => (datos.contratos.some((c) => c.id !== contrato?.id && c.numero === String(v).trim()) ? 'Ya existe un contrato con ese número' : undefined) },
    { id: 'numeroProceso', etiqueta: 'Número de proceso', tipo: 'texto' },
    { id: 'objeto', etiqueta: 'Objeto del contrato', tipo: 'area', obligatorio: true },
    { id: 'tipoContratacion', etiqueta: 'Tipo de contratación', tipo: 'seleccion', obligatorio: true, opciones: TIPOS_CONTRATACION.map((t) => ({ id: t, nombre: t })) },
    { id: 'entidadId', etiqueta: 'Entidad que contrata', tipo: 'seleccion', obligatorio: true, opciones: datos.entidades.filter((e) => e.activa || e.id === contrato?.entidadId).map((e) => ({ id: e.id, nombre: e.nombre })) },
    { id: 'sedeId', etiqueta: 'Sucursal que lo atiende', tipo: 'seleccion', obligatorio: true, opciones: datos.sedes.filter((s) => s.tipo === 'principal' && (s.activa || s.id === contrato?.sedeId)).map((s) => ({ id: s.id, nombre: s.nombre })) },
    { id: 'supervisor', etiqueta: 'Supervisor o interventor', tipo: 'texto' },
    { id: 'razonSocialContratista', etiqueta: 'Razón social del contratista', tipo: 'texto' },
    { id: 'porcentajeAlerta', etiqueta: 'Alerta del saldo desde (% usado)', tipo: 'numero', obligatorio: true, maximo: 3, validar: (v) => (Number(v) < 1 || Number(v) > 100 ? 'Entre 1 y 100' : undefined) },
    { id: 'permiteNoContemplados', etiqueta: 'Permite trabajos y repuestos no contemplados en la oferta', tipo: 'si_no' },
    { id: 'permiteAjustarValor', etiqueta: 'Permite ajustar el valor de los conceptos de la oferta en la aprobación', tipo: 'si_no' },
  ]
  const etiquetas = Object.fromEntries(campos.map((c) => [c.id, c.etiqueta]))
  const inicial: Valores = {
    numero: contrato?.numero ?? '',
    numeroProceso: contrato?.numeroProceso ?? '',
    objeto: contrato?.objeto ?? '',
    tipoContratacion: contrato?.tipoContratacion ?? '',
    entidadId: contrato?.entidadId ?? '',
    sedeId: contrato?.sedeId ?? '',
    supervisor: contrato?.supervisor ?? '',
    razonSocialContratista: contrato?.razonSocialContratista ?? 'Revolución Motors S.A.S.',
    porcentajeAlerta: String(contrato?.porcentajeAlerta ?? 80),
    permiteNoContemplados: contrato?.permiteNoContemplados ?? false,
    permiteAjustarValor: contrato?.permiteAjustarValor ?? false,
  }
  const nombre = (campo: string, valor: unknown) =>
    campo === 'entidadId' ? (datos.entidades.find((e) => e.id === valor)?.nombre ?? 'Vacío') : campo === 'sedeId' ? (datos.sedes.find((s) => s.id === valor)?.nombre ?? 'Vacío') : typeof valor === 'boolean' ? (valor ? 'Sí' : 'No') : valor === undefined || valor === '' ? 'Vacío' : String(valor)
  return (
    <PaginaFormulario
      titulo={contrato ? `Modificar contrato ${contrato.numero}` : 'Nuevo contrato'}
      volver={contrato ? `/contratos/${contrato.id}` : '/contratos'}
      textoVolver={contrato ? `Contrato ${contrato.numero}` : 'Contratos'}
      campos={campos}
      inicial={inicial}
      alGuardar={(v) => {
        const registro = {
          numero: String(v.numero).trim(),
          numeroProceso: String(v.numeroProceso).trim() || undefined,
          objeto: String(v.objeto).trim(),
          tipoContratacion: String(v.tipoContratacion),
          entidadId: String(v.entidadId),
          sedeId: String(v.sedeId),
          supervisor: String(v.supervisor).trim() || undefined,
          razonSocialContratista: String(v.razonSocialContratista).trim() || undefined,
          porcentajeAlerta: Number(v.porcentajeAlerta),
          permiteNoContemplados: Boolean(v.permiteNoContemplados),
          permiteAjustarValor: Boolean(v.permiteAjustarValor),
        }
        if (contrato) {
          ejecutar((d, ctx) => modificarRegistro(d, ctx, 'contratos', contrato.id, registro, etiquetas, nombre))
          mostrarAviso('exito', 'Contrato guardado')
          return `/contratos/${contrato.id}`
        }
        let nuevo = ''
        ejecutar((d, ctx) => {
          const r = crearRegistro<Contrato>(d, ctx, 'contratos', { ...registro, activo: true }, 'Contrato')
          nuevo = r.id
          return { ...r.datos, siguienteOt: { ...r.datos.siguienteOt, [r.id]: 1 } }
        })
        mostrarAviso('exito', `Contrato ${registro.numero} creado`)
        return `/contratos/${nuevo}`
      }}
    />
  )
}
