import React, { useMemo } from "react";
import { CheckboxUI } from "components/UI/Components/CheckboxUI";
import { SelectUI } from "components/UI/Components/SelectUI";
import { TextoTenue } from "pages/Areas/RRHH/Colaboradores/componentes/piezas";
import { preguntasDeOpcionAnteriores } from "../utils/logicaFormulario";
import { CajaCondicion, ChipOpcion, FilaEditor } from "./piezasFormularios";

const recortar = (texto, n = 70) => (texto.length > n ? `${texto.slice(0, n - 1)}…` : texto);

/**
 * "Mostrar solo si la pregunta X tiene seleccionada alguna de estas opciones".
 *
 * Solo ofrece preguntas de opción ANTERIORES (para una sección: de secciones
 * anteriores), que es la misma regla que valida el back. Así la visibilidad se
 * resuelve en una pasada y no puede haber ciclos.
 *
 * @param {Object} props
 * @param {Object} props.estructura
 * @param {number} props.seccionIndice
 * @param {number|null} props.preguntaIndice  null = condición de la sección.
 * @param {Object|null} props.condicion
 * @param {(condicion: Object|null) => void} props.onCambiar
 */
export const EditorCondicion = ({ estructura, seccionIndice, preguntaIndice, condicion, onCambiar }) => {
  const candidatas = useMemo(
    () => preguntasDeOpcionAnteriores(estructura, seccionIndice, preguntaIndice),
    [estructura, seccionIndice, preguntaIndice]
  );

  const etiqueta = preguntaIndice === null ? "Mostrar esta sección solo si…" : "Mostrar esta pregunta solo si…";

  if (candidatas.length === 0 && !condicion) {
    return (
      <TextoTenue>
        {preguntaIndice === null
          ? "Para condicionar esta sección, agregue antes una pregunta de opción en una sección anterior."
          : "Para condicionar esta pregunta, agregue antes una pregunta de opción."}
      </TextoTenue>
    );
  }

  const gobernante = candidatas.find((c) => c.pregunta.id === condicion?.preguntaId)?.pregunta;

  const opcionesSelect = candidatas.map(({ pregunta, seccionIndice: si }) => ({
    value: pregunta.id,
    label: `S${si + 1} · ${recortar(pregunta.titulo || "Pregunta sin título")}`,
  }));

  const alternarOpcion = (opcionId) => {
    const actuales = condicion?.opciones ?? [];
    onCambiar({
      ...condicion,
      opciones: actuales.includes(opcionId) ? actuales.filter((o) => o !== opcionId) : [...actuales, opcionId],
    });
  };

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
      <CheckboxUI
        label={etiqueta}
        checked={Boolean(condicion)}
        onChange={(_n, marcado) =>
          onCambiar(marcado ? { preguntaId: candidatas[0]?.pregunta.id ?? "", opciones: [] } : null)
        }
      />

      {condicion && (
        <CajaCondicion>
          <FilaEditor>
            <span>la pregunta</span>
            <SelectUI
              options={opcionesSelect}
              value={opcionesSelect.find((o) => o.value === condicion.preguntaId) ?? null}
              onChange={(opcion) => onCambiar({ preguntaId: opcion?.value ?? "", opciones: [] })}
              placeholder="Elija una pregunta"
              minWidth="260px"
              maxWidth="100%"
              menuMaxWidth="520px"
              menuPortalTarget={typeof document !== "undefined" ? document.body : undefined}
            />
          </FilaEditor>

          {!gobernante ? (
            <TextoTenue>
              La pregunta elegida ya no está antes de esta posición o dejó de ser de opción. Elija otra.
            </TextoTenue>
          ) : (
            <>
              <span>tiene seleccionada alguna de estas opciones:</span>
              <FilaEditor>
                {(gobernante.opciones ?? []).map((opcion) => (
                  <ChipOpcion
                    key={opcion.id}
                    type="button"
                    $activo={condicion.opciones.includes(opcion.id)}
                    aria-pressed={condicion.opciones.includes(opcion.id)}
                    onClick={() => alternarOpcion(opcion.id)}
                  >
                    {recortar(opcion.texto || "Opción sin texto", 50)}
                  </ChipOpcion>
                ))}
              </FilaEditor>
            </>
          )}
        </CajaCondicion>
      )}
    </div>
  );
};

export default EditorCondicion;
