import { useState } from 'react'
import { Label, Radio, RadioGroup } from 'react-aria-components'
import { ZonaAdjuntar } from '../../componentes/Archivos'
import { AreaTexto } from '../../componentes/AreaTexto'
import { mostrarAviso } from '../../componentes/Avisos'
import { Boton } from '../../componentes/Boton'
import { ConPie, irAlPrimerError } from '../../componentes/ConPie'
import { Campo } from '../../componentes/Campo'
import { Casilla } from '../../componentes/Casilla'
import { Ventana } from '../../componentes/Ventana'
import { categoriaRepetida, crearCategoria, crearItems, itemRepetido, itemUsado, modificarCategoria, modificarItem, valorConIva, valorSinIvaDe, type NuevoItem } from '../../datos/acciones-oferta'
import { useAlmacen } from '../../datos/almacen'
import { puede } from '../../datos/permisos'
import { categoriasDe } from '../../datos/procesos'
import type { Archivo, Categoria, Contrato, Datos, ItemOferta, Usuario } from '../../datos/tipos'
import { moneda } from '../../utiles/formato'

const TODOS = '__todos__'
const ORIGENES: [ItemOferta['origen'], string][] = [
  ['original', 'Oferta original'],
  ['adicionado', 'Adicionado a la oferta'],
]

function Valores({ sinIva, conIva, iva, alCambiar, etiqueta, deshabilitado, error }: { sinIva: string; conIva: string; iva: number; alCambiar: (sinIva: string, conIva: string) => void; etiqueta?: string; deshabilitado?: boolean; error?: string }) {
  return (
    <div className="fila-campos sm:grid-cols-2">
      <div className={`campo-envoltura ${deshabilitado ? 'pointer-events-none opacity-60' : ''}`}>
        <Campo
          nombre={`sin-iva-${etiqueta ?? ''}`}
          etiqueta={`Valor unitario sin IVA${etiqueta ? `, ${etiqueta}` : ''}`}
          obligatorio
          valor={sinIva}
          alCambiar={(v) => {
            const limpio = v.replace(/\D/g, '')
            alCambiar(limpio, limpio ? String(valorConIva(Number(limpio), iva)) : '')
          }}
          modoTeclado="numeric"
          maximo={11}
          error={error}
          descripcion={sinIva ? moneda(Number(sinIva)) : undefined}
        />
      </div>
      <div className={`campo-envoltura ${deshabilitado ? 'pointer-events-none opacity-60' : ''}`}>
        <Campo
          nombre={`con-iva-${etiqueta ?? ''}`}
          etiqueta={`Valor unitario con IVA${etiqueta ? `, ${etiqueta}` : ''}`}
          valor={conIva}
          alCambiar={(v) => {
            const limpio = v.replace(/\D/g, '')
            alCambiar(limpio ? String(valorSinIvaDe(Number(limpio), iva)) : '', limpio)
          }}
          modoTeclado="numeric"
          maximo={11}
          descripcion={conIva ? moneda(Number(conIva)) : undefined}
        />
      </div>
    </div>
  )
}

