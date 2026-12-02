/**
 * Lógica de los formularios dinámicos del lado del front: visibilidad
 * condicional mientras se responde, validación local antes de enviar y
 * validación de la estructura en el constructor.
 *
 * ── REGLA GEMELA ────────────────────────────────────────────────────────────
 * El back tiene la MISMA lógica en
 * src/services/Rrhh/logicaFormulariosRrhh.ts (repo v1-portal-empresarial-back-new)
 * y es el que manda: al recibir el envío vuelve a calcular qué era visible,
 * descarta lo oculto y exige solo las obligatorias visibles. Si las dos
 * divergen, la pantalla mostraría preguntas que el back ignora (o exigiría
 * algo que la pantalla escondió). Al tocar una, la otra.
 *
 * Cómo se resuelve la visibilidad: en UNA pasada, en el orden del formulario.
 * Una condición solo mira una pregunta ANTERIOR, y la respuesta de una pregunta
 * oculta no cuenta. Una sección se ve si su condición se cumple Y le queda al
 * menos una pregunta visible.
 */

export const TIPOS_CON_OPCIONES = ["opcion_unica", "opcion_multiple"];
export const TIPOS_IDENTIFICADOR = ["texto_corto", "numero"];

/** Mismo mapa que TIPOS_POR_CAMPO_COLABORADOR del back. */
export const TIPOS_POR_CAMPO_COLABORADOR = {
  nombre_completo: ["texto_corto", "texto_largo"],
  fecha_nacimiento: ["fecha"],
  empresa: ["texto_corto", "texto_largo", "opcion_unica"],
  area: ["texto_corto", "texto_largo", "opcion_unica"],
  cargo: ["texto_corto", "texto_largo", "opcion_unica"],
};

/** El identificador, si el formulario exige que sea la cédula de un colaborador activo. */
export const identificadorQueValidaColaborador = (estructura) => {
  for (const seccion of estructura?.secciones ?? []) {
    const p = seccion.preguntas.find((q) => q.identificador);
    if (p) return p.validarColaborador ? p : null;
  }
  return null;
};

