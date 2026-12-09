import { Plus } from 'lucide-react'
import { Boton } from '../../componentes/Boton'
import { puede } from '../../datos/permisos'
import { diagnosticoPendiente, ESTADOS_OTRO_DIAGNOSTICO, esSalidaSinReparacion, gestionesPendientes } from '../../datos/procesos'
import type { Datos, Proceso, Usuario } from '../../datos/tipos'
import { nombreCompleto } from '../../utiles/formato'
import { PanelDiagnostico } from './PanelDiagnostico'
import { EstadoVacio } from '../../componentes/EstadoVacio'

// DIA-02 punto 4: la coordinación administrativa edita mientras el proceso esté habilitado para diagnóstico o diagnosticado (sin salida sin reparación).
export function diagnosticoEditable(proceso: Proceso): boolean {
  return ['habilitado', 'diagnosticado'].includes(proceso.estado) && !esSalidaSinReparacion(proceso)
}

interface PropiedadesDiagnosticos {
  datos: Datos
  usuario: Usuario
  proceso: Proceso
  alAutorizarOtro: () => void
  // Abre la ventana para cargar o editar el diagnóstico.
  alCargar: (diagnosticoId: string) => void
}

// HAB-01, HAB-02 punto 6, DIA-01 a DIA-03 y SUP-01 punto 3. Los diagnósticos van del más reciente al más antiguo.
export function PestanaDiagnosticos({ datos, usuario, proceso, alAutorizarOtro, alCargar }: PropiedadesDiagnosticos) {
  const supervisor = usuario.tipo === 'supervisor'
  const visibles = (supervisor ? proceso.diagnosticos.filter((d) => d.estado === 'registrado') : proceso.diagnosticos).toSorted((a, b) => b.numero - a.numero)
  const puedeAutorizarOtro = puede(usuario, 'autorizar_diagnostico') && ESTADOS_OTRO_DIAGNOSTICO.includes(proceso.estado)
  // El encabezado del expediente ya ofrece "Cargar diagnóstico" para este diagnóstico: no se repite el botón en su tarjeta.
  const enEncabezado = gestionesPendientes(usuario, proceso).includes('hacer_diagnostico') ? diagnosticoPendiente(proceso) : undefined

  return (
    <div className="flex flex-col gap-4">
      {puedeAutorizarOtro && (
        <div className="flex justify-end">
          <Boton variante="secundario" onPress={alAutorizarOtro}>
            <Plus size={16} aria-hidden="true" />
            Autorizar otro diagnóstico
          </Boton>
        </div>
      )}
      {visibles.length === 0 && <EstadoVacio>Este proceso aún no tiene diagnósticos</EstadoVacio>}
      {visibles.map((diagnostico) => {
        const esDelUsuario = puede(usuario, 'diagnostico_crear')
        const abrir = () => alCargar(diagnostico.id)
        const accion =
          esDelUsuario && diagnostico.estado === 'por_registrar'
            ? diagnostico.id === enEncabezado?.id
              ? undefined
              : { texto: 'Cargar diagnóstico', alPresionar: abrir, principal: true }
            : esDelUsuario && diagnosticoEditable(proceso)
              ? { texto: 'Editar diagnóstico', alPresionar: abrir, principal: false }
              : undefined
        const autorizo = datos.usuarios.find((u) => u.id === diagnostico.autorizadoPor)
        return (
          <PanelDiagnostico
            key={diagnostico.id}
            diagnostico={diagnostico}
            soloConsulta={supervisor}
            accion={accion}
            datos={
              supervisor
                ? undefined
                : { autorizadoPor: autorizo ? nombreCompleto(autorizo) : '', mecanico: datos.mecanicos.find((m) => m.id === diagnostico.mecanicoId)?.nombre }
            }
          />
        )
      })}
    </div>
  )
}
