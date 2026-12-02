import React from "react";
import { InputUI } from "components/UI/Components/InputUI";
import { AreaTexto } from "pages/Areas/RRHH/Colaboradores/componentes/piezas";
import { alternarOpcionMultiple } from "../utils/logicaFormulario";
import { ListaOpciones, OpcionRespuesta } from "./piezasFormularios";

/** Mismos máximos que LIMITES del back (logicaFormulariosRrhh.ts). */
const MAXIMO = { texto_corto: 500, texto_largo: 4000 };

/**
 * El control de UNA pregunta según su tipo. `valor` es lo que se guarda: texto,
 * número, 'AAAA-MM-DD', un id de opción o un arreglo de ids.
 */
export const CampoPregunta = ({ pregunta, valor, onCambiar, deshabilitado = false }) => {
  const nombre = `pregunta-${pregunta.id}`;

  switch (pregunta.tipo) {
    case "texto_corto":
      return (
        <InputUI
          value={valor ?? ""}
          onChange={onCambiar}
          maxLength={MAXIMO.texto_corto}
          placeholder="Escriba su respuesta"
          disabled={deshabilitado}
        />
      );

    case "texto_largo":
      return (
        <AreaTexto
          value={valor ?? ""}
          onChange={(e) => onCambiar(e.target.value)}
          maxLength={MAXIMO.texto_largo}
          placeholder="Escriba su respuesta"
          disabled={deshabilitado}
          aria-label={pregunta.titulo}
        />
      );

    case "numero":
      return (
        <InputUI
          type="number"
          value={valor ?? ""}
          onChange={(v) => onCambiar(v === "" ? undefined : Number(v))}
          placeholder="Escriba un número"
          disabled={deshabilitado}
        />
      );

    case "fecha":
      return <InputUI type="date" value={valor ?? ""} onChange={onCambiar} disabled={deshabilitado} />;

    case "opcion_unica":
      return (
        <ListaOpciones role="radiogroup" aria-label={pregunta.titulo}>
          {(pregunta.opciones ?? []).map((opcion) => (
            <OpcionRespuesta
              key={opcion.id}
              $marcada={valor === opcion.id}
              $deshabilitada={deshabilitado}
            >
              <input
                type="radio"
                name={nombre}
                checked={valor === opcion.id}
                onChange={() => onCambiar(opcion.id)}
                disabled={deshabilitado}
              />
              <span>{opcion.texto}</span>
            </OpcionRespuesta>
          ))}
        </ListaOpciones>
      );

    case "opcion_multiple": {
      const marcadas = Array.isArray(valor) ? valor : [];
      return (
        <ListaOpciones role="group" aria-label={pregunta.titulo}>
          {(pregunta.opciones ?? []).map((opcion) => {
            const marcada = marcadas.includes(opcion.id);
            return (
              <OpcionRespuesta key={opcion.id} $marcada={marcada} $deshabilitada={deshabilitado}>
                <input
                  type="checkbox"
                  name={nombre}
                  checked={marcada}
                  onChange={(e) =>
                    onCambiar(alternarOpcionMultiple(pregunta, marcadas, opcion.id, e.target.checked))
                  }
                  disabled={deshabilitado}
                />
                <span>{opcion.texto}</span>
              </OpcionRespuesta>
            );
          })}
        </ListaOpciones>
      );
    }

    default:
      return null;
  }
};

export default CampoPregunta;
