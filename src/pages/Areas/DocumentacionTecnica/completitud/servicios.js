import { axiosInstanceNew } from "config/axiosConfig";

/**
 * Completitud del maestro de productos. Los datos los sirve el backend del portal
 * (API 2, v1-portal-empresarial-back-new) en /documentacion-tecnica/completitud/*,
 * con la sesión del portal (cabecera id-session) y el recurso documentaciontecnica.completitud.
 */
const BASE = "/documentacion-tecnica/completitud";

/** Arma los parámetros de la URL: los filtros múltiples se repiten (?empresa=A&empresa=B). */
function parametros(filtros, extra = {}) {
  const p = new URLSearchParams();
  Object.entries(filtros).forEach(([nombre, valores]) => valores.forEach((v) => p.append(nombre, v)));
  Object.entries(extra).forEach(([k, v]) => {
    (Array.isArray(v) ? v : [v]).forEach((x) => {
      if (x !== "" && x !== null && x !== undefined) p.append(k, x);
    });
  });
  return p;
}

/** Resumen con indicadores, ranking, campos, matriz y opciones de los filtros (errores propagados). */
export async function DocTec_ObtenerCompletitudResumen(filtros) {
  const res = await axiosInstanceNew.get(`${BASE}/resumen`, { params: parametros(filtros) });
  return res.data.data;
}

/** Vuelve a leer core.dim_item ahora, sin esperar al caché del servidor: { ok, productos, fecha_hora }. */
export async function DocTec_ActualizarCompletitud() {
  const res = await axiosInstanceNew.post(`${BASE}/actualizar`, {}, { timeout: 180000 });
  return res.data.data;
}

/** Productos a corregir o a revisar, de 100 en 100: { total, siguiente, filas[] }. */
export async function DocTec_ObtenerCompletitudProductos(filtros, { vista, q, n, campo, estado, pagina }) {
  const res = await axiosInstanceNew.get(`${BASE}/productos`, { params: parametros(filtros, { vista, q, n, campo, estado, pagina }) });
  return res.data.data;
}

export async function DocTec_ObtenerCompletitudDuplicados(filtros) {
  const res = await axiosInstanceNew.get(`${BASE}/duplicados`, { params: parametros(filtros) });
  return res.data.data;
}

/**
 * Descarga el CSV de productos a corregir. Se pide con Axios (no con un enlace directo) para que
 * viaje la cabecera de sesión del portal.
 */
export async function DocTec_DescargarCompletitudCsv(filtros, vista = {}) {
  const res = await axiosInstanceNew.get(`${BASE}/exportar`, {
    params: parametros(filtros, vista),
    responseType: "blob",
  });
  const url = URL.createObjectURL(res.data);
  const sello = new Date().toISOString().slice(0, 16).replace(/[-:T]/g, "").replace(/^(\d{8})(\d{4})$/, "$1_$2");
  const a = document.createElement("a");
  a.href = url;
  a.download = `completitud_${sello}.csv`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

/** Evolución semanal guardada en el DWH (no depende de los filtros). */
export async function DocTec_ObtenerCompletitudEvolucion(ant, act) {
  const res = await axiosInstanceNew.get(`${BASE}/evolucion`, { params: parametros({}, { ant, act }) });
  return res.data.data;
}
