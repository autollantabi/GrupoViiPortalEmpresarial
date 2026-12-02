import { axiosInstanceNew } from "config/axiosConfig";

/**
 * Formularios dinámicos (RRHH -> Formularios). Habla con dos prefijos:
 *  - /api/v1/rrhh/formularios: administración (con sesión) y modo portal.
 *  - /api/v1/formularios-publicos: modo público, SIN sesión (por enlace).
 *
 * La estructura del formulario viaja tal cual la guarda el back (jsonb):
 * secciones -> preguntas -> opciones, con ids estables que generó el front.
 * Ver utils/logicaFormulario.js en pages/Areas/RRHH/Formularios.
 *
 * @typedef {"texto_corto"|"texto_largo"|"numero"|"fecha"|"opcion_unica"|"opcion_multiple"} TipoPregunta
 *
 * @typedef {Object} Condicion
 * @property {string} preguntaId
 * @property {string[]} opciones   Visible si la pregunta tiene ALGUNA de estas opciones.
 *
 * @typedef {Object} Opcion
 * @property {string} id
 * @property {string} texto
 * @property {boolean} [exclusiva]  "Ninguna de las anteriores": desmarca las demás.
 *
 * @typedef {Object} Pregunta
 * @property {string} id
 * @property {TipoPregunta} tipo
 * @property {string} titulo
 * @property {string|null} [descripcion]
 * @property {boolean} obligatoria
 * @property {boolean} [identificador]
 * @property {Opcion[]} [opciones]
 * @property {Condicion|null} [condicion]
 *
 * @typedef {Object} Seccion
 * @property {string} id
 * @property {string} titulo
 * @property {string|null} [descripcion]
 * @property {Condicion|null} [condicion]
 * @property {Pregunta[]} preguntas
 *
 * @typedef {{ secciones: Seccion[] }} Estructura
 *
 * @typedef {Object} Formulario
 * @property {number} id
 * @property {string} titulo
 * @property {string|null} descripcion
 * @property {string|null} mensajeFinal
 * @property {"publico"|"portal"} modoAcceso
 * @property {"borrador"|"publicado"|"cerrado"} estado
 * @property {string} fechaInicio  ISO-8601
 * @property {string} fechaFin     ISO-8601
 * @property {string} tokenPublico
 * @property {Estructura} [estructura]
 * @property {number} totalRespuestas
 * @property {number} [totalPreguntas]
 *
 * @typedef {Object} FormularioParaResponder
 * @property {number} id
 * @property {string} titulo
 * @property {string|null} descripcion
 * @property {string|null} mensajeFinal
 * @property {"publico"|"portal"} modoAcceso
 * @property {string} fechaInicio
 * @property {string} fechaFin
 * @property {boolean} disponible
 * @property {"no_publicado"|"no_iniciado"|"finalizado"|"cerrado"|null} motivo
 * @property {Estructura|null} estructura  null si no está disponible o ya respondió.
 * @property {boolean} yaRespondido
 *
 * @typedef {Object} RespuestaFormulario
 * @property {number} id
 * @property {number|null} usuarioId
 * @property {string|null} usuarioNombre
 * @property {string|null} identificador
 * @property {Object<string, string|number|string[]>} respuestas
 * @property {string} enviadoEn
 */

const BASE = "/rrhh/formularios";
const BASE_PUBLICA = "/formularios-publicos";

const desenvolver = (respuesta) => respuesta?.data?.data ?? null;

const mensajeDeError = (error, porOmision) => {
  if (error?.code === "ERR_CANCELED" || error?.name === "CanceledError") return null;
  return error?.response?.data?.message || error?.message || porOmision;
};

/** Conserva el código HTTP en el Error: la pantalla pública distingue 404 de 409. */
const propagar = (error, porOmision) => {
  const mensaje = mensajeDeError(error, porOmision);
  if (mensaje === null) throw error;
  const propio = new Error(mensaje);
  propio.estado = error?.response?.status ?? null;
  throw propio;
};

