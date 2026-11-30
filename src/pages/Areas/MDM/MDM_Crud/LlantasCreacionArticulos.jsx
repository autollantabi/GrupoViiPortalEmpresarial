import React, { useState, useEffect, useCallback, useRef } from "react";
import styled from "styled-components";
import { toast } from "react-toastify";
import { useTheme } from "context/ThemeContext";
import { ButtonUI } from "components/UI/Components/ButtonUI";
import { LoaderUI } from "components/UI/Components/LoaderUI";
import { ModalUI } from "components/UI/Components/ModalUI";
import { TextUI } from "components/UI/Components/TextUI";
import { SelectUI } from "components/UI/Components/SelectUI";
import { InputUI } from "components/UI/Components/InputUI";
import { CheckboxUI } from "components/UI/Components/CheckboxUI";
import { IconUI } from "components/UI/Components/IconsUI";
import {
    getEmpresasDWH,
    getMarcaProveedorProcedencia,
    getNeumaticosDWH,
    getColorLetraLlanta,
    parseLlantas,
    getItemsLlantas,
    guardarItemsLlantas,
    enviarARevisionLlantas,
} from "services/mdmService";

/* ------------------------------------------------------------------ */
/* Nueva interfaz de creación de artículos de Llantas (rol Compras).   */
/* Reemplaza, solo para ese rol, la pantalla compartida de Llantas.jsx. */
/* El detalle de aprobación/rechazo de artículos no forma parte de     */
/* esta pantalla: tendrá su propia interfaz aparte. Todavía no se      */
/* guarda nada (Importar Excel, Descargar plantilla y Guardar siguen   */
/* sin acción): eso viene en una siguiente iteración.                  */
/* ------------------------------------------------------------------ */

const LINEA_LLANTAS = "LLANTAS";

// Igual que en Llantas.jsx: código de 2 dígitos por letra inicial del diseño.
const CODIGO_LETRA_DISENO = {
    A: "01", B: "02", C: "03", D: "04", E: "05", F: "06", G: "07", H: "08",
    I: "09", J: "10", K: "11", L: "12", M: "13", N: "14", "Ñ": "15", O: "16",
    P: "17", Q: "18", R: "19", S: "20", T: "21", U: "22", V: "23", W: "24",
    X: "25", Y: "26", Z: "27", CH: "28",
};

/* Segmento DISEÑO del código de barras (misma regla que Llantas.jsx):
   1) solo se considera la PRIMERA PALABRA del diseño; el resto se descarta
   2) se limpia de caracteres especiales (deja solo A-Z/0-9/Ñ)
   3) si empieza con letra (o "CH"), esa letra se reemplaza por su código de
      CODIGO_LETRA_DISENO y se toman las 3 posiciones siguientes de esa misma
      palabra (se rellena con "0" si no alcanza); el resto se desecha
   4) si NO empieza con letra (ej. "207A"), el segmento es "00" + esa palabra */
function construirSegmentoDiseño(diseñoCrudo) {
    const crudo = String(diseñoCrudo || "").trim().toUpperCase();
    if (!crudo) return "0000";
    const primeraPalabra = crudo.split(/\s+/)[0] || "";
    const limpio = primeraPalabra.replace(/[^A-Z0-9Ñ]/g, "");
    if (!limpio) return "0000";
    const primero = limpio[0];
    if (!/[A-ZÑ]/.test(primero)) {
        return `00${limpio}`;
    }
    const esCH = primero === "C" && limpio[1] === "H";
    const letra = esCH ? "CH" : primero;
    const codigo = CODIGO_LETRA_DISENO[letra] || "00";
    const resto = limpio.slice(letra.length, letra.length + 3).padEnd(3, "0");
    return `${codigo}${resto}`;
}

// Campos que, al cambiar, hacen recalcular el código de barras. "descripcion" se
// maneja aparte (debounce + llamada al parser) porque de ahí salen rin/ancho/serie/PR.
const CAMPOS_DISPARAN_CODIGO_BARRAS = new Set(["marca", "tipo", "diseño", "letraDiseño", "colorLetra"]);

// Campos obligatorios para guardar (igual que portal_empresarial.items_llantas: il_empresa,
// il_marca_tipo -- que sale de Marca + Tipo juntos -- e il_descripcion son NOT NULL).
function obtenerCamposInvalidos(item) {
    const invalidos = new Set();
    if (!item.empresa) invalidos.add("empresa");
    if (!item.marca) invalidos.add("marca");
    if (!item.tipo) invalidos.add("tipo");
    if (!String(item.descripcion || "").trim()) invalidos.add("descripcion");
    return invalidos;
}

// Payload que esperan guardarItemsLlantas/enviarARevisionLlantas para un ítem: el
// backend siempre recibe "ID" (real si ya fue guardado, o un Date.now() local si es
// nuevo) y decide él mismo si crea o actualiza.
function construirPayloadItem(item) {
    return {
        ID: item.id,
        EMPRESA: item.empresa?.value,
        MARCA: item.marca?.value,
        TIPO: item.tipo?.value,
        DESCRIPCION: item.descripcion,
        DISENIO: item.diseño,
        LETRA_DISENIO: item.letraDiseño,
        COLOR_LETRA: item.colorLetra?.value,
        CODIGO_BARRAS: item.codigoBarras,
        DESCRIPCION_PROVEEDOR: item.descripcionProveedor,
        CODIGO_PROVEEDOR: item.codigoProveedor,
        // .label (no .value): el value del proveedor puede ser su código SAP cuando
        // existe; lo que el backend busca en el catálogo es el nombre.
        PROVEEDOR: item.proveedor?.label,
        PROCEDENCIA: item.procedencia?.label,
        PARTIDA_ARANCELARIA: item.partidaArancelaria?.value,
        NOMBRE_SISTEMA: item.nombreSistema,
        ES_NUEVO: !!item.esNuevo,
        VISIBLE_EASY_SALES: !!item.visibleEasySales,
        COMENTARIOS: item.comentarios,
    };
}

function mismosCampos(a, b) {
    if (!a || !b || a.size !== b.size) return false;
    for (const campo of a) if (!b.has(campo)) return false;
    return true;
}

