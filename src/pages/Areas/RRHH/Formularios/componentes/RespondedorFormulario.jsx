import React, { useMemo, useState } from "react";
import { toast } from "react-toastify";
import { ButtonUI } from "components/UI/Components/ButtonUI";
import IconUI from "components/UI/Components/IconsUI";
import { useTheme } from "context/ThemeContext";
import {
  Aviso,
  CirculoIcono,
  Tarjeta,
  Vacio,
} from "pages/Areas/RRHH/Colaboradores/componentes/piezas";
import {
  calcularVisibilidad,
  erroresLocales,
  respuestasParaEnviar,
} from "../utils/logicaFormulario";
import { CampoPregunta } from "./CampoPregunta";
import {
  AyudaPregunta,
  BloquePregunta,
  CabeceraFormulario,
  DescripcionSeccion,
  EnunciadoPregunta,
  ErrorPregunta,
  HojaFormulario,
  TituloSeccion,
} from "./piezasFormularios";

/**
 * Pinta un formulario para responderlo, con la visibilidad condicional EN VIVO:
 * cada cambio recalcula qué secciones y preguntas se ven (utils/logicaFormulario.js).
 * Lo usan las tres entradas: el enlace público, "Mis formularios" (modo portal)
 * y la vista previa del constructor.
 *
 * Las respuestas de preguntas que se ocultan NO se borran del estado: si la
 * persona desmarca "Tabaco" y lo vuelve a marcar, recupera lo que había
 * contestado. Lo que se envía sí sale filtrado (respuestasParaEnviar).
 *
 * La numeración es la de las preguntas VISIBLES, para que no salten números
 * cuando se oculta una fila.
 *
 * @param {Object} props
 * @param {{ titulo: string, descripcion?: string|null, mensajeFinal?: string|null, estructura: Object }} props.formulario
 * @param {(respuestas: Object) => Promise<void>} [props.onEnviar]  Lanza Error con el mensaje del back.
 * @param {boolean} [props.vistaPrevia]  Sin envío: solo para probar la lógica.
 */
export const RespondedorFormulario = ({ formulario, onEnviar, vistaPrevia = false }) => {
  const { theme } = useTheme();
  const [respuestas, setRespuestas] = useState({});
  const [errores, setErrores] = useState({});
  const [errorEnvio, setErrorEnvio] = useState(null);
  const [enviando, setEnviando] = useState(false);
  const [enviado, setEnviado] = useState(false);

  const estructura = formulario.estructura;
  const visibilidad = useMemo(() => calcularVisibilidad(estructura, respuestas), [estructura, respuestas]);

  const cambiar = (preguntaId, valor) => {
    setRespuestas((previas) => ({ ...previas, [preguntaId]: valor }));
    if (errores[preguntaId]) {
      setErrores(({ [preguntaId]: _quitado, ...resto }) => resto);
    }
  };

  const enviar = async () => {
    setErrorEnvio(null);
    const locales = erroresLocales(estructura, respuestas);
    setErrores(locales);

    const primero = Object.keys(locales)[0];
    if (primero) {
      toast.error("Revise las preguntas marcadas en rojo.");
      document.getElementById(`bloque-${primero}`)?.scrollIntoView({ behavior: "smooth", block: "start" });
      return;
    }
    if (vistaPrevia) {
      toast.info("Vista previa: todas las respuestas son válidas. No se envía nada.");
      return;
    }

    setEnviando(true);
    try {
      await onEnviar(respuestasParaEnviar(estructura, respuestas));
      setEnviado(true);
      window.scrollTo?.({ top: 0, behavior: "smooth" });
    } catch (e) {
      setErrorEnvio(e?.message || "No se pudo enviar su respuesta.");
    } finally {
      setEnviando(false);
    }
  };

  if (enviado) {
    return (
      <HojaFormulario>
        <Tarjeta>
          <Vacio>
            <CirculoIcono $tono="exito">
              <IconUI name="FaCircleCheck" size={28} color={theme?.colors?.success} />
            </CirculoIcono>
            <strong style={{ fontSize: 18, color: theme?.colors?.text }}>¡Respuesta enviada!</strong>
            <span style={{ whiteSpace: "pre-line" }}>
              {formulario.mensajeFinal || "Gracias por completar el formulario."}
            </span>
          </Vacio>
        </Tarjeta>
      </HojaFormulario>
    );
  }

  let numero = 0;

  return (
    <HojaFormulario>
      <CabeceraFormulario>
        <h1>{formulario.titulo}</h1>
        {formulario.descripcion && <p>{formulario.descripcion}</p>}
      </CabeceraFormulario>

      {vistaPrevia && (
        <Aviso $tono="info">
          Vista previa: pruebe las respuestas para ver cómo aparecen y desaparecen las preguntas. No se guarda
          nada.
        </Aviso>
      )}

      {(estructura?.secciones ?? [])
        .filter((seccion) => visibilidad.secciones.has(seccion.id))
        .map((seccion) => (
          <Tarjeta key={seccion.id}>
            {(seccion.titulo || seccion.descripcion) && (
              <div style={{ marginBottom: 6 }}>
                {seccion.titulo && <TituloSeccion>{seccion.titulo}</TituloSeccion>}
                {seccion.descripcion && <DescripcionSeccion>{seccion.descripcion}</DescripcionSeccion>}
              </div>
            )}

            {seccion.preguntas
              .filter((pregunta) => visibilidad.preguntas.has(pregunta.id))
              .map((pregunta) => {
                numero += 1;
                const error = errores[pregunta.id];
                return (
                  <BloquePregunta key={pregunta.id} id={`bloque-${pregunta.id}`}>
                    <EnunciadoPregunta>
                      <span className="numero">{numero}.</span>
                      {pregunta.titulo}
                      {pregunta.obligatoria && (
                        <span className="obligatoria" aria-label="obligatoria">
                          *
                        </span>
                      )}
                    </EnunciadoPregunta>
                    {pregunta.descripcion && <AyudaPregunta>{pregunta.descripcion}</AyudaPregunta>}
                    {pregunta.tipo === "opcion_multiple" && (
                      <AyudaPregunta>Puede seleccionar varias opciones.</AyudaPregunta>
                    )}
                    <CampoPregunta
                      pregunta={pregunta}
                      valor={respuestas[pregunta.id]}
                      onCambiar={(valor) => cambiar(pregunta.id, valor)}
                      deshabilitado={enviando}
                    />
                    {error && <ErrorPregunta role="alert">{error}</ErrorPregunta>}
                  </BloquePregunta>
                );
              })}
          </Tarjeta>
        ))}

      {errorEnvio && <Aviso $tono="peligro">{errorEnvio}</Aviso>}

      <div style={{ display: "flex", justifyContent: "flex-end", alignItems: "center", gap: 12 }}>
        <span style={{ fontSize: 12, color: theme?.colors?.textSecondary }}>* Obligatoria</span>
        <ButtonUI
          text={vistaPrevia ? "Probar envío" : enviando ? "Enviando…" : "Enviar"}
          iconLeft="FaPaperPlane"
          onClick={enviar}
          disabled={enviando}
        />
      </div>
    </HojaFormulario>
  );
};

export default RespondedorFormulario;