// VEH-03: registro individual de ítems con un solo botón "Nuevo ítem"; el origen (oferta original o adicionado) se elige en la ventana, sin valor por defecto.
export function NuevoItemOferta({ datos, usuario, contrato, alCerrar }: { datos: Datos; usuario: Usuario; contrato: Contrato; alCerrar: () => void }) {
  const ejecutar = useAlmacen((estado) => estado.ejecutar)
  const categorias = categoriasDe(datos, contrato.id)
  // Solo se ofrecen los orígenes para los que el usuario tiene permiso; con uno solo, queda elegido.
  const origenes = ORIGENES.filter(([id]) => puede(usuario, id === 'original' ? 'oferta_item_original' : 'oferta_item_nuevo'))
  const [origen, setOrigen] = useState<ItemOferta['origen'] | null>(origenes.length === 1 ? origenes[0][0] : null)
  const [campos, setCampos] = useState({ codigo: '', maestra: '', descripcion: '', unidad: 'UN', iva: '19', justificacion: '' })
  const [tipo, setTipo] = useState<'repuesto' | 'mano_obra' | null>(null)
  const [elegidas, setElegidas] = useState<string[]>(categorias.length === 0 ? [TODOS] : [])
  const [valores, setValores] = useState<Record<string, { sinIva: string; conIva: string }>>({})
  const [soporte, setSoporte] = useState<Archivo[]>([])
  const [errores, setErrores] = useState<Record<string, string>>({})
  const iva = Number(campos.iva || '19')
  const cambiar = (cambio: Partial<typeof campos>) => setCampos((c) => ({ ...c, ...cambio }))

  const guardar = () => {
    const encontrados: Record<string, string> = {}
    if (!origen) encontrados.origen = 'Elija el origen del concepto'
    if (!campos.codigo.trim()) encontrados.codigo = 'Escriba el código del concepto'
    if (!campos.maestra.trim()) encontrados.maestra = 'Escriba el concepto de la maestra de procedimientos'
    if (!campos.descripcion.trim()) encontrados.descripcion = 'Escriba la descripción en la oferta'
    if (!tipo) encontrados.tipo = 'Elija el tipo'
    if (campos.iva === '' || iva < 0 || iva > 100) encontrados.iva = 'El IVA va de 0 a 100'
    if (elegidas.length === 0) encontrados.categoria = 'Elija al menos una categoría'
    for (const c of elegidas) if (!(Number(valores[c]?.sinIva) > 0)) encontrados[`valor-${c}`] = 'Escriba un valor mayor que cero'
    if (soporte.length === 0) encontrados.soporte = origen === 'original' ? 'Adjunte el documento de la oferta' : origen === 'adicionado' ? 'Adjunte el soporte de la aprobación de la entidad' : 'Adjunte el soporte'
    if (origen === 'original' && !campos.justificacion.trim()) encontrados.justificacion = 'Escriba la justificación'
    if (tipo) {
      for (const c of elegidas) {
        const repetido = itemRepetido(datos, contrato.id, { descripcion: campos.descripcion, tipo, categoria: c === TODOS ? undefined : c })
        if (repetido) encontrados[`repetido-${c}`] = repetido
      }
    }
    setErrores(encontrados)
    if (Object.keys(encontrados).length > 0 || !origen) return irAlPrimerError()
    const items: NuevoItem[] = elegidas.map((c) => ({
      codigo: campos.codigo.trim(),
      maestra: campos.maestra.trim().toUpperCase(),
      descripcion: campos.descripcion.trim().toUpperCase(),
      tipo: tipo!,
      categoria: c === TODOS ? undefined : c,
      unidad: campos.unidad.trim().toUpperCase() || 'UN',
      valorSinIva: Number(valores[c].sinIva),
      iva,
      soporte,
      justificacion: campos.justificacion.trim() || undefined,
    }))
    ejecutar((d, ctx) => crearItems(d, ctx, contrato.id, items, origen))
    mostrarAviso('exito', items.length === 1 ? 'Concepto registrado en la oferta' : `${items.length} conceptos registrados en la oferta, uno por categoría`)
    alCerrar()
  }

  // El concepto repetido se muestra en la descripción, que es lo que se corrige.
  const conceptoRepetido = Object.entries(errores).find(([clave]) => clave.startsWith('repetido-'))?.[1]
  return (
    <Ventana
      abierta
      alCerrar={alCerrar}
      titulo="Nuevo concepto"
      ancho="grande"
      acciones={
        <>
          <Boton variante="secundario" onPress={alCerrar}>
            Cancelar
          </Boton>
          <Boton onPress={guardar}>Guardar</Boton>
        </>
      }
    >
      <div className="flex flex-col gap-4">
        <RadioGroup value={origen} onChange={(v) => setOrigen(v as ItemOferta['origen'])} isRequired className="flex flex-col gap-1.5">
          <Label className="font-medium">
            Origen<span aria-hidden="true"> *</span>
          </Label>
          <ConPie error={errores.origen} suelto alerta>
          <div className="flex flex-wrap gap-x-5">
            {origenes.map(([id, nombre]) => (
              <Radio key={id} value={id} className="group flex min-h-8 max-sm:min-h-9  cursor-pointer items-center gap-2">
                <span className="flex size-5 items-center justify-center rounded-full border-2 border-borde group-data-[selected]:border-marca">
                  <span className="hidden size-2.5 rounded-full bg-marca group-data-[selected]:block" />
                </span>
                {nombre}
              </Radio>
            ))}
          </div>
          </ConPie>
        </RadioGroup>
        <div className="fila-campos sm:grid-cols-[8rem_1fr]">
          <Campo nombre="codigo" etiqueta="Código" obligatorio valor={campos.codigo} alCambiar={(codigo) => cambiar({ codigo })} error={errores.codigo} maximo={12} />
          <Campo nombre="maestra" etiqueta="Concepto de la maestra de procedimientos" obligatorio valor={campos.maestra} alCambiar={(maestra) => cambiar({ maestra })} error={errores.maestra} maximo={120} />
        </div>
        <Campo nombre="descripcion" etiqueta="Descripción en la oferta" obligatorio valor={campos.descripcion} alCambiar={(descripcion) => cambiar({ descripcion })} error={errores.descripcion ?? conceptoRepetido} maximo={160} />
        <div className="fila-campos sm:grid-cols-3">
          <RadioGroup value={tipo} onChange={(v) => setTipo(v as 'repuesto' | 'mano_obra')} isRequired className="campo-form flex flex-col gap-1.5">
            <Label className="campo-rotulo flex items-end font-medium">
              <span>
                Tipo<span aria-hidden="true"> *</span>
              </span>
            </Label>
            <ConPie error={errores.tipo} suelto alerta amplio className="campo-control">
            <div className="campo-control flex gap-4">
              {[
                ['repuesto', 'Repuesto'],
                ['mano_obra', 'Mano de obra'],
              ].map(([id, nombre]) => (
                <Radio key={id} value={id} className="group flex min-h-8 max-sm:min-h-9  cursor-pointer items-center gap-2">
                  <span className="flex size-5 items-center justify-center rounded-full border-2 border-borde group-data-[selected]:border-marca">
                    <span className="hidden size-2.5 rounded-full bg-marca group-data-[selected]:block" />
                  </span>
                  {nombre}
                </Radio>
              ))}
            </div>
            </ConPie>
          </RadioGroup>
          <Campo nombre="unidad" etiqueta="Unidad" valor={campos.unidad} alCambiar={(unidad) => cambiar({ unidad })} maximo={6} />
          <Campo nombre="iva" etiqueta="IVA (%)" valor={campos.iva} alCambiar={(v) => cambiar({ iva: v.replace(/\D/g, '') })} error={errores.iva} modoTeclado="numeric" maximo={3} />
        </div>
        {categorias.length > 0 && (
          <fieldset className="flex flex-col gap-1">
            <legend className="font-medium">
              Categorías del vehículo<span aria-hidden="true"> *</span>
            </legend>
            <ConPie error={errores.categoria} suelto alerta>
            <div className="flex flex-wrap gap-x-5">
              {[{ id: TODOS, nombre: 'Todos los vehículos' }, ...categorias.map((c) => ({ id: c.nombre, nombre: c.nombre }))].map((c) => (
                <Casilla key={c.id} marcada={elegidas.includes(c.id)} alCambiar={(marcada) => setElegidas((a) => (marcada ? [...a, c.id] : a.filter((x) => x !== c.id)))}>
                  {c.nombre}
                </Casilla>
              ))}
            </div>
            </ConPie>
          </fieldset>
        )}
        {elegidas.map((c) => (
          <Valores
            key={c}
            etiqueta={elegidas.length > 1 || categorias.length > 0 ? (c === TODOS ? 'todos los vehículos' : c) : undefined}
            iva={iva}
            sinIva={valores[c]?.sinIva ?? ''}
            conIva={valores[c]?.conIva ?? ''}
            alCambiar={(sinIva, conIva) => setValores((v) => ({ ...v, [c]: { sinIva, conIva } }))}
            error={errores[`valor-${c}`]}
          />
        ))}
        <ZonaAdjuntar
          etiqueta={origen === 'original' ? 'Documento de la oferta' : origen === 'adicionado' ? 'Soporte de la aprobación de la entidad' : 'Soporte'}
          clase="soporte"
          obligatorio
          archivos={soporte}
          alCambiar={setSoporte}
          usuarioId={usuario.id}
          error={errores.soporte}
        />
        {origen === 'original' && <AreaTexto etiqueta="Justificación" obligatorio valor={campos.justificacion} alCambiar={(justificacion) => cambiar({ justificacion })} error={errores.justificacion} descripcion="Por ejemplo, concepto omitido en el cargue" />}
      </div>
    </Ventana>
  )
}

