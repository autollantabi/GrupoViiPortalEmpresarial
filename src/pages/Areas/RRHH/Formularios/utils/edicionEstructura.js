import { nuevoId } from "./constantes";
import { TIPOS_CON_OPCIONES, TIPOS_IDENTIFICADOR, TIPOS_POR_CAMPO_COLABORADOR } from "./logicaFormulario";

/**
 * Operaciones inmutables sobre la estructura del formulario para el
 * constructor. Todas devuelven una estructura NUEVA.
 *
 * La regla que cuidan: no dejar condiciones colgando. Al borrar una pregunta o
 * una opción, las condiciones que dependían de ella se limpian aquí mismo (si
 * no, el back rechazaría el guardado con "la condición usa una opción que ya no
 * existe" y la persona no sabría de dónde viene).
 */

export const mover = (lista, indice, delta) => {
  const destino = indice + delta;
  if (destino < 0 || destino >= lista.length) return lista;
  const copia = [...lista];
  [copia[indice], copia[destino]] = [copia[destino], copia[indice]];
  return copia;
};

export const actualizarSeccion = (estructura, si, cambio) => ({
  ...estructura,
  secciones: estructura.secciones.map((s, i) => (i === si ? { ...s, ...cambio } : s)),
});

export const actualizarPregunta = (estructura, si, pi, cambio) =>
  actualizarSeccion(estructura, si, {
    preguntas: estructura.secciones[si].preguntas.map((p, i) => (i === pi ? { ...p, ...cambio } : p)),
  });

/** Aplica `fn` a cada condición (de sección y de pregunta). fn devuelve la nueva o null. */
const mapearCondiciones = (estructura, fn) => ({
  ...estructura,
  secciones: estructura.secciones.map((s) => ({
    ...s,
    condicion: s.condicion ? fn(s.condicion) : null,
    preguntas: s.preguntas.map((p) => ({ ...p, condicion: p.condicion ? fn(p.condicion) : null })),
  })),
});

/** Cuántas condiciones dependen de una pregunta (para avisar antes de borrarla). */
export const contarDependientes = (estructura, preguntaId) =>
  estructura.secciones.reduce(
    (n, s) =>
      n +
      (s.condicion?.preguntaId === preguntaId ? 1 : 0) +
      s.preguntas.filter((p) => p.condicion?.preguntaId === preguntaId).length,
    0
  );

const sinCondicionesDe = (estructura, preguntaIds) =>
  mapearCondiciones(estructura, (c) => (preguntaIds.has(c.preguntaId) ? null : c));

export const quitarPregunta = (estructura, si, pi) => {
  const id = estructura.secciones[si].preguntas[pi].id;
  const sin = actualizarSeccion(estructura, si, {
    preguntas: estructura.secciones[si].preguntas.filter((_, i) => i !== pi),
  });
  return sinCondicionesDe(sin, new Set([id]));
};

export const quitarSeccion = (estructura, si) => {
  const ids = new Set(estructura.secciones[si].preguntas.map((p) => p.id));
  const sin = { ...estructura, secciones: estructura.secciones.filter((_, i) => i !== si) };
  return sinCondicionesDe(sin, ids);
};

/** Quita una opción y la saca de las condiciones que la usaban. */
export const quitarOpcion = (estructura, si, pi, opcionId) => {
  const pregunta = estructura.secciones[si].preguntas[pi];
  const sin = actualizarPregunta(estructura, si, pi, {
    opciones: pregunta.opciones.filter((o) => o.id !== opcionId),
  });
  return mapearCondiciones(sin, (c) =>
    c.preguntaId === pregunta.id ? { ...c, opciones: c.opciones.filter((o) => o !== opcionId) } : c
  );
};

/**
 * Cambia el tipo de una pregunta ajustando lo que deja de tener sentido: sin
 * opciones si ya no es de opción, sin "exclusiva" si pasa a opción única, sin
 * identificador si el tipo no lo admite, y sin las condiciones que dependían de
 * ella si deja de ser de opción.
 */
export const cambiarTipo = (estructura, si, pi, tipo) => {
  const pregunta = estructura.secciones[si].preguntas[pi];
  const conOpciones = TIPOS_CON_OPCIONES.includes(tipo);

  let opciones = [];
  if (conOpciones) {
    opciones = (pregunta.opciones ?? []).length
      ? pregunta.opciones.map((o) => ({ ...o, exclusiva: tipo === "opcion_multiple" ? o.exclusiva : false }))
      : [{ id: nuevoId("o"), texto: "Opción 1", exclusiva: false }];
  }

  const sigueIdentificador = TIPOS_IDENTIFICADOR.includes(tipo) && Boolean(pregunta.identificador);
  const actualizada = actualizarPregunta(estructura, si, pi, {
    tipo,
    opciones,
    identificador: sigueIdentificador,
    validarColaborador: sigueIdentificador && Boolean(pregunta.validarColaborador),
    // El dato del colaborador se conserva solo si el tipo nuevo lo admite.
    autocompletar: (TIPOS_POR_CAMPO_COLABORADOR[pregunta.autocompletar] ?? []).includes(tipo)
      ? pregunta.autocompletar
      : null,
    sugerirHoy: tipo === "fecha" && Boolean(pregunta.sugerirHoy),
  });

  return conOpciones ? actualizada : sinCondicionesDe(actualizada, new Set([pregunta.id]));
};

/** Copia una pregunta (con ids nuevos) justo debajo. Sin identificador: solo puede haber uno. */
export const duplicarPregunta = (estructura, si, pi) => {
  const original = estructura.secciones[si].preguntas[pi];
  const copia = {
    ...original,
    id: nuevoId("p"),
    titulo: `${original.titulo} (copia)`,
    identificador: false,
    validarColaborador: false,
    opciones: (original.opciones ?? []).map((o) => ({ ...o, id: nuevoId("o") })),
  };
  const preguntas = [...estructura.secciones[si].preguntas];
  preguntas.splice(pi + 1, 0, copia);
  return actualizarSeccion(estructura, si, { preguntas });
};

/**
 * Marcar una pregunta como identificador desmarca cualquier otra, la vuelve
 * obligatoria y le quita su condición (el identificador tiene que verse siempre;
 * el editor esconde la regla, así que si no se borrara aquí quedaría un error
 * de validación invisible).
 */
export const marcarIdentificador = (estructura, si, pi, marcado) => ({
  ...estructura,
  secciones: estructura.secciones.map((s, i) => ({
    ...s,
    preguntas: s.preguntas.map((p, j) => {
      const esEsta = i === si && j === pi;
      return {
        ...p,
        identificador: esEsta ? marcado : marcado ? false : p.identificador,
        // La validación contra colaboradores es del identificador: se va con él.
        validarColaborador: esEsta ? marcado && Boolean(p.validarColaborador) : marcado ? false : p.validarColaborador,
        obligatoria: esEsta && marcado ? true : p.obligatoria,
        condicion: esEsta && marcado ? null : p.condicion,
        // El identificador lo escribe la persona: no se autocompleta.
        autocompletar: esEsta && marcado ? null : p.autocompletar,
      };
    }),
  })),
});
