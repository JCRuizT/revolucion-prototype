import { useEffect, useState } from 'react'
import { Check, ChevronLeft, ChevronRight, FileSpreadsheet, X } from 'lucide-react'
import { Link, Navigate, useParams } from 'react-router'
import { Button, FileTrigger, Label, Radio, RadioGroup, Tab, TabList, TabPanel, Tabs } from 'react-aria-components'
import { ZonaAdjuntar } from '../../componentes/Archivos'
import { BarraPasos } from '../../componentes/BarraPasos'
import { BotonDescarga } from '../../componentes/BotonDescarga'
import { Boton } from '../../componentes/Boton'
import { ConPie } from '../../componentes/ConPie'
import { Seleccion } from '../../componentes/Seleccion'
import { Atras } from '../../componentes/Atras'
import { useConfirmar } from '../../componentes/VentanaConfirmar'
import { useAlmacen, useUsuarioActual } from '../../datos/almacen'
import { aplicarCargueOferta, aplicarCargueVehiculos, revisarOferta, revisarVehiculos, type AccionVehiculo, type Hallazgo, type MotivoCargue, type Revision, type RevisionOferta } from '../../datos/cargues'
import { puede } from '../../datos/permisos'
import type { Archivo } from '../../datos/tipos'
import { descargarErrores, descargarPlantilla, leerArchivo, type TipoCargue } from '../../documentos/plantillas'
import { claseBoton } from '../../componentes/estilos'
import { CONTADOR_PESTANA, LISTA_PESTANAS, PESTANA } from '../../componentes/estilos'

const PASOS = ['Preparar', 'Cargar', 'Validar y revisar', 'Confirmar']

