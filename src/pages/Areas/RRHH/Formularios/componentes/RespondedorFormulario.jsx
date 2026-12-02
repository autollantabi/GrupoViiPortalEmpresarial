import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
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
import { campoColaborador } from "../utils/constantes";
import {
  calcularVisibilidad,
  erroresLocales,
  identificadorQueValidaColaborador,
  respuestasIniciales,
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
 * Datos del colaborador: si la cédula se valida contra los colaboradores
 * activos, al escribirla (con una pausa) se consulta al back y las preguntas
 * "autocompletar" se llenan y quedan bloqueadas. No se puede avanzar con una
 * cédula que no sea de un colaborador activo. El back vuelve a validar y pone él
 * mismo esos datos al recibir el envío. Las fechas "sugerir hoy" arrancan con la
 * fecha de hoy y se pueden cambiar.
 *
 * @param {Object} props
 * @param {{ titulo: string, descripcion?: string|null, mensajeFinal?: string|null, estructura: Object }} props.formulario
 * @param {(respuestas: Object) => Promise<void>} [props.onEnviar]  Lanza Error con el mensaje del back.
 * @param {boolean} [props.vistaPrevia]  Sin envío: solo para probar la lógica.
 * @param {(cedula: string) => Promise<Object>} [props.buscarColaborador]  Devuelve { [preguntaId]: valor }
 *   o lanza Error con el mensaje del back. Sin él (vista previa) no se valida la cédula.
 */
/** Misma normalización que normalizarIdentificador del back. */
const normalizarCedula = (valor) =>
  valor === undefined || valor === null || Array.isArray(valor)
    ? ""
    : String(valor).replace(/[\s.-]+/g, "").toUpperCase();

export const RespondedorFormulario = ({ formulario, onEnviar, vistaPrevia = false, buscarColaborador }) => {
  const { theme } = useTheme();
  const [respuestas, setRespuestas] = useState(() => respuestasIniciales(formulario.estructura));
  const [errores, setErrores] = useState({});
  const [errorEnvio, setErrorEnvio] = useState(null);
  const [enviando, setEnviando] = useState(false);
  const [enviado, setEnviado] = useState(false);
  const [seccionActualId, setSeccionActualId] = useState(null);
  const inicioRef = useRef(null);

  const estructura = formulario.estructura;
  const visibilidad = useMemo(() => calcularVisibilidad(estructura, respuestas), [estructura, respuestas]);

  // ── Validación de la cédula contra los colaboradores ──────────────────────
  // colaborador = { cedula, estado: "cargando" | "ok" | "error", valores }
  const validadora = buscarColaborador ? identificadorQueValidaColaborador(estructura) : null;
  const [colaborador, setColaborador] = useState(null);
  const consultaRef = useRef(0);
  const cedulaActual = validadora ? normalizarCedula(respuestas[validadora.id]) : "";
  const colaboradorValido = Boolean(validadora && colaborador?.estado === "ok" && colaborador.cedula === cedulaActual);

  // Lo que puso la última validación, para poder soltarlo si la cédula cambia.
  const autocompletadoRef = useRef({});
  const quitarAutocompletado = useCallback(() => {
    const ids = Object.keys(autocompletadoRef.current);
    autocompletadoRef.current = {};
    if (ids.length === 0) return;
    setRespuestas((previas) => {
      const copia = { ...previas };
      ids.forEach((id) => delete copia[id]);
      return copia;
    });
  }, []);

  /**
   * Consulta la cédula. Devuelve { ok, valores } o { ok: false, mensaje } y deja
   * el mensaje del back como error de la pregunta.
   */
  const verificarCedula = useCallback(
    async (cedula) => {
      const consulta = ++consultaRef.current;
      setColaborador({ cedula, estado: "cargando", valores: {} });
      try {
        const valores = await buscarColaborador(cedula);
        if (consulta !== consultaRef.current) return { ok: false, mensaje: null };
        autocompletadoRef.current = valores;
        setColaborador({ cedula, estado: "ok", valores });
        setRespuestas((previas) => ({ ...previas, ...valores }));
        setErrores((previos) => {
          const copia = { ...previos };
          [validadora.id, ...Object.keys(valores)].forEach((id) => delete copia[id]);
          return copia;
        });
        return { ok: true, valores };
      } catch (e) {
        if (consulta !== consultaRef.current) return { ok: false, mensaje: null };
        const mensaje = e?.message || "No se pudo validar la cédula.";
        quitarAutocompletado();
        setColaborador({ cedula, estado: "error", valores: {} });
        setErrores((previos) => ({ ...previos, [validadora.id]: mensaje }));
        return { ok: false, mensaje };
      }
    },
    [validadora, buscarColaborador, quitarAutocompletado]
  );

  // Valida sola tras una pausa al escribir; si la cédula cambia, suelta los datos de la anterior.
  useEffect(() => {
    if (!validadora) return undefined;
    if (colaborador && colaborador.cedula !== cedulaActual) {
      consultaRef.current += 1; // descarta una consulta en vuelo de la cédula anterior
      quitarAutocompletado();
      setColaborador(null);
    }
    if (!cedulaActual || colaborador?.cedula === cedulaActual) return undefined;
    const espera = setTimeout(() => verificarCedula(cedulaActual), 700);
    return () => clearTimeout(espera);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cedulaActual]);

  /**
   * Antes de avanzar o enviar: la cédula tiene que estar validada (si no, se
   * valida ahora). Devuelve { mensaje } si no pasa, y las respuestas ya con lo
   * autocompletado (el estado todavía no se actualizó en este render).
   */
  const asegurarColaborador = async () => {
    if (!validadora || !cedulaActual || colaboradorValido) return { mensaje: null, respuestas };
    const r = await verificarCedula(cedulaActual);
    return r.ok
      ? { mensaje: null, respuestas: { ...respuestas, ...r.valores } }
      : { mensaje: r.mensaje || "No se pudo validar la cédula.", respuestas };
  };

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
  const validarPaso = async () => {
    const enEstePaso = paso?.preguntas.some(({ pregunta }) => pregunta.id === validadora?.id);
    const { mensaje, respuestas: actuales } = enEstePaso
      ? await asegurarColaborador()
      : { mensaje: null, respuestas };

    const todos = erroresLocales(estructura, actuales);
    if (mensaje && !todos[validadora.id]) todos[validadora.id] = mensaje;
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

  const siguiente = async () => {
    if (await validarPaso()) irA(indice + 1);
  };

  const enviar = async () => {
    setErrorEnvio(null);
    const { mensaje, respuestas: actuales } = await asegurarColaborador();
    const locales = erroresLocales(estructura, actuales);
    if (mensaje && !locales[validadora.id]) locales[validadora.id] = mensaje;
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
      await onEnviar(respuestasParaEnviar(estructura, actuales));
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
            const dato = campoColaborador(pregunta.autocompletar);
            // Con validación activa, lo autocompletado lo pone el sistema. Si el
            // colaborador no tiene ese dato, se deja responder a mano.
            const puesto = colaboradorValido && colaborador.valores[pregunta.id] !== undefined;
            const esperandoCedula = Boolean(validadora && dato && !colaboradorValido);
            const esValidadora = pregunta.id === validadora?.id;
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
                {dato && puesto && <AyudaPregunta>Tomado de su registro de colaborador.</AyudaPregunta>}
                {dato && esperandoCedula && (
                  <AyudaPregunta>Se completa solo al validar la cédula.</AyudaPregunta>
                )}
                {dato && !validadora && vistaPrevia && (
                  <AyudaPregunta>
                    Al responder, se completa con «{dato.label}» del colaborador al validar la cédula.
                  </AyudaPregunta>
                )}
                <CampoPregunta
                  pregunta={pregunta}
                  valor={respuestas[pregunta.id]}
                  onCambiar={(valor) => cambiar(pregunta.id, valor)}
                  deshabilitado={enviando || puesto || esperandoCedula}
                />
                {esValidadora && colaborador?.estado === "cargando" && (
                  <AyudaPregunta>Validando la cédula…</AyudaPregunta>
                )}
                {esValidadora && colaboradorValido && !error && (
                  <AyudaPregunta style={{ color: theme?.colors?.success }}>
                    Cédula validada.
                  </AyudaPregunta>
                )}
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
