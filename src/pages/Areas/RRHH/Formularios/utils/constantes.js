/** Rutas del módulo. RUTA_BASE es de quien administra; RUTA_MIS es de quien responde. */
export const RUTA_BASE = "/rrhh/formularios";
export const RUTA_MIS = "/mis-formularios";
export const RUTA_PUBLICA = "/formulario";

/** Enlace público para compartir (el back solo lo acepta en modo público y publicado). */
export const enlacePublico = (token) => `${window.location.origin}${RUTA_PUBLICA}/${token}`;

export const TIPOS_PREGUNTA = [
  { value: "opcion_unica", label: "Opción única", icono: "FaCircleDot" },
  { value: "opcion_multiple", label: "Opción múltiple", icono: "FaSquareCheck" },
  { value: "texto_corto", label: "Texto corto", icono: "FaFont" },
  { value: "texto_largo", label: "Texto largo", icono: "FaAlignLeft" },
  { value: "numero", label: "Número", icono: "FaHashtag" },
  { value: "fecha", label: "Fecha", icono: "FaCalendarDays" },
];

export const etiquetaTipo = (tipo) => TIPOS_PREGUNTA.find((t) => t.value === tipo)?.label ?? tipo;

export const MODOS_ACCESO = [
  {
    value: "publico",
    label: "Público (por enlace)",
    ayuda: "Cualquiera con el enlace responde sin iniciar sesión. Exige una pregunta identificador (la cédula).",
  },
  {
    value: "portal",
    label: "Solo usuarios del portal",
    ayuda: "Responden desde «Mis formularios» con su sesión. La respuesta queda ligada al usuario.",
  },
];

export const ESTADOS = {
  borrador: { label: "Borrador", tono: "neutro" },
  publicado: { label: "Publicado", tono: "exito" },
  cerrado: { label: "Cerrado", tono: "peligro" },
};

/** Lo que se le dice a quien responde cuando el formulario no está disponible. */
export const MOTIVO_NO_DISPONIBLE = {
  no_publicado: "Este formulario todavía no está publicado.",
  no_iniciado: "Este formulario todavía no está abierto para respuestas.",
  finalizado: "El plazo para responder este formulario ya terminó.",
  cerrado: "Este formulario ya no recibe respuestas.",
};

/**
 * Id corto y estable para secciones, preguntas y opciones. Lo genera el front
 * una sola vez: las respuestas y las condiciones lo referencian, así que no se
 * renumera nunca. Formato aceptado por el back: [A-Za-z0-9_-]{1,40}.
 */
export const nuevoId = (prefijo) =>
  `${prefijo}_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}`;

export const nuevaOpcion = (texto = "") => ({ id: nuevoId("o"), texto, exclusiva: false });

export const nuevaPregunta = (tipo = "opcion_unica") => ({
  id: nuevoId("p"),
  tipo,
  titulo: "",
  descripcion: null,
  obligatoria: true,
  identificador: false,
  validarColaborador: false,
  autocompletar: null,
  sugerirHoy: false,
  opciones: tipo === "opcion_unica" || tipo === "opcion_multiple" ? [nuevaOpcion("Opción 1")] : [],
  condicion: null,
});

export const nuevaSeccion = (titulo = "") => ({
  id: nuevoId("s"),
  titulo,
  descripcion: null,
  condicion: null,
  preguntas: [],
});

/**
 * Datos del colaborador con los que se puede autocompletar una pregunta (mismos
 * que CAMPOS_COLABORADOR del back). `tipos`: tipos de pregunta que lo admiten.
 */
export const CAMPOS_COLABORADOR = [
  { value: "nombre_completo", label: "Nombre completo", tipos: ["texto_corto", "texto_largo"] },
  { value: "fecha_nacimiento", label: "Fecha de nacimiento", tipos: ["fecha"] },
  { value: "empresa", label: "Empresa", tipos: ["texto_corto", "texto_largo", "opcion_unica"] },
  { value: "area", label: "Área / departamento", tipos: ["texto_corto", "texto_largo", "opcion_unica"] },
  { value: "cargo", label: "Cargo", tipos: ["texto_corto", "texto_largo", "opcion_unica"] },
];

export const campoColaborador = (valor) => CAMPOS_COLABORADOR.find((c) => c.value === valor) ?? null;
