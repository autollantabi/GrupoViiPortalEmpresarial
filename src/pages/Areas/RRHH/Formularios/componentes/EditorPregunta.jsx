import React, { useState } from "react";
import { toast } from "react-toastify";
import { ButtonUI } from "components/UI/Components/ButtonUI";
import { CheckboxUI } from "components/UI/Components/CheckboxUI";
import IconUI from "components/UI/Components/IconsUI";
import { InputUI } from "components/UI/Components/InputUI";
import { SelectUI } from "components/UI/Components/SelectUI";
import { useTheme } from "context/ThemeContext";
import { AreaTexto, TextoTenue } from "pages/Areas/RRHH/Colaboradores/componentes/piezas";
import { nuevaOpcion, TIPOS_PREGUNTA } from "../utils/constantes";
import {
  actualizarPregunta,
  cambiarTipo,
  contarDependientes,
  duplicarPregunta,
  marcarIdentificador,
  mover,
  quitarOpcion,
  quitarPregunta,
} from "../utils/edicionEstructura";
import { esConOpciones, TIPOS_IDENTIFICADOR } from "../utils/logicaFormulario";
import { EditorCondicion } from "./EditorCondicion";
import { BotonIcono, CampoCrece, FilaEditor, TarjetaPreguntaEditor } from "./piezasFormularios";

const OPCIONES_TIPO = TIPOS_PREGUNTA.map(({ value, label }) => ({ value, label }));

/**
 * Edición de UNA pregunta: tipo, enunciado, ayuda, obligatoria, identificador,
 * opciones (con "exclusiva" para "Ninguna de las anteriores") y la regla
 * "Mostrar solo si…". Todo cambio sale por onCambiar(estructuraNueva).
 */
