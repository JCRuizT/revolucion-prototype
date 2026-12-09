import { Image as IconoImagen, TriangleAlert } from 'lucide-react'
import { useState, type ReactNode } from 'react'
import { Button } from 'react-aria-components'
import { Miniatura, Visor } from '../../../componentes/Archivos'
import { Boton } from '../../../componentes/Boton'
import { useUsuarioActual } from '../../../datos/almacen'
import { puede } from '../../../datos/permisos'
import { diagnosticoPendiente, gestionesPendientes } from '../../../datos/procesos'
import type { Datos, Diagnostico, Proceso } from '../../../datos/tipos'
import { fechaHora, nombreCompleto } from '../../../utiles/formato'
import { ACCION_PRINCIPAL, PanelDiagnostico } from '../PanelDiagnostico'
import { diagnosticoEditable } from '../PestanaDiagnosticos'
import { EstadoVacio } from '../../../componentes/EstadoVacio'

const ROTULO = 'text-sm font-medium text-texto-sec'

function Etiqueta({ tono, children }: { tono: 'alerta' | 'info'; children: ReactNode }) {
  return (
    <span className={`inline-flex items-center gap-1 rounded-sm px-1.5 py-px text-sm font-semibold ${tono === 'alerta' ? 'bg-alerta-fondo text-alerta-texto' : 'bg-marca-suave text-marca'}`}>
      {tono === 'alerta' && <TriangleAlert size={16} aria-hidden="true" />}
      {children}
    </span>
  )
}

function Vacio({ icono, titulo, texto }: { icono: ReactNode; titulo: string; texto: string }) {
  return (
    <div>
      <p className={`${ROTULO} mb-1 font-semibold`}>{titulo}</p>
      <div className="flex flex-col items-center gap-1 rounded-xl border border-dashed border-borde px-4 py-4 text-center text-texto-sec">
        {icono}
        <span>{texto}</span>
      </div>
    </div>
  )
}

function Dato({ rotulo, children }: { rotulo: string; children: ReactNode }) {
  return (
    <div className="min-w-0">
      <dt className={ROTULO}>{rotulo}</dt>
      <dd className="font-medium">{children}</dd>
    </div>
  )
}

interface PropiedadesTarjeta {
  numero: number
  etiqueta: ReactNode
  autorizadoPor: string
  mecanico?: string
  aviso?: string
  // "Cargar diagnóstico" de este diagnóstico: cada uno de los que se habilitaron se carga por separado.
  cargar?: () => void
}

// Diagnóstico por registrar: quién lo autorizó. Las fotos de la hoja del mecánico las sube o toma la coordinación administrativa (20/11/2026).
function TarjetaPorRegistrar({ numero, etiqueta, autorizadoPor, mecanico, aviso, cargar }: PropiedadesTarjeta) {
  return (
    <>
      <section aria-label={`Diagnóstico ${numero}`} className="border-b border-linea px-5 py-3.5">
        <div className="flex items-center gap-2.5">
          <h3 className="flex-1 text-lg font-semibold">{`Diagnóstico ${numero}`}</h3>
          {etiqueta}
        </div>
        <dl className="mt-3.5 grid gap-x-4 gap-y-3 sm:grid-cols-2">
          <Dato rotulo="Autorizado por">{autorizadoPor}</Dato>
          {mecanico && <Dato rotulo="Mecánico">{mecanico}</Dato>}
          <Dato rotulo="Situación">Por registrar</Dato>
        </dl>
        {aviso && <p className="mt-3 text-texto-sec">{aviso}</p>}
      </section>
      <div className="border-b border-linea px-5 py-3.5 last:border-b-0">
        <Vacio icono={<IconoImagen size={20} aria-hidden="true" />} titulo="Fotos" texto="Falta la foto de la hoja del mecánico" />
        {cargar && (
          <div className="mt-3 flex justify-end">
            <Button onPress={cargar} className={`${ACCION_PRINCIPAL} cursor-pointer`}>
              Cargar diagnóstico
            </Button>
          </div>
        )}
      </div>
    </>
  )
}