// Modificar ítem y VEH-04: el valor de un ítem ya usado solo se cambia con el ajuste especial.
export function ModificarItemOferta({ datos, usuario, item, alCerrar }: { datos: Datos; usuario: Usuario; item: ItemOferta; alCerrar: () => void }) {
  const ejecutar = useAlmacen((estado) => estado.ejecutar)
  const usado = itemUsado(datos, item.id)
  const bloqueado = usado && !puede(usuario, 'oferta_ajuste_especial')
  const [campos, setCampos] = useState({ codigo: item.codigo, maestra: item.maestra ?? '', descripcion: item.descripcion, unidad: item.unidad, iva: String(item.iva) })
  const [valor, setValor] = useState({ sinIva: String(item.valorSinIva), conIva: String(valorConIva(item.valorSinIva, item.iva)) })
  const [motivo, setMotivo] = useState('')
  const [soporte, setSoporte] = useState<Archivo[]>([])
  const [errores, setErrores] = useState<Record<string, string>>({})
  const iva = Number(campos.iva || '0')
  const cambiaValor = Number(valor.sinIva) !== item.valorSinIva || iva !== item.iva
  const cambiar = (cambio: Partial<typeof campos>) => setCampos((c) => ({ ...c, ...cambio }))

  const guardar = () => {
    const encontrados: Record<string, string> = {}
    if (!campos.codigo.trim()) encontrados.codigo = 'Escriba el código del concepto'
    if (!campos.descripcion.trim()) encontrados.descripcion = 'Escriba la descripción en la oferta'
    if (!(Number(valor.sinIva) > 0)) encontrados.valor = 'Escriba un valor mayor que cero'
    if (campos.iva === '' || iva < 0 || iva > 100) encontrados.iva = 'El IVA va de 0 a 100'
    if (!motivo.trim()) encontrados.motivo = 'Escriba el motivo'
    if (cambiaValor && soporte.length === 0) encontrados.soporte = usado ? 'El ajuste especial necesita el soporte de la aprobación de la entidad' : 'Adjunte el soporte del cambio de valor'
    const repetido = itemRepetido(datos, item.contratoId, { descripcion: campos.descripcion, tipo: item.tipo, categoria: item.categoria }, item.id)
    if (repetido) encontrados.descripcion = repetido
    setErrores(encontrados)
    if (Object.keys(encontrados).length > 0) return irAlPrimerError()
    ejecutar((d, ctx) =>
      modificarItem(
        d,
        ctx,
        item.id,
        { codigo: campos.codigo.trim(), maestra: campos.maestra.trim().toUpperCase() || undefined, descripcion: campos.descripcion.trim().toUpperCase(), unidad: campos.unidad.trim().toUpperCase() || 'UN', valorSinIva: Number(valor.sinIva), iva },
        motivo.trim(),
        soporte,
      ),
    )
    mostrarAviso('exito', cambiaValor && usado ? 'Ajuste especial registrado' : 'Concepto guardado')
    alCerrar()
  }

  return (
    <Ventana
      abierta
      alCerrar={alCerrar}
      titulo={`Modificar ${item.descripcion.toLowerCase()}`}
      ancho="grande"
      acciones={
        <>
          <Boton variante="secundario" onPress={alCerrar}>
            Cancelar
          </Boton>
          <Boton onPress={guardar}>Guardar</Boton>
        </>
      }
    >
      <div className="flex flex-col gap-4">
        <p className="text-sm text-texto-sec">{`${item.tipo === 'repuesto' ? 'Repuesto' : 'Mano de obra'}, ${item.categoria ?? 'Todos los vehículos'}`}</p>
        <div className="fila-campos sm:grid-cols-[8rem_1fr]">
          <Campo nombre="codigo-m" etiqueta="Código" obligatorio valor={campos.codigo} alCambiar={(codigo) => cambiar({ codigo })} error={errores.codigo} maximo={12} />
          <Campo nombre="maestra-m" etiqueta="Concepto de la maestra de procedimientos" valor={campos.maestra} alCambiar={(maestra) => cambiar({ maestra })} maximo={120} />
        </div>
        <Campo nombre="descripcion-m" etiqueta="Descripción en la oferta" obligatorio valor={campos.descripcion} alCambiar={(descripcion) => cambiar({ descripcion })} error={errores.descripcion} maximo={160} />
        <div className="fila-campos sm:grid-cols-[8rem_8rem]">
          <Campo nombre="unidad-m" etiqueta="Unidad" valor={campos.unidad} alCambiar={(unidad) => cambiar({ unidad })} maximo={6} />
          <div className={`campo-envoltura ${bloqueado ? 'pointer-events-none opacity-60' : ''}`}>
            <Campo
              nombre="iva-m"
              etiqueta="IVA (%)"
              valor={campos.iva}
              alCambiar={(v) => {
                const limpio = v.replace(/\D/g, '')
                cambiar({ iva: limpio })
                if (valor.sinIva) setValor((x) => ({ ...x, conIva: String(valorConIva(Number(x.sinIva), Number(limpio || '0'))) }))
              }}
              error={errores.iva}
              modoTeclado="numeric"
              maximo={3}
            />
          </div>
        </div>
        <Valores sinIva={valor.sinIva} conIva={valor.conIva} iva={iva} alCambiar={(sinIva, conIva) => setValor({ sinIva, conIva })} deshabilitado={bloqueado} error={errores.valor} />
        {usado && (
          <p className="text-sm font-medium text-alerta-texto">
            Este concepto ya se usó en órdenes de trabajo. El cambio de valor es un ajuste especial
          </p>
        )}
        <AreaTexto etiqueta="Motivo" obligatorio valor={motivo} alCambiar={setMotivo} error={errores.motivo} />
        <ZonaAdjuntar etiqueta={cambiaValor ? 'Soporte' : 'Soporte (opcional)'} clase="soporte" obligatorio={cambiaValor} archivos={soporte} alCambiar={setSoporte} usuarioId={usuario.id} error={errores.soporte} />
      </div>
    </Ventana>
  )
}