// PAT-09: asistente de cargue masivo en página propia: Preparar, Cargar, Validar y revisar, Confirmar.
export function AsistenteCargue({ tipo }: { tipo: TipoCargue }) {
  const { contratoId: contratoRuta } = useParams()
  const datos = useAlmacen((estado) => estado.datos)
  const ejecutar = useAlmacen((estado) => estado.ejecutar)
  const usuario = useUsuarioActual()
  const [paso, setPaso] = useState(0)
  const [contratoId, setContratoId] = useState<string | null>(contratoRuta ?? null)
  const [archivo, setArchivo] = useState<File | null>(null)
  const { pedir, ventana: confirmacion } = useConfirmar()
  const [soporte, setSoporte] = useState<Archivo[]>([])
  const [motivo, setMotivo] = useState<MotivoCargue | null>(null)
  const [problema, setProblema] = useState<string | null>(null)
  const [validando, setValidando] = useState(false)
  const [revision, setRevision] = useState<RevisionOferta | Revision<AccionVehiculo> | null>(null)
  const [totales, setTotales] = useState<Record<string, number> | null>(null)
  const oferta = tipo === 'oferta'
  const contrato = datos.contratos.find((c) => c.id === contratoId)
  const conOferta = oferta && contratoId ? datos.oferta.some((i) => i.contratoId === contratoId) : false
  const volver = oferta ? (contratoRuta ? `/oferta-economica/${contratoRuta}` : '/oferta-economica') : '/vehiculos'

  useEffect(() => {
    document.title = oferta ? 'Cargue masivo de la oferta' : 'Cargue masivo de vehículos'
  }, [oferta])

  if (!usuario) return null
  if (!puede(usuario, oferta ? 'oferta_cargue' : 'vehiculos_cargue')) return <Navigate to={volver} replace />

  const listoParaValidar = Boolean(archivo && contratoId && (!oferta || (soporte.length > 0 && (!conOferta || motivo))))

  const validar = async () => {
    if (!archivo || !contratoId) return
    setValidando(true)
    setProblema(null)
    const leido = await leerArchivo(tipo, archivo)
    setValidando(false)
    if ('error' in leido) {
      setProblema(leido.error)
      return
    }
    setRevision(oferta ? revisarOferta(datos, contratoId, leido.filas, puede(usuario, 'oferta_ajuste_especial')) : revisarVehiculos(datos, contratoId, leido.filas))
    setPaso(2)
  }

  const confirmar = () => {
    if (!revision || !contratoId || !archivo) return
    let resultado: Record<string, number> = {}
    ejecutar((d, ctx) => {
      const aplicado = oferta
        ? aplicarCargueOferta(d, ctx, contratoId, revision as RevisionOferta, { archivo: archivo.name, motivo: conOferta ? motivo! : undefined, soporte })
        : aplicarCargueVehiculos(d, ctx, contratoId, revision as Revision<AccionVehiculo>, archivo.name)
      resultado = aplicado.totales
      return aplicado.datos
    })
    setTotales(resultado)
    setPaso(3)
  }

  return (
    <div className="mx-auto flex w-full max-w-[60rem] flex-col gap-4">
      <div className="flex flex-col gap-1">
        <Atras to={volver} texto={oferta ? (contratoRuta ? 'Oferta del contrato' : 'Oferta económica') : 'Vehículos'} />
        <h1 className="titulo-pagina">{oferta ? 'Cargue masivo de la oferta' : 'Cargue masivo de vehículos'}</h1>
      </div>
      <BarraPasos etiqueta="Pasos del cargue" pasos={PASOS} actual={paso} />

      <section className="flex flex-col gap-5 ">
        <h2 className="text-lg font-semibold">{PASOS[paso]}</h2>

        {paso === 0 && (
          <>
            <Seleccion
              etiqueta="Contrato"
              obligatorio
              opciones={datos.contratos.filter((c) => c.activo).map((c) => ({ id: c.id, nombre: `${c.numero}, ${datos.entidades.find((e) => e.id === c.entidadId)?.nombreCorto ?? ''}` }))}
              valor={contratoId}
              alCambiar={setContratoId}
              className="max-w-md"
            />
            {contrato && (
              <div className="flex flex-col items-start gap-2">
                <p className="text-texto-sec">Descargue la plantilla, diligénciela con una fila por {oferta ? 'concepto, tipo y categoría' : 'vehículo'} y vuelva para cargarla.</p>
                <BotonDescarga texto="Descargar plantilla" generar={() => descargarPlantilla(tipo, datos, contrato.id)} />
              </div>
            )}
          </>
        )}

        {paso === 1 && (
          <>
            <div className="flex flex-col gap-1.5">
              <span className="font-medium">
                Archivo con los datos<span aria-hidden="true"> *</span>
              </span>
              <ConPie error={problema} alerta>
              <div className="con-pie-control flex flex-wrap items-center gap-3 rounded-lg border border-dashed border-borde px-4 py-3">
                <FileTrigger acceptedFileTypes={['.xlsx', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet']} onSelect={(lista) => lista && lista[0] && (setArchivo(lista[0]), setProblema(null))}>
                  <Boton variante="secundario">
                    <FileSpreadsheet size={18} aria-hidden="true" />
                    Seleccionar archivo
                  </Boton>
                </FileTrigger>
                {archivo ? (
                  <span className="flex items-center gap-2 font-medium">
                    {archivo.name}
                    <Button aria-label="Quitar el archivo" onPress={() => pedir({ titulo: '¿Quitar el archivo?', texto: archivo.name, textoConfirmar: 'Quitar', alConfirmar: () => setArchivo(null) })} className="flex size-8 max-sm:size-9  cursor-pointer items-center justify-center rounded-lg text-texto-sec hover:bg-superficie-suave">
                      <X size={16} aria-hidden="true" />
                    </Button>
                  </span>
                ) : (
                  <span className="text-sm text-texto-sec">Excel (.xlsx) con la plantilla</span>
                )}
              </div>
              </ConPie>
              {confirmacion}
            </div>
            {oferta && conOferta && (
              <RadioGroup value={motivo} onChange={(v) => setMotivo(v as MotivoCargue)} isRequired className="flex flex-col gap-1.5">
                <Label className="font-medium">
                  Motivo del cargue<span aria-hidden="true"> *</span>
                </Label>
                {[
                  ['correccion', 'Corrección del cargue'],
                  ['actualizacion', 'Actualización aprobada por la entidad'],
                ].map(([id, nombre]) => (
                  <Radio key={id} value={id} className="group flex min-h-8 max-sm:min-h-9  cursor-pointer items-center gap-2">
                    <span className="flex size-5 items-center justify-center rounded-full border-2 border-borde group-data-[selected]:border-marca">
                      <span className="hidden size-2.5 rounded-full bg-marca group-data-[selected]:block" />
                    </span>
                    {nombre}
                  </Radio>
                ))}
              </RadioGroup>
            )}
            {oferta && <ZonaAdjuntar etiqueta="Documento soporte de la oferta" clase="soporte" obligatorio archivos={soporte} alCambiar={setSoporte} usuarioId={usuario.id} />}
          </>
        )}

        {paso === 2 && revision && <Revisar revision={revision} />}

        {paso === 3 && totales && (
          <div className="flex flex-col items-start gap-3">
            <p className="flex items-center gap-2 font-medium">
              <Check size={16} className="shrink-0 text-exito" aria-hidden="true" />
              Cargue registrado en el historial del contrato
            </p>
            <ul className="flex flex-col gap-1">
              {(oferta
                ? [
                    ['Conceptos creados', totales.creados],
                    ['Conceptos modificados', totales.modificados],
                    ['Sin cambios', totales.sinCambios],
                  ]
                : [
                    ['Vehículos creados', totales.creados],
                    ['Vinculados al contrato', totales.vinculados],
                    ['Actualizados', totales.actualizados],
                    ['Sin cambios', totales.sinCambios],
                  ]
              ).map(([nombre, valor]) => (
                <li key={nombre} className="flex gap-3">
                  <span className="w-48 text-texto-sec">{nombre}</span>
                  <span className="font-semibold">{valor}</span>
                </li>
              ))}
            </ul>
            <Link to={oferta ? `/oferta-economica/${contratoId}` : '/vehiculos'} className={claseBoton('principal')}>
              {oferta ? 'Ir a Oferta' : 'Ir a Vehículos'}
            </Link>
          </div>
        )}
      </section>

      {paso < 3 && (
        <div className="flex flex-wrap items-start justify-between gap-3">
          {paso === 1 ? (
            <Boton variante="secundario" onPress={() => setPaso(0)}>
              <ChevronLeft size={18} aria-hidden="true" />
              Anterior
            </Boton>
          ) : paso === 2 ? (
            <div className="flex flex-wrap gap-2">
              <Boton
                variante="secundario"
                onPress={() => {
                  setRevision(null)
                  setArchivo(null)
                  setPaso(1)
                }}
              >
                <ChevronLeft size={18} aria-hidden="true" />
                Cargar otro archivo
              </Boton>
              {revision && revision.errores.length > 0 && <BotonDescarga texto="Descargar errores en Excel" generar={() => descargarErrores(revision.errores, `Errores del cargue ${archivo?.name ?? ''}`)} />}
            </div>
          ) : (
            <span />
          )}
          {paso === 0 && (
            <Boton isDisabled={!contratoId} onPress={() => setPaso(1)}>
              Siguiente
              <ChevronRight size={18} aria-hidden="true" />
            </Boton>
          )}
          {paso === 1 && (
            <Boton isDisabled={!listoParaValidar || validando} onPress={validar}>
              {validando ? 'Validando' : 'Validar'}
            </Boton>
          )}
          {paso === 2 && revision && (
            <div className="flex flex-col items-end gap-1">
              <Boton isDisabled={revision.errores.length > 0} onPress={confirmar}>
                Confirmar cargue
              </Boton>
              {revision.errores.length > 0 && <p className="text-sm font-medium text-error">{`Corrija los ${revision.errores.length} errores y vuelva a cargar el archivo`}</p>}
            </div>
          )}
        </div>
      )}
    </div>
  )
}

function TablaHallazgos({ filas }: { filas: Hallazgo[] }) {
  return (
    <table className="w-full text-left text-sm">
      <thead>
        <tr className="border-b border-linea">
          <th className="w-16 py-2 pr-3">Fila</th>
          <th className="w-56 py-2 pr-3">Columna</th>
          <th className="py-2">Motivo</th>
        </tr>
      </thead>
      <tbody>
        {filas.map((f, i) => (
          <tr key={`${f.fila}-${f.columna}-${i}`} className="border-b border-linea align-top last:border-b-0">
            <td className="py-2.5 pr-3">{f.fila}</td>
            <td className="py-2.5 pr-3">{f.columna}</td>
            <td className="py-2.5">{f.motivo}</td>
          </tr>
        ))}
      </tbody>
    </table>
  )
}

function Revisar({ revision }: { revision: RevisionOferta | Revision<AccionVehiculo> }) {
  const pestanas = [
    ...revision.grupos.map((g) => ({ id: g.id, nombre: g.nombre, cantidad: g.filas.length })),
    { id: 'advertencias', nombre: 'Advertencias', cantidad: revision.advertencias.length },
    { id: 'errores', nombre: 'Errores', cantidad: revision.errores.length },
  ]
  const inicial = revision.errores.length > 0 ? 'errores' : (pestanas.find((p) => p.cantidad > 0)?.id ?? pestanas[0].id)
  return (
    <div className="flex flex-col gap-4">
      <p className="font-semibold">{`${revision.leidas} ${revision.leidas === 1 ? 'fila leída' : 'filas leídas'}`}</p>
      <Tabs defaultSelectedKey={inicial} className="flex flex-col gap-3">
        <TabList aria-label="Resultado de la validación" className={`${LISTA_PESTANAS} border-b border-linea`}>
          {pestanas.map((p) => (
            <Tab
              key={p.id}
              id={p.id}
              className={`${PESTANA} ${p.id === 'errores' && p.cantidad > 0 ? 'text-error' : ''}`}
            >
              {p.nombre}
              <span className={CONTADOR_PESTANA}>{p.cantidad}</span>
            </Tab>
          ))}
        </TabList>
        {revision.grupos.map((g) => (
          <TabPanel key={g.id} id={g.id} className="rounded-lg border border-linea px-4 py-2 outline-none">
            {g.filas.length === 0 ? (
              <p className="py-3 text-texto-sec">Sin filas en este grupo.</p>
            ) : (
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="border-b border-linea">
                    <th className="w-16 py-2 pr-3">Fila</th>
                    <th className="py-2 pr-3">Registro</th>
                    {g.filas.some((f) => f.actual) && <th className="py-2 pr-3">Valor actual</th>}
                    {g.filas.some((f) => f.nuevo) && <th className="py-2">Valor nuevo</th>}
                  </tr>
                </thead>
                <tbody>
                  {g.filas.map((f) => (
                    <tr key={`${g.id}-${f.fila}`} className="border-b border-linea align-top last:border-b-0">
                      <td className="py-2.5 pr-3">{f.fila}</td>
                      <td className="py-2.5 pr-3">
                        <span className="font-medium">{f.descripcion}</span>
                        {f.detalle && <span className="block text-texto-sec">{f.detalle}</span>}
                      </td>
                      {g.filas.some((x) => x.actual) && <td className="py-2.5 pr-3">{f.actual}</td>}
                      {g.filas.some((x) => x.nuevo) && <td className="py-2.5 font-medium">{f.nuevo}</td>}
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </TabPanel>
        ))}
        <TabPanel id="advertencias" className="rounded-lg border border-linea px-4 py-2 outline-none">
          {revision.advertencias.length === 0 ? <p className="py-3 text-texto-sec">Sin advertencias.</p> : <TablaHallazgos filas={revision.advertencias} />}
        </TabPanel>
        <TabPanel id="errores" className="rounded-lg border border-linea px-4 py-2 outline-none">
          {revision.errores.length === 0 ? <p className="py-3 text-texto-sec">Sin errores: puede confirmar el cargue.</p> : <TablaHallazgos filas={revision.errores} />}
        </TabPanel>
      </Tabs>
    </div>
  )
}
