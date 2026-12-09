import { useState, type ReactNode } from "react";
import { Label, TextArea, TextField } from "react-aria-components";
import type { ClaseArchivo } from "../datos/archivos";
import type { Archivo } from "../datos/tipos";
import { ZonaAdjuntar } from "./Archivos";
import { ConAvisos, type EntradaAviso } from "./AvisosEnLinea";
import { Boton } from "./Boton";
import { Ventana } from "./Ventana";
import { AREA_DE_TEXTO } from './estilos'

export interface ResultadoMotivo {
  motivo: string;
  soporte: Archivo[];
}

interface PropiedadesVentanaMotivo {
  abierta: boolean;
  alCerrar: () => void;
  titulo: string;
  etiquetaMotivo?: string;
  motivoObligatorio?: boolean;
  // Confirmación simple: sin campo de observación.
  sinMotivo?: boolean;
  anterior?: string;
  nuevo?: ReactNode;
  aviso?: string;
  alertas?: EntradaAviso[];
  // Detalle de las alertas (por ejemplo, las líneas afectadas); va dentro del mismo recuadro, antes del motivo.
  detalleAlertas?: ReactNode;
  soporte?: { etiqueta: string; clase: ClaseArchivo; obligatorio: boolean };
  usuarioId: string;
  textoConfirmar?: string;
  peligro?: boolean;
  contenido?: ReactNode;
  confirmarHabilitado?: boolean;
  alConfirmar: (resultado: ResultadoMotivo) => void;
}

// PAT-01: estructura única para motivo, justificación, observación y soporte; "Confirmar" deshabilitado hasta completar.
export function VentanaMotivo({
  abierta,
  alCerrar,
  titulo,
  etiquetaMotivo = "Motivo",
  motivoObligatorio = true,
  sinMotivo = false,
  anterior,
  nuevo,
  aviso,
  alertas = [],
  detalleAlertas,
  soporte,
  usuarioId,
  textoConfirmar = "Confirmar",
  peligro = false,
  contenido,
  confirmarHabilitado = true,
  alConfirmar,
}: PropiedadesVentanaMotivo) {
  const [motivo, setMotivo] = useState("");
  const [archivos, setArchivos] = useState<Archivo[]>([]);
  const completo =
    confirmarHabilitado &&
    (sinMotivo || !motivoObligatorio || motivo.trim().length > 0) &&
    (!soporte?.obligatorio || archivos.length > 0);

  const cerrar = () => {
    setMotivo("");
    setArchivos([]);
    alCerrar();
  };

  return (
    <Ventana
      abierta={abierta}
      alCerrar={cerrar}
      titulo={titulo}
      acciones={
        <>
          <Boton variante="secundario" onPress={cerrar}>
            Cancelar
          </Boton>
          <Boton
            variante={peligro ? "peligro" : "principal"}
            isDisabled={!completo}
            onPress={() => {
              alConfirmar({ motivo: motivo.trim(), soporte: archivos });
              setMotivo("");
              setArchivos([]);
            }}
          >
            {alertas.length > 0 && textoConfirmar === "Confirmar"
              ? "Confirmar de todas formas"
              : textoConfirmar}
          </Boton>
        </>
      }
    >
      <div className="flex flex-col gap-5">
        {anterior !== undefined && (
          <dl className="grid grid-cols-[auto_1fr] items-center gap-x-6 gap-y-2 ">
            <dt className="text-sm text-texto-sec">Anterior</dt>
            <dd className="font-semibold">{anterior}</dd>
            <dt className="text-sm text-texto-sec">Nuevo</dt>
            <dd className="font-semibold">{nuevo}</dd>
          </dl>
        )}
        {aviso && <p className="font-medium">{aviso}</p>}
        {contenido}
        {/* PAT-06: una sola alerta va como etiqueta sobre el recuadro del motivo; varias, como panel de filas. */}
        <ConAvisos avisos={alertas} contenidoDentro>
          <div className="flex flex-col gap-4">
            {detalleAlertas}
            {!sinMotivo && (
              <TextField
                value={motivo}
                onChange={setMotivo}
                isRequired={motivoObligatorio}
                className="flex flex-col gap-1.5"
              >
                <Label className="font-medium">
                  {etiquetaMotivo}
                  {motivoObligatorio ? (
                    <span aria-hidden="true"> *</span>
                  ) : (
                    <span className="font-normal text-texto-sec">
                      {" "}
                      (opcional)
                    </span>
                  )}
                </Label>
                <TextArea
                  rows={3}
                  maxLength={250}
                  className={AREA_DE_TEXTO}
                />
              </TextField>
            )}
            {soporte && (
              <ZonaAdjuntar
                etiqueta={soporte.etiqueta}
                clase={soporte.clase}
                obligatorio={soporte.obligatorio}
                archivos={archivos}
                alCambiar={setArchivos}
                usuarioId={usuarioId}
              />
            )}
          </div>
        </ConAvisos>
      </div>
    </Ventana>
  );
}