export const EditorPregunta = ({ estructura, si, pi, numero, onCambiar }) => {
  const { theme } = useTheme();
  const pregunta = estructura.secciones[si].preguntas[pi];
  const total = estructura.secciones[si].preguntas.length;
  const [conAyuda, setConAyuda] = useState(Boolean(pregunta.descripcion));

  const cambiar = (cambio) => onCambiar(actualizarPregunta(estructura, si, pi, cambio));
  const opciones = pregunta.opciones ?? [];
  const cambiarOpciones = (nuevas) => cambiar({ opciones: nuevas });

  const quitar = () => {
    const dependientes = contarDependientes(estructura, pregunta.id);
    onCambiar(quitarPregunta(estructura, si, pi));
    if (dependientes > 0) {
      toast.info(`Se quitó la condición de ${dependientes} elemento(s) que dependían de esta pregunta.`);
    }
  };

  const moverPregunta = (delta) =>
    onCambiar({
      ...estructura,
      secciones: estructura.secciones.map((s, i) =>
        i === si ? { ...s, preguntas: mover(s.preguntas, pi, delta) } : s
      ),
    });

  const tieneExclusiva = opciones.some((o) => o.exclusiva);

  return (
    <TarjetaPreguntaEditor>
      <FilaEditor>
        <strong style={{ color: theme?.colors?.textSecondary, minWidth: 28 }}>{numero}.</strong>
        <CampoCrece>
          <InputUI
            value={pregunta.titulo}
            onChange={(v) => cambiar({ titulo: v })}
            placeholder="Enunciado de la pregunta"
            maxLength={500}
          />
        </CampoCrece>
        <SelectUI
          options={OPCIONES_TIPO}
          value={OPCIONES_TIPO.find((o) => o.value === pregunta.tipo)}
          onChange={(o) => onCambiar(cambiarTipo(estructura, si, pi, o.value))}
          isSearchable={false}
          minWidth="170px"
          maxWidth="190px"
          menuPortalTarget={typeof document !== "undefined" ? document.body : undefined}
        />
        <BotonIcono type="button" title="Subir" onClick={() => moverPregunta(-1)} disabled={pi === 0}>
          <IconUI name="FaArrowUp" size={13} />
        </BotonIcono>
        <BotonIcono type="button" title="Bajar" onClick={() => moverPregunta(1)} disabled={pi === total - 1}>
          <IconUI name="FaArrowDown" size={13} />
        </BotonIcono>
        <BotonIcono
          type="button"
          title="Duplicar pregunta"
          onClick={() => onCambiar(duplicarPregunta(estructura, si, pi))}
        >
          <IconUI name="FaCopy" size={13} />
        </BotonIcono>
        <BotonIcono type="button" title="Quitar pregunta" $peligro onClick={quitar}>
          <IconUI name="FaTrash" size={13} />
        </BotonIcono>
      </FilaEditor>

      {conAyuda && (
        <AreaTexto
          value={pregunta.descripcion ?? ""}
          onChange={(e) => cambiar({ descripcion: e.target.value })}
          placeholder="Texto de ayuda debajo del enunciado (opcional)"
          maxLength={2000}
          style={{ minHeight: 56 }}
        />
      )}

      {esConOpciones(pregunta) && (
        <div style={{ display: "flex", flexDirection: "column", gap: 6, paddingLeft: 36 }}>
          {opciones.map((opcion, oi) => (
            <FilaEditor key={opcion.id}>
              <input
                type={pregunta.tipo === "opcion_unica" ? "radio" : "checkbox"}
                disabled
                aria-hidden="true"
                style={{ flex: "none" }}
              />
              <CampoCrece>
                <InputUI
                  value={opcion.texto}
                  onChange={(v) => cambiarOpciones(opciones.map((o, i) => (i === oi ? { ...o, texto: v } : o)))}
                  placeholder={`Opción ${oi + 1}`}
                  maxLength={300}
                />
              </CampoCrece>
              {pregunta.tipo === "opcion_multiple" && (
                <CheckboxUI
                  label="Exclusiva"
                  checked={Boolean(opcion.exclusiva)}
                  onChange={(_n, marcado) =>
                    cambiarOpciones(opciones.map((o, i) => (i === oi ? { ...o, exclusiva: marcado } : o)))
                  }
                />
              )}
              <BotonIcono
                type="button"
                title="Subir opción"
                onClick={() => cambiarOpciones(mover(opciones, oi, -1))}
                disabled={oi === 0}
              >
                <IconUI name="FaArrowUp" size={12} />
              </BotonIcono>
              <BotonIcono
                type="button"
                title="Bajar opción"
                onClick={() => cambiarOpciones(mover(opciones, oi, 1))}
                disabled={oi === opciones.length - 1}
              >
                <IconUI name="FaArrowDown" size={12} />
              </BotonIcono>
              <BotonIcono
                type="button"
                title="Quitar opción"
                $peligro
                onClick={() => onCambiar(quitarOpcion(estructura, si, pi, opcion.id))}
                disabled={opciones.length === 1}
              >
                <IconUI name="FaXmark" size={12} />
              </BotonIcono>
            </FilaEditor>
          ))}
          <FilaEditor>
            <ButtonUI
              text="Agregar opción"
              iconLeft="FaPlus"
              variant="outlined"
              onClick={() => cambiarOpciones([...opciones, nuevaOpcion(`Opción ${opciones.length + 1}`)])}
            />
            {pregunta.tipo === "opcion_multiple" && !tieneExclusiva && (
              <ButtonUI
                text="Agregar «Ninguna de las anteriores»"
                iconLeft="FaBan"
                variant="outlined"
                onClick={() =>
                  cambiarOpciones([...opciones, { ...nuevaOpcion("Ninguna de las anteriores"), exclusiva: true }])
                }
              />
            )}
          </FilaEditor>
          {pregunta.tipo === "opcion_multiple" && (
            <TextoTenue>
              Una opción <strong>exclusiva</strong> desmarca las demás al elegirla (p. ej. «Ninguna de las
              anteriores»).
            </TextoTenue>
          )}
        </div>
      )}

      <FilaEditor style={{ gap: 18 }}>
        <CheckboxUI
          label="Obligatoria"
          checked={pregunta.obligatoria}
          disabled={pregunta.identificador}
          onChange={(_n, marcado) => cambiar({ obligatoria: marcado })}
        />
        <CheckboxUI
          label="Texto de ayuda"
          checked={conAyuda}
          onChange={(_n, marcado) => {
            setConAyuda(marcado);
            if (!marcado) cambiar({ descripcion: null });
          }}
        />
        {TIPOS_IDENTIFICADOR.includes(pregunta.tipo) && (
          <CheckboxUI
            label="Identifica a la persona (p. ej. cédula)"
            checked={Boolean(pregunta.identificador)}
            onChange={(_n, marcado) => onCambiar(marcarIdentificador(estructura, si, pi, marcado))}
          />
        )}
      </FilaEditor>

      {!pregunta.identificador && (
        <EditorCondicion
          estructura={estructura}
          seccionIndice={si}
          preguntaIndice={pi}
          condicion={pregunta.condicion}
          onCambiar={(condicion) => cambiar({ condicion })}
        />
      )}
    </TarjetaPreguntaEditor>
  );
};

export default EditorPregunta;
