import { useState } from 'react'
import { Check, PenLine } from 'lucide-react'
import { Button } from 'react-aria-components'
import { AreaFirma } from '../../componentes/AreaFirma'
import { Campo } from '../../componentes/Campo'
import { ConPie } from '../../componentes/ConPie'
import { guardarFirmaUsuario } from '../../datos/acciones'
import { useAlmacen } from '../../datos/almacen'
import type { Datos, Usuario } from '../../datos/tipos'
import { nombreCompleto } from '../../utiles/formato'
import { contextoDe, type Borrador, type Errores } from './borrador'

interface PropiedadesPaso {
  datos: Datos
  usuario: Usuario
  borrador: Borrador
  cambiar: (cambio: Partial<Borrador>) => void
  errores: Errores
  sedeNombre?: string
}

function Resumen({ filas }: { filas: [string, string][] }) {
  return (
    <dl className="rejilla-datos">
      {filas.map(([etiqueta, valor]) => (
        <div key={etiqueta} className="flex min-w-0 flex-col gap-0.5">
          <dt className="text-sm text-texto-sec">{etiqueta}</dt>
          <dd className="font-medium break-words">{valor}</dd>
        </div>
      ))}
    </dl>
  )
}

function EspacioFirma({ titulo, imagen, texto, error, alFirmar, etiquetaBoton, fija }: { titulo: string; imagen?: string; texto?: string; error?: string; alFirmar: () => void; etiquetaBoton: string; fija?: boolean }) {
  return (
    <div className="flex flex-col gap-2">
      <span className="font-medium">
        {titulo}
        <span aria-hidden="true"> *</span>
      </span>
      <ConPie error={error && !imagen ? error : undefined} alerta>
      {fija && imagen ? (
        <div className="flex h-36 items-center justify-center rounded-xl border border-linea bg-superficie-suave">
          <img src={imagen} alt={etiquetaBoton} className="max-h-28 max-w-[90%]" />
        </div>
      ) : (
      <Button
        onPress={alFirmar}
        aria-label={imagen ? `${etiquetaBoton}: firmar de nuevo` : etiquetaBoton}
        className={`con-pie-control flex h-36 cursor-pointer items-center justify-center rounded-xl border-2 border-dashed bg-superficie-suave ${error && !imagen ? 'border-error' : 'border-borde'} hover:border-marca`}
      >
        {imagen ? (
          <img src={imagen} alt="" className="max-h-28 max-w-[90%]" />
        ) : (
          <span className="flex items-center gap-2 font-semibold text-marca">
            <PenLine size={20} aria-hidden="true" />
            Firmar
          </span>
        )}
      </Button>
      )}
      </ConPie>
      {imagen && texto && (
        <p className="flex items-center gap-1.5 text-sm font-medium text-exito">
          <Check size={16} aria-hidden="true" />
          {texto}
        </p>
      )}
    </div>
  )
}

// REC-06 y SAL-01: resumen, firma del conductor (siempre) y firma del usuario (guardada o dibujada la primera vez).
export function PasoFirmas({ datos, usuario, borrador, cambiar, errores, sedeNombre }: PropiedadesPaso) {
  const [firmando, setFirmando] = useState<'conductor' | 'usuario' | null>(null)
  const ctx = contextoDe(datos, borrador)
  const vehiculo = ctx.vehiculo
  const placa = vehiculo?.placa ?? borrador.noRegistrado.placa
  const descripcion = vehiculo ? `${vehiculo.marca} ${vehiculo.linea}` : `${borrador.noRegistrado.marca} ${borrador.noRegistrado.clase}`
  const fotos = borrador.fotos.filter((f) => f.tipo.startsWith('image/')).length
  const videos = borrador.fotos.length - fotos
  const nombre = nombreCompleto(usuario)
  const ejecutar = useAlmacen((estado) => estado.ejecutar)
  const uso = borrador.noEnciende
    ? `El vehículo no enciende: ${borrador.observacionNoEnciende}`
    : borrador.kilometraje
      ? ctx.formatoUso(Number(borrador.kilometraje))
      : ''

  return (
    <div className="flex flex-col gap-6">
      <section aria-label="Resumen del ingreso" className="border-t border-linea pt-5">
        <h2 className="mb-3 text-lg font-semibold">Resumen</h2>
        <Resumen
          filas={[
            ['Vehículo', `${placa} ${descripcion}`.trim()],
            ['Entidad', ctx.entidad?.nombre ?? ''],
            ['Sucursal de atención', sedeNombre ?? ''],
            [ctx.horometro ? 'Horas de uso' : 'Kilometraje', uso],
            ['Falla', borrador.falla],
            ['Orden de servicio', borrador.ordenServicio.length > 0 ? `${borrador.ordenServicio.length} ${borrador.ordenServicio.length === 1 ? 'documento adjunto' : 'documentos adjuntos'}` : 'Sin orden de servicio'],
            ['Fotos y videos', `${fotos} ${fotos === 1 ? 'foto' : 'fotos'} y ${videos} ${videos === 1 ? 'video' : 'videos'}`],
          ]}
        />
      </section>

      {/* Primero los datos del conductor y después las dos firmas, que quedan a la misma altura en escritorio. */}
      <div className="grid gap-6 lg:grid-cols-2">
        <div className="fila-campos sm:grid-cols-2 lg:col-start-1 lg:row-start-1">
          <Campo nombre="conductor" etiqueta="Nombre del conductor" obligatorio valor={borrador.conductor.nombre} alCambiar={(valor) => cambiar({ conductor: { ...borrador.conductor, nombre: valor } })} error={errores.conductorNombre} maximo={80} />
          <Campo
            nombre="documento"
            etiqueta="Documento"
            obligatorio
            valor={borrador.conductor.documento}
            alCambiar={(valor) => cambiar({ conductor: { ...borrador.conductor, documento: valor.replace(/[^\d.]/g, '') } })}
            error={errores.conductorDocumento}
            modoTeclado="numeric"
            maximo={15}
          />
        </div>
        <div className="lg:col-start-1 lg:row-start-2">
          <EspacioFirma
            titulo="Firma de quien entrega el vehículo (conductor)"
            imagen={borrador.conductor.imagen}
            error={errores.firmaConductor}
            alFirmar={() => setFirmando('conductor')}
            etiquetaBoton="Firma del conductor"
          />
        </div>
        <div className="lg:col-start-2 lg:row-start-2">
          <EspacioFirma
            titulo={`Firma de quien recibe (${nombre})`}
            imagen={borrador.firmaUsuario}
            texto={`Firma registrada de ${nombre}`}
            fija={Boolean(usuario.firma)}
            error={errores.firmaUsuario}
            alFirmar={() => setFirmando('usuario')}
            etiquetaBoton="Su firma"
          />
        </div>
      </div>

      <AreaFirma
        abierta={firmando === 'conductor'}
        titulo="Firma de quien entrega el vehículo (conductor)"
        alCerrar={() => setFirmando(null)}
        alAceptar={(imagen) => {
          cambiar({ conductor: { ...borrador.conductor, imagen } })
          setFirmando(null)
        }}
      />
      <AreaFirma
        abierta={firmando === 'usuario'}
        titulo={`Firma de quien recibe (${nombre})`}
        alCerrar={() => setFirmando(null)}
        alAceptar={(imagen) => {
          ejecutar((d) => guardarFirmaUsuario(d, usuario.id, imagen))
          cambiar({ firmaUsuario: imagen })
          setFirmando(null)
        }}
      />
    </div>
  )
}