// Nombre del Sistema = ["NEW "]? + [MARCA ]? + resto, donde "resto" es lo que se haya
// escrito (por defecto, la Descripción). Quita cualquier "NEW "/marca YA presente antes
// de volver a aplicarlos, para no duplicarlos cuando se recalcula (cambia Marca o Es
// nuevo, o se reescribe la Descripción); todo lo demás que el usuario haya escrito se
// mantiene tal cual.
function quitarPrefijoNombreSistema(valor, marcaValue) {
    let base = String(valor || "").trim();
    base = base.replace(/^NEW\s+/i, "");
    const marca = String(marcaValue || "").trim();
    if (marca) {
        const marcaEscapada = marca.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
        base = base.replace(new RegExp(`^${marcaEscapada}\\s+`, "i"), "");
    }
    return base;
}

function aplicarPrefijoNombreSistema(base, marcaValue, esNuevoValue) {
    const marca = String(marcaValue || "").trim();
    const resultado = marca ? `${marca} ${base}`.trim() : base;
    return esNuevoValue ? `NEW ${resultado}`.trim() : resultado;
}

// Todas las columnas, en el orden pedido. Al desplazar horizontalmente, todas se
// corren hacia la izquierda; "Selección" y "Descripción" quedan fijas (para poder
// seleccionar y para saber de qué producto se está llenando la información
// mientras se revisa el resto a la derecha).
const COLUMNAS = [
    { key: "seleccion", label: "", width: 44, fija: true },
    { key: "empresa", label: "Empresa", width: 160 },
    { key: "marca", label: "Marca", width: 170 },
    { key: "tipo", label: "Tipo Neumático", width: 170 },
    { key: "descripcion", label: "Descripción", width: 360, fija: true },
    { key: "diseño", label: "Diseño", width: 180 },
    { key: "letraDiseño", label: "Letra Diseño", width: 130 },
    { key: "colorLetra", label: "Color Letra", width: 130 },
    { key: "codigoBarras", label: "Código de Barras", width: 320 },
    { key: "descripcionProveedor", label: "Descripción Proveedor", width: 320 },
    { key: "codigoProveedor", label: "Código Proveedor", width: 160 },
    { key: "proveedor", label: "Proveedor", width: 220 },
    { key: "procedencia", label: "Procedencia", width: 160 },
    { key: "partidaArancelaria", label: "Partida Arancelaria", width: 190 },
    { key: "nombreSistema", label: "Nombre Del Sistema", width: 360 },
    { key: "esNuevo", label: "Es nuevo", width: 120 },
    { key: "visibleEasySales", label: "Visible EasySales", width: 150 },
    { key: "comentarios", label: "Comentarios", width: 200 },
    { key: "motivoRechazo", label: "Motivo de Rechazo", width: 190 },
    { key: "eliminar", label: "", width: 60 },
];

// Offset acumulado de cada columna fija, para que cada una sepa dónde "pegarse".
const OFFSETS_FIJAS = COLUMNAS.reduce((acc, col) => {
    if (!col.fija) return acc;
    const ultimoOffset = acc.__acumulado || 0;
    acc[col.key] = ultimoOffset;
    acc.__acumulado = ultimoOffset + col.width;
    return acc;
}, {});

const PageWrap = styled.div`
    display: flex;
    flex-direction: column;
    height: 100%;
    width: 100%;
    gap: 16px;
    padding: 20px;
    box-sizing: border-box;
`;

const Toolbar = styled.div`
    display: flex;
    align-items: center;
    justify-content: flex-end;
    gap: 10px;
    flex-wrap: wrap;
`;

const TableShell = styled.div`
    flex: 1 1 auto;
    min-height: 0;
    display: flex;
    flex-direction: column;
    background-color: ${({ theme }) => theme?.colors?.background || "#fff"};
    border: 1px solid ${({ theme }) => theme?.colors?.border || "#e5e7eb"};
    border-radius: 10px;
    overflow: hidden;
`;

const ScrollArea = styled.div`
    flex: 1 1 auto;
    min-height: 0;
    overflow: auto;
`;

const Table = styled.table`
    border-collapse: separate;
    border-spacing: 0;
    width: max-content;
    min-width: 100%;
`;

const Th = styled.th`
    position: sticky;
    top: 0;
    z-index: ${({ $fija }) => ($fija ? 4 : 2)};
    ${({ $fija, $offset }) => ($fija ? `left: ${$offset}px;` : "")}
    width: ${({ $width }) => $width}px;
    min-width: ${({ $width }) => $width}px;
    max-width: ${({ $width }) => $width}px;
    padding: 12px 14px;
    text-align: ${({ $align }) => $align || "left"};
    font-size: 11px;
    font-weight: 700;
    letter-spacing: 0.4px;
    text-transform: uppercase;
    white-space: nowrap;
    color: ${({ theme }) => theme?.colors?.textSecondary || "#6b7280"};
    background-color: ${({ theme }) => theme?.colors?.backgroundCard || theme?.colors?.background || "#f9fafb"};
    border-bottom: 2px solid ${({ theme }) => theme?.colors?.border || "#e5e7eb"};
    ${({ $ultimaFija, theme }) =>
        $ultimaFija ? `box-shadow: 4px 0 6px -4px ${theme?.colors?.border || "#00000022"};` : ""}
`;

// Naranja pastel para identificar, de un vistazo, las filas de artículos rechazados
// (en cualquier fase). No tan llamativo como el rojo de validación, que marca campos
// puntuales en vez de la fila completa.
const COLOR_FILA_RECHAZADA = "#fde9d9";

const Td = styled.td`
    ${({ $fija, $offset }) => ($fija ? `position: sticky; left: ${$offset}px; z-index: 1;` : "")}
    width: ${({ $width }) => $width}px;
    min-width: ${({ $width }) => $width}px;
    max-width: ${({ $width }) => $width}px;
    padding: 6px 10px;
    text-align: ${({ $align }) => $align || "left"};
    vertical-align: middle;
    overflow: hidden;
    background-color: ${({ $rechazado, theme }) => ($rechazado ? COLOR_FILA_RECHAZADA : (theme?.colors?.background || "#fff"))};
    border-bottom: 1px solid ${({ theme }) => theme?.colors?.borderLight || "#f1f1f1"};
    ${({ $ultimaFija, theme }) =>
        $ultimaFija ? `box-shadow: 4px 0 6px -4px ${theme?.colors?.border || "#00000022"};` : ""}
`;

