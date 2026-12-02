import * as XLSX from "xlsx";
import { formatoFecha, formatoFechaHora } from "./fechas";

/**
 * Respuestas de un formulario a Excel, en el navegador (la librería xlsx ya
 * está en el proyecto). Una fila por respuesta y una columna por pregunta,
 * como el "Abrir en Excel" de Microsoft Forms.
 *
 * Las columnas llevan el número de sección delante ("S3 · Tabaco") porque en
 * formularios como el ASSIST varias secciones repiten las mismas filas (una por
 * sustancia) y sin eso habría columnas con el mismo nombre. La hoja
 * "Secciones" explica qué pregunta cada número.
 */

/** Texto legible de una respuesta: las opciones se traducen de id a texto. */
export const textoRespuesta = (pregunta, valor) => {
  if (valor === undefined || valor === null || valor === "") return "";
  const opciones = pregunta.opciones ?? [];
  const texto = (id) => opciones.find((o) => o.id === id)?.texto ?? id;

  switch (pregunta.tipo) {
    case "opcion_unica":
      return texto(valor);
    case "opcion_multiple":
      return (Array.isArray(valor) ? valor : [valor]).map(texto).join("; ");
    case "fecha":
      return formatoFecha(valor);
    default:
      return valor;
  }
};

/** Columnas en orden: [{ clave, encabezado, pregunta }]. */
export const columnasDeEstructura = (estructura) =>
  (estructura?.secciones ?? []).flatMap((seccion, si) =>
    seccion.preguntas.map((pregunta) => ({
      clave: pregunta.id,
      encabezado: `S${si + 1} · ${pregunta.titulo}`,
      pregunta,
    }))
  );

const nombreArchivo = (titulo) =>
  `${(titulo || "formulario")
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^A-Za-z0-9]+/g, "_")
    .replace(/^_|_$/g, "")
    .slice(0, 60)}_respuestas.xlsx`;

export const exportarRespuestasExcel = (formulario, respuestas) => {
  const columnas = columnasDeEstructura(formulario.estructura);
  const conUsuario = formulario.modoAcceso === "portal";

  const encabezados = [
    "N°",
    "Enviado",
    ...(conUsuario ? ["Usuario"] : []),
    ...columnas.map((c) => c.encabezado),
  ];

  const filas = respuestas.map((r, i) => [
    respuestas.length - i,
    formatoFechaHora(r.enviadoEn),
    ...(conUsuario ? [r.usuarioNombre ?? ""] : []),
    ...columnas.map((c) => textoRespuesta(c.pregunta, r.respuestas?.[c.clave])),
  ]);

  const hoja = XLSX.utils.aoa_to_sheet([encabezados, ...filas]);
  hoja["!cols"] = encabezados.map((e, i) => ({ wch: i < 2 ? 18 : Math.min(40, Math.max(12, e.length)) }));
  hoja["!freeze"] = { xSplit: 0, ySplit: 1 };

  const secciones = XLSX.utils.aoa_to_sheet([
    ["Sección", "Título", "Descripción"],
    ...(formulario.estructura?.secciones ?? []).map((s, i) => [`S${i + 1}`, s.titulo ?? "", s.descripcion ?? ""]),
  ]);
  secciones["!cols"] = [{ wch: 10 }, { wch: 40 }, { wch: 100 }];

  const libro = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(libro, hoja, "Respuestas");
  XLSX.utils.book_append_sheet(libro, secciones, "Secciones");
  XLSX.writeFile(libro, nombreArchivo(formulario.titulo));
};