const numero = (valor) => (valor === null || valor === undefined ? null : Number(valor));

const mapearFormulario = (fila) => ({
  ...fila,
  id: numero(fila.id),
  totalRespuestas: numero(fila.totalRespuestas) ?? 0,
  totalPreguntas: numero(fila.totalPreguntas) ?? undefined,
});

// ── Administración ───────────────────────────────────────────────────────────

/** @returns {Promise<Formulario[]>} */
export const ListarFormularios = async ({ signal } = {}) => {
  try {
    const r = await axiosInstanceNew.get(BASE, { signal });
    return (desenvolver(r) ?? []).map(mapearFormulario);
  } catch (error) {
    return propagar(error, "No se pudo obtener los formularios");
  }
};

/** @returns {Promise<Formulario>} */
export const ObtenerFormulario = async (id, { signal } = {}) => {
  try {
    const r = await axiosInstanceNew.get(`${BASE}/${id}`, { signal });
    return mapearFormulario(desenvolver(r));
  } catch (error) {
    return propagar(error, "No se pudo obtener el formulario");
  }
};

/** @returns {Promise<Formulario>} */
export const CrearFormulario = async (datos) => {
  try {
    const r = await axiosInstanceNew.post(BASE, datos);
    return mapearFormulario(desenvolver(r));
  } catch (error) {
    return propagar(error, "No se pudo crear el formulario");
  }
};

/** @returns {Promise<Formulario>} */
export const ActualizarFormulario = async (id, datos) => {
  try {
    const r = await axiosInstanceNew.put(`${BASE}/${id}`, datos);
    return mapearFormulario(desenvolver(r));
  } catch (error) {
    return propagar(error, "No se pudo guardar el formulario");
  }
};

/**
 * @param {"borrador"|"publicado"|"cerrado"} estado
 * @returns {Promise<Formulario>}
 */
export const CambiarEstadoFormulario = async (id, estado) => {
  try {
    const r = await axiosInstanceNew.put(`${BASE}/${id}/estado`, { estado });
    return mapearFormulario(desenvolver(r));
  } catch (error) {
    return propagar(error, "No se pudo cambiar el estado del formulario");
  }
};

/** @returns {Promise<Formulario>} */
export const DuplicarFormulario = async (id) => {
  try {
    const r = await axiosInstanceNew.post(`${BASE}/${id}/duplicar`);
    return mapearFormulario(desenvolver(r));
  } catch (error) {
    return propagar(error, "No se pudo duplicar el formulario");
  }
};

export const EliminarFormulario = async (id) => {
  try {
    await axiosInstanceNew.delete(`${BASE}/${id}`);
  } catch (error) {
    return propagar(error, "No se pudo eliminar el formulario");
  }
};

/** @returns {Promise<RespuestaFormulario[]>} */
export const ListarRespuestasFormulario = async (id, { signal } = {}) => {
  try {
    const r = await axiosInstanceNew.get(`${BASE}/${id}/respuestas`, { signal });
    return (desenvolver(r) ?? []).map((fila) => ({
      ...fila,
      id: numero(fila.id),
      usuarioId: numero(fila.usuarioId),
    }));
  } catch (error) {
    return propagar(error, "No se pudo obtener las respuestas");
  }
};

// ── Modo portal (usuario con sesión) ─────────────────────────────────────────

/** Formularios de modo portal abiertos ahora para el usuario de la sesión. */
export const ListarFormulariosDisponibles = async ({ signal } = {}) => {
  try {
    const r = await axiosInstanceNew.get(`${BASE}/disponibles`, { signal });
    return (desenvolver(r) ?? []).map((fila) => ({ ...fila, id: numero(fila.id) }));
  } catch (error) {
    return propagar(error, "No se pudo obtener sus formularios");
  }
};

/** @returns {Promise<FormularioParaResponder>} */
export const ObtenerFormularioPortal = async (id, { signal } = {}) => {
  try {
    const r = await axiosInstanceNew.get(`${BASE}/portal/${id}`, { signal });
    return desenvolver(r);
  } catch (error) {
    return propagar(error, "No se pudo obtener el formulario");
  }
};

