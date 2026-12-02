import React from "react";
import { toast } from "react-toastify";
import { ButtonUI } from "components/UI/Components/ButtonUI";
import IconUI from "components/UI/Components/IconsUI";
import { InputUI } from "components/UI/Components/InputUI";
import { AreaTexto, TextoTenue } from "pages/Areas/RRHH/Colaboradores/componentes/piezas";
import { nuevaPregunta, nuevaSeccion, TIPOS_PREGUNTA } from "../utils/constantes";
import { actualizarSeccion, mover, quitarSeccion } from "../utils/edicionEstructura";
import { EditorCondicion } from "./EditorCondicion";
import { EditorPregunta } from "./EditorPregunta";
import { BotonIcono, CampoCrece, FilaEditor, TarjetaSeccionEditor } from "./piezasFormularios";

/**
 * Secciones y sus preguntas. Cada sección puede tener su propia regla
 * "Mostrar solo si…" (además de la de cada pregunta), y se oculta sola si no
 * le queda ninguna pregunta visible.
 */
export const EditorEstructura = ({ estructura, onCambiar }) => {
  const secciones = estructura.secciones;
  let numero = 0;

  const agregarPregunta = (si, tipo) =>
    onCambiar(
      actualizarSeccion(estructura, si, { preguntas: [...secciones[si].preguntas, nuevaPregunta(tipo)] })
    );

  const quitar = (si) => {
    const conPreguntas = secciones[si].preguntas.length;
    onCambiar(quitarSeccion(estructura, si));
    if (conPreguntas > 0) toast.info(`Se quitó la sección con ${conPreguntas} pregunta(s).`);
  };

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
      {secciones.map((seccion, si) => (
        <TarjetaSeccionEditor key={seccion.id}>
          <FilaEditor>
            <strong>Sección {si + 1}</strong>
            <CampoCrece>
              <InputUI
                value={seccion.titulo}
                onChange={(v) => onCambiar(actualizarSeccion(estructura, si, { titulo: v }))}
                placeholder="Título de la sección (opcional)"
                maxLength={500}
              />
            </CampoCrece>
            <BotonIcono
              type="button"
              title="Subir sección"
              onClick={() => onCambiar({ ...estructura, secciones: mover(secciones, si, -1) })}
              disabled={si === 0}
            >
              <IconUI name="FaArrowUp" size={13} />
            </BotonIcono>
            <BotonIcono
              type="button"
              title="Bajar sección"
              onClick={() => onCambiar({ ...estructura, secciones: mover(secciones, si, 1) })}
              disabled={si === secciones.length - 1}
            >
              <IconUI name="FaArrowDown" size={13} />
            </BotonIcono>
            <BotonIcono
              type="button"
              title="Quitar sección"
              $peligro
              onClick={() => quitar(si)}
              disabled={secciones.length === 1}
            >
              <IconUI name="FaTrash" size={13} />
            </BotonIcono>
          </FilaEditor>

          <AreaTexto
            value={seccion.descripcion ?? ""}
            onChange={(e) => onCambiar(actualizarSeccion(estructura, si, { descripcion: e.target.value }))}
            placeholder="Descripción o instrucciones de la sección (opcional)"
            maxLength={2000}
            style={{ minHeight: 52 }}
          />

          <EditorCondicion
            estructura={estructura}
            seccionIndice={si}
            preguntaIndice={null}
            condicion={seccion.condicion}
            onCambiar={(condicion) => onCambiar(actualizarSeccion(estructura, si, { condicion }))}
          />

          {seccion.preguntas.length === 0 && <TextoTenue>Esta sección todavía no tiene preguntas.</TextoTenue>}

          {seccion.preguntas.map((pregunta, pi) => {
            numero += 1;
            return (
              <EditorPregunta
                key={pregunta.id}
                estructura={estructura}
                si={si}
                pi={pi}
                numero={numero}
                onCambiar={onCambiar}
              />
            );
          })}

          <FilaEditor>
            <TextoTenue>Agregar pregunta:</TextoTenue>
            {TIPOS_PREGUNTA.map((tipo) => (
              <ButtonUI
                key={tipo.value}
                text={tipo.label}
                iconLeft={tipo.icono}
                variant="outlined"
                onClick={() => agregarPregunta(si, tipo.value)}
              />
            ))}
          </FilaEditor>
        </TarjetaSeccionEditor>
      ))}

      <div>
        <ButtonUI
          text="Agregar sección"
          iconLeft="FaPlus"
          onClick={() => onCambiar({ ...estructura, secciones: [...secciones, nuevaSeccion()] })}
        />
      </div>
    </div>
  );
};

export default EditorEstructura;