/** Hoy en la zona del navegador, como 'AAAA-MM-DD' (lo que guarda una pregunta de fecha). */
export const fechaDeHoy = () => {
  const d = new Date();
  const dos = (n) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${dos(d.getMonth() + 1)}-${dos(d.getDate())}`;
};

/** Respuestas con las que arranca el formulario: las fechas marcadas "sugerir hoy". */
export const respuestasIniciales = (estructura) => {
  const iniciales = {};
  for (const seccion of estructura?.secciones ?? []) {
    for (const p of seccion.preguntas) {
      if (p.tipo === "fecha" && p.sugerirHoy) iniciales[p.id] = fechaDeHoy();
    }
  }
  return iniciales;
};

export const esConOpciones = (pregunta) => TIPOS_CON_OPCIONES.includes(pregunta?.tipo);

const seleccionadas = (valor) => {
  if (Array.isArray(valor)) return valor;
  if (typeof valor === "string" && valor.length > 0) return [valor];
  return [];
};

/** Sin condición = siempre visible. */
export const condicionSeCumple = (condicion, respuestas) => {
  if (!condicion) return true;
  const elegidas = seleccionadas(respuestas[condicion.preguntaId]);
  return condicion.opciones.some((opcion) => elegidas.includes(opcion));
};

/**
 * @returns {{ secciones: Set<string>, preguntas: Set<string> }}
 */
export const calcularVisibilidad = (estructura, respuestas) => {
  const efectivas = {};
  const secciones = new Set();
  const preguntas = new Set();

  for (const seccion of estructura?.secciones ?? []) {
    const seccionCumple = condicionSeCumple(seccion.condicion, efectivas);
    let alguna = false;

    for (const pregunta of seccion.preguntas) {
      if (!seccionCumple || !condicionSeCumple(pregunta.condicion, efectivas)) continue;
      preguntas.add(pregunta.id);
      alguna = true;
      if (respuestas[pregunta.id] !== undefined) efectivas[pregunta.id] = respuestas[pregunta.id];
    }

    if (alguna) secciones.add(seccion.id);
  }

  return { secciones, preguntas };
};

export const estaVacia = (valor) =>
  valor === undefined ||
  valor === null ||
  (typeof valor === "string" && valor.trim().length === 0) ||
  (Array.isArray(valor) && valor.length === 0);

/**
 * Lo que se envía: solo las preguntas visibles con respuesta. Lo oculto se
 * quita aquí para no mandar datos que la persona ya "deshizo" al cambiar una
 * opción (el back lo descartaría igual).
 */
export const respuestasParaEnviar = (estructura, respuestas) => {
  const { preguntas } = calcularVisibilidad(estructura, respuestas);
  const salida = {};
  for (const [id, valor] of Object.entries(respuestas)) {
    if (!preguntas.has(id) || estaVacia(valor)) continue;
    salida[id] = typeof valor === "string" ? valor.trim() : valor;
  }
  return salida;
};

/**
 * Errores locales por pregunta ({ [preguntaId]: mensaje }): obligatorias
 * visibles sin responder y valores mal formados. El back valida lo mismo.
 */
export const erroresLocales = (estructura, respuestas) => {
  const { preguntas } = calcularVisibilidad(estructura, respuestas);
  const errores = {};

  for (const seccion of estructura?.secciones ?? []) {
    for (const pregunta of seccion.preguntas) {
      if (!preguntas.has(pregunta.id)) continue;
      const valor = respuestas[pregunta.id];

      if (estaVacia(valor)) {
        if (pregunta.obligatoria) errores[pregunta.id] = "Esta pregunta es obligatoria.";
        continue;
      }
      if (pregunta.tipo === "numero" && !Number.isFinite(Number(String(valor).replace(",", ".")))) {
        errores[pregunta.id] = "Debe ser un número.";
      }
    }
  }

  return errores;
};

/**
 * Nuevo valor de una pregunta de opción múltiple al marcar/desmarcar `opcionId`.
 * Marcar una opción exclusiva ("Ninguna") deja solo esa; marcar cualquier otra
 * quita las exclusivas.
 */
export const alternarOpcionMultiple = (pregunta, actual, opcionId, marcada) => {
  const lista = Array.isArray(actual) ? actual : [];
  if (!marcada) return lista.filter((id) => id !== opcionId);

  const exclusivas = new Set((pregunta.opciones ?? []).filter((o) => o.exclusiva).map((o) => o.id));
  if (exclusivas.has(opcionId)) return [opcionId];
  return [...lista.filter((id) => !exclusivas.has(id)), opcionId];
};

/**
 * Errores de la estructura para el constructor, con los mismos mensajes que
 * validarEstructura() del back (que es el que manda al guardar).
 */
export const validarEstructura = (estructura, modo) => {
  const errores = [];
  const anteriores = new Map();
  const nombre = (p) => `«${(p.titulo ?? "").trim() || "sin título"}»`;

  const revisarCondicion = (condicion, donde) => {
    if (!condicion) return;
    const gobernante = anteriores.get(condicion.preguntaId);
    if (!gobernante) return errores.push(`${donde}: la condición debe depender de una pregunta anterior.`);
    if (!esConOpciones(gobernante)) {
      return errores.push(`${donde}: la condición solo puede depender de una pregunta de opción.`);
    }
    if (condicion.opciones.length === 0) return errores.push(`${donde}: elija al menos una opción en la condición.`);
    const validas = new Set((gobernante.opciones ?? []).map((o) => o.id));
    if (condicion.opciones.some((o) => !validas.has(o))) {
      errores.push(`${donde}: la condición usa una opción que ya no existe en ${nombre(gobernante)}.`);
    }
  };

  const secciones = estructura?.secciones ?? [];
  if (secciones.length === 0) errores.push("El formulario debe tener al menos una sección.");

  let total = 0;
  let identificadores = 0;
  const validaColaborador = secciones.some((s) => s.preguntas.some((p) => p.identificador && p.validarColaborador));

  secciones.forEach((seccion, indice) => {
    revisarCondicion(seccion.condicion, `Sección ${indice + 1}`);

    for (const pregunta of seccion.preguntas) {
      total += 1;
      const donde = `Pregunta ${nombre(pregunta)}`;
      if (!(pregunta.titulo ?? "").trim()) errores.push(`Sección ${indice + 1}: hay una pregunta sin título.`);

      revisarCondicion(pregunta.condicion, donde);

      if (esConOpciones(pregunta)) {
        const opciones = pregunta.opciones ?? [];
        if (opciones.length === 0) errores.push(`${donde}: agregue al menos una opción.`);
        if (opciones.some((o) => !(o.texto ?? "").trim())) errores.push(`${donde}: hay una opción sin texto.`);
        const textos = new Set(opciones.map((o) => (o.texto ?? "").trim().toLowerCase()));
        if (textos.size !== opciones.length) errores.push(`${donde}: hay opciones repetidas.`);
      }

      if (pregunta.identificador) {
        identificadores += 1;
        if (!TIPOS_IDENTIFICADOR.includes(pregunta.tipo)) {
          errores.push(`${donde}: el identificador debe ser de texto corto o número.`);
        }
        if (!pregunta.obligatoria) errores.push(`${donde}: el identificador debe ser obligatorio.`);
        if (pregunta.condicion || seccion.condicion) {
          errores.push(`${donde}: el identificador no puede depender de una condición.`);
        }
      }

      if (pregunta.autocompletar) {
        if (pregunta.identificador) {
          errores.push(`${donde}: el identificador no se puede autocompletar.`);
        } else if (!validaColaborador) {
          errores.push(
            `${donde}: para autocompletar con datos del colaborador, marque en la pregunta ` +
              "identificador (la cédula) la opción de validarla contra los colaboradores."
          );
        }
        if (!(TIPOS_POR_CAMPO_COLABORADOR[pregunta.autocompletar] ?? []).includes(pregunta.tipo)) {
          errores.push(
            `${donde}: ` +
              (pregunta.autocompletar === "fecha_nacimiento"
                ? "la fecha de nacimiento solo se puede poner en una pregunta de fecha."
                : "ese dato solo se puede poner en una pregunta de texto o de opción única.")
          );
        }
      }

      anteriores.set(pregunta.id, pregunta);
    }
  });

  if (total === 0) errores.push("El formulario debe tener al menos una pregunta.");
  if (identificadores > 1) errores.push("Solo una pregunta puede ser el identificador.");
  if (modo === "publico" && identificadores === 0) {
    errores.push(
      "Un formulario público necesita una pregunta identificador (p. ej. la cédula): " +
        "es la que impide que una misma persona responda dos veces."
    );
  }

  return errores;
};

/** Preguntas de opción anteriores a una posición, para elegir de qué depende una condición. */
export const preguntasDeOpcionAnteriores = (estructura, seccionIndice, preguntaIndice = null) => {
  const salida = [];
  (estructura?.secciones ?? []).forEach((seccion, si) => {
    seccion.preguntas.forEach((pregunta, pi) => {
      const antes =
        si < seccionIndice || (preguntaIndice !== null && si === seccionIndice && pi < preguntaIndice);
      if (antes && esConOpciones(pregunta)) salida.push({ pregunta, seccionIndice: si });
    });
  });
  return salida;
};
