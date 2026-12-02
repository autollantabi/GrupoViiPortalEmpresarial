/**
 * Fechas de los formularios. La ventana de respuesta es a la HORA (timestamptz
 * en el back), así que en pantalla se edita con <input type="datetime-local">,
 * que trabaja en hora local y sin zona: 'AAAA-MM-DDTHH:MM'.
 */

const dos = (n) => String(n).padStart(2, "0");

/** ISO del back -> valor de <input type="datetime-local"> en hora local. */
export const isoAInputLocal = (iso) => {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  return `${d.getFullYear()}-${dos(d.getMonth() + 1)}-${dos(d.getDate())}T${dos(d.getHours())}:${dos(
    d.getMinutes()
  )}`;
};

/** Valor de <input type="datetime-local"> -> ISO-8601 con zona (lo que exige el back). */
export const inputLocalAIso = (valor) => {
  if (!valor) return null;
  const d = new Date(valor);
  return Number.isNaN(d.getTime()) ? null : d.toISOString();
};

/** "27/11/2026 14:30". */
export const formatoFechaHora = (iso) => {
  if (!iso) return "—";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "—";
  return `${dos(d.getDate())}/${dos(d.getMonth() + 1)}/${d.getFullYear()} ${dos(d.getHours())}:${dos(
    d.getMinutes()
  )}`;
};

/** 'AAAA-MM-DD' -> '27/11/2026' (respuestas de tipo fecha). */
export const formatoFecha = (valor) => {
  if (typeof valor !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(valor)) return valor ?? "";
  const [a, m, d] = valor.split("-");
  return `${d}/${m}/${a}`;
};

/** Ventana por omisión de un formulario nuevo: desde ahora, 30 días. */
export const ventanaPorOmision = () => {
  const inicio = new Date();
  inicio.setSeconds(0, 0);
  const fin = new Date(inicio);
  fin.setDate(fin.getDate() + 30);
  fin.setHours(23, 59, 0, 0);
  return { fechaInicio: inicio.toISOString(), fechaFin: fin.toISOString() };
};