// HAB-01, HAB-02 y DIA-01: vista Diagnósticos de la ruta. Un diagnóstico por cada autorización, del más reciente al más antiguo.
export function DiagnosticosRuta({ datos, proceso, alCargar }: { datos: Datos; proceso: Proceso; alCargar: (diagnosticoId: string) => void }) {
  const usuario = useUsuarioActual()
  const conPermiso = puede(usuario, 'diagnostico_crear')
  // El encabezado del expediente ya ofrece "Cargar diagnóstico" para el primer diagnóstico por registrar: no se repite el botón en su tarjeta.
  const enEncabezado = usuario && gestionesPendientes(usuario, proceso).includes('hacer_diagnostico') ? diagnosticoPendiente(proceso) : undefined
  const nombreUsuario = (id: string | undefined) => {
    const usuario = datos.usuarios.find((u) => u.id === id)
    return usuario ? nombreCompleto(usuario) : ''
  }

  if (proceso.diagnosticos.length === 0) {
    return <EstadoVacio>Este proceso aún no tiene diagnósticos</EstadoVacio>
  }

  return (
    <div>
      {proceso.diagnosticos.toSorted((a, b) => b.numero - a.numero).map((diagnostico) => (
        <TarjetaDeDiagnostico
          key={diagnostico.id}
          diagnostico={diagnostico}
          nombreUsuario={nombreUsuario}
          nombreMecanico={(id) => datos.mecanicos.find((m) => m.id === id)?.nombre}
          alCargar={conPermiso && diagnostico.id !== enEncabezado?.id ? () => alCargar(diagnostico.id) : undefined}
          alEditar={conPermiso && diagnosticoEditable(proceso) ? () => alCargar(diagnostico.id) : undefined}
        />
      ))}
    </div>
  )
}

function TarjetaDeDiagnostico({ diagnostico, nombreUsuario, nombreMecanico, alCargar, alEditar }: { diagnostico: Diagnostico; nombreUsuario: (id: string) => string; nombreMecanico: (id: string) => string | undefined; alCargar?: () => void; alEditar?: () => void }) {
  const autorizadoPor = `${nombreUsuario(diagnostico.autorizadoPor)}, ${fechaHora(diagnostico.fechaAutorizacion)}`
  if (diagnostico.estado === 'registrado') {
    return (
      <div className="border-b border-linea p-4">
        <PanelDiagnostico
          diagnostico={diagnostico}
          soloConsulta={false}
          accion={alEditar ? { texto: 'Editar diagnóstico', alPresionar: alEditar, principal: false } : undefined}
          datos={{ autorizadoPor: nombreUsuario(diagnostico.autorizadoPor), mecanico: nombreMecanico(diagnostico.mecanicoId) }}
        />
      </div>
    )
  }
  return (
    <TarjetaPorRegistrar
      numero={diagnostico.numero}
      etiqueta={<Etiqueta tono="info">Por registrar</Etiqueta>}
      autorizadoPor={autorizadoPor}
      mecanico={nombreMecanico(diagnostico.mecanicoId)}
      cargar={alCargar}
    />
  )
}

// Columna derecha de la vista Diagnósticos: lo del ingreso que sirve para decidir el mecánico o consultar mientras se diagnostica.
export function IngresoLateral({ proceso }: { proceso: Proceso }) {
  const ingreso = proceso.ingreso
  const [visor, setVisor] = useState(false)
  const fotos = ingreso.fotos.filter((f) => f.tipo.startsWith('image/')).length
  const videos = ingreso.fotos.length - fotos
  const orden = ingreso.ordenServicio[0]
  const numero = proceso.ordenServicio.numero
  return (
    <div>
      <div className="border-b border-linea px-4 py-3">
        <h3 className="text-lg font-semibold">Ingreso, para consultar</h3>
      </div>
      <div className="border-b border-linea px-4 py-3">
        <p className={ROTULO}>Falla reportada</p>
        <p>{ingreso.falla}</p>
      </div>
      <div className="border-b border-linea px-4 py-3">
        <p className={ROTULO}>Observaciones del conductor</p>
        <p>{ingreso.observacionesConductor || 'Sin observaciones'}</p>
      </div>
      <div className="border-b border-linea px-4 py-3">
        <p className={ROTULO}>Fotos del ingreso</p>
        <div className="mt-1 flex flex-wrap gap-1.5">
          {ingreso.fotos.slice(0, 4).map((archivo, indice) => (
            <Miniatura key={archivo.id} archivo={archivo} etiqueta={archivo.observacion ?? `Foto ${indice + 1}`} tamano="size-16" />
          ))}
        </div>
        <p className="mt-1 text-texto-sec">{`${fotos} ${fotos === 1 ? 'foto' : 'fotos'} y ${videos} ${videos === 1 ? 'video' : 'videos'}`}</p>
      </div>
      <div className="px-4 py-3">
        <p className={ROTULO}>Orden de servicio de la entidad</p>
        {orden ? (
          <>
            {numero && <p className="font-medium">{`N.º ${numero}`}</p>}
            <Boton variante="secundario" onPress={() => setVisor(true)} className="mt-2">
              Ver orden de servicio
            </Boton>
            <Visor archivo={orden} abierto={visor} alCerrar={() => setVisor(false)} />
          </>
        ) : (
          <p className="text-texto-sec">Sin orden de servicio adjunta</p>
        )}
      </div>
    </div>
  )
}