// Capa que cubre la pantalla (y bloquea la tabla) mientras se está guardando.
const CapaProceso = styled.div`
    position: fixed;
    inset: 0;
    z-index: 1000;
    display: flex;
    align-items: center;
    justify-content: center;
    background: rgba(0, 0, 0, 0.35);
    cursor: progress;
`;

const TarjetaProceso = styled.div`
    padding: 24px 36px;
    border-radius: 10px;
    background: ${({ theme }) => theme?.colors?.backgroundCard || "#fff"};
    box-shadow: 0 8px 30px rgba(0, 0, 0, 0.25);
`;

// Envuelve un select/input para resaltarlo en rojo cuando la fila no pasó la
// validación de campos requeridos (ver obtenerCamposInvalidos). No toca SelectUI ni
// InputUI (componentes compartidos con otras pantallas): el resaltado se hace por
// fuera, con un outline que no suma al tamaño de la caja. display:inline-block (en
// vez del block por defecto) es necesario para que el wrapper abrace el ancho real
// del select en vez de estirarse al 100% de la celda -- si no, el outline queda
// dibujado más grande que el control, no pegado a su borde. $bloque vuelve a block
// + width:100% para los inputs de texto (p. ej. Descripción), que sí necesitan
// ocupar todo el ancho de su columna -- si no, el input que tiene width:"100%"
// termina midiendo el 100% de un wrapper inline-block achicado a su contenido.
const CampoInvalido = styled.div`
    display: ${({ $bloque }) => ($bloque ? "block" : "inline-block")};
    ${({ $bloque }) => ($bloque ? "width: 100%;" : "")}
    vertical-align: middle;
    outline: ${({ $invalido, theme }) => ($invalido ? `1.5px solid ${theme?.colors?.error || "#dc3545"}` : "none")};
    outline-offset: 1px;
    border-radius: 6px;
`;

const MensajeError = styled.div`
    font-size: 10px;
    line-height: 1.3;
    margin-top: 3px;
    color: ${({ theme }) => theme?.colors?.error || "#dc3545"};
`;

const EstadoVacio = styled.div`
    flex: 1 1 auto;
    min-height: 0;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: 6px;
    color: ${({ theme }) => theme?.colors?.textSecondary || "#9ca3af"};
`;

