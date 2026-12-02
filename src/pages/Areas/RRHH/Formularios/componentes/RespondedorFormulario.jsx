import React, { useMemo, useRef, useState } from "react";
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
  Avance,
  BarraAvance,
  BloquePregunta,
  BotoneraPasos,
  CabeceraFormulario,
  DescripcionSeccion,
  EnunciadoPregunta,
  ErrorPregunta,
  HojaFormulario,
  TituloSeccion,
} from "./piezasFormularios";

/**
 * Pinta un formulario para responderlo POR PASOS: una sección por pantalla, con
 * "Anterior" / "Siguiente", y "Enviar" en la última. Lo usan las tres entradas:
 * el enlace público, "Mis formularios" (modo portal) y la vista previa del
 * constructor.
 *
 * Los pasos son las secciones VISIBLES, y se recalculan con cada respuesta
 * (utils/logicaFormulario.js): si en "Consumo" se marca "Ninguna", las secciones
 * de cada sustancia desaparecen y "Consumo" pasa a ser el último paso. Por eso
 * el paso actual se guarda por id de sección y no por índice: el índice cambia
 * cuando aparecen o desaparecen secciones anteriores... o posteriores.
 *
 * "Siguiente" solo valida la sección en pantalla; "Enviar" valida todo y, si
 * algo falla en otra sección, lleva a ella.
 *
 * Las respuestas de preguntas que se ocultan NO se borran del estado: si la
 * persona desmarca "Tabaco" y lo vuelve a marcar, recupera lo que había
 * contestado. Lo que se envía sí sale filtrado (respuestasParaEnviar).
 *
 * La numeración es la de las preguntas VISIBLES de todo el formulario (sigue de
 * un paso a otro), para que no salten números cuando se oculta una fila.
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
  const [seccionActualId, setSeccionActualId] = useState(null);
  const inicioRef = useRef(null);

  const estructura = formulario.estructura;
  const visibilidad = useMemo(() => calcularVisibilidad(estructura, respuestas), [estructura, respuestas]);

  /** Secciones visibles, en orden, con sus preguntas visibles y su numeración global. */
  const pasos = useMemo(() => {
    let numero = 0;
    return (estructura?.secciones ?? [])
      .filter((seccion) => visibilidad.secciones.has(seccion.id))
      .map((seccion) => ({
        seccion,
        preguntas: seccion.preguntas
          .filter((pregunta) => visibilidad.preguntas.has(pregunta.id))
          .map((pregunta) => ({ pregunta, numero: ++numero })),
      }));
  }, [estructura, visibilidad]);

  // Si la sección guardada ya no está (en la vista previa se borró, o dejó de
  // verse), se vuelve al primer paso.
  const indiceGuardado = pasos.findIndex((p) => p.seccion.id === seccionActualId);
  const indice = indiceGuardado >= 0 ? indiceGuardado : 0;
  const paso = pasos[indice];
  const esUltimo = indice >= pasos.length - 1;

  const subir = () => inicioRef.current?.scrollIntoView?.({ behavior: "smooth", block: "start" });

  const irA = (nuevoIndice) => {
    const destino = pasos[nuevoIndice];
    if (!destino) return;
    setSeccionActualId(destino.seccion.id);
    setErrorEnvio(null);
    subir();
  };

  const cambiar = (preguntaId, valor) => {
    setRespuestas((previas) => ({ ...previas, [preguntaId]: valor }));
    if (errores[preguntaId]) {
      setErrores(({ [preguntaId]: _quitado, ...resto }) => resto);
    }
  };

  const enfocar = (preguntaId) =>
    // Tras el cambio de paso el bloque todavía no está montado: se espera un cuadro.
    requestAnimationFrame(() =>
      document.getElementById(`bloque-${preguntaId}`)?.scrollIntoView({ behavior: "smooth", block: "start" })
    );

  /** Errores de la sección en pantalla; si hay, los marca y devuelve false. */
  const validarPaso = () => {
    const todos = erroresLocales(estructura, respuestas);
    const delPaso = Object.fromEntries(
      (paso?.preguntas ?? [])
        .filter(({ pregunta }) => todos[pregunta.id])
        .map(({ pregunta }) => [pregunta.id, todos[pregunta.id]])
    );
    setErrores(delPaso);
    const primero = Object.keys(delPaso)[0];
    if (primero) {
      toast.error("Revise las preguntas marcadas en rojo.");
      enfocar(primero);
      return false;
    }
    return true;
  };

  const siguiente = () => {
    if (validarPaso()) irA(indice + 1);
  };

  const enviar = async () => {
    setErrorEnvio(null);
    const locales = erroresLocales(estructura, respuestas);
    setErrores(locales);

    const primero = Object.keys(locales)[0];
    if (primero) {
      toast.error("Revise las preguntas marcadas en rojo.");
      const conError = pasos.findIndex((p) => p.preguntas.some(({ pregunta }) => pregunta.id === primero));
      if (conError >= 0 && conError !== indice) setSeccionActualId(pasos[conError].seccion.id);
      enfocar(primero);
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

  const porcentaje = pasos.length ? Math.round(((indice + 1) / pasos.length) * 100) : 0;

  return (
    <HojaFormulario ref={inicioRef} style={{ scrollMarginTop: 16 }}>
      <CabeceraFormulario>
        <h1>{formulario.titulo}</h1>
        {/* La descripción es la introducción: solo en el primer paso. */}
        {formulario.descripcion && indice === 0 && <p>{formulario.descripcion}</p>}
      </CabeceraFormulario>

      {vistaPrevia && (
        <Aviso $tono="info">
          Vista previa: pruebe las respuestas para ver cómo aparecen y desaparecen las preguntas. No se guarda
          nada.
        </Aviso>
      )}

      {pasos.length > 1 && (
        <Avance>
          {/* El total puede cambiar con las respuestas (secciones condicionales). */}
          <span>
            Paso {indice + 1} de {pasos.length}
          </span>
          <BarraAvance $porcentaje={porcentaje} aria-hidden="true">
            <span />
          </BarraAvance>
        </Avance>
      )}

      {paso && (
        <Tarjeta key={paso.seccion.id}>
          {(paso.seccion.titulo || paso.seccion.descripcion) && (
            <div style={{ marginBottom: 6 }}>
              {paso.seccion.titulo && <TituloSeccion>{paso.seccion.titulo}</TituloSeccion>}
              {paso.seccion.descripcion && <DescripcionSeccion>{paso.seccion.descripcion}</DescripcionSeccion>}
            </div>
          )}

          {paso.preguntas.map(({ pregunta, numero }) => {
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
      )}

      {errorEnvio && <Aviso $tono="peligro">{errorEnvio}</Aviso>}

      <BotoneraPasos>
        {indice > 0 && (
          <ButtonUI
            text="Anterior"
            iconLeft="FaChevronLeft"
            variant="outlined"
            onClick={() => irA(indice - 1)}
            disabled={enviando}
          />
        )}
        <span className="relleno" />
        <span style={{ fontSize: 12, color: theme?.colors?.textSecondary }}>* Obligatoria</span>
        {esUltimo ? (
          <ButtonUI
            text={vistaPrevia ? "Probar envío" : enviando ? "Enviando…" : "Enviar"}
            iconLeft="FaPaperPlane"
            onClick={enviar}
            disabled={enviando}
          />
        ) : (
          <ButtonUI text="Siguiente" iconRight="FaChevronRight" onClick={siguiente} />
        )}
      </BotoneraPasos>
    </HojaFormulario>
  );
};

export default RespondedorFormulario;