export function VentanaCategoria({ datos, contratoId, categoria, alCerrar }: { datos: Datos; contratoId: string; categoria?: Categoria; alCerrar: () => void }) {
  const ejecutar = useAlmacen((estado) => estado.ejecutar)
  const [nombre, setNombre] = useState(categoria?.nombre ?? '')
  const [descripcion, setDescripcion] = useState(categoria?.descripcion ?? '')
  const repetida = nombre.trim() !== '' && categoriaRepetida(datos, contratoId, nombre, categoria?.id)
  return (
    <Ventana
      abierta
      alCerrar={alCerrar}
      titulo={categoria ? 'Modificar categoría' : 'Nueva categoría'}
      acciones={
        <>
          <Boton variante="secundario" onPress={alCerrar}>
            Cancelar
          </Boton>
          <Boton
            isDisabled={!nombre.trim() || repetida}
            onPress={() => {
              ejecutar((d, ctx) => (categoria ? modificarCategoria(d, ctx, categoria.id, nombre, descripcion.trim() || undefined) : crearCategoria(d, ctx, contratoId, nombre, descripcion.trim() || undefined)))
              mostrarAviso('exito', categoria ? 'Categoría guardada' : 'Categoría creada')
              alCerrar()
            }}
          >
            Guardar
          </Boton>
        </>
      }
    >
      <div className="flex flex-col gap-4">
        <Campo nombre="categoria" etiqueta="Nombre" obligatorio valor={nombre} alCambiar={setNombre} error={repetida ? 'Ya existe una categoría con ese nombre en el contrato' : undefined} maximo={40} marcador="Por ejemplo, Camioneta (B)" />
        <AreaTexto etiqueta="Descripción" opcional valor={descripcion} alCambiar={setDescripcion} filas={2} maximo={150} />
      </div>
    </Ventana>
  )
}
