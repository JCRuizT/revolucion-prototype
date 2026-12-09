import { mostrarAviso } from '../../componentes/Avisos'
import { Boton } from '../../componentes/Boton'
import { Ventana } from '../../componentes/Ventana'
import { generarEnlaceDeRespuesta } from '../../datos/acciones'
import { useAlmacen } from '../../datos/almacen'
import { copiarAlPortapapeles } from '../../utiles/portapapeles'
import { CAMPO } from '../../componentes/estilos'

const urlDelEnlace = (codigo: string) => `${window.location.origin}/respuesta/${codigo}`

// "Enlace copiado" solo se avisa si de verdad quedó copiado. Si el navegador no deja copiar, devuelve el enlace para mostrarlo.
async function copiar(codigo: string): Promise<string | null> {
  const url = urlDelEnlace(codigo)
  if (!(await copiarAlPortapapeles(url))) return url
  mostrarAviso('exito', 'Enlace copiado')
  return null
}

// ENT-01: la gestión "Copiar enlace" no abre ventana: copia el enlace único y avisa. El sistema no envía nada a la entidad: la coordinación lo
// comparte por el medio que use. Al generarlo el proceso pasa a "Pendiente de respuesta"; mientras la entidad no responda, "Copiar enlace"
// sigue disponible y copia el mismo enlace, sin generar otro (20/11/2026: el recuadro con la dirección ya no se muestra).
export function copiarEnlaceDeRespuesta(procesoId: string): Promise<string | null> {
  const vigente = useAlmacen.getState().datos.procesos.find((p) => p.id === procesoId)?.envios.find((e) => !e.respondidoEn)
  if (vigente) return copiar(vigente.codigo)
  useAlmacen.getState().ejecutar((d, ctx) => generarEnlaceDeRespuesta(d, ctx, procesoId))
  const generado = useAlmacen.getState().datos.procesos.find((p) => p.id === procesoId)?.envios.at(-1)
  return generado ? copiar(generado.codigo) : Promise.resolve(null)
}

// Solo cuando el navegador no deja copiar: el enlace queda seleccionado para copiarlo a mano.
export function VentanaEnlaceSinCopiar({ enlace, alCerrar }: { enlace: string; alCerrar: () => void }) {
  return (
    <Ventana abierta alCerrar={alCerrar} titulo="Copie el enlace" acciones={<Boton onPress={alCerrar}>Cerrar</Boton>}>
      <label className="flex flex-col gap-1.5">
        <span className="font-medium">Enlace para la entidad</span>
        <input
          readOnly
          autoFocus
          value={enlace}
          onFocus={(evento) => evento.target.select()}
          className={CAMPO}
        />
        <span className="text-sm text-texto-sec">El navegador no permitió copiarlo. Selecciónelo y cópielo</span>
      </label>
    </Ventana>
  )
}