export const ResponderFormularioPortal = async (id, respuestas) => {
  try {
    await axiosInstanceNew.post(`${BASE}/portal/${id}/respuestas`, { respuestas });
  } catch (error) {
    return propagar(error, "No se pudo enviar su respuesta");
  }
};

// ── Modo público (sin sesión) ────────────────────────────────────────────────

/** @returns {Promise<FormularioParaResponder>} */
export const ObtenerFormularioPublico = async (token, { signal } = {}) => {
  try {
    const r = await axiosInstanceNew.get(`${BASE_PUBLICA}/${token}`, { signal });
    return desenvolver(r);
  } catch (error) {
    return propagar(error, "No se pudo obtener el formulario");
  }
};

export const ResponderFormularioPublico = async (token, respuestas) => {
  try {
    await axiosInstanceNew.post(`${BASE_PUBLICA}/${token}/respuestas`, { respuestas });
  } catch (error) {
    return propagar(error, "No se pudo enviar su respuesta");
  }
};

/**
 * Valida la cédula contra los colaboradores activos mientras se responde.
 * Devuelve { [preguntaId]: valor } para rellenar las preguntas autocompletadas.
 * Lanza Error con el mensaje del back si la cédula no es de un colaborador activo.
 */
export const BuscarColaboradorPortal = async (id, cedula) => {
  try {
    const r = await axiosInstanceNew.get(`${BASE}/portal/${id}/colaborador`, { params: { cedula } });
    return desenvolver(r)?.valores ?? {};
  } catch (error) {
    return propagar(error, "No se pudo validar la cédula");
  }
};

export const BuscarColaboradorPublico = async (token, cedula) => {
  try {
    const r = await axiosInstanceNew.get(`${BASE_PUBLICA}/${token}/colaborador`, { params: { cedula } });
    return desenvolver(r)?.valores ?? {};
  } catch (error) {
    return propagar(error, "No se pudo validar la cédula");
  }
};

// ── Seguimiento de pendientes ────────────────────────────────────────────────

/** Empresas activas para el alcance del formulario: [{ id, nombre }]. */
export const ListarEmpresasFormularios = async ({ signal } = {}) => {
  try {
    const r = await axiosInstanceNew.get(`${BASE}/empresas`, { signal });
    return (desenvolver(r) ?? []).map((e) => ({ ...e, id: Number(e.id) }));
  } catch (error) {
    return propagar(error, "No se pudo obtener las empresas");
  }
};

/**
 * Quién falta por responder: { disponible, motivo, empresasObjetivo, total,
 * respondidos, pendientes: [{ personaId, cedula, nombreCompleto, empresa, area,
 * correo }], ultimosEnvios: [...] }.
 */
export const ObtenerSeguimientoFormulario = async (id, { signal } = {}) => {
  try {
    const r = await axiosInstanceNew.get(`${BASE}/${id}/seguimiento`, { signal });
    return desenvolver(r);
  } catch (error) {
    return propagar(error, "No se pudo obtener el seguimiento");
  }
};

/** Envía ahora el resumen de pendientes a RRHH. Devuelve { enviados, sinCorreo, fallidos, mensaje }. */
export const EnviarResumenPendientes = async (id) => {
  try {
    const r = await axiosInstanceNew.post(`${BASE}/${id}/seguimiento/resumen`);
    return desenvolver(r);
  } catch (error) {
    return propagar(error, "No se pudo enviar el resumen");
  }
};

/** Un recordatorio a cada colaborador pendiente. Devuelve { enviados, sinCorreo, fallidos, mensaje }. */
export const NotificarPendientes = async (id) => {
  try {
    const r = await axiosInstanceNew.post(`${BASE}/${id}/seguimiento/recordatorios`);
    return desenvolver(r);
  } catch (error) {
    return propagar(error, "No se pudo notificar a los pendientes");
  }
};