const LlantasCreacionArticulos = () => {
    const { theme } = useTheme();

    const [items, setItems] = useState([]);
    const [selectedItemIds, setSelectedItemIds] = useState(new Set());
    const debounceTimeouts = useRef({});

    // Los selects de la tabla van dentro de celdas con `position: sticky` y un
    // contenedor con `overflow: auto` (para el scroll horizontal/vertical); sin
    // portal, su menú desplegable queda recortado/tapado por las filas de abajo.
    // Portalizarlo a <body> lo saca de ese contexto de apilamiento.
    const menuPortalTarget = typeof document !== "undefined" ? document.body : null;

    // Catálogos desde los nuevos orígenes de datos (PG).
    const [catalogoEmpresas, setCatalogoEmpresas] = useState([]);
    const [catalogoMarcaProveedorProcedencia, setCatalogoMarcaProveedorProcedencia] = useState([]);
    const [catalogoNeumaticos, setCatalogoNeumaticos] = useState([]);
    const [catalogoColorLetra, setCatalogoColorLetra] = useState([]);

    // Campos requeridos que faltan por fila, mostrado desde que se intenta Guardar
    // (y actualizado en vivo: en cuanto se corrige el campo, se quita el resaltado).
    const [camposInvalidos, setCamposInvalidos] = useState({});
    // Error devuelto por el backend al intentar guardar esa fila (p. ej. una
    // combinación Marca/Tipo o Proveedor/Procedencia que no se pudo resolver).
    const [erroresGuardado, setErroresGuardado] = useState({});
    // ButtonUI (isAsync) reemplaza el texto por su spinner mientras guarda, pero ese
    // spinner usa un color pensado para botones "contained": en "outlined" terminaba
    // invisible (blanco sobre blanco) y el botón se veía vacío. Por eso el estado de
    // guardado se maneja acá, mostrando el texto "Guardando..." y bloqueando el botón.
    const [guardando, setGuardando] = useState(false);
    const [enviandoRevision, setEnviandoRevision] = useState(false);
    // Detalle informativo del rechazo que se está mostrando (null = modal cerrado).
    const [modalMotivoRechazo, setModalMotivoRechazo] = useState(null);
    // Mientras está en true, se muestra el spinner de "Procesando" en vez del
    // mensaje de "Todavía no hay artículos": ese mensaje solo aplica una vez que ya
    // se sabe, con la respuesta del backend, que de verdad no hay nada guardado.
    const [cargandoItems, setCargandoItems] = useState(true);

    // Trae el listado desde el backend y lo fusiona con lo que ya hay en pantalla: las
    // filas recién traídas reemplazan a su misma fila anterior (si existía), y las
    // demás (p. ej. ítems nuevos sin guardar todavía) se conservan tal cual.
    const cargarItems = useCallback(() => {
        setCargandoItems(true);
        return getItemsLlantas()
            .then(data => setItems(prev => {
                const idsCargados = new Set(data.map(it => it.id));
                const sinDuplicados = prev.filter(it => !idsCargados.has(it.id));
                return [...data.map(it => ({ ...it, modificado: false })), ...sinDuplicados];
            }))
            .catch(err => console.error("Error fetching items llantas:", err))
            .finally(() => setCargandoItems(false));
    }, []);

    useEffect(() => {
        cargarItems();
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    // Limpia en vivo el resaltado de una fila en cuanto deja de faltarle algo, sin
    // esperar a un nuevo intento de Guardar.
    useEffect(() => {
        setCamposInvalidos(prev => {
            const ids = Object.keys(prev);
            if (ids.length === 0) return prev;
            let cambio = false;
            const siguiente = { ...prev };
            ids.forEach(idStr => {
                const id = Number(idStr);
                const item = items.find(it => it.id === id);
                if (!item) { delete siguiente[id]; cambio = true; return; }
                const invalidos = obtenerCamposInvalidos(item);
                if (invalidos.size === 0) { delete siguiente[id]; cambio = true; }
                else if (!mismosCampos(prev[id], invalidos)) { siguiente[id] = invalidos; cambio = true; }
            });
            return cambio ? siguiente : prev;
        });
    }, [items]);

    useEffect(() => {
        getEmpresasDWH()
            .then(data => setCatalogoEmpresas(data.map(e => ({ value: e.EMPRESA, label: e.EMPRESA }))))
            .catch(err => console.error("Error fetching empresas:", err));

        getMarcaProveedorProcedencia()
            .then(data => setCatalogoMarcaProveedorProcedencia(data.filter(d => d.DMPP_LINEA_NEGOCIO === LINEA_LLANTAS)))
            .catch(err => console.error("Error fetching marca/proveedor/procedencia:", err));

        getNeumaticosDWH()
            .then(data => setCatalogoNeumaticos(data))
            .catch(err => console.error("Error fetching neumaticos:", err));

        getColorLetraLlanta()
            .then(data => setCatalogoColorLetra(data.map(c => ({ value: c.CLT_CODIGO, label: c.CLT_CODIGO }))))
            .catch(err => console.error("Error fetching color letra llanta:", err));
    }, []);

    const agregarItem = () => {
        setItems(prev => [...prev, {
            id: Date.now(),
            modificado: true,
            empresa: null,
            marca: null,
            tipo: null,
            descripcion: "",
            diseño: "",
            letraDiseño: "",
            colorLetra: null,
            codigoBarras: "",
            descripcionProveedor: "",
            codigoProveedor: "",
            proveedor: null,
            procedencia: null,
            partidaArancelaria: null,
            nombreSistema: "",
            esNuevo: true,
            visibleEasySales: true,
            comentarios: "",
        }]);
    };

    const eliminarItem = (id) => {
        setItems(prev => prev.filter(it => it.id !== id));
        setSelectedItemIds(prev => {
            if (!prev.has(id)) return prev;
            const next = new Set(prev);
            next.delete(id);
            return next;
        });
        setCamposInvalidos(prev => {
            if (!(id in prev)) return prev;
            const { [id]: _omitido, ...resto } = prev;
            return resto;
        });
        setErroresGuardado(prev => {
            if (!(id in prev)) return prev;
            const { [id]: _omitido, ...resto } = prev;
            return resto;
        });
    };

    // Código de barras = codMarca (marca_tipo_valor.mtv_valor, según marca+tipo) + rin +
    // ancho + serie + PR (2 dígitos, "00" si no hay) + segmento de diseño + letra diseño +
    // color letra. rin/ancho/serie/PR vienen del parser (parsedData), no de campos propios.
    const calcularCodigoBarras = useCallback((item) => {
        if (!item) return "";

        const mapping = catalogoNeumaticos.find(n =>
            String(n.marca || "").toUpperCase() === String(item.marca?.value || "").toUpperCase() &&
            String(n.tipo || "").toUpperCase() === String(item.tipo?.value || "").toUpperCase()
        );
        const codMarca = mapping ? mapping.valor : "0000";

        const tieneDatos = Boolean(item.marca || item.diseño || item.letraDiseño || item.colorLetra || item.descripcion);
        if (!tieneDatos) return "";

        const parsed = item.parsedData || {};
        const limpiar = (valor, relleno) => {
            if (valor === undefined || valor === null) return relleno;
            const texto = String(valor).trim();
            if (texto === "" || texto === "UF") return relleno;
            return texto;
        };

        // El rin de camión/agrícola usa medios números (17.5, 22.5, 24.5...) y el punto
        // SÍ va en el código; solo se recorta una letra final si trae sufijo.
        let rin = limpiar(parsed.rin, "00").toUpperCase();
        if (/[A-Z]$/.test(rin)) rin = rin.slice(0, -1);

        const ancho = limpiar(parsed.ancho, "00");
        const alto = limpiar(parsed.serie, "00");
        const lonas = limpiar(parsed.lonas, "00").padStart(2, "0").slice(0, 2);

        const diseñoSegmento = construirSegmentoDiseño(item.diseño);
        const letraDiseño = String(item.letraDiseño || "00").trim().toUpperCase();
        const colorLetra = String(item.colorLetra?.value || "00").trim().toUpperCase();

        return `${codMarca}${rin}${ancho}${alto}${lonas}${diseñoSegmento}${letraDiseño}${colorLetra}`
            .toUpperCase()
            .replace(/\s+/g, "");
    }, [catalogoNeumaticos]);

    const actualizarCampoFila = useCallback((id, campo, valor) => {
        setItems(prev => prev.map(it => {
            if (it.id !== id) return it;
            const actualizado = { ...it, [campo]: valor, modificado: true };
            // Cascada: al cambiar un campo "padre", se limpian los que dependen de él.
            if (campo === "empresa") {
                actualizado.marca = null;
                actualizado.tipo = null;
                actualizado.partidaArancelaria = null;
                actualizado.proveedor = null;
                actualizado.procedencia = null;
            } else if (campo === "marca") {
                actualizado.tipo = null;
                actualizado.partidaArancelaria = null;
                actualizado.proveedor = null;
                actualizado.procedencia = null;
                // Se le quita el prefijo de la marca ANTERIOR (la que realmente está
                // escrita ahora mismo) y se vuelve a aplicar con la marca nueva.
                const baseSinPrefijo = quitarPrefijoNombreSistema(it.nombreSistema, it.marca?.value);
                actualizado.nombreSistema = aplicarPrefijoNombreSistema(baseSinPrefijo, valor?.value, it.esNuevo);
            } else if (campo === "tipo") {
                actualizado.partidaArancelaria = null;
            } else if (campo === "proveedor") {
                actualizado.procedencia = null;
            } else if (campo === "esNuevo") {
                const baseSinPrefijo = quitarPrefijoNombreSistema(it.nombreSistema, it.marca?.value);
                actualizado.nombreSistema = aplicarPrefijoNombreSistema(baseSinPrefijo, it.marca?.value, valor);
            } else if (campo === "descripcion") {
                const baseSinPrefijo = quitarPrefijoNombreSistema(valor, it.marca?.value);
                actualizado.nombreSistema = aplicarPrefijoNombreSistema(baseSinPrefijo, it.marca?.value, it.esNuevo);
            }
            if (CAMPOS_DISPARAN_CODIGO_BARRAS.has(campo)) {
                actualizado.codigoBarras = calcularCodigoBarras(actualizado);
            }
            return actualizado;
        }));

        // La descripción no entra directo en la fórmula: primero hay que mandarla al
        // parser (Python, el mismo que ya usa el MDM actual) para sacar rin/ancho/serie/PR.
        // Con debounce para no llamarlo en cada tecla.
        if (campo === "descripcion") {
            if (debounceTimeouts.current[id]) clearTimeout(debounceTimeouts.current[id]);
            debounceTimeouts.current[id] = setTimeout(async () => {
                if (!valor) return;
                try {
                    const resultado = await parseLlantas([valor], LINEA_LLANTAS);
                    const parsed = resultado?.[0] || {};
                    setItems(prev => prev.map(it => {
                        if (it.id !== id) return it;
                        const actualizado = { ...it, parsedData: parsed };
                        actualizado.codigoBarras = calcularCodigoBarras(actualizado);
                        return actualizado;
                    }));
                } catch (err) {
                    console.error("Error al analizar la descripción:", err);
                } finally {
                    delete debounceTimeouts.current[id];
                }
            }, 800);
        }
    }, [calcularCodigoBarras]);

    // Guarda SOLO las filas que cambiaron desde el último guardado (item.modificado):
    // no se maneja un estado de "persistido" aparte, así que una fila sin cambios ni
    // siquiera se valida ni se envía (optimización de rendimiento). Si no hay ninguna
    // modificada, se avisa "guardado correctamente" de inmediato sin llamar al backend.
    // Las que sí cambiaron pero no cumplen la validación se resaltan en rojo y no se
    // envían, pero eso no impide que el resto del lote se guarde.
    const guardarItems = async () => {
        const pendientes = items.filter(it => it.modificado);
        if (pendientes.length === 0) {
            toast.success("Guardado correctamente.");
            return;
        }

        const invalidosPorFila = {};
        const porEnviar = [];
        pendientes.forEach(item => {
            const invalidos = obtenerCamposInvalidos(item);
            if (invalidos.size > 0) invalidosPorFila[item.id] = invalidos;
            else porEnviar.push(item);
        });

        setCamposInvalidos(prev => ({ ...prev, ...invalidosPorFila }));

        if (porEnviar.length === 0) {
            toast.error("Hay artículos con campos requeridos incompletos. Corrige lo resaltado en rojo.");
            return;
        }

        setGuardando(true);
        try {
            const payload = porEnviar.map(construirPayloadItem);

            const { creados, errors } = await guardarItemsLlantas(payload);

            const nuevosErroresGuardado = {};
            errors.forEach(({ index, message }) => {
                const item = porEnviar[index];
                if (item) nuevosErroresGuardado[item.id] = message;
            });

            setErroresGuardado(prev => ({ ...prev, ...nuevosErroresGuardado }));

            if (creados.length > 0) {
                const idsAntiguosAGuardados = new Map();
                setItems(prev => prev.map(it => {
                    const creado = creados.find(c => porEnviar[c._enviadoIndex]?.id === it.id);
                    if (!creado) return it;
                    idsAntiguosAGuardados.set(it.id, creado.IL_SERIAL);
                    return { ...it, id: creado.IL_SERIAL, modificado: false };
                }));
                setErroresGuardado(prev => {
                    const siguiente = { ...prev };
                    idsAntiguosAGuardados.forEach((_nuevo, antiguo) => delete siguiente[antiguo]);
                    return siguiente;
                });
                setSelectedItemIds(prev => {
                    if (prev.size === 0) return prev;
                    const siguiente = new Set(prev);
                    let cambio = false;
                    idsAntiguosAGuardados.forEach((nuevo, antiguo) => {
                        if (siguiente.has(antiguo)) {
                            siguiente.delete(antiguo);
                            siguiente.add(nuevo);
                            cambio = true;
                        }
                    });
                    return cambio ? siguiente : prev;
                });
            }

            if (creados.length > 0 && errors.length === 0) {
                toast.success(creados.length === 1
                    ? "Artículo guardado correctamente."
                    : `${creados.length} artículos guardados correctamente.`);
            } else if (creados.length > 0 && errors.length > 0) {
                toast.warning(`${creados.length} de ${porEnviar.length} artículos guardados; revisa los demás.`);
            } else if (errors.length > 0) {
                toast.error("No se pudo guardar ningún artículo. Revisa los errores.");
            }
        } catch (err) {
            console.error("Error al guardar items llantas:", err);
            toast.error("Error al guardar los artículos.");
        } finally {
            setGuardando(false);
        }
    };

    // Envía a revisión los artículos SELECCIONADOS (no todos los modificados: la
    // selección es explícita, el usuario decide cuáles ya están listos). Cada uno se
    // valida y se guarda igual que con Guardar, y además el backend avanza su fase
    // (a Técnico, o de vuelta a la fase que lo rechazó si el artículo lo estaba). Los
    // que avanzan de fase salen de esta pantalla, porque ya no están en Compras.
    const enviarARevision = async () => {
        const seleccionados = items.filter(it => selectedItemIds.has(it.id));
        if (seleccionados.length === 0) return;

        const invalidosPorFila = {};
        const porEnviar = [];
        seleccionados.forEach(item => {
            const invalidos = obtenerCamposInvalidos(item);
            if (invalidos.size > 0) invalidosPorFila[item.id] = invalidos;
            else porEnviar.push(item);
        });

        setCamposInvalidos(prev => ({ ...prev, ...invalidosPorFila }));

        if (porEnviar.length === 0) {
            toast.error("Hay artículos con campos requeridos incompletos. Corrige lo resaltado en rojo.");
            return;
        }

        setEnviandoRevision(true);
        try {
            const payload = porEnviar.map(construirPayloadItem);
            const { creados, errors } = await enviarARevisionLlantas(payload);

            const nuevosErroresGuardado = {};
            errors.forEach(({ index, message }) => {
                const item = porEnviar[index];
                if (item) nuevosErroresGuardado[item.id] = message;
            });
            setErroresGuardado(prev => ({ ...prev, ...nuevosErroresGuardado }));

            if (creados.length > 0) {
                // Estos artículos ya avanzaron de fase: ya no son de Compras, se
                // quitan de esta pantalla (igual que harían al recargar el listado).
                const idsEnviados = new Set(
                    creados.map(c => porEnviar[c._enviadoIndex]?.id).filter(id => id !== undefined),
                );
                setItems(prev => prev.filter(it => !idsEnviados.has(it.id)));
                setSelectedItemIds(prev => {
                    const siguiente = new Set(prev);
                    idsEnviados.forEach(id => siguiente.delete(id));
                    return siguiente;
                });
                setErroresGuardado(prev => {
                    const siguiente = { ...prev };
                    idsEnviados.forEach(id => delete siguiente[id]);
                    return siguiente;
                });
                setCamposInvalidos(prev => {
                    const siguiente = { ...prev };
                    idsEnviados.forEach(id => delete siguiente[id]);
                    return siguiente;
                });
            }

            if (creados.length > 0 && errors.length === 0) {
                toast.success(creados.length === 1
                    ? "Artículo enviado a revisión."
                    : `${creados.length} artículos enviados a revisión.`);
            } else if (creados.length > 0 && errors.length > 0) {
                toast.warning(`${creados.length} de ${porEnviar.length} artículos enviados a revisión; revisa los demás.`);
            } else if (errors.length > 0) {
                toast.error("No se pudo enviar ningún artículo a revisión. Revisa los errores.");
            }
        } catch (err) {
            console.error("Error al enviar a revisión:", err);
            toast.error("Error al enviar a revisión.");
        } finally {
            setEnviandoRevision(false);
        }
    };

    // --- Opciones en cascada, derivadas de los catálogos ya cargados ---

    const getMarcaOptions = useCallback((empresa) => {
        if (!empresa) return [];
        const vistas = new Set();
        return catalogoMarcaProveedorProcedencia
            .filter(d => d.DMPP_EMPRESA === empresa)
            .filter(d => (vistas.has(d.DMPP_MARCA) ? false : (vistas.add(d.DMPP_MARCA), true)))
            .map(d => ({ value: d.DMPP_MARCA, label: d.DMPP_MARCA }));
    }, [catalogoMarcaProveedorProcedencia]);

    const getTipoOptions = useCallback((marca) => {
        if (!marca) return [];
        return catalogoNeumaticos
            .filter(n => n.marca === marca)
            .map(n => ({ value: n.tipo, label: n.tipo }));
    }, [catalogoNeumaticos]);

    const getProveedorOptions = useCallback((empresa, marca) => {
        if (!empresa || !marca) return [];
        const vistos = new Set();
        return catalogoMarcaProveedorProcedencia
            .filter(d => d.DMPP_EMPRESA === empresa && d.DMPP_MARCA === marca)
            .filter(d => d.DMPP_PROVEEDOR)
            .filter(d => {
                const id = d.DMPP_ID_PROVEEDOR || d.DMPP_PROVEEDOR;
                return vistos.has(id) ? false : (vistos.add(id), true);
            })
            .map(d => ({ value: d.DMPP_ID_PROVEEDOR || d.DMPP_PROVEEDOR, label: d.DMPP_PROVEEDOR }));
    }, [catalogoMarcaProveedorProcedencia]);

    const getProcedenciaOptions = useCallback((empresa, marca, proveedorValue) => {
        if (!empresa || !marca || !proveedorValue) return [];
        const vistas = new Set();
        return catalogoMarcaProveedorProcedencia
            .filter(d => d.DMPP_EMPRESA === empresa && d.DMPP_MARCA === marca && (d.DMPP_ID_PROVEEDOR || d.DMPP_PROVEEDOR) === proveedorValue)
            .filter(d => d.DMPP_PROCEDENCIA)
            .filter(d => (vistas.has(d.DMPP_PROCEDENCIA) ? false : (vistas.add(d.DMPP_PROCEDENCIA), true)))
            .map(d => ({ value: d.DMPP_PROCEDENCIA, label: d.DMPP_PROCEDENCIA }));
    }, [catalogoMarcaProveedorProcedencia]);

    const getPartidaArancelariaOptions = useCallback((marca, tipo) => {
        if (!marca || !tipo) return [];
        const fila = catalogoNeumaticos.find(n => n.marca === marca && n.tipo === tipo);
        return (fila?.partidas_arancelarias || []).map(p => ({ value: p, label: p }));
    }, [catalogoNeumaticos]);

    const renderCelda = (item, key) => {
        switch (key) {
            case "seleccion":
                return (
                    <CheckboxUI
                        checked={selectedItemIds.has(item.id)}
                        onChange={(_, checked) => {
                            setSelectedItemIds(prev => {
                                const next = new Set(prev);
                                if (checked) next.add(item.id);
                                else next.delete(item.id);
                                return next;
                            });
                        }}
                    />
                );
            case "eliminar":
                return (
                    <IconUI
                        name="FaTrash"
                        size={15}
                        color={theme?.colors?.error || "#dc3545"}
                        title="Eliminar"
                        onClick={() => eliminarItem(item.id)}
                    />
                );
            case "empresa":
                return (
                    <CampoInvalido $invalido={camposInvalidos[item.id]?.has("empresa")}>
                        <SelectUI
                            placeholder="Empresa"
                            options={catalogoEmpresas}
                            value={item.empresa}
                            onChange={(v) => actualizarCampoFila(item.id, "empresa", v)}
                            minWidth="140px"
                            menuPortalTarget={menuPortalTarget}
                        />
                    </CampoInvalido>
                );
            case "marca":
                return (
                    <CampoInvalido $invalido={camposInvalidos[item.id]?.has("marca")}>
                        <SelectUI
                            placeholder="Marca"
                            options={getMarcaOptions(item.empresa?.value)}
                            value={item.marca}
                            onChange={(v) => actualizarCampoFila(item.id, "marca", v)}
                            isDisabled={!item.empresa}
                            minWidth="150px"
                            menuPortalTarget={menuPortalTarget}
                        />
                    </CampoInvalido>
                );
            case "tipo":
                return (
                    <CampoInvalido $invalido={camposInvalidos[item.id]?.has("tipo")}>
                        <SelectUI
                            placeholder="Tipo"
                            options={getTipoOptions(item.marca?.value)}
                            value={item.tipo}
                            onChange={(v) => actualizarCampoFila(item.id, "tipo", v)}
                            isDisabled={!item.marca}
                            minWidth="150px"
                            menuPortalTarget={menuPortalTarget}
                        />
                    </CampoInvalido>
                );
            case "descripcion": {
                const mensaje = camposInvalidos[item.id]?.size > 0
                    ? "No cumple con los campos requeridos"
                    : erroresGuardado[item.id];
                return (
                    <div>
                        <CampoInvalido $bloque $invalido={camposInvalidos[item.id]?.has("descripcion")}>
                            <InputUI
                                style={{ height: "30px", fontSize: "12px", minHeight: "30px", width: "100%" }}
                                value={item.descripcion || ""}
                                onChange={(v) => actualizarCampoFila(item.id, "descripcion", v)}
                            />
                        </CampoInvalido>
                        {mensaje && <MensajeError>{mensaje}</MensajeError>}
                    </div>
                );
            }
            case "diseño":
                return (
                    <InputUI
                        style={{ height: "30px", fontSize: "12px", minHeight: "30px", width: "100%" }}
                        value={item.diseño || ""}
                        onChange={(v) => actualizarCampoFila(item.id, "diseño", v)}
                    />
                );
            case "letraDiseño":
                return (
                    <InputUI
                        style={{ height: "30px", fontSize: "12px", minHeight: "30px", width: "100%" }}
                        value={item.letraDiseño || ""}
                        onChange={(v) => actualizarCampoFila(item.id, "letraDiseño", v)}
                    />
                );
            case "colorLetra":
                return (
                    <SelectUI
                        placeholder="Color"
                        options={catalogoColorLetra}
                        value={item.colorLetra}
                        onChange={(v) => actualizarCampoFila(item.id, "colorLetra", v)}
                        minWidth="110px"
                        menuPortalTarget={menuPortalTarget}
                    />
                );
            case "codigoBarras":
                return (
                    <InputUI
                        style={{ height: "30px", fontSize: "12px", minHeight: "30px", width: "100%" }}
                        value={item.codigoBarras || ""}
                        onChange={(v) => actualizarCampoFila(item.id, "codigoBarras", v)}
                    />
                );
            case "descripcionProveedor":
                return (
                    <InputUI
                        style={{ height: "30px", fontSize: "12px", minHeight: "30px", width: "100%" }}
                        value={item.descripcionProveedor || ""}
                        onChange={(v) => actualizarCampoFila(item.id, "descripcionProveedor", v)}
                    />
                );
            case "codigoProveedor":
                return (
                    <InputUI
                        style={{ height: "30px", fontSize: "12px", minHeight: "30px", width: "100%" }}
                        value={item.codigoProveedor || ""}
                        onChange={(v) => actualizarCampoFila(item.id, "codigoProveedor", v)}
                    />
                );
            case "proveedor":
                return (
                    <SelectUI
                        placeholder="Proveedor"
                        options={getProveedorOptions(item.empresa?.value, item.marca?.value)}
                        value={item.proveedor}
                        onChange={(v) => actualizarCampoFila(item.id, "proveedor", v)}
                        isDisabled={!item.marca}
                        minWidth="200px"
                        menuPortalTarget={menuPortalTarget}
                    />
                );
            case "procedencia":
                return (
                    <SelectUI
                        placeholder="Procedencia"
                        options={getProcedenciaOptions(item.empresa?.value, item.marca?.value, item.proveedor?.value)}
                        value={item.procedencia}
                        onChange={(v) => actualizarCampoFila(item.id, "procedencia", v)}
                        isDisabled={!item.proveedor}
                        minWidth="140px"
                        menuPortalTarget={menuPortalTarget}
                    />
                );
            case "partidaArancelaria":
                return (
                    <SelectUI
                        placeholder="Partida"
                        options={getPartidaArancelariaOptions(item.marca?.value, item.tipo?.value)}
                        value={item.partidaArancelaria}
                        onChange={(v) => actualizarCampoFila(item.id, "partidaArancelaria", v)}
                        isDisabled={!item.tipo}
                        minWidth="170px"
                        menuPortalTarget={menuPortalTarget}
                    />
                );
            case "nombreSistema":
                return (
                    <InputUI
                        style={{ height: "30px", fontSize: "12px", minHeight: "30px", width: "100%" }}
                        value={item.nombreSistema || ""}
                        onChange={(v) => actualizarCampoFila(item.id, "nombreSistema", v)}
                    />
                );
            case "esNuevo":
                return (
                    <CheckboxUI
                        checked={!!item.esNuevo}
                        onChange={(_, checked) => actualizarCampoFila(item.id, "esNuevo", checked)}
                    />
                );
            case "visibleEasySales":
                return (
                    <CheckboxUI
                        checked={!!item.visibleEasySales}
                        onChange={(_, checked) => actualizarCampoFila(item.id, "visibleEasySales", checked)}
                    />
                );
            case "comentarios":
                return (
                    <InputUI
                        style={{ height: "30px", fontSize: "12px", minHeight: "30px", width: "100%" }}
                        value={item.comentarios || ""}
                        onChange={(v) => actualizarCampoFila(item.id, "comentarios", v)}
                    />
                );
            case "motivoRechazo":
                if (!item.rechazado) return null;
                return (
                    <ButtonUI
                        text="Ver motivo de rechazo"
                        variant="outlined"
                        pcolor={theme?.colors?.error || "#dc3545"}
                        width="100%"
                        style={{
                            fontSize: "11px",
                            padding: "4px 6px",
                            minWidth: "auto",
                            overflow: "hidden",
                            textOverflow: "ellipsis",
                            whiteSpace: "nowrap",
                        }}
                        onClick={() => setModalMotivoRechazo(item.motivoRechazo)}
                    />
                );
            default:
                return item[key] || "";
        }
    };

    return (
        <PageWrap>
            {(guardando || enviandoRevision) && (
                <CapaProceso role="status" aria-live="polite">
                    <TarjetaProceso theme={theme}>
                        <LoaderUI
                            text={guardando ? "Guardando..." : "Enviando a siguiente fase..."}
                            primaryColor={theme?.colors?.primary}
                        />
                    </TarjetaProceso>
                </CapaProceso>
            )}
            <Toolbar>
                <ButtonUI
                    iconLeft="FaRotate"
                    variant="outlined"
                    pcolor={theme?.colors?.textSecondary}
                    onClick={cargarItems}
                    disabled={guardando || enviandoRevision || cargandoItems}
                    style={{ minWidth: "auto", padding: "8px 10px" }}
                    title="Recargar listado"
                />
                <ButtonUI text="Agregar ítem" iconLeft="FaPlus" variant="outlined" pcolor={theme?.colors?.primary} onClick={agregarItem} disabled={guardando || enviandoRevision} />
                <ButtonUI text="Importar desde Excel" iconLeft="FaFileExcel" variant="outlined" pcolor={theme?.colors?.success || "#28a745"} />
                <ButtonUI text="Descargar plantilla" iconLeft="FaDownload" variant="outlined" pcolor={theme?.colors?.info || "#17a2b8"} />
                <ButtonUI
                    text={guardando ? "Guardando..." : "Guardar"}
                    iconLeft="FaFloppyDisk"
                    variant="outlined"
                    pcolor={theme?.colors?.primary}
                    onClick={guardarItems}
                    disabled={guardando || enviandoRevision}
                />
                <ButtonUI
                    text={enviandoRevision ? "Enviando..." : "Enviar a siguiente fase"}
                    iconLeft="FaPaperPlane"
                    variant="outlined"
                    pcolor={theme?.colors?.primary}
                    onClick={enviarARevision}
                    disabled={guardando || enviandoRevision || selectedItemIds.size === 0}
                />
            </Toolbar>

            {cargandoItems ? (
                <EstadoVacio>
                    <LoaderUI text="Procesando..." primaryColor={theme?.colors?.primary} />
                </EstadoVacio>
            ) : items.length === 0 ? (
                <EstadoVacio>
                    <TextUI size="14px" weight="600">Todavía no hay artículos agregados</TextUI>
                    <TextUI size="12px" color={theme?.colors?.textSecondary}>
                        Usa "Agregar ítem" o "Importar desde Excel" para comenzar.
                    </TextUI>
                </EstadoVacio>
            ) : (
                <TableShell>
                    <ScrollArea>
                        <Table>
                            <thead>
                                <tr>
                                    {COLUMNAS.map((col) => (
                                        <Th
                                            key={col.key}
                                            $fija={col.fija}
                                            $offset={OFFSETS_FIJAS[col.key]}
                                            $ultimaFija={col.key === "descripcion"}
                                            $width={col.width}
                                            $align={col.key === "seleccion" || col.key === "eliminar" ? "center" : undefined}
                                        >
                                            {col.key === "seleccion" ? (
                                                <CheckboxUI
                                                    checked={items.length > 0 && items.every(i => selectedItemIds.has(i.id))}
                                                    onChange={(_, checked) => {
                                                        setSelectedItemIds(prev => {
                                                            const next = new Set(prev);
                                                            items.forEach(i => (checked ? next.add(i.id) : next.delete(i.id)));
                                                            return next;
                                                        });
                                                    }}
                                                />
                                            ) : col.label}
                                        </Th>
                                    ))}
                                </tr>
                            </thead>
                            <tbody>
                                {items.map((item) => (
                                    <tr key={item.id}>
                                        {COLUMNAS.map((col) => (
                                            <Td
                                                key={col.key}
                                                $fija={col.fija}
                                                $offset={OFFSETS_FIJAS[col.key]}
                                                $ultimaFija={col.key === "descripcion"}
                                                $width={col.width}
                                                $align={col.key === "seleccion" || col.key === "eliminar" ? "center" : undefined}
                                                $rechazado={item.rechazado}
                                            >
                                                {renderCelda(item, col.key)}
                                            </Td>
                                        ))}
                                    </tr>
                                ))}
                            </tbody>
                        </Table>
                    </ScrollArea>
                </TableShell>
            )}

            <ModalUI
                isOpen={!!modalMotivoRechazo}
                onClose={() => setModalMotivoRechazo(null)}
                title="Motivo de Rechazo"
                showSaveButton={false}
                cancelText="Cerrar"
                maxWidth="420px"
            >
                {modalMotivoRechazo && (
                    <div style={{ display: "flex", flexDirection: "column", gap: "12px" }}>
                        <TextUI size="13px"><strong>Fase que rechazó:</strong> {modalMotivoRechazo.fase}</TextUI>
                        <TextUI size="13px"><strong>Usuario:</strong> {modalMotivoRechazo.usuario}</TextUI>
                        <TextUI size="13px">
                            <strong>Fecha:</strong>{" "}
                            {modalMotivoRechazo.fecha ? new Date(modalMotivoRechazo.fecha).toLocaleString() : ""}
                        </TextUI>
                        <div>
                            <TextUI size="13px"><strong>Motivo:</strong></TextUI>
                            <div
                                style={{
                                    marginTop: "4px",
                                    padding: "8px 10px",
                                    borderRadius: "6px",
                                    backgroundColor: COLOR_FILA_RECHAZADA,
                                }}
                            >
                                <TextUI size="13px">{modalMotivoRechazo.motivo}</TextUI>
                            </div>
                        </div>
                    </div>
                )}
            </ModalUI>
        </PageWrap>
    );
};

export default LlantasCreacionArticulos;
