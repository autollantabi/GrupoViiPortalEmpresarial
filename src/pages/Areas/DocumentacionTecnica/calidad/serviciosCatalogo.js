import { axiosInstanceNew } from "config/axiosConfig";

/**
 * Calidad de Servicios (servicios y gastos con su nombre sugerido). Los datos los sirve el backend
 * del portal (API 2) en /documentacion-tecnica/calidad-servicios/*, con la sesión del portal y el
 * recurso documentaciontecnica.calidad.servicios (o su padre documentaciontecnica.calidad).
 */
const BASE = "/documentacion-tecnica/calidad-servicios";

/** Arma los parámetros de la URL: los filtros múltiples se repiten (?empresa=A&empresa=B). */
function parametros(filtros, extra = {}) {
  const p = new URLSearchParams();
  Object.entries(filtros).forEach(([nombre, valores]) => valores.forEach((v) => p.append(nombre, v)));
  Object.entries(extra).forEach(([k, v]) => {
    if (v !== "" && v !== null && v !== undefined) p.append(k, v);
  });
  return p;
}

/** Conteos por nombre sugerido y opciones de los filtros (errores propagados). */
export async function DocTec_ObtenerServiciosResumen(filtros) {
  const res = await axiosInstanceNew.get(`${BASE}/resumen`, { params: parametros(filtros) });
  return res.data.data;
}

/** Artículos de 100 en 100: { total, siguiente, filas[] }. */
export async function DocTec_ObtenerServiciosArticulos(filtros, { q, mostrar, pagina, rango, similar }) {
  const res = await axiosInstanceNew.get(`${BASE}/articulos`, { params: parametros(filtros, { q, mostrar, pagina, rango, similar }) });
  return res.data.data;
}

/** Vuelve a leer SAP ahora, sin esperar al caché del servidor: { ok, articulos, fecha_hora }. */
export async function DocTec_ActualizarServicios() {
  const res = await axiosInstanceNew.post(`${BASE}/actualizar`, {}, { timeout: 180000 });
  return res.data.data;
}

/** Descarga el CSV con los filtros actuales (con Axios, para que viaje la cabecera de sesión). */
export async function DocTec_DescargarServiciosCsv(filtros, { q, mostrar, rango, similar }) {
  const res = await axiosInstanceNew.get(`${BASE}/exportar`, { params: parametros(filtros, { q, mostrar, rango, similar }), responseType: "blob" });
  const url = URL.createObjectURL(res.data);
  const a = document.createElement("a");
  a.href = url;
  a.download = `maestro_servicios_${new Date().toISOString().slice(0, 10)}.csv`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}
