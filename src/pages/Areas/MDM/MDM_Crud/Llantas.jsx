import React, { useState, useMemo, useCallback, useEffect, useRef } from "react";
import * as XLSX from "xlsx";
import { useTheme } from "context/ThemeContext";
import { useAuthContext } from "context/authContext";
import { ButtonUI } from "components/UI/Components/ButtonUI";
import { InputUI } from "components/UI/Components/InputUI";
import { SelectUI } from "components/UI/Components/SelectUI";
import { TextUI } from "components/UI/Components/TextUI";
import { CheckboxUI } from "components/UI/Components/CheckboxUI";
import { ModalUI } from "components/UI/Components/ModalUI";
import { IconUI } from "components/UI/Components/IconsUI";
import { hexToRGBA } from "utils/colors";
import { toast } from "react-toastify";
import { parseLlantas, getItemsByRole, saveItemsRole5Bulk, patchItemsRole3Bulk, rejectItemPhase, uploadItemImages, uploadItemImagesSharepoint, checkDesignImage, linkExistingItemImage, getItemsDWHByLinea, createItemFromDWH, approveItemMDM, getNeumaticosDWH, getItemsCaracteristicas, syncItemsToSap, getMarcaProveedorProcedencia, getEmpresasDWH, getColorLetraLlanta } from "services/mdmService";
import { ListarProveedores } from "services/importacionesService";
import { generateSAPExport } from "assets/templates/mdmTemplate";
import LlantasCreacionArticulos from "./LlantasCreacionArticulos";
import LlantasRevisionTecnica from "./LlantasRevisionTecnica";
import styled from "styled-components";

/* ------------------------------------------------------------------ */
/* Primitivas de tabla                                                 */
/* Las tablas de MDM tienen hasta 16 columnas, así que la tabla crece   */
/* a lo ancho (width: max-content) y el contenedor scrollea en X.       */
/* La cabecera queda fija arriba y las columnas de selección/acciones   */
/* quedan congeladas a los costados para no perder la referencia.       */
/* ------------------------------------------------------------------ */

const TablaScroll = styled.div`
    flex: 1;
    min-height: 0;
    overflow: auto;
    overscroll-behavior: contain;

    &::-webkit-scrollbar {
        width: 10px;
        height: 10px;
    }
    &::-webkit-scrollbar-track {
        background: ${({ theme }) => theme?.colors?.backgroundLight || "#fafafa"};
    }
    &::-webkit-scrollbar-thumb {
        background: ${({ theme }) => theme?.colors?.borderDark || "#ced4da"};
        border-radius: 5px;
    }
    &::-webkit-scrollbar-thumb:hover {
        background: ${({ theme }) => theme?.colors?.textSecondary || "#6c757d"};
    }
    &::-webkit-scrollbar-corner {
        background: ${({ theme }) => theme?.colors?.backgroundLight || "#fafafa"};
    }
`;

const Tabla = styled.table`
    width: max-content;
    min-width: 100%;
    border-collapse: separate;
    border-spacing: 0;
    font-size: 13px;
    text-align: left;
`;

/* Ancho exacto de la columna de selección. Es el desplazamiento (`$offset`)
   con el que se congela la segunda columna, así que las celdas de esa columna
   se fijan a este ancho (width + min + max) para que no lo negocie el
   navegador; si variara, la segunda columna quedaría solapada o con hueco. */
const ANCHO_COL_SELECCION = "76px";

/* Ancho de la columna Nombre cuando va congelada (supervisor, rol 3). Acotado
   a propósito: al quedar fija, sin tope crecería con la descripción más larga
   y se comería el ancho útil del scroll horizontal. */
const ANCHO_COL_NOMBRE = "400px";

/* Cabecera: barra oscura, mayúsculas y siempre visible al hacer scroll */
const Th = styled.th`
    position: sticky;
    top: 0;
    z-index: ${({ $fija }) => ($fija ? 5 : 3)};
    ${({ $fija, $offset }) => ($fija === "left" ? `left: ${$offset || "0"};` : "")}
    ${({ $fija, $offset }) => ($fija === "right" ? `right: ${$offset || "0"};` : "")}
    padding: 10px 14px;
    text-align: ${({ $align }) => $align || "left"};
    ${({ $min }) => ($min ? `min-width: ${$min};` : "")}
    ${({ $w, $fija }) =>
        !$w
            ? ""
            : $fija
                ? `width: ${$w}; min-width: ${$w}; max-width: ${$w};`
                : `width: ${$w};`}
    white-space: nowrap;
    font-size: 11px;
    font-weight: 700;
    letter-spacing: 0.5px;
    text-transform: uppercase;
    /* Gris oscuro fijo en ambos temas: en oscuro el backgroundCard se leía casi negro */
    background-color: #3c3c3b;
    color: ${({ theme }) => theme?.colors?.white || "#ffffff"};
    border-bottom: 2px solid ${({ theme }) => theme?.colors?.white || "#ffffff"};
    border-right: 1px solid ${({ theme }) => hexToRGBA({ hex: theme?.colors?.white || "#ffffff", alpha: 0.25 })};

    /* separador marcado en el borde de la zona congelada */
    ${({ $fija, theme }) =>
        $fija === "left"
            ? `border-right: 2px solid ${theme?.colors?.white || "#ffffff"};`
            : ""}
    ${({ $fija, theme }) =>
        $fija === "right"
            ? `border-left: 2px solid ${theme?.colors?.white || "#ffffff"};`
            : ""}
`;

const Td = styled.td`
    padding: ${({ $densa }) => ($densa ? "4px 8px" : "9px 14px")};
    text-align: ${({ $align }) => $align || "left"};
    vertical-align: middle;
    /* index.css impone td { max-width: 275px }, que recorta las columnas anchas */
    max-width: none;
    border-bottom: 1px solid ${({ theme }) => theme?.colors?.borderLight || "#e9ecef"};
    border-right: 1px solid ${({ theme }) => theme?.colors?.borderLight || "#e9ecef"};

    ${({ $fija }) =>
        $fija
            ? `position: sticky; z-index: 2; background-color: inherit;`
            : ""}
    ${({ $fija, $offset }) => ($fija === "left" ? `left: ${$offset || "0"};` : "")}
    ${({ $fija, $offset }) => ($fija === "right" ? `right: ${$offset || "0"};` : "")}
    ${({ $w, $fija }) =>
        $w && $fija ? `width: ${$w}; min-width: ${$w}; max-width: ${$w};` : ""}
    ${({ $fija, theme }) =>
        $fija === "left"
            ? `border-right: 2px solid ${theme?.colors?.border || "#dee2e6"};`
            : ""}
    ${({ $fija, theme }) =>
        $fija === "right"
            ? `border-left: 2px solid ${theme?.colors?.border || "#dee2e6"};`
            : ""}
`;

/* Gris muy claro para fila seleccionada / bajo el cursor.
   Sólidos a propósito: las celdas congeladas heredan este fondo y con
   cualquier alpha se vería el contenido desplazándose por debajo. */
const FILA_HOVER = { claro: "#eef0f2", oscuro: "#343434" };
const FILA_SELECCION = { claro: "#e4e7eb", oscuro: "#3d3d3d" };

const tonoFila = (theme, tono) =>
    theme?.name === "dark" ? tono.oscuro : tono.claro;

/* Filas cebra + resaltado de la fila activa.
   El fondo va en el <tr> para que las celdas congeladas lo hereden
   (background-color: inherit) y el contenido no se transparente debajo. */
const Fila = styled.tr`
    background-color: ${({ theme, $par }) =>
        $par
            ? theme?.colors?.backgroundLight || "#fafafa"
            : theme?.colors?.background || "#f5f5f5"};
    transition: background-color 0.12s ease;

    ${({ theme, $sel }) =>
        $sel ? `background-color: ${tonoFila(theme, FILA_SELECCION)};` : ""}

    &:hover {
        background-color: ${({ theme }) => tonoFila(theme, FILA_HOVER)};
    }
`;

/* Celda de solo lectura (valor calculado) dentro de las tablas editables */
const CeldaLectura = styled.div`
    font-size: 12px;
    min-height: 30px;
    display: flex;
    align-items: center;
    padding: 0 8px;
    border-radius: 4px;
    background-color: ${({ theme }) => hexToRGBA({ hex: theme?.colors?.primary || "#000", alpha: 0.06 })};
    color: ${({ theme }) => theme?.colors?.text || "#212529"};
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
`;

/* Distintivo de estado para el detalle informativo del ítem */
const TONOS_ETIQUETA = {
    exito: "success",
    alerta: "error",
    info: "info",
    neutro: "textSecondary",
};

const Etiqueta = styled.span`
    display: inline-flex;
    align-items: center;
    padding: 3px 10px;
    border-radius: 999px;
    font-size: 11px;
    font-weight: 600;
    white-space: nowrap;
    color: ${({ theme, $tono }) => theme?.colors?.[TONOS_ETIQUETA[$tono] || "textSecondary"] || "#6c757d"};
    background-color: ${({ theme, $tono }) =>
        hexToRGBA({
            hex: theme?.colors?.[TONOS_ETIQUETA[$tono] || "textSecondary"] || "#6c757d",
            alpha: 0.12,
        })};
    border: 1px solid ${({ theme, $tono }) =>
        hexToRGBA({
            hex: theme?.colors?.[TONOS_ETIQUETA[$tono] || "textSecondary"] || "#6c757d",
            alpha: 0.35,
        })};
`;

/* Número de fila: ancla visual al desplazarse horizontalmente */
const NumeroFila = styled.span`
    font-size: 11px;
    font-weight: 600;
    color: ${({ theme }) => theme?.colors?.textSecondary || "#6c757d"};
    font-variant-numeric: tabular-nums;
`;

/* Pestañas de la sección "Sin aprobar / Aprobados" (mismo look que MantenimientoPermisosNuevos) */
const TabButton = styled.button`
    padding: 8px 16px;
    font-size: 13px;
    font-weight: 600;
    border: none;
    border-bottom: 3px solid transparent;
    margin-bottom: -1px;
    background: transparent;
    color: ${({ theme, $active }) => ($active ? theme?.colors?.primary : theme?.colors?.textSecondary || "#666")};
    cursor: pointer;
    transition: color 0.2s, border-color 0.2s;
    white-space: nowrap;

    &:hover {
        color: ${({ theme }) => theme?.colors?.primary};
    }

    ${({ $active, theme }) =>
        $active &&
        `
        color: ${theme?.colors?.primary};
        border-bottom-color: ${theme?.colors?.primary};
    `}
`;

const LINEAS_NEGOCIO = [
    { value: "LLANTAS", label: "LLANTAS" },
    { value: "LUBRICANTES", label: "LUBRICANTES" },
    { value: "HERRAMIENTAS", label: "HERRAMIENTAS" },
];
const TIPOS_LLANTAS = [
    { value: "Americana", label: "Americana" },
    { value: "Milimetrica", label: "Milimétrica" },
    { value: "Decimal", label: "Decimal" },
];
const VELOCIDADES = "Y G R H L Q W F J M P V S I K T N".split(" ").map((v) => ({ value: v, label: v }));

// --- Jerarquía CATEGORIA → SEGMENTO → APLICACION → EJE (llantas) ---
const CATEGORIAS_LLANTAS = {
    "PCR (PASSENGER CAR RADIAL)": {
        segmentos: {
            "PASAJERO(PCR)": {
                aplicaciones: {
                    "PASAJERO": ["P(PASSENGER)", "HP (HIGH PERFORMANCE)", "UHP (ULTRA HIGH PERFORMANCE)"],
                    "TAXI": ["TAXI"],
                    "RUN FLAT": ["RUN FLAT"], //Cambiar eje
                    "EV": ["HP (HIGH PERFORMANCE)", "UHP (ULTRA HIGH PERFORMANCE)"]
                },
            },
            "COMPETENCIA": {
                aplicaciones: {
                    "RALLY": ["S(SOFT)", "M(MEDIUM)", "H(HARD)", "SLICK", "SEMI SLICK"],
                    "PISTA": ["S(SOFT)", "M(MEDIUM)", "H(HARD)", "SLICK", "SEMI SLICK"],
                },
            },
        },
    },
    "LT 4X4 (LIGHT TRUCK)": {
        segmentos: {
            "LT/4X4/SUV(LTR)": {
                aplicaciones: {
                    "ON": ["P(PASSENGER)", "RUN FLAT", "UHP (ULTRA HIGH PERFORMANCE)", "HP (HIGH PERFORMANCE)", "HT (HIGHWAY TERRAIN)"],
                    "ON/OFF": ["RT( RUGGED TERRAIN)", "AT(ALL TERRAIN)"],
                    "OFF": ["MT(MUD TERRAIN)"],
                    "EV": ["HP (HIGH PERFORMANCE)", "UHP (ULTRA HIGH PERFORMANCE)"]
                },
            },
            "COMERCIAL": {
                aplicaciones: {
                    "COMERCIAL (CARGA) & VAN": ["HT (HIGHWAY TERRAIN)", "AT(ALL TERRAIN)"],
                },
            },
            "RUNFLAT": {
                aplicaciones: {
                    "HP": ["HP (HIGH PERFORMANCE)"],
                    "UHP": ["UHP (ULTRA HIGH PERFORMANCE)"],
                },
            },
            "LT BIAS (LIGHT TRUCK BIAS)": {
                aplicaciones: {
                    "ON": ["DIRECCIONAL (TODA POSICION)", "MIXTA", "TRACCION", "TRAILER (ARRASTRE)"],
                    "ON/OFF": ["DIRECCIONAL (TODA POSICION)", "MIXTA", "TRACCION", "TRAILER (ARRASTRE)"],
                    "OFF": ["DIRECCIONAL (TODA POSICION)", "MIXTA", "TRACCION", "TRAILER (ARRASTRE)"],
                },
            },
        },
    },
    "CAMION PESADO": {
        segmentos: {
            "TBR (TRUCK & BUS RADIAL)": {
                aplicaciones: {
                    "LONG HAUL": ["DIRECCIONAL (TODA POSICION)", "TRACCION", "TRAILER (ARRASTRE)", "MIXTA"],
                    "REGIONAL": ["DIRECCIONAL (TODA POSICION)", "TRACCION", "TRAILER (ARRASTRE)", "MIXTA"],
                    "URBANA": ["DIRECCIONAL (TODA POSICION)", "TRACCION", "TRAILER (ARRASTRE)", "MIXTA"],
                    "ON/OFF": ["DIRECCIONAL (TODA POSICION)", "TRACCION", "MIXTA"],
                    "OFF": ["DIRECCIONAL (TODA POSICION)", "TRACCION", "TRAILER (ARRASTRE)", "MIXTA"],
                },
            },
            "TBB (TRUCK & BUS BIAS)": {
                aplicaciones: {
                    "ON": ["DIRECCIONAL (TODA POSICION)", "TRACCION", "TRAILER (ARRASTRE)", "MIXTA"],
                    "ON/OFF": ["DIRECCIONAL (TODA POSICION)", "TRACCION", "TRAILER (ARRASTRE)", "MIXTA"],
                    "OFF": ["DIRECCIONAL (TODA POSICION)", "TRACCION", "TRAILER (ARRASTRE)", "MIXTA"],
                },
            },
        },
    },
    "CAMION LIVIANO": {
        segmentos: {
            "LTSR (LIGHT TRUCK SERVICE RADIAL)": {
                aplicaciones: {
                    "OFF": ["DIRECCIONAL (TODA POSICION)", "TRACCION", "TRAILER (ARRASTRE)", "MIXTA"],
                    "REGIONAL": ["DIRECCIONAL (TODA POSICION)", "TRACCION", "TRAILER (ARRASTRE)", "MIXTA"],
                    "URBANA": ["DIRECCIONAL (TODA POSICION)", "TRACCION", "TRAILER (ARRASTRE)", "MIXTA"],
                    "ON/OFF": ["DIRECCIONAL (TODA POSICION)", "TRACCION", "TRAILER (ARRASTRE)", "MIXTA"],
                },
            },
            "LTSB (LIGHT TRUCK SERVICE BIAS)": {
                aplicaciones: {
                    "OFF": ["DIRECCIONAL (TODA POSICION)", "TRACCION", "TRAILER (ARRASTRE)", "MIXTA"],
                    "REGIONAL": ["DIRECCIONAL (TODA POSICION)", "TRACCION", "TRAILER (ARRASTRE)", "MIXTA"],
                    "URBANA": ["DIRECCIONAL (TODA POSICION)", "TRACCION", "TRAILER (ARRASTRE)", "MIXTA"],
                    "ON/OFF": ["DIRECCIONAL (TODA POSICION)", "TRACCION", "TRAILER (ARRASTRE)", "MIXTA"],
                },
            },
        },
    }
};

const CATEGORIAS_LLANTAS_MOTO = {
    "2WHEEL & UTV": {
        segmentos: {
            "MOTOS": {
                aplicaciones: {
                    "PISTA": ["A (TODA POSICION)", "F (DELANTERA)", "R (POSTERIOR)"],
                    "CROSS/ ENDURO": ["A (TODA POSICION)", "F (DELANTERA)", "R (POSTERIOR)"],
                    "UTILITARIAS": ["A (TODA POSICION)", "F (DELANTERA)", "R (POSTERIOR)"],
                    "DUAL SPORT": ["A (TODA POSICION)", "F (DELANTERA)", "R (POSTERIOR)"]
                },
            },
            "UTV/SSV (SIDE BY SIDE VEHICLE)": {
                aplicaciones: {
                    "SPORT": ["A (TODA POSICION)", "F (DELANTERA)", "R (POSTERIOR)"],
                },
            },
            "SCOOTER": {
                aplicaciones: {
                    "PISTA": ["A (TODA POSICION)", "F (DELANTERA)", "R (POSTERIOR)"],
                    "DUAL SPORT": ["A (TODA POSICION)", "F (DELANTERA)", "R (POSTERIOR)"]
                }
            },
            "ATV/CUADRON": {
                aplicaciones: {
                    "SPORT": ["A (TODA POSICION)", "F (DELANTERA)", "R (POSTERIOR)"],
                }
            },
            "KARTING": {
                aplicaciones: {
                    "KARTING": ["A (TODA POSICION)", "F (DELANTERA)", "R (POSTERIOR)"],
                }
            },
            "TUBOS": {
                aplicaciones: {
                    "UTILITARIAS": ["A (TODA POSICION)", "F (DELANTERA)", "R (POSTERIOR)"],
                    "URBANA": ["A (TODA POSICION)", "F (DELANTERA)", "R (POSTERIOR)"]
                },
            },
        },
    }
};

// La línea de negocio se guarda y se compara siempre con espacios ("LLANTAS MOTO"). Los registros antiguos
// guardados con guion bajo ("LLANTAS_MOTO") se normalizan al leerlos para que hagan match con el filtro.
const normalizarLinea = (linea) => (linea ? String(linea).trim().toUpperCase().replace(/[_\s]+/g, " ") : linea);

const getCategoriasPorLinea = (linea) => linea === "LLANTAS MOTO" ? CATEGORIAS_LLANTAS_MOTO : CATEGORIAS_LLANTAS;


const MARCAS_POR_EMPRESA = {
    "AUTOLLANTA": ["FORTUNE", "MAXTREK", "ROADWING"],
    "STOX": ["CST", "FARROAD BRAND", "ANSU", "BAYI", "BYCROSS", "WONDERLAND", "ANTARES"],
    "MAXXIMUNDO": ["MAXXIS LIVIANO", "MAXXIS PESADO", "APLUS", "ROADCRUZA", "HAOHUA"],
};

// Código numérico de empresa que espera el servicio web de proveedores (distinto del ID interno del portal).
const CODIGO_EMPRESA_PROVEEDORES = {
    AUTOLLANTA: 1,
    MAXXIMUNDO: 2,
    STOX: 3,
    IKONIX: 4,
    AUTOMAX: 5,
};

function validarRequerido(valor) {
    if (valor == null || String(valor).trim() === "") return "Requerido";
    return null;
}

function validarEnRango(valor, min, max) {
    const err = validarRequerido(valor);
    if (err) return err;
    const n = parseFloat(String(valor).replace(",", "."));
    if (Number.isNaN(n)) return "Debe ser número";
    if (n < min || n > max) return `Entre ${min} y ${max}`;
    return null;
}

function validarVelocidad(valor) {
    if (valor == null || String(valor).trim() === "") return "Requerido";
    const v = String(valor).trim().toUpperCase();
    if (v.length !== 1 || !VELOCIDADES.some((x) => x.value === v)) return "Una letra: Y,G,R,H,L,Q,W,F,J,M,P,V,S,I,K,T,N";
    return null;
}

// --- Validaciones LUBRICANTES ---
function validarFamilia(valor) {
    if (valor == null || String(valor).trim() === "") return "Requerido";
    if (!/^[A-Za-záéíóúñÁÉÍÓÚÑüÜ\s]+$/.test(String(valor).trim())) return "Solo caracteres alfabéticos";
    return null;
}

function validarViscosidad(valor) {
    if (valor == null || String(valor).trim() === "") return null; // Opcional
    const s = String(valor).trim().toUpperCase();
    if (!/^\d{1,3}(W\d{1,3})?$/.test(s)) return "Formato XWX o X (ej: 5W30, 50, 100W250)";
    return null;
}

function validarSoloNumero(valor) {
    if (valor == null || String(valor).trim() === "") return null; // No mostrar Requerido
    if (!/^\d+$/.test(String(valor).trim())) return "Solo números";
    return null;
}

function validarUnidad(valor) {
    if (valor == null || String(valor).trim() === "") return "Requerido";
    if (!/^[A-Za-z]+$/.test(String(valor).trim())) return "Solo letras";
    return null;
}

function buildDescripcionLubricantes(marca, familia, tipoLub, viscosidad, empaque, cantidad, unidad) {
    const empaqueFinal = `${empaque}*${cantidad}${unidad}`;
    // Si marca y familia son lo mismo, evitamos duplicar el nombre (ej. AC DELCO AC DELCO)
    const nombreBase = marca === familia ? [marca] : [marca, familia];
    return [...nombreBase, tipoLub, viscosidad, empaqueFinal]
        .map((v) => (v != null ? String(v).trim().toUpperCase() : ""))
        .filter(Boolean)
        .join(" ");
}

function buildDescripcionConVariables(marcaRef, tipo, ancho, altura, rin, diseño, lona, carga, velocidad) {
    const m = marcaRef != null ? String(marcaRef).trim().toUpperCase() : "";
    const r = rin != null && String(rin).trim() !== "" ? String(rin).trim().toUpperCase() : "";
    const d = diseño != null ? String(diseño).trim().toUpperCase() : "";
    const lo = lona != null && String(lona).trim() !== "" ? `${String(lona).trim().toUpperCase()}PR` : "";
    const c = carga != null ? String(carga).trim().toUpperCase() : "";
    const v = velocidad != null ? String(velocidad).trim().toUpperCase() : "";
    const part = `R-${r} ${d} ${lo} ${c}${v}`.trim();
    let desc = "";
    if (tipo === "Americana") desc = `${altura || ""} x ${ancho || ""} ${part}`.trim();
    else if (tipo === "Milimetrica") desc = `${ancho || ""}/${altura || ""} ${part}`.trim();
    else if (tipo === "Decimal") desc = `${ancho || ""} ${part}`.trim();
    return m ? `${m} ${desc}` : desc;
}


const DICCIONARIO_ROLES = {
    1: 'Comercial', //Jefatura
    3: 'Tecnico', //Supervisor
    4: 'Marketing', //Coordinadora
    5: 'Compras'//Usuario
};

const DICCIONARIO_LINEAS = {
    3: 'LLANTAS',
    4: 'LUBRICANTES',
    9: 'HERRAMIENTAS',
    18: 'LLANTAS MOTO'
};
const DICCIONARIO_COLOR_LETRA_CODIGO = {
    "00": "OWL",
    "01": "LN",
    "02": "OBL",
    "03": "OOL",
    "04": "RBL",
    "99": "",
};

// El permiso de ALCANCE.EMPRESAS (contexto del usuario) todavía usa los IDs numéricos del
// backend legacy (empr_id), aunque las empresas en sí ahora vienen de core.dim_empresas
// (DWH Postgres), que solo tiene el nombre. Este puente evita romper ese scoping de permisos.
// GRUPOVII (id 6) no tiene inventario de llantas, así que no está en core.dim_empresas.
const EMPRESA_NOMBRE_A_ID_LEGACY = {
    AUTOLLANTA: 1,
    MAXXIMUNDO: 2,
    STOX: 3,
    IKONIX: 4,
    AUTOMAX: 5,
};

// MAXXIS LIVIANO / MAXXIS PESADO son marcas distintas para el resto del sistema
// (selección, mapeo de codMarca, etc.), pero en el nombre del sistema ambas deben
// figurar simplemente como "MAXXIS".
const normalizarMarcaNombreSistema = (marca) => {
    const m = String(marca || "").trim().toUpperCase();
    if (!m) return "";
    if (m === "MAXXIS LIVIANO" || m === "MAXXIS PESADO") return "MAXXIS";
    return m;
};

const calcularNombreSistemaFinal = (nombreBase, colorCod, isNew = false, marca = "") => {
    if (!nombreBase) return "";
    // Limpiamos cualquier "NEW " previo para evitar duplicaciones si se rellama la función
    let baseLimpia = nombreBase.startsWith("NEW ") ? nombreBase.replace(/^NEW\s+/, "") : nombreBase;
    const marcaNormalizada = normalizarMarcaNombreSistema(marca);
    // Si nombreBase ya traía la marca (p.ej. porque se reusó el nombreSistema completo como
    // base, a falta de nombreSistemaBase), se quita para no duplicarla al anteponerla de nuevo.
    if (marcaNormalizada) {
        const prefijoEscapado = marcaNormalizada.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
        baseLimpia = baseLimpia.replace(new RegExp(`^${prefijoEscapado}\\s+`, "i"), "");
    }
    const codigo = DICCIONARIO_COLOR_LETRA_CODIGO[colorCod];
    let res = codigo ? `${baseLimpia} ${codigo}`.trim() : baseLimpia;
    // El nombre del sistema siempre inicia con la marca seleccionada.
    if (marcaNormalizada) {
        res = `${marcaNormalizada} ${res}`.trim();
    }
    return isNew ? `NEW ${res}` : res;
};

/* Columnas de la plantilla de importación de llantas.
   El orden es el del Excel generado. `alias` recoge los encabezados que usaba
   la plantilla anterior, para que los archivos ya descargados se sigan
   importando sin cambios. `ancho` solo afecta la vista del Excel. */
const COLUMNAS_PLANTILLA = [
    { header: "EMPRESA", ancho: 16 },
    { header: "MARCA", ancho: 16 },
    { header: "TIPO", ancho: 18 },
    { header: "NOMBRE", alias: ["DESCRIPCION"], ancho: 42 },
    { header: "DISENIO", ancho: 18 },
    { header: "LETRA_DISENIO", ancho: 15 },
    { header: "COLOR_LETRA", ancho: 13 },
    { header: "CODIGO_BARRAS", ancho: 28 },
    { header: "CODIGO_PROVEEDOR", ancho: 20 },
    { header: "PROVEEDOR", ancho: 28 },
    { header: "PROCEDENCIA", ancho: 18 },
    { header: "DESCRIPCION_PROVEEDOR", alias: ["NOMBRE_EXTRANJERO"], ancho: 34 },
    { header: "PARTIDA_ARANCELARIA", ancho: 22 },
    { header: "ES_NUEVO", ancho: 11 },
    { header: "VISIBLE_EASYSALES", ancho: 18 },
    { header: "COMENTARIOS", ancho: 30 },
];

/* Devuelve el valor de una columna aceptando también sus encabezados antiguos. */
const valorPlantilla = (fila, header) => {
    const columna = COLUMNAS_PLANTILLA.find(c => c.header === header);
    for (const nombre of [header, ...(columna?.alias || [])]) {
        const v = fila[nombre];
        if (v !== undefined && v !== null && String(v).trim() !== "") return v;
    }
    return "";
};

/* Interpreta una columna de bandera SI/NO del Excel (ES_NUEVO, VISIBLE_EASYSALES):
   admite SI/NO, TRUE/FALSE, 1/0 y X. Vacío se toma como afirmativo, que es como
   se comportaba la importación antes de que existiera la columna ES_NUEVO. */
const interpretarFlagBooleano = (valor) => {
    if (valor === undefined || valor === null || String(valor).trim() === "") return true;
    if (typeof valor === "boolean") return valor;
    return ["SI", "SÍ", "S", "TRUE", "VERDADERO", "V", "1", "X", "YES", "Y"]
        .includes(String(valor).trim().toUpperCase());
};

/* Campos del detalle informativo de un ítem aprobado.
   Los ítems se construyen con `...it`, así que conservan tanto los campos
   normalizados del front (camelCase) como los que devuelve el backend
   (SCREAMING_SNAKE); se toma el primero disponible. Las filas sin valor no
   se pintan, de modo que la misma lista sirve para llantas, lubricantes y
   herramientas sin ramificar por línea de negocio. */
const CAMPOS_DETALLE = [
    { label: "Código SAP", get: (it) => it.CODIGO_SAP },
    { label: "Código de barras", get: (it) => it.codigo || it.CODIGO_BARRAS },
    { label: "Código proveedor", get: (it) => it.codigoProveedor || it.CODIGO_PROVEEDOR },
    { label: "Procedencia", get: (it) => it.procedencia || it.PROCEDENCIA },
    { label: "Línea de negocio", get: (it) => normalizarLinea(it.linea || it.LINEA_NEGOCIO) },
    { label: "Marca", get: (it) => it.marca || it.MARCA },
    { label: "Tipo", get: (it) => it.tipo || it.TIPO },
    { label: "Nombre del sistema", get: (it) => it.nombreSistema },
    { label: "Descripción", get: (it) => it.descripcion || it.DESCRIPCION },
    { label: "Descripción Proveedor", get: (it) => it.nombreExtranjero || it.NOMBRE_EXTRAN_G || it.NOMBRE_EXTRANJERO },
    { label: "Diseño", get: (it) => it.diseño || it.DISENIO },
    { label: "Letra diseño", get: (it) => it.letraDiseño || it.LETRA_DISENIO },
    { label: "Color letra", get: (it) => it.colorLetra || it.COLOR_LETRA },
    { label: "Partida arancelaria", get: (it) => it.partidaArancelaria || it.PARTIDA_ARANCELARIA },
    { label: "Cubicaje", get: (it) => it.cubicaje || it.CUBICAJE },
    { label: "Rin", get: (it) => it.rin || it.RIN },
    { label: "Serie", get: (it) => it.serie || it.SERIE },
    { label: "Lonas", get: (it) => it.lonas || it.LONAS },
    { label: "Ancho", get: (it) => it.ancho || it.ANCHO },
    { label: "Nomenclatura", get: (it) => it.nomenclatura || it.NOMENCLATURA },
    { label: "Carga", get: (it) => it.carga || it.CARGA },
    { label: "Velocidad", get: (it) => it.velocidad || it.VELOCIDAD },
    { label: "Categoría", get: (it) => it.categoria || it.CATEGORIA },
    { label: "Segmento", get: (it) => it.segmento || it.SEGMENTO },
    { label: "Aplicación", get: (it) => it.aplicacion || it.APLICACION },
    { label: "Eje", get: (it) => it.eje || it.EJE },
    { label: "Observaciones", get: (it) => it.comentarios || it.OBSERVACIONES },
];

/* Roles del flujo MDM (id_rol → nombre) */
const NOMBRES_ROL = {
    1: "Comercial",
    2: "Ventas",
    3: "Tecnico",
    4: "Marketing",
    5: "Compras",
    6: "Bodega",
};

/* Cada fase la ejecuta un rol concreto: el mapeo se corresponde con
   comentariosRol5 → fase 1, comentariosRol3 → fase 2, comentariosRol4 → fase 3,
   y la aprobación final (fase 4) la hace jefatura. */
const NOMBRES_FASE = {
    1: `Creación (${NOMBRES_ROL[5]})`,
    2: `Revisión técnica (${NOMBRES_ROL[3]})`,
    3: `Imágenes (${NOMBRES_ROL[4]})`,
    4: `Aprobación (${NOMBRES_ROL[1]})`,
};

/* Bandera "Es nuevo" del ítem. Antes se derivaba siempre de !fueRechazado;
   ahora el rol 5 la marca a mano con un checkbox. El fallback mantiene el
   comportamiento anterior para los ítems que aún no traen el campo. */
const esNuevo = (item) =>
    item?.isNew !== undefined && item?.isNew !== null
        ? Boolean(item.isNew)
        : !item?.fueRechazado;

/* Bandera "Visible EasySales" del ítem. Por defecto true (equivalente al
   "SI" que el export SAP enviaba siempre en U_MA_ITM_EASY antes de existir
   este checkbox), así los ítems ya cargados sin el campo no cambian de
   comportamiento. */
const esVisibleEasySales = (item) =>
    item?.visibleEasySales !== undefined && item?.visibleEasySales !== null
        ? Boolean(item.visibleEasySales)
        : true;

// Se movió calcularCodigoBarras dentro del componente para usar el estado dinámico

function Llantas() {
    const { theme } = useTheme();
    const { user } = useAuthContext();
    const [mapeoMarcas, setMapeoMarcas] = useState([]);
    const [caracteristicasMDM, setCaracteristicasMDM] = useState({});
    // Combinaciones marca -> proveedor -> procedencia por empresa y línea de negocio,
    // desde core.dim_marca_proveedor_procedencia (DWH postgres). Reemplaza a MARCAS_POR_EMPRESA
    // y a ListarProveedores como origen de datos para el MDM de Llantas/Llantas Moto.
    const [marcaProveedorProcedencia, setMarcaProveedorProcedencia] = useState([]);


    useEffect(() => {
        const fetchMapeo = async () => {
            try {
                const data = await getNeumaticosDWH();
                setMapeoMarcas(data || []);
            } catch (error) {
                console.error("Error fetching mapeo marcas:", error);
            }
        };
        fetchMapeo();
    }, []);

    useEffect(() => {
        const fetchMarcaProveedorProcedencia = async () => {
            try {
                const data = await getMarcaProveedorProcedencia();
                setMarcaProveedorProcedencia(data || []);
            } catch (error) {
                console.error("Error fetching marca-proveedor-procedencia:", error);
            }
        };
        fetchMarcaProveedorProcedencia();
    }, []);

    useEffect(() => {
        const fetchCaracteristicas = async () => {
            try {
                const data = await getItemsCaracteristicas();
                setCaracteristicasMDM(data || {});
            } catch (error) {
                console.error("Error fetching caracteristicas:", error);
            }
        };
        fetchCaracteristicas();
    }, []);

    // Tabla CODIGO LETRA (alfabeto español, incluye Ñ y el dígrafo CH)
    const CODIGO_LETRA_DISENO = {
        A: "01", B: "02", C: "03", D: "04", E: "05", F: "06", G: "07", H: "08",
        I: "09", J: "10", K: "11", L: "12", M: "13", N: "14", "Ñ": "15", O: "16",
        P: "17", Q: "18", R: "19", S: "20", T: "21", U: "22", V: "23", W: "24",
        X: "25", Y: "26", Z: "27", CH: "28",
    };

    /* Segmento DISEÑO del código de barras:
       1) solo se considera la PRIMERA PALABRA del diseño (separada por espacios);
          cualquier palabra siguiente se descarta por completo
       2) esa primera palabra se limpia de caracteres especiales/puntuación (deja
          solo A-Z/0-9/Ñ)
       3) si la palabra limpia EMPIEZA con una letra (o el dígrafo CH), esa letra se
          reemplaza por su código de CODIGO_LETRA_DISENO y se toman solo las 3
          posiciones siguientes de esa misma palabra (se rellena con "0" si la
          palabra no alcanza esas 3 posiciones); el resto de la palabra, si lo hay,
          se desecha
       4) si la palabra limpia NO empieza con una letra (arranca con dígito, ej.
          "207A"), el segmento es "00" + esa palabra completa — no se busca ninguna
          letra más adelante en la cadena para reemplazarla
       Ej: "BLITZK SPT01" -> primera palabra "BLITZK" -> B=02 -> "02" + "LIT" = "02LIT"
           (el resto "ZK" de la primera palabra y la segunda palabra "SPT01" se descartan)
       Ej: "KS-062" -> primera palabra limpia "KS062" -> K=11 -> "11" + "S06" = "11S06"
       Ej: "207A" -> primera palabra limpia "207A" (no empieza con letra) -> "00207A" */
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


    const calcularCodigoBarras = useCallback((item) => {
        if (!item) return "";

        const mapping = mapeoMarcas.find(m =>
            String(m.marca || "").toUpperCase() === String(item.marca || "").toUpperCase() &&
            String(m.tipo || "").toUpperCase() === String(item.tipo || "").toUpperCase()
        );
        const codMarca = mapping ? mapping.valor : "0000";

        const tieneDatos = Boolean(
            item.marca || item.diseño || item.letraDiseño || item.colorLetra ||
            item.rin || item.ancho || item.serie || item.lonas
        );
        if (!tieneDatos) return "";

        const parsed = item.parsedData || {};
        const limpiar = (valor, relleno) => {
            if (valor === undefined || valor === null) return relleno;
            const texto = String(valor).trim();
            if (texto === "" || texto === "UF") return relleno;
            return texto;
        };

        // El rin de camión/agrícola usa medios números (17.5, 22.5, 24.5...) y el
        // punto SÍ va en el código. Solo se recorta una letra final si trae sufijo.
        let rin = limpiar(item.rin, limpiar(parsed.rin, "00")).toUpperCase();
        if (/[A-Z]$/.test(rin)) rin = rin.slice(0, -1);

        const ancho = limpiar(item.ancho, limpiar(parsed.ancho, "00"));
        const alto = limpiar(item.serie, limpiar(parsed.serie, "00"));
        const lonas = limpiar(item.lonas, limpiar(parsed.lonas, "00")).padStart(2, "0").slice(0, 2);

        const diseñoSegmento = construirSegmentoDiseño(item.diseño);
        const letraDiseño = String(item.letraDiseño || "00").trim().toUpperCase();
        const colorLetra = String(item.colorLetra || "00").trim().toUpperCase();

        // DEFINEMARCA+RIN+ANCHO+ALTO+PR+[CODIGO_LETRA+DISEÑO_SIN_1RA_LETRA]+LETRADEDISEÑOS+COLORDELETRA
        return `${codMarca}${rin}${ancho}${alto}${lonas}${diseñoSegmento}${letraDiseño}${colorLetra}`
            .toUpperCase()
            .replace(/\s+/g, "");
    }, [mapeoMarcas]);
    const isDark = theme?.name === 'dark';

    const handleNumericInput = (value) => value.replace(/[^0-9]/g, "");
    const handleDecimalInput = (value) => {
        let val = value.replace(/[^0-9.]/g, "");
        if (val.startsWith(".")) val = "0" + val;
        const parts = val.split(".");
        if (parts.length > 2) val = parts[0] + "." + parts.slice(1).join("");
        return val;
    };

    const handleRinSerieAncho = (value) => {
        let v = value.replace(/[^0-9.]/g, "");
        if (v.startsWith(".")) v = "0" + v;
        const parts = v.split(".");
        if (parts.length > 2) v = parts[0] + "." + parts.slice(1).join("");
        if (parts.length === 2 && parts[1].length > 2) v = parts[0] + "." + parts[1].substring(0, 3);
        return v;
    };

    const handleOneDecimalInput = (value) => {
        let v = value.replace(/[^0-9.]/g, "");
        if (v.startsWith(".")) v = "0" + v;
        const parts = v.split(".");
        if (parts.length > 2) v = parts[0] + "." + parts.slice(1).join("");
        if (parts.length === 2 && parts[1].length > 1) v = parts[0] + "." + parts[1].substring(0, 1);
        return v;
    };

    const handleCargaInput = (value) => {
        let v = value.replace(/[^0-9/]/g, "");
        if (v.includes("/")) {
            const parts = v.split("/");
            const before = parts[0];
            if (before.length < 2) return before;
            return before + "/" + parts.slice(1).join("").replace(/\//g, "");
        }
        return v;
    };

    const handleVelocidadInput = (value) => value.replace(/[^A-Za-z]/g, "").substring(0, 1).toUpperCase();


    let rolPrincipal = null;
    let idRolPrincipal = null;
    let opcionesLineasPermitidas = [];
    let opcionesEmpresasPermitidas = [];

    const [diccionarioEmpresas, setDiccionarioEmpresas] = useState({});

    useEffect(() => {
        const fetchEmpresas = async () => {
            try {
                const resp = await getEmpresasDWH();
                const dict = {};
                resp.forEach(emp => {
                    const nombre = emp.EMPRESA;
                    const id = EMPRESA_NOMBRE_A_ID_LEGACY[nombre] || nombre;
                    dict[id] = nombre;
                });
                setDiccionarioEmpresas(dict);
            } catch (error) {
                console.error("Error fetching empresas:", error);
            }
        };
        fetchEmpresas();
    }, []);

    // Catálogo "Color Letra" (portal_empresarial.color_letra_llanta). Antes era la constante
    // fija OPTIONS_COLOR_LETRA; ahora es editable en base de datos.
    const [opcionesColorLetra, setOpcionesColorLetra] = useState([]);

    useEffect(() => {
        const fetchColorLetra = async () => {
            try {
                const resp = await getColorLetraLlanta();
                setOpcionesColorLetra(resp.map(c => ({ value: c.CLT_CODIGO, label: c.CLT_CODIGO })));
            } catch (error) {
                console.error("Error fetching color letra llanta:", error);
            }
        };
        fetchColorLetra();
    }, []);



    if (user?.CONTEXTOS && Array.isArray(user.CONTEXTOS)) {
        const contextoMDM = user.CONTEXTOS.find(ctx => ctx.RECURSO === 'mdm.llantas');
        if (contextoMDM && contextoMDM.ID_ROL) {
            const nombreRol = DICCIONARIO_ROLES[contextoMDM.ID_ROL];
            if (nombreRol) {
                rolPrincipal = nombreRol;
                idRolPrincipal = contextoMDM.ID_ROL;
            }
            if (contextoMDM.ALCANCE && Array.isArray(contextoMDM.ALCANCE.LINEAS)) {
                opcionesLineasPermitidas = contextoMDM.ALCANCE.LINEAS
                    .map(codigo => DICCIONARIO_LINEAS[codigo])
                    .filter(Boolean)
                    .map(nombre => ({ value: nombre, label: nombre }));
            }
            if (contextoMDM.ALCANCE && Array.isArray(contextoMDM.ALCANCE.EMPRESAS)) {
                opcionesEmpresasPermitidas = contextoMDM.ALCANCE.EMPRESAS
                    .map(id => ({ value: id, label: diccionarioEmpresas[id] }))
                    .filter(opt => opt.label);
            }
        }
    }

    const [items, setItems] = useState([]);
    const [isSubmitting, setIsSubmitting] = useState(false);
    const fileInputRef = useRef(null);
    const debounceTimeouts = useRef({});
    // Resultado de verificar si el diseño (MARCA + DISEÑO) ya tiene imagen en storage,
    // indexado por "MARCA|DISEÑO", para no pedirle al coordinador (rol 4) que la vuelva a subir.
    const [imagenesDisenioExistente, setImagenesDisenioExistente] = useState({});
    // Diseños cuya verificación contra el backend todavía está en curso: mientras esté aquí,
    // el input de subida se bloquea para no subir una imagen antes de saber si ya existía una.
    const [disenioVerificando, setDisenioVerificando] = useState({});
    const disenioCheckEnCurso = useRef(new Set());

    const handleDownloadTemplate = () => {
        if (!lineaSeleccionada) return;
        const headers = COLUMNAS_PLANTILLA.map(c => c.header);
        const ws = XLSX.utils.aoa_to_sheet([headers]);
        ws["!cols"] = COLUMNAS_PLANTILLA.map(c => ({ wch: c.ancho }));
        const wb = XLSX.utils.book_new();
        XLSX.utils.book_append_sheet(wb, ws, "Plantilla");
        const fileName = `plantilla_importacion_${lineaSeleccionada.label.toLowerCase().replace(/\s+/g, '_')}.xlsx`;
        XLSX.writeFile(wb, fileName);
    };

    const handleImportExcel = (e) => {
        if (!lineaSeleccionada) {
            toast.error("Por favor, seleccione una línea de negocio primero.");
            return;
        }
        const file = e.target.files[0];
        if (!file) return;

        const reader = new FileReader();
        reader.onload = async (evt) => {
            try {
                const bstr = evt.target.result;
                const wb = XLSX.read(bstr, { type: 'binary' });
                const wsname = wb.SheetNames[0];
                const ws = wb.Sheets[wsname];
                const data = XLSX.utils.sheet_to_json(ws);

                if (data.length === 0) {
                    toast.info("El archivo Excel está vacío.");
                    return;
                }

                const baseItems = data.map(row => {
                    const leer = (header) => String(valorPlantilla(row, header)).trim().toUpperCase();

                    const nombreEmpresa = leer("EMPRESA");
                    let idEmpresa = Object.keys(diccionarioEmpresas).find(
                        key => diccionarioEmpresas[key].trim().toUpperCase() === nombreEmpresa
                    ) || "";

                    let marcaImportada = leer("MARCA");

                    if (idEmpresa) {
                        if (esLlantas) {
                            // Marca válida = existe en dim_marca_proveedor_procedencia para esta empresa+línea.
                            const marcasValidas = getFilasMarcaProveedorProcedencia(diccionarioEmpresas[idEmpresa], lineaSeleccionada.value)
                                .map(f => String(f.DMPP_MARCA || "").toUpperCase());
                            if (!marcasValidas.includes(marcaImportada)) {
                                marcaImportada = "";
                            }
                        } else {
                            const companyName = String(diccionarioEmpresas[idEmpresa]).trim().toUpperCase();
                            const matchKey = Object.keys(MARCAS_POR_EMPRESA).find(key =>
                                companyName === key || companyName.includes(key) || key.includes(companyName)
                            );
                            const allowedMarcas = matchKey ? MARCAS_POR_EMPRESA[matchKey] : [];
                            const marcaEsValida = allowedMarcas.some(b => b.toUpperCase() === marcaImportada);

                            if (!marcaEsValida && lineaSeleccionada.value !== 'LLANTAS MOTO') {
                                marcaImportada = "";
                            }
                        }
                    } else {
                        idEmpresa = "";
                        marcaImportada = "";
                    }

                    const nombre = leer("NOMBRE");

                    return {
                        id: Date.now() + Math.random(),
                        linea: lineaSeleccionada.value,
                        idEmpresa: idEmpresa,
                        descripcionRol5: nombre,
                        descripcion: nombre,
                        codigoProveedor: leer("CODIGO_PROVEEDOR"),
                        proveedorNombreImportado: String(valorPlantilla(row, "PROVEEDOR") || "").trim(),
                        proveedor: "", // se resuelve más abajo contra el listado real de proveedores de la empresa
                        procedenciaImportada: String(valorPlantilla(row, "PROCEDENCIA") || "").trim(),
                        procedencia: "", // se resuelve más abajo (Llantas/Llantas Moto)
                        nombreExtranjero: leer("DESCRIPCION_PROVEEDOR"),
                        partidaArancelaria: leer("PARTIDA_ARANCELARIA"),
                        diseño: leer("DISENIO").slice(0, 20),
                        letraDiseño: leer("LETRA_DISENIO"),
                        colorLetra: leer("COLOR_LETRA"),
                        codigo: leer("CODIGO_BARRAS"), // si no viene, más abajo se calcula
                        isNew: interpretarFlagBooleano(valorPlantilla(row, "ES_NUEVO")),
                        visibleEasySales: interpretarFlagBooleano(valorPlantilla(row, "VISIBLE_EASYSALES")),
                        marca: marcaImportada,
                        tipo: leer("TIPO"),
                        comentarios: leer("COMENTARIOS")
                    };
                });

                if (esLlantas) {
                    // Resolver Proveedor y Procedencia contra core.dim_marca_proveedor_procedencia,
                    // igual que los selectores en cascada de la tabla.
                    baseItems.forEach(it => {
                        if (!it.marca) return;
                        if (it.proveedorNombreImportado) {
                            const opcionesProveedor = getProveedorOptions(it.idEmpresa, it.marca);
                            const matchProveedor = opcionesProveedor.find(
                                o => String(o.label).trim().toUpperCase() === it.proveedorNombreImportado.toUpperCase()
                            );
                            it.proveedor = matchProveedor ? matchProveedor.value : "";
                        }
                        if (it.proveedor) {
                            const opcionesProcedencia = getProcedenciaOptions(it.idEmpresa, it.marca, it.proveedor);
                            if (it.procedenciaImportada) {
                                const matchProcedencia = opcionesProcedencia.find(
                                    o => String(o.label).trim().toUpperCase() === it.procedenciaImportada.toUpperCase()
                                );
                                it.procedencia = matchProcedencia ? matchProcedencia.value : "";
                            } else if (opcionesProcedencia.length === 1) {
                                it.procedencia = opcionesProcedencia[0].value;
                            }
                        }
                    });

                    // Partida arancelaria: ya no es un valor libre del Excel, se deriva del tipo
                    // (core.dim_partidas_arancelarias). Si el tipo tiene una sola partida válida se
                    // usa esa; si tiene más de una, se respeta la del Excel solo si es una opción
                    // válida para ese tipo, y si no se limpia (se completa manualmente en la tabla).
                    baseItems.forEach(it => {
                        const opcionesPartida = getPartidaArancelariaOptionsForTipo(it.tipo);
                        if (opcionesPartida.length === 1) {
                            it.partidaArancelaria = opcionesPartida[0].value;
                        } else if (opcionesPartida.length > 1) {
                            const matchPartida = opcionesPartida.find(o => o.value === it.partidaArancelaria);
                            it.partidaArancelaria = matchPartida ? matchPartida.value : "";
                        } else {
                            it.partidaArancelaria = "";
                        }
                    });
                } else {
                    // Resolver "Proveedor" (selección real, distinta de Código Proveedor libre)
                    // contra el listado de proveedores de cada empresa, igual que hace el
                    // selector de la tabla. Solo se consulta una vez por empresa presente en el archivo.
                    const empresasAResolver = Array.from(new Set(baseItems.map(it => it.idEmpresa).filter(Boolean)));
                    const proveedoresPorEmpresaImportados = {};
                    for (const idEmp of empresasAResolver) {
                        const codigoEmpresaProveedor = getCodigoProveedorEmpresa(idEmp);
                        if (!codigoEmpresaProveedor) continue;
                        try {
                            const proveedoresResp = await ListarProveedores(codigoEmpresaProveedor);
                            proveedoresPorEmpresaImportados[idEmp] = Array.isArray(proveedoresResp)
                                ? proveedoresResp.map(({ value, name }) => ({ value, label: name }))
                                : [];
                        } catch (err) {
                            console.error(`Error al obtener proveedores para importar (empresa ${idEmp}):`, err);
                            proveedoresPorEmpresaImportados[idEmp] = [];
                        }
                    }
                    baseItems.forEach(it => {
                        if (!it.proveedorNombreImportado) return;
                        const opciones = proveedoresPorEmpresaImportados[it.idEmpresa] || [];
                        const match = opciones.find(o => String(o.label).trim().toUpperCase() === it.proveedorNombreImportado.toUpperCase());
                        it.proveedor = match ? match.value : "";
                    });
                }

                // Ejecutar parseLlantas para los ítems importados
                const descripciones = baseItems.map(it => it.descripcion);
                let parsedResults = [];
                if (descripciones.length > 0) {
                    try {
                        parsedResults = await parseLlantas(descripciones, lineaSeleccionada.value === 'LLANTAS' ? lineaSeleccionada.value : 'LLANTAS_MOTO');
                    } catch (err) {
                        console.error("Error parsing llantas on import:", err);
                    }
                }

                const newItems = baseItems.map((it, index) => {
                    const parsed = parsedResults[index] || {};
                    const baseName = parsed.NOMBRE || it.descripcion;
                    const itemWithParsed = {
                        ...it,
                        nombreSistemaBase: baseName,
                        nombreSistema: calcularNombreSistemaFinal(baseName, it.colorLetra, esNuevo(it), it.marca),
                        parsedData: parsed
                    };
                    delete itemWithParsed.proveedorNombreImportado;
                    delete itemWithParsed.procedenciaImportada;
                    return {
                        ...itemWithParsed,
                        codigo: it.codigo ? it.codigo : calcularCodigoBarras(itemWithParsed) // <-- Prioriza el del Excel, si no viene lo calcula
                    };
                });

                setItems(prev => [...prev, ...newItems]);
                toast.success(`${newItems.length} ítems importados correctamente.`);
            } catch (error) {
                console.error("Error importando Excel:", error);
                toast.error("Error al leer el archivo Excel.");
            }
            if (fileInputRef.current) fileInputRef.current.value = "";
        };
        reader.readAsBinaryString(file);
    };
    const [selectedItemIds, setSelectedItemIds] = useState(new Set());
    const [currentItemIndex, setCurrentItemIndex] = useState(0); // Para visualización Rol 1
    const [isRejectModalOpen, setIsRejectModalOpen] = useState(false);
    const [rejectTargetRoles, setRejectTargetRoles] = useState(new Set());
    const [rejectObservations, setRejectObservations] = useState({});
    const [itemToReject, setItemToReject] = useState(null);
    const [isViewReasonModalOpen, setIsViewReasonModalOpen] = useState(false);
    const [detalleItem, setDetalleItem] = useState(null);
    // Actualización de imágenes de un producto ya aprobado (rol 4), desde el modal de Detalle:
    // { webp: bool, png: bool } indica si hay una subida en curso para ese tipo de imagen.
    const [subiendoImagenDetalle, setSubiendoImagenDetalle] = useState({ webp: false, png: false });
    const [selectedRejectionReason, setSelectedRejectionReason] = useState("");
    const [isReviewModalOpen, setIsReviewModalOpen] = useState(false);
    const [itemsToReview, setItemsToReview] = useState([]);
    const [selectedItemsToReviewIds, setSelectedItemsToReviewIds] = useState(new Set());
    const [searchTermReview, setSearchTermReview] = useState("");
    const [isSAPModalOpen, setIsSAPModalOpen] = useState(false);
    // Mensaje de "ya existe" por ítem (id local), mostrado en rojo bajo el Nombre del
    // sistema cuando el backend rechaza el envío a revisión por duplicado (Código de
    // Barras o Código Proveedor ya creados, sea en el MDM o ya aprobados en el DWH).
    const [erroresEnvioPorId, setErroresEnvioPorId] = useState({});
    const [approvedItems, setApprovedItems] = useState([]);
    const [isSAPExportModalOpen, setIsSAPExportModalOpen] = useState(false);
    const [selectedApprovedItemIds, setSelectedApprovedItemIds] = useState(new Set());
    const [approvedItemsForExport, setApprovedItemsForExport] = useState([]);
    const [isSyncingSap, setIsSyncingSap] = useState(false);
    const [searchTermExport, setSearchTermExport] = useState("");

    // Sección "Sin aprobar / Aprobados": pestaña activa, buscador compartido entre ambas y
    // estado de refresco (spinner del botón mientras fetchItems está en curso).
    // Aprobación comercial (rol 1): bloquea los botones mientras se aprueba/rechaza un ítem.
    const [isProcessingRol1, setIsProcessingRol1] = useState(false);
    const [tabAprobados, setTabAprobados] = useState("sinAprobar");
    const [searchTermAprobados, setSearchTermAprobados] = useState("");
    const [isRefrescandoAprobados, setIsRefrescandoAprobados] = useState(false);
    // Todos los ítems no aprobados de la línea (cualquier fase), independiente de lo que el rol
    // actual tenga filtrado en `items` para trabajar. Alimenta solo la pestaña "Sin aprobar".
    const [itemsSinAprobarTodos, setItemsSinAprobarTodos] = useState([]);

    const filteredItemsToReview = useMemo(() => {
        if (!searchTermReview) return itemsToReview;
        const lowSearch = searchTermReview.toLowerCase();
        return itemsToReview.filter(item =>
            String(item.DIT_NOMBRE || "").toLowerCase().includes(lowSearch) ||
            String(item.DIT_NUEVOIDENTIFICADOR || "").toLowerCase().includes(lowSearch) ||
            String(item.DIT_DISENIO || "").toLowerCase().includes(lowSearch) ||
            String(item.DIT_MARCA || "").toLowerCase().includes(lowSearch)
        );
    }, [itemsToReview, searchTermReview]);

    const filteredApprovedItemsForExport = useMemo(() => {
        if (!searchTermExport) return approvedItemsForExport;
        const lowSearch = searchTermExport.toLowerCase();
        return approvedItemsForExport.filter(item =>
            String(item.EMPRESA || "").toLowerCase().includes(lowSearch) ||
            String(item.CODIGO_SAP || "").toLowerCase().includes(lowSearch) ||
            String(item.DESCRIPCION || "").toLowerCase().includes(lowSearch)
        );
    }, [approvedItemsForExport, searchTermExport]);

    /* Paginación de los modales "Seleccionar ítems para revisar" y "Exportar ítems
       aprobados a SAP": renderizar de una sola vez listas grandes (DWH, histórico de
       aprobados) rompía la tabla, así que solo se pinta una página a la vez. */
    const ITEMS_POR_PAGINA_MODAL = 20;
    const [paginaReview, setPaginaReview] = useState(1);
    const [paginaExport, setPaginaExport] = useState(1);

    useEffect(() => { setPaginaReview(1); }, [searchTermReview, itemsToReview]);
    useEffect(() => { setPaginaExport(1); }, [searchTermExport, approvedItemsForExport]);

    const totalPaginasReview = Math.max(1, Math.ceil(filteredItemsToReview.length / ITEMS_POR_PAGINA_MODAL));
    const itemsToReviewPaginados = filteredItemsToReview.slice(
        (paginaReview - 1) * ITEMS_POR_PAGINA_MODAL,
        paginaReview * ITEMS_POR_PAGINA_MODAL,
    );

    const totalPaginasExport = Math.max(1, Math.ceil(filteredApprovedItemsForExport.length / ITEMS_POR_PAGINA_MODAL));
    const approvedItemsForExportPaginados = filteredApprovedItemsForExport.slice(
        (paginaExport - 1) * ITEMS_POR_PAGINA_MODAL,
        paginaExport * ITEMS_POR_PAGINA_MODAL,
    );

    // Selector global para el nuevo ítem
    const [lineaSeleccionada, setLineaSeleccionada] = useState(null);
    const esLlantas = lineaSeleccionada?.value === "LLANTAS" || lineaSeleccionada?.value === "LLANTAS MOTO";
    const esLubricantes = lineaSeleccionada?.value === "LUBRICANTES";
    const esHerramientas = lineaSeleccionada?.value === "HERRAMIENTAS";

    useEffect(() => { setSearchTermAprobados(""); }, [lineaSeleccionada]);

    // Proveedores por empresa (rol 5): la empresa se selecciona por fila, así que se cachean por código de empresa.
    const [proveedoresPorEmpresa, setProveedoresPorEmpresa] = useState({});
    const proveedoresEnCargaRef = useRef(new Set());

    const asegurarProveedoresEmpresa = useCallback((codigoEmpresa) => {
        if (!codigoEmpresa || proveedoresPorEmpresa[codigoEmpresa] || proveedoresEnCargaRef.current.has(codigoEmpresa)) return;
        proveedoresEnCargaRef.current.add(codigoEmpresa);
        ListarProveedores(codigoEmpresa)
            .then((data) => {
                const opciones = Array.isArray(data) ? data.map(({ value, name }) => ({ value, label: name })) : [];
                setProveedoresPorEmpresa(prev => ({ ...prev, [codigoEmpresa]: opciones }));
            })
            .catch((error) => {
                console.error(`Error al obtener proveedores para empresa ${codigoEmpresa}:`, error);
                setProveedoresPorEmpresa(prev => ({ ...prev, [codigoEmpresa]: [] }));
            })
            .finally(() => {
                proveedoresEnCargaRef.current.delete(codigoEmpresa);
            });
    }, [proveedoresPorEmpresa]);

    const getCodigoProveedorEmpresa = useCallback((idEmpresaFila) => {
        const nombreEmpresa = diccionarioEmpresas[idEmpresaFila];
        if (!nombreEmpresa) return undefined;
        return CODIGO_EMPRESA_PROVEEDORES[String(nombreEmpresa).trim().toUpperCase()];
    }, [diccionarioEmpresas]);

    // Cuando se selecciona/carga la empresa de una fila (rol 5), se asegura la lista de proveedores de esa empresa.
    useEffect(() => {
        if (idRolPrincipal !== 5 && idRolPrincipal !== 1) return;
        items.forEach(it => {
            if (it.linea !== lineaSeleccionada?.value) return;
            const codigoEmpresa = getCodigoProveedorEmpresa(it.idEmpresa);
            if (codigoEmpresa) asegurarProveedoresEmpresa(codigoEmpresa);
        });
    }, [items, idRolPrincipal, lineaSeleccionada, getCodigoProveedorEmpresa, asegurarProveedoresEmpresa]);

    if (idRolPrincipal === 5 && lineaSeleccionada?.value === "LLANTAS MOTO") {
        // Solo se muestran las empresas que tienen al menos una combinación activa
        // marca/proveedor/procedencia configurada para LLANTAS MOTO.
        const empresasConLlantasMoto = new Set(
            marcaProveedorProcedencia
                .filter(row =>
                    row.DMPP_ACTIVO !== false &&
                    String(row.DMPP_LINEA_NEGOCIO || "").trim().toUpperCase() === "LLANTAS MOTO"
                )
                .map(row => String(row.DMPP_EMPRESA || "").trim().toUpperCase())
        );
        opcionesEmpresasPermitidas = opcionesEmpresasPermitidas.filter(opt =>
            opt.label && empresasConLlantasMoto.has(String(opt.label).trim().toUpperCase())
        );
    }

    const fetchItems = useCallback(async () => {
        if (idRolPrincipal && lineaSeleccionada) {
            try {
                const rawData = await getItemsByRole(idRolPrincipal, lineaSeleccionada.value);
                if (rawData) {
                    const data = rawData;
                    let processedItems = data;

                    // Vista informativa de la pestaña "Sin aprobar": TODOS los ítems no aprobados de
                    // la línea, sin importar en qué fase estén ni si son accionables para el rol
                    // actual (a diferencia de `items`, que cada rol filtra a solo lo que le toca
                    // revisar/corregir). Se conserva el objeto crudo (...it) para que el modal de
                    // Detalle pueda leer todos sus campos por el fallback SCREAMING_SNAKE de CAMPOS_DETALLE.
                    const todosNoAprobados = data.filter(it => !it.APROBADO_MDM).map(it => ({
                        ...it,
                        id: it.ID,
                        linea: normalizarLinea(it.LINEA_NEGOCIO) || lineaSeleccionada.value,
                        idEmpresa: Object.keys(diccionarioEmpresas).find(k => diccionarioEmpresas[k] === it.EMPRESA) || "",
                        codigo: it.CODIGO_BARRAS || "",
                        marca: it.MARCA || "",
                        diseño: it.DISENIO || "",
                        nombreSistema: it.DESCRIPCION || it.NOMBRE || "",
                        comentarios: it.OBSERVACIONES || "",
                        fueRechazado: Array.isArray(it.FASES) && it.FASES.some(f => f.RECHAZO),
                    }));
                    setItemsSinAprobarTodos(todosNoAprobados);

                    if (idRolPrincipal === 3) {
                        const filtered = data.filter(it =>
                            it.APROBADO_MDM ||
                            it.FASE_ACTUAL == 2 ||
                            (it.FASES && Array.isArray(it.FASES) && it.FASES.some(f => f.FASE == 2 && f.RECHAZO))
                        );

                        let parsedResults = [];
                        if (esLlantas && filtered.length > 0) {
                            const descripciones = filtered.map(it => it.DESCRIPCION || "");
                            try {
                                parsedResults = await parseLlantas(descripciones, lineaSeleccionada.value === 'LLANTAS' ? lineaSeleccionada.value : 'LLANTAS_MOTO');
                            } catch (err) {
                                console.error("Error parsing llantas:", err);
                            }
                        }

                        processedItems = filtered.map((it, index) => {
                            const fase2 = it.FASES?.find(f => f.FASE === 2);
                            const parsed = parsedResults[index] || {};
                            return {
                                ...it,
                                id: it.ID,
                                linea: normalizarLinea(it.LINEA_NEGOCIO) || lineaSeleccionada.value,
                                diseño: parsed.diseno || it.DISENIO || "",
                                rin: parsed.rin || it.RIN || "",
                                serie: parsed.serie || it.SERIE || "",
                                lonas: parsed.lonas || it.LONAS || "",
                                ancho: parsed.ancho || it.ANCHO || "",
                                nomenclatura: parsed.tipo_medida || it.NOMENCLATURA || "",
                                carga: parsed.carga || it.CARGA || "",
                                velocidad: parsed.velocidad || it.VELOCIDAD || "",
                                categoria: it.CATEGORIA || "",
                                segmento: it.SEGMENTO || "",
                                aplicacion: parsed.Aplicacion || it.APLICACION || "",
                                eje: it.EJE || "",
                                comentarios: it.OBSERVACIONES || "",
                                descripcion: it.DESCRIPCION || "",
                                marca: parsed.marca || it.MARCA || "",
                                fueRechazado: fase2 ? fase2.RECHAZO : false,
                                motivoRechazo: fase2 ? fase2.MOTIVO_RECHAZO : ""
                            };
                        });
                    } else if (idRolPrincipal === 4) {
                        processedItems = data.filter(it =>
                            it.APROBADO_MDM ||
                            it.FASE_ACTUAL === 3 ||
                            (it.FASES && it.FASES.some(f => f.FASE === 3 && f.RECHAZO))
                        ).map(it => {
                            const fase3 = it.FASES?.find(f => f.FASE === 3);
                            return {
                                ...it,
                                id: it.ID,
                                linea: normalizarLinea(it.LINEA_NEGOCIO) || lineaSeleccionada.value,
                                codigo: it.CODIGO_BARRAS || "",
                                marca: it.MARCA || "",
                                diseño: it.DISENIO || "",
                                descripcion: it.DESCRIPCION || "",
                                comentarios: it.OBSERVACIONES || "",
                                fueRechazado: fase3 ? fase3.RECHAZO : false,
                                motivoRechazo: fase3 ? fase3.MOTIVO_RECHAZO : ""
                            };
                        });
                    } else if (idRolPrincipal === 5) {
                        const filtered = data.filter(it =>
                            it.APROBADO_MDM ||
                            it.FASES?.some(f => f.FASE === 1 && f.RECHAZO)
                        );

                        const descripciones = filtered.map(it => it.DESCRIPCION || "");
                        let parsedResults = [];
                        if (descripciones.length > 0) {
                            try {
                                parsedResults = await parseLlantas(descripciones, lineaSeleccionada.value === 'LLANTAS' ? lineaSeleccionada.value : 'LLANTAS_MOTO');
                            } catch (err) {
                                console.error("Error parsing llantas (Rol 5):", err);
                            }
                        }

                        processedItems = filtered.map((it, index) => {
                            const fase1 = it.FASES?.find(f => f.FASE === 1);
                            const parsed = parsedResults[index] || {};
                            // Si el backend aún no devuelve ES_NUEVO se deja sin definir,
                            // para que esNuevo() siga aplicando el fallback de siempre.
                            const banderaNueva = it.ES_NUEVO !== undefined && it.ES_NUEVO !== null
                                ? Boolean(it.ES_NUEVO)
                                : undefined;
                            // Mismo criterio que ES_NUEVO: sin valor del backend, esVisibleEasySales() aplica el fallback (true)
                            const banderaVisibleEasySales = it.VISIBLE_EASYSALES !== undefined && it.VISIBLE_EASYSALES !== null
                                ? Boolean(it.VISIBLE_EASYSALES)
                                : undefined;
                            const itemWithBase = {
                                ...it,
                                isNew: banderaNueva,
                                visibleEasySales: banderaVisibleEasySales,
                                id: it.ID,
                                linea: normalizarLinea(it.LINEA_NEGOCIO) || lineaSeleccionada.value,
                                idEmpresa: Object.keys(diccionarioEmpresas).find(k => diccionarioEmpresas[k] === it.EMPRESA) || "",
                                descripcionRol5: it.DESCRIPCION || "",
                                descripcion: it.DESCRIPCION || "",
                                parsedData: parsed,
                                nombreSistemaBase: parsed.NOMBRE || it.DESCRIPCION || "",
                                nombreSistema: calcularNombreSistemaFinal(parsed.NOMBRE || it.DESCRIPCION || "", it.COLOR_LETRA || "", banderaNueva ?? false, it.MARCA || ""),
                                codigoProveedor: it.CODIGO_PROVEEDOR || "",
                                proveedor: it.ID_PROVEEDOR || "",
                                procedencia: it.PROCEDENCIA || "",
                                nombreExtranjero: it.NOMBRE_EXTRAN_G || it.NOMBRE_EXTRANJERO || "",
                                partidaArancelaria: it.PARTIDA_ARANCELARIA || "",
                                tipo: it.TIPO || "",
                                marca: it.MARCA || "",
                                diseño: it.DISENIO || "",
                                letraDiseño: it.LETRA_DISENIO || "",
                                colorLetra: it.COLOR_LETRA || "",
                                comentarios: it.OBSERVACIONES || "",
                                fueRechazado: fase1 ? fase1.RECHAZO : false,
                                motivoRechazo: fase1 ? fase1.MOTIVO_RECHAZO : ""
                            };
                            return {
                                ...itemWithBase,
                                codigo: it.CODIGO_BARRAS || calcularCodigoBarras(itemWithBase)
                            };
                        });
                    } else if (idRolPrincipal === 1) {
                        processedItems = data.filter(it => it.FASE_ACTUAL === 4 && (!it.FASES || !it.FASES.some(f => f.RECHAZO))).map(it => {
                            const f1 = it.FASES?.find(f => f.FASE === 1);
                            const f2 = it.FASES?.find(f => f.FASE === 2);
                            const f3 = it.FASES?.find(f => f.FASE === 3);

                            return {
                                ...it,
                                id: it.ID,
                                linea: normalizarLinea(it.LINEA_NEGOCIO) || lineaSeleccionada.value,
                                idEmpresa: Object.keys(diccionarioEmpresas).find(k => diccionarioEmpresas[k] === it.EMPRESA) || it.EMPRESA || "",
                                codigo: it.CODIGO_BARRAS || "",
                                marca: it.MARCA || "",
                                diseño: it.DISENIO || "",
                                descripcion: it.DESCRIPCION || "",
                                descripcionRol5: it.DESCRIPCION || "",
                                codigoProveedor: it.CODIGO_PROVEEDOR || "",
                                proveedor: it.ID_PROVEEDOR || "",
                                procedencia: it.PROCEDENCIA || "",
                                cubicaje: it.CUBICAJE || "",
                                nombreExtranjero: it.NOMBRE_EXTRAN_G || it.NOMBRE_EXTRANJERO || "",
                                partidaArancelaria: it.PARTIDA_ARANCELARIA || "",
                                tipo: it.TIPO || "",
                                rin: it.RIN || "",
                                serie: it.SERIE || "",
                                lonas: it.LONAS || "",
                                ancho: it.ANCHO || "",
                                nomenclatura: it.NOMENCLATURA || "",
                                carga: it.CARGA || "",
                                velocidad: it.VELOCIDAD || "",
                                categoria: it.CATEGORIA || "",
                                segmento: it.SEGMENTO || "",
                                aplicacion: it.APLICACION || "",
                                eje: it.EJE || "",
                                imagenUrl: it.RUTA_IMAGEN_WEBP || it.RUTA_IMAGEN_PNG || "",
                                comentariosRol5: f1?.OBSERVACIONES || "",
                                comentariosRol3: f2?.OBSERVACIONES || "",
                                comentariosRol4: f3?.OBSERVACIONES || "",
                                comentarioActual: it.OBSERVACIONES || ""
                            };
                        });
                    }
                    if (idRolPrincipal === 1) {
                        const approved = data.filter(it => it.APROBADO_MDM === true && normalizarLinea(it.LINEA_NEGOCIO) === lineaSeleccionada.value);
                        setApprovedItemsForExport(approved.sort((a, b) => new Date(b.updatedAt) - new Date(a.updatedAt)));
                    }

                    const pendingItems = processedItems.filter(it => !it.APROBADO_MDM);
                    const approvedList = processedItems.filter(it => it.APROBADO_MDM);

                    setItems(pendingItems);
                    setApprovedItems(approvedList);

                    if (idRolPrincipal === 1) setCurrentItemIndex(0);
                }
            } catch (error) {
                console.error("Error al obtener items:", error);
                toast.error("Error al cargar los ítems pendientes.");
            }
        }
    }, [idRolPrincipal, lineaSeleccionada, diccionarioEmpresas]);

    useEffect(() => {
        fetchItems();
    }, [fetchItems]);

    // Refresco manual de la sección "Sin aprobar / Aprobados", sin recargar el resto de la página.
    const handleRefrescarAprobados = async () => {
        setIsRefrescandoAprobados(true);
        try {
            await fetchItems();
        } finally {
            setIsRefrescandoAprobados(false);
        }
    };

    // Búsqueda compartida por la sección "Sin aprobar / Aprobados": código de barras, código
    // SAP (si el ítem ya lo tiene), diseño o nombre.
    const filtrarSeccionAprobados = (lista, termino) => {
        if (!termino) return lista;
        const t = termino.toLowerCase();
        return lista.filter(item =>
            String(item.codigo || item.CODIGO_BARRAS || "").toLowerCase().includes(t) ||
            String(item.codigoSap || item.CODIGO_SAP || "").toLowerCase().includes(t) ||
            String(item.diseño || item.DISENIO || "").toLowerCase().includes(t) ||
            String(item.nombreSistema || item.descripcionRol5 || item.descripcion || "").toLowerCase().includes(t)
        );
    };

    // Cuando se reemplaza una imagen ya existente, la key en storage (y por lo tanto la URL) no
    // cambia: el navegador ya tiene esa URL cacheada y seguiría mostrando la versión vieja hasta
    // recargar la página. Agregar un parámetro único fuerza a que se pida de nuevo.
    const agregarCacheBusting = (url) => {
        if (!url) return url;
        const separador = url.includes('?') ? '&' : '?';
        return `${url}${separador}_v=${Date.now()}`;
    };

    const getDisenioKey = (item) => item?.marca && item?.diseño
        ? `${String(item.marca).trim().toUpperCase()}|${String(item.diseño).trim().toUpperCase()}`
        : null;

    // Consulta al backend si el diseño (MARCA + DISEÑO) de `item` ya tiene imagen en storage
    // (R2/SharePoint) y guarda el resultado en imagenesDisenioExistente, indexado por diseño.
    // Se usa tanto para la grilla de pendientes (rol 4) como para el modal de Detalle del producto.
    const verificarImagenDisenio = useCallback((item, linea) => {
        const clave = getDisenioKey(item);
        if (!clave || imagenesDisenioExistente[clave] || disenioCheckEnCurso.current.has(clave)) return;
        disenioCheckEnCurso.current.add(clave);
        setDisenioVerificando(prev => ({ ...prev, [clave]: true }));
        checkDesignImage(linea, item.ID ?? item.id)
            .then(result => {
                if (result) {
                    setImagenesDisenioExistente(prev => ({ ...prev, [clave]: result }));
                }
            })
            .catch(err => {
                console.error(`Error al verificar imagen existente para ${clave}:`, err);
            })
            .finally(() => {
                disenioCheckEnCurso.current.delete(clave);
                setDisenioVerificando(prev => {
                    const next = { ...prev };
                    delete next[clave];
                    return next;
                });
            });
    }, [imagenesDisenioExistente]);

    // Rol 4 (coordinador de imágenes): las imágenes se suben una vez por diseño (MARCA + DISEÑO),
    // no por ítem. Antes de forzar la subida, se verifica si el diseño ya tiene imagen en storage
    // (Cloudflare R2 / SharePoint) para no pedirla nuevamente.
    useEffect(() => {
        if (idRolPrincipal !== 4 || !lineaSeleccionada) return;

        const pendientes = items.filter(it => it.linea === lineaSeleccionada.value && it.marca && it.diseño);
        const clavesUnicas = new Map();
        pendientes.forEach(it => {
            const clave = getDisenioKey(it);
            if (clave && !clavesUnicas.has(clave)) {
                clavesUnicas.set(clave, it);
            }
        });

        clavesUnicas.forEach(it => verificarImagenDisenio(it, lineaSeleccionada.value));
    }, [idRolPrincipal, lineaSeleccionada, items, verificarImagenDisenio]);

    // Al abrir el detalle de un producto aprobado (rol 4), se verifica igual el diseño para
    // poder mostrar las miniaturas de SharePoint/R2 en la ficha, aunque el ítem ya no esté
    // en la grilla de pendientes.
    useEffect(() => {
        if (idRolPrincipal !== 4 || !detalleItem) return;
        const linea = normalizarLinea(detalleItem.linea || detalleItem.LINEA_NEGOCIO) || lineaSeleccionada?.value;
        if (!linea) return;
        verificarImagenDisenio(detalleItem, linea);
    }, [idRolPrincipal, detalleItem, lineaSeleccionada, verificarImagenDisenio]);

    // Bloquea la subida mientras no se sepa con certeza si el diseño ya tiene imagen en storage:
    // subir "a ciegas" durante ese lapso podría generar un archivo huérfano o duplicado.
    const disenioEstaVerificando = (item) => {
        const clave = getDisenioKey(item);
        return clave ? Boolean(disenioVerificando[clave]) : false;
    };
    const hayVerificacionesPendientes = (currentItems) => currentItems.some(disenioEstaVerificando);

    // Actualiza la imagen (WebP en R2, o PNG en SharePoint) de un producto ya aprobado, desde el
    // modal de Detalle del producto. Al ser el mismo diseño, la subida sobrescribe la imagen
    // existente: es justamente el flujo para corregir/reemplazar una imagen ya publicada.
    const handleActualizarImagenDetalle = async (tipo, file) => {
        if (!detalleItem) return;
        const linea = normalizarLinea(detalleItem.linea || detalleItem.LINEA_NEGOCIO) || lineaSeleccionada?.value;
        if (!linea) return;

        if (tipo === "webp" && file.type !== "image/webp") {
            toast.error("Solo se permiten archivos WEBP");
            return;
        }
        if (tipo === "png" && file.type !== "image/png") {
            toast.error("Solo se permiten archivos PNG");
            return;
        }
        if (file.size > 2 * 1024 * 1024) {
            toast.error(`La imagen ${tipo.toUpperCase()} no debe superar 2MB`);
            return;
        }

        const clave = getDisenioKey(detalleItem);
        setSubiendoImagenDetalle(prev => ({ ...prev, [tipo]: true }));
        try {
            if (tipo === "webp") {
                const res = await uploadItemImages(linea, detalleItem.ID ?? detalleItem.id, detalleItem.marca, detalleItem.diseño, null, file);
                // Al reemplazar una imagen ya existente, la key (y por lo tanto la URL) es la misma
                // de antes: sin este parámetro el navegador sirve la versión cacheada y no se ve el
                // cambio hasta recargar la página.
                const nuevaUrl = agregarCacheBusting(res?.data?.urls?.webp);
                if (clave && nuevaUrl) {
                    setImagenesDisenioExistente(prev => ({
                        ...prev,
                        [clave]: { ...prev[clave], webp: { exists: true, key: res.data.RUTA_IMAGEN_WEBP, url: nuevaUrl } },
                    }));
                }
                setDetalleItem(prev => prev ? { ...prev, RUTA_IMAGEN_WEBP: nuevaUrl || prev.RUTA_IMAGEN_WEBP } : prev);
            } else {
                const empresaToSend = detalleItem.EMPRESA || "";
                const res = await uploadItemImagesSharepoint(linea, detalleItem.ID ?? detalleItem.id, detalleItem.marca, empresaToSend, detalleItem.diseño, file, null);
                const nuevaUrl = res?.data?.urls?.png;
                const nuevaPreview = agregarCacheBusting(res?.data?.urls?.pngPreview || nuevaUrl);
                if (clave && nuevaUrl) {
                    setImagenesDisenioExistente(prev => ({
                        ...prev,
                        [clave]: { ...prev[clave], png: { exists: true, key: res.data.RUTA_IMAGEN_PNG, url: nuevaUrl, previewUrl: nuevaPreview } },
                    }));
                }
                setDetalleItem(prev => prev ? { ...prev, RUTA_IMAGEN_PNG: nuevaUrl || prev.RUTA_IMAGEN_PNG } : prev);
            }
            toast.success(`Imagen ${tipo.toUpperCase()} actualizada correctamente.`);
            fetchItems();
        } catch (error) {
            console.error(`Error al actualizar imagen ${tipo}:`, error);
            toast.error(`Error al actualizar la imagen ${tipo.toUpperCase()}.`);
        } finally {
            setSubiendoImagenDetalle(prev => ({ ...prev, [tipo]: false }));
        }
    };

    const handleSyncToSap = async () => {
        const ids = Array.from(selectedApprovedItemIds);
        if (ids.length === 0) {
            toast.warning("Seleccione al menos un ítem para sincronizar con SAP.");
            return;
        }

        setIsSyncingSap(true);
        try {
            const response = await syncItemsToSap(lineaSeleccionada.value, ids);
            const result = response?.data || {};
            const { Exitosos = 0, Fallidos = 0, Total = 0, PorEmpresa = [], ItemsOmitidos = [] } = result;

            if (Fallidos === 0 && Exitosos > 0) {
                toast.success(`Sincronización SAP: ${Exitosos} de ${Total} ítems creados correctamente.`);
            } else if (Exitosos > 0) {
                toast.warning(`Sincronización SAP: ${Exitosos} exitosos, ${Fallidos} fallidos de ${Total}. Revise la consola para el detalle.`);
            } else {
                toast.error(`Sincronización SAP: no se pudo crear ningún ítem (${Fallidos} fallidos de ${Total}). Revise la consola para el detalle.`);
            }

            console.log("Resultado sincronización SAP:", { PorEmpresa, ItemsOmitidos });

            for (const empresaResult of PorEmpresa) {
                for (const resultado of empresaResult.Resultados || []) {
                    if (!resultado.Success) {
                        console.warn(`❌ ${empresaResult.Empresa} - ${resultado.ItemName}: ${resultado.Message}`);
                    }
                }
            }
            for (const omitido of ItemsOmitidos) {
                console.warn(`⚠️ Item omitido (ID ${omitido.ItemId}): ${omitido.Motivo}`);
            }

            setSelectedApprovedItemIds(new Set());
            fetchItems();
        } catch (error) {
            console.error("Error al sincronizar con SAP:", error);
            toast.error("Error al sincronizar los ítems con SAP.");
        } finally {
            setIsSyncingSap(false);
        }
    };

    const handleFinalSubmit = async (currentItems) => {
        setIsSubmitting(true);
        // Limpiar el aviso de "ya existe" de un intento previo para los ítems que se
        // van a reenviar ahora; si vuelven a fallar, se vuelve a marcar más abajo.
        setErroresEnvioPorId(prev => {
            const next = { ...prev };
            currentItems.forEach(it => { delete next[it.id]; });
            return next;
        });
        try {
            let erroresCount = 0;
            const idsConError = new Set();

            if (idRolPrincipal === 5) {
                const payloadsNuevos = [];
                const payloadsReenvio = [];
                for (const item of currentItems) {
                    if (item.fueRechazado) {
                        payloadsReenvio.push({
                            ID: item.id,
                            EMPRESA: diccionarioEmpresas[item.idEmpresa] || "",
                            CODIGO_BARRAS: item.codigo || "",
                            DESCRIPCION: item.nombreSistema || item.descripcionRol5 || item.descripcion || "",
                            CODIGO_PROVEEDOR: item.codigoProveedor || "",
                            ID_PROVEEDOR: item.proveedor || "",
                            PROCEDENCIA: item.procedencia || "",
                            NOMBRE_EXTRANJERO: item.nombreExtranjero || "",
                            PARTIDA_ARANCELARIA: item.partidaArancelaria || "",
                            TIPO: item.tipo || "",
                            MARCA: item.marca || "",
                            OBSERVACIONES: item.comentarios || "",
                            LINEA_NEGOCIO: normalizarLinea(lineaSeleccionada.value),
                            ES_NUEVO: esNuevo(item),
                            VISIBLE_EASYSALES: esVisibleEasySales(item),
                            RECHAZO: false,
                            FASE: 1
                        });
                    } else {
                        payloadsNuevos.push({
                            __localId: item.id,
                            EMPRESA: diccionarioEmpresas[item.idEmpresa] || "",
                            CODIGO_BARRAS: item.codigo || "",
                            DESCRIPCION: item.nombreSistema || item.descripcionRol5 || item.descripcion || "",
                            CODIGO_PROVEEDOR: item.codigoProveedor || "",
                            ID_PROVEEDOR: item.proveedor || "",
                            PROCEDENCIA: item.procedencia || "",
                            NOMBRE_EXTRANJERO: item.nombreExtranjero || "",
                            PARTIDA_ARANCELARIA: item.partidaArancelaria || "",
                            TIPO: item.tipo || "",
                            MARCA: item.marca || "",
                            OBSERVACIONES: item.comentarios || "",
                            LINEA_NEGOCIO: normalizarLinea(lineaSeleccionada.value),
                            ES_NUEVO: esNuevo(item),
                            VISIBLE_EASYSALES: esVisibleEasySales(item),
                        });
                    }
                }

                const [respReenvio, respNuevos] = await Promise.all([
                    payloadsReenvio.length > 0 ? patchItemsRole3Bulk(payloadsReenvio) : Promise.resolve(null),
                    payloadsNuevos.length > 0 ? saveItemsRole5Bulk(payloadsNuevos.map(({ __localId, ...p }) => p)) : Promise.resolve(null),
                ]);

                (respReenvio?.errors || []).forEach(e => idsConError.add(e.id));
                const idsConDuplicado = [];
                (respNuevos?.errors || []).forEach(e => {
                    const payloadConError = payloadsNuevos[e.index];
                    idsConError.add(payloadConError?.__localId);
                    const esDuplicado = String(e.message || "").toLowerCase().includes("ya existe");
                    if (esDuplicado && payloadConError?.__localId !== undefined) {
                        idsConDuplicado.push(payloadConError.__localId);
                    }
                });
                if (idsConDuplicado.length > 0) {
                    // Un solo aviso agrupado en vez de un toast por cada artículo duplicado;
                    // el detalle de cuál quedó pendiente se ve en la fila (texto en rojo).
                    toast.error("Algunos artículos ya se encuentran creados.");
                    setErroresEnvioPorId(prev => {
                        const next = { ...prev };
                        idsConDuplicado.forEach(id => { next[id] = "El artículo ya existe"; });
                        return next;
                    });
                }
                erroresCount = idsConError.size;
            } else if (idRolPrincipal === 3) {
                const payloads = currentItems.map(item => ({
                    ID: item.ID,
                    DISENIO: item.diseño || "",
                    ANCHO: item.ancho || "",
                    LONAS: item.lonas || "",
                    NOMENCLATURA: item.nomenclatura || "",
                    CARGA: item.carga || "",
                    VELOCIDAD: item.velocidad || "",
                    RIN: item.rin || "",
                    SERIE: item.serie || "",
                    OBSERVACIONES: item.comentarios || "",
                    FASE: 2,
                    CATEGORIA: item.categoria || "",
                    SEGMENTO: item.segmento || "",
                    APLICACION: item.aplicacion || "",
                    EJE: item.eje || "",
                    LINEA_NEGOCIO: normalizarLinea(lineaSeleccionada.value),
                    ...(item.fueRechazado && { RECHAZO: false })
                }));
                const response = await patchItemsRole3Bulk(payloads);
                (response?.errors || []).forEach(e => idsConError.add(e.id));
                erroresCount = idsConError.size;
            } else if (idRolPrincipal === 4) {
                const payloadsFase3 = [];
                for (const item of currentItems) {
                    const empresaToSend = item.EMPRESA || "";
                    const disenioExistente = imagenesDisenioExistente[getDisenioKey(item)];
                    // Solo se vincula lo que el diseño ya tiene en storage Y que este ítem no está subiendo de nuevo.
                    const debeVincularExistente =
                        (!item.imagenWebp && disenioExistente?.webp?.exists) ||
                        (!item.imagenPng && disenioExistente?.png?.exists);

                    if (item.imagenWebp) {
                        try {
                            await uploadItemImages(lineaSeleccionada.value, item.ID, item.marca, item.diseño, null, item.imagenWebp);
                        } catch (uploadError) {
                            console.error(`Error al subir imagen WebP para el ítem ${item.ID}:`, uploadError);
                            toast.error(`Error al subir imagen WebP para ${item.marca} ${item.diseño}`);
                        }
                    }
                    if (item.imagenPng) {
                        try {
                            await uploadItemImagesSharepoint(lineaSeleccionada.value, item.ID, item.marca, empresaToSend, item.diseño, item.imagenPng, null);
                        } catch (uploadError) {
                            console.error(`Error al subir imagen PNG para el ítem ${item.ID}:`, uploadError);
                            toast.error(`Error al subir imagen PNG para ${item.marca} ${item.diseño}`);
                        }
                    }
                    if (debeVincularExistente) {
                        // Las imágenes se suben una vez por diseño (MARCA + DISEÑO), no por ítem:
                        // aquí se vincula al ítem la que ya existe en storage, sin volver a subirla.
                        try {
                            await linkExistingItemImage(lineaSeleccionada.value, item.ID);
                        } catch (linkError) {
                            console.error(`Error al vincular imagen existente para el ítem ${item.ID}:`, linkError);
                            toast.error(`Error al vincular imagen existente para ${item.marca} ${item.diseño}`);
                        }
                    }
                    payloadsFase3.push({
                        ID: item.ID,
                        FASE: 3,
                        OBSERVACIONES: item.comentarios || "",
                        LINEA_NEGOCIO: normalizarLinea(lineaSeleccionada.value),
                        ...(item.fueRechazado && { RECHAZO: false })
                    });
                }
                const response = await patchItemsRole3Bulk(payloadsFase3);
                (response?.errors || []).forEach(e => idsConError.add(e.id));
                erroresCount = idsConError.size;
            }

            const enviados = currentItems.length - erroresCount;
            if (erroresCount === 0) {
                toast.success(`Se enviaron a revisión ${currentItems.length} ítems seleccionados.`);
            } else if (enviados > 0) {
                toast.warning(`Se enviaron ${enviados} de ${currentItems.length} ítems a revisión. ${erroresCount} fallaron y quedaron pendientes.`);
            } else {
                toast.error(`No se pudo enviar ningún ítem a revisión.`);
            }

            const idsEnviados = new Set(
                currentItems.filter(i => !idsConError.has(i.id)).map(i => i.id)
            );
            setItems(prev => prev.filter(i => !(i.linea === lineaSeleccionada.value && idsEnviados.has(i.id))));
            setSelectedItemIds(prev => {
                const next = new Set(prev);
                idsEnviados.forEach(id => next.delete(id));
                return next;
            });
            setIsSAPModalOpen(false);
        } catch (error) {
            console.error("Error al enviar a revisión:", error);
            toast.error("Error al enviar los ítems a revisión.");
        } finally {
            setIsSubmitting(false);
        }
    };



    const eliminarItem = (id) => {
        setItems(prev => prev.filter(i => i.id !== id));
    };

    /* Al aprobar, el backend crea el ítem en SAP en la misma petición (best-effort:
       si SAP falla el ítem queda aprobado igual). Aquí se le dice al usuario qué
       pasó de verdad, en vez de dar siempre por bueno el envío a SAP. */
    const informarResultadoAprobacion = (sapSync, linea) => {
        // HERRAMIENTAS se sincroniza al crearse, no al aprobar
        if (String(linea).toUpperCase() === "HERRAMIENTAS") {
            toast.success("Ítem aprobado correctamente.");
            return;
        }

        const resultados = (sapSync?.PorEmpresa || []).flatMap(e => e.Resultados || []);
        const creado = resultados.find(r => r.Success);
        const motivo =
            resultados.find(r => !r.Success)?.Message ||
            sapSync?.ItemsOmitidos?.[0]?.Motivo ||
            "SAP no respondió";

        if (sapSync && sapSync.Exitosos > 0 && sapSync.Fallidos === 0) {
            toast.success(
                `Ítem aprobado y creado en SAP${creado?.ItemCode ? ` (${creado.ItemCode})` : ""}.`
            );
            return;
        }

        console.warn("Aprobado, pero no se creó en SAP:", sapSync || "sin respuesta de sincronización");
        toast.warning(
            `Ítem aprobado, pero no se pudo crear en SAP: ${motivo}. Puede reintentarlo desde "Crear artículos en SAP".`
        );
    };

    const handleActionRol1 = async (itemId, action, rolesRechazo = [], observaciones = {}) => {
        if (isProcessingRol1) return;
        setIsProcessingRol1(true);
        try {
            if (action === "reject") {
                // Mapeo Rol -> Fase
                const roleToPhase = {
                    5: 1,
                    3: 2,
                    4: 3
                };

                for (const roleId of rolesRechazo) {
                    const phase = roleToPhase[roleId];
                    if (phase) {
                        const motivo = observaciones[roleId] || "Rechazado por Jefatura";
                        await rejectItemPhase(itemId, lineaSeleccionada.value, {
                            FASE: phase,
                            RECHAZO: true,
                            MOTIVO_RECHAZO: motivo
                        });
                    }
                }
            } else if (action === "approve") {
                const respuesta = await approveItemMDM(itemId, lineaSeleccionada.value);
                informarResultadoAprobacion(respuesta?.sapSync, lineaSeleccionada.value);
            }
            await fetchItems();
            // Si era el último ítem, retroceder el índice
            setCurrentItemIndex(prev => Math.max(0, prev - 1));
        } catch (error) {
            console.error("Error al procesar acción:", error);
            toast.error("Error al procesar la acción.");
        } finally {
            setIsProcessingRol1(false);
        }
    };

    const getMarcasForEmpresa = useCallback((idEmp) => {
        if (!idEmp || !diccionarioEmpresas[idEmp]) return [];
        const companyName = String(diccionarioEmpresas[idEmp]).trim().toUpperCase();
        const matchKey = Object.keys(MARCAS_POR_EMPRESA).find(key =>
            companyName === key || companyName.includes(key) || key.includes(companyName)
        );
        return matchKey ? MARCAS_POR_EMPRESA[matchKey] : [];
    }, [diccionarioEmpresas]);

    // Filas activas de core.dim_marca_proveedor_procedencia para una empresa + línea de negocio
    // dadas. Es la fuente de Marca/Proveedor/Procedencia para Llantas y Llantas Moto.
    const getFilasMarcaProveedorProcedencia = useCallback((nombreEmpresa, linea) => {
        if (!nombreEmpresa || !linea) return [];
        const empresaNorm = String(nombreEmpresa).trim().toUpperCase();
        const lineaNorm = String(linea).trim().toUpperCase();
        return marcaProveedorProcedencia.filter(row =>
            row.DMPP_ACTIVO !== false &&
            String(row.DMPP_EMPRESA || "").trim().toUpperCase() === empresaNorm &&
            String(row.DMPP_LINEA_NEGOCIO || "").trim().toUpperCase() === lineaNorm
        );
    }, [marcaProveedorProcedencia]);

    const getBrandOptions = useCallback((idEmp) => {
        if (esLlantas) {
            const filas = getFilasMarcaProveedorProcedencia(diccionarioEmpresas[idEmp], lineaSeleccionada?.value);
            const marcas = Array.from(new Set(filas.map(f => f.DMPP_MARCA).filter(Boolean)));
            return marcas.map(m => ({ value: m, label: m }));
        }
        // LUBRICANTES / HERRAMIENTAS conservan el listado histórico hardcodeado.
        const brands = getMarcasForEmpresa(idEmp);
        if (brands.length > 0) {
            return brands.map(b => ({ value: b, label: b }));
        }
        const allBrands = Object.values(MARCAS_POR_EMPRESA).flat();
        const uniqueBrands = Array.from(new Set(allBrands));
        return uniqueBrands.map(b => ({ value: b, label: b }));
    }, [esLlantas, diccionarioEmpresas, lineaSeleccionada, getFilasMarcaProveedorProcedencia, getMarcasForEmpresa]);

    // El "id" real de un proveedor es su código de socio de negocio (DMPP_ID_PROVEEDOR,
    // resuelto en el backend contra core.dim_socios). Si ese cruce no encontró un socio tipo
    // PROVEEDOR con ese nombre exacto para la empresa (dato faltante en SAP/dim_socios, no un
    // error del usuario), se cae al nombre para no bloquear la selección; queda así
    // identificable para corregirlo en origen.
    const resolverIdProveedor = (fila) => fila?.DMPP_ID_PROVEEDOR || fila?.DMPP_PROVEEDOR || "";

    // Opciones de "Proveedor" válidas para una marca (Llantas/Llantas Moto), desde
    // core.dim_marca_proveedor_procedencia. value = código de socio (no el nombre).
    const getProveedorOptions = useCallback((idEmp, marca) => {
        if (!marca) return [];
        const filas = getFilasMarcaProveedorProcedencia(diccionarioEmpresas[idEmp], lineaSeleccionada?.value)
            .filter(f => String(f.DMPP_MARCA || "").trim().toUpperCase() === String(marca).trim().toUpperCase());
        const vistos = new Set();
        const opciones = [];
        filas.forEach(f => {
            const id = resolverIdProveedor(f);
            if (!id || vistos.has(id)) return;
            vistos.add(id);
            opciones.push({ value: id, label: f.DMPP_PROVEEDOR });
        });
        return opciones;
    }, [diccionarioEmpresas, lineaSeleccionada, getFilasMarcaProveedorProcedencia]);

    // Opciones de "Procedencia" válidas para una combinación marca+proveedor (Llantas/Llantas
    // Moto), desde core.dim_marca_proveedor_procedencia. Puede no haber ninguna (procedencia nula).
    // `idProveedor` es el value que entrega getProveedorOptions (código de socio o, en su
    // defecto, el nombre).
    const getProcedenciaOptions = useCallback((idEmp, marca, idProveedor) => {
        if (!marca || !idProveedor) return [];
        const filas = getFilasMarcaProveedorProcedencia(diccionarioEmpresas[idEmp], lineaSeleccionada?.value)
            .filter(f =>
                String(f.DMPP_MARCA || "").trim().toUpperCase() === String(marca).trim().toUpperCase() &&
                resolverIdProveedor(f) === idProveedor
            );
        const procedencias = Array.from(new Set(filas.map(f => f.DMPP_PROCEDENCIA).filter(Boolean)));
        return procedencias.map(p => ({ value: p, label: p }));
    }, [diccionarioEmpresas, lineaSeleccionada, getFilasMarcaProveedorProcedencia]);

    // Opciones de "Tipo" (AUTO/CAMIONETA, INDUSTRIAL, CAMION, MOTO) válidas para una marca:
    // se derivan de mapeoMarcas (dim_caracteristicas_neumaticos), así que solo se ofrecen
    // combinaciones marca+tipo que realmente tienen un codMarca definido.
    const getTipoOptionsForMarca = useCallback((marca) => {
        if (!marca) return [];
        const tipos = mapeoMarcas
            .filter(m => String(m.marca || "").toUpperCase() === String(marca).toUpperCase())
            .map(m => m.tipo)
            .filter(Boolean);
        const uniqueTipos = Array.from(new Set(tipos));
        return uniqueTipos.map(t => ({ value: t, label: t }));
    }, [mapeoMarcas]);

    // Partidas arancelarias válidas para un tipo de neumático (core.dim_partidas_arancelarias,
    // vía /dwh-postgres/neumaticos). La mayoría de tipos tiene una sola partida (se autocompleta
    // sin mostrar select); AUTO/CAMIONETA y CAMION tienen 2, así que ahí sí se muestra el select
    // ya acotado a esas opciones en vez del listado fijo por línea de negocio que había antes.
    const getPartidaArancelariaOptionsForTipo = useCallback((tipo) => {
        if (!tipo) return [];
        const fila = mapeoMarcas.find(m => String(m.tipo || "").toUpperCase() === String(tipo).toUpperCase());
        const partidas = Array.from(new Set(fila?.partidas_arancelarias || []));
        return partidas.map(p => ({ value: p, label: p }));
    }, [mapeoMarcas]);

    const actualizarCampoFila = (id, campo, valor) => {
        let val = typeof valor === 'string' ? valor.toUpperCase() : valor;

        if (idRolPrincipal === 3 && ["rin", "serie", "ancho", "lonas"].includes(campo)) {
            setItems(prev => prev.map(it => {
                if (it.id !== id) return it;
                const baseItem = { ...it, [campo]: val };
                baseItem.codigo = calcularCodigoBarras(baseItem);
                return baseItem;
            }));
            return;
        }

        if (idRolPrincipal === 5 && campo === "isNew") {
            setItems(prev => prev.map(it => {
                if (it.id !== id) return it;
                const baseItem = { ...it, isNew: Boolean(val) };
                // El prefijo "NEW " del nombre del sistema depende de esta bandera
                baseItem.nombreSistema = calcularNombreSistemaFinal(
                    it.nombreSistemaBase || it.nombreSistema || "",
                    it.colorLetra,
                    baseItem.isNew,
                    it.marca
                );
                return baseItem;
            }));
            return;
        }

        if (idRolPrincipal === 5 && campo === "idEmpresa") {
            setItems(prev => prev.map(it => {
                if (it.id === id) {
                    const baseItem = { ...it, idEmpresa: val };
                    const allowedMarcas = getMarcasForEmpresa(val);
                    const brandIsAllowed = allowedMarcas.some(b => String(b).trim().toUpperCase() === String(it.marca).trim().toUpperCase());
                    if (it.marca && !brandIsAllowed && lineaSeleccionada?.value !== 'LLANTAS MOTO') {
                        baseItem.marca = "";
                    }
                    // El tipo depende de marca+empresa: al cambiar de empresa se reinicia
                    // siempre para forzar a recargar/reelegir con la nueva combinación.
                    if (it.tipo) {
                        baseItem.tipo = "";
                    }
                    // El nombre del sistema inicia con la marca: si esta se limpió por el
                    // cambio de empresa, se recalcula para que deje de mostrarla.
                    if (baseItem.marca !== it.marca) {
                        baseItem.nombreSistema = calcularNombreSistemaFinal(
                            it.nombreSistemaBase || it.nombreSistema || "",
                            it.colorLetra,
                            esNuevo(it),
                            baseItem.marca
                        );
                    }
                    baseItem.codigo = calcularCodigoBarras(baseItem);
                    return baseItem;
                }
                return it;
            }));
            return;
        }

        if (idRolPrincipal === 5 && campo === "marca") {
            setItems(prev => prev.map(it => {
                if (it.id === id) {
                    const baseItem = { ...it, marca: val };

                    // Para Llantas/Llantas Moto la empresa se elige primero y la marca ya viene
                    // filtrada por esa empresa (dim_marca_proveedor_procedencia), así que no debe
                    // reinferirse la empresa a partir de la marca (eso solo aplica al listado
                    // hardcodeado histórico de Lubricantes/Herramientas).
                    if (!esLlantas) {
                        const brandName = String(val).trim().toUpperCase();
                        let companyKey = null;
                        for (const [comp, brands] of Object.entries(MARCAS_POR_EMPRESA)) {
                            if (brands.some(b => b.toUpperCase() === brandName)) {
                                companyKey = comp;
                                break;
                            }
                        }
                        if (companyKey && lineaSeleccionada?.value !== 'LLANTAS MOTO') {
                            const companyId = Object.keys(diccionarioEmpresas).find(
                                k => String(diccionarioEmpresas[k]).trim().toUpperCase() === companyKey
                            );
                            if (companyId) {
                                baseItem.idEmpresa = companyId;
                            }
                        }
                    }

                    // El tipo (AUTO/CAMIONETA, INDUSTRIAL, CAMION, MOTO) depende de la marca: al
                    // cambiar a una marca distinta se reinicia siempre, para forzar a recargar/
                    // reelegir el tipo con las opciones de la nueva marca (no solo cuando el valor
                    // previo queda inválido).
                    const marcaCambio = String(it.marca || "").trim().toUpperCase() !== String(val || "").trim().toUpperCase();
                    if (it.tipo && marcaCambio) {
                        baseItem.tipo = "";
                    }

                    // Proveedor y procedencia dependen de la marca (dim_marca_proveedor_procedencia):
                    // al cambiar de marca se reinician para forzar a reelegir con la nueva combinación.
                    if (esLlantas && marcaCambio) {
                        baseItem.proveedor = "";
                        baseItem.procedencia = "";
                    }

                    // El nombre del sistema siempre inicia con la marca seleccionada actualmente.
                    baseItem.nombreSistema = calcularNombreSistemaFinal(
                        it.nombreSistemaBase || it.nombreSistema || "",
                        it.colorLetra,
                        esNuevo(it),
                        val
                    );

                    baseItem.codigo = calcularCodigoBarras(baseItem);
                    return baseItem;
                }
                return it;
            }));
            return;
        }

        if (idRolPrincipal === 5 && esLlantas && campo === "proveedor") {
            setItems(prev => prev.map(it => {
                if (it.id !== id) return it;
                const baseItem = { ...it, proveedor: val };
                // Si la combinación marca+proveedor solo tiene una procedencia posible, se
                // autocompleta; si no, se limpia para que se vuelva a elegir manualmente.
                const opcionesProcedencia = getProcedenciaOptions(it.idEmpresa, it.marca, val);
                baseItem.procedencia = opcionesProcedencia.length === 1 ? opcionesProcedencia[0].value : "";
                return baseItem;
            }));
            return;
        }

        if (idRolPrincipal === 5 && campo === "descripcionRol5") {
            setItems(prev => prev.map(it => it.id === id ? { ...it, [campo]: val } : it));
            if (debounceTimeouts.current[id]) clearTimeout(debounceTimeouts.current[id]);
            debounceTimeouts.current[id] = setTimeout(async () => {
                if (!val) return;
                try {
                    const result = await parseLlantas([val], lineaSeleccionada.value === 'LLANTAS' ? lineaSeleccionada.value : 'LLANTAS_MOTO');
                    if (result && result[0]) {
                        const parsed = result[0];
                        const parsedName = parsed.NOMBRE || val;
                        setItems(prev => prev.map(it => {
                            if (it.id === id) {
                                const baseItem = {
                                    ...it,
                                    parsedData: parsed,
                                    nombreSistemaBase: parsedName,
                                    nombreSistema: calcularNombreSistemaFinal(parsedName, it.colorLetra, esNuevo(it), it.marca)
                                };
                                return {
                                    ...baseItem,
                                    codigo: calcularCodigoBarras(baseItem)
                                };
                            }
                            return it;
                        }));
                    }
                } catch (error) {
                    console.error("Error updating dynamically:", error);
                }
                delete debounceTimeouts.current[id];
            }, 800);
            return;
        }

        if (idRolPrincipal === 5) {
            const barcodeFields = ["partidaArancelaria", "tipo", "diseño", "letraDiseño", "colorLetra", "rin", "ancho", "serie", "lonas"];
            if (barcodeFields.includes(campo)) {
                setItems(prev => prev.map(it => {
                    if (it.id === id) {
                        const baseItem = { ...it, [campo]: val };
                        if (campo === "colorLetra") {
                            baseItem.nombreSistema = calcularNombreSistemaFinal(it.nombreSistemaBase || it.nombreSistema || "", val, esNuevo(it), it.marca);
                        }
                        if (campo === "tipo") {
                            // La partida arancelaria depende del tipo (core.dim_partidas_arancelarias):
                            // si hay una sola opción se autocompleta; si hay más de una (hoy solo pasa
                            // con AUTO/CAMIONETA y CAMION) se limpia para que se elija en el select acotado.
                            const opcionesPartida = getPartidaArancelariaOptionsForTipo(val);
                            baseItem.partidaArancelaria = opcionesPartida.length === 1 ? opcionesPartida[0].value : "";
                        }
                        return {
                            ...baseItem,
                            codigo: calcularCodigoBarras(baseItem)
                        };
                    }
                    return it;
                }));
                return;
            }
        }

        setItems(prev => prev.map(it => it.id === id ? { ...it, [campo]: val } : it));
    };

    if (!rolPrincipal) {
        return (
            <div style={{ padding: "40px", textAlign: "center", color: theme?.colors?.error || "#dc3545", fontWeight: "600", fontSize: "16px" }}>
                No tiene acceso a este recurso.
            </div>
        );
    }

    // Rol Compras (creación de artículos): nueva interfaz dedicada, en vez de la
    // pantalla compartida de abajo (pensada para los demás roles del flujo).
    if (idRolPrincipal === 5) {
        return <LlantasCreacionArticulos />;
    }

    // Rol Técnico/Supervisor (revisión técnica, fase 2): ídem, nueva interfaz dedicada.
    if (idRolPrincipal === 3) {
        return <LlantasRevisionTecnica />;
    }

    return (
        <div style={{ padding: 20, gap: 16, overflow: "auto", width: "100%", height: "100%", display: "flex", flexDirection: "column" }}>
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", flexWrap: "wrap", gap: 12 }}>
                <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
                    <SelectUI
                        placeholder="Línea de negocio"
                        options={opcionesLineasPermitidas.length > 0 ? opcionesLineasPermitidas : LINEAS_NEGOCIO}
                        value={lineaSeleccionada}
                        onChange={(v) => {
                            setLineaSeleccionada(v);
                        }}
                        minWidth="200px"
                    />
                    {idRolPrincipal === 1 && (
                        <>
                            <ButtonUI
                                text="Revisar Items"
                                iconLeft="FaSearch"
                                variant="primary"
                                disabled={!lineaSeleccionada}
                                onClick={async () => {
                                    try {
                                        const data = await getItemsDWHByLinea(lineaSeleccionada.value);
                                        setItemsToReview(data);
                                        setIsReviewModalOpen(true);
                                    } catch (error) {
                                        toast.error("Error al buscar ítems en el DWH.");
                                    }
                                }}
                            />
                            <ButtonUI
                                text="Exportar a SAP"
                                iconLeft="FaFileExport"
                                variant="outlined"
                                disabled={!lineaSeleccionada}
                                onClick={() => setIsSAPExportModalOpen(true)}
                                pcolor={theme?.colors?.info || "#17a2b8"}
                            />
                        </>
                    )}
                    {idRolPrincipal !== 1 && idRolPrincipal !== 3 && idRolPrincipal !== 4 && (
                        <div style={{ display: "flex", gap: 12 }}>
                            <ButtonUI
                                text="Agregar ítem"
                                iconLeft="FaPlus"
                                disabled={!lineaSeleccionada}
                                onClick={() => {
                                    setItems(prev => [...prev, {
                                        id: Date.now(),
                                        linea: lineaSeleccionada.value,
                                        diseño: "",
                                        letraDiseño: "",
                                        colorLetra: ""
                                    }]);
                                }}
                                pcolor={theme?.colors?.primary}
                            />
                            <input
                                type="file"
                                accept=".xlsx, .xls"
                                style={{ display: "none" }}
                                ref={fileInputRef}
                                onChange={handleImportExcel}
                            />
                            <ButtonUI
                                text="Importar desde Excel"
                                iconLeft="FaFileExcel"
                                variant="outlined"
                                disabled={!lineaSeleccionada}
                                onClick={() => fileInputRef.current?.click()}
                                pcolor={theme?.colors?.success || "#28a745"}
                            />
                            <ButtonUI
                                text="Descargar plantilla"
                                iconLeft="FaDownload"
                                variant="outlined"
                                disabled={!lineaSeleccionada}
                                onClick={handleDownloadTemplate}
                                pcolor={theme?.colors?.info || "#17a2b8"}
                            />
                        </div>
                    )}
                </div>
            </div>

            <div style={{ flex: "1 1 auto", minHeight: "62vh", maxHeight: "80vh", backgroundColor: theme?.colors?.background || "#fff", borderRadius: 8, border: `1px solid ${theme?.colors?.border || "#eee"}`, overflow: "hidden", display: "flex", flexDirection: "column" }}>
                <div style={{ padding: "12px 16px", borderBottom: `1px solid ${theme?.colors?.border || "#eee"}`, display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                    <TextUI size="14px" weight="600">
                        Ítems {lineaSeleccionada ? `de ${lineaSeleccionada.label}` : ""} ({items.filter(i => lineaSeleccionada ? i.linea === lineaSeleccionada.value : true).length})
                    </TextUI>
                </div>
                <TablaScroll>
                    {!lineaSeleccionada ? (
                        <div style={{ padding: "40px", textAlign: "center", color: theme?.colors?.textSecondary || "#888" }}>
                            Seleccione una línea de negocio para ver y agregar ítems
                        </div>
                    ) : (() => {
                        const itemsFiltrados = items.filter(i => i.linea === lineaSeleccionada.value);

                        if (idRolPrincipal === 1) {
                            if (itemsFiltrados.length === 0) {
                                return (
                                    <div style={{ padding: "40px", textAlign: "center", color: theme?.colors?.textSecondary || "#888" }}>
                                        No hay ítems pendientes de revisión
                                    </div>
                                );
                            }

                            const item = itemsFiltrados[currentItemIndex];
                            if (!item) return null;


                            return (
                                <div style={{ display: 'flex', flexDirection: 'column', height: '100%', padding: '20px', gap: '20px' }}>
                                    <div style={{ display: 'flex', gap: '24px', flex: 1, overflow: 'auto' }}>
                                        <div style={{ flex: '0 0 40%', display: 'flex', flexDirection: 'column' }}>
                                            <div style={{
                                                backgroundColor: isDark ? '#1f2937' : '#fff3e0',
                                                padding: '20px',
                                                borderRadius: '8px',
                                                border: `1px solid ${isDark ? '#374151' : '#fde68a'}`,
                                                display: 'flex',
                                                justifyContent: 'center',
                                                alignItems: 'center',
                                                height: '100%',
                                                minHeight: '300px'
                                            }}>
                                                {item.imagenUrl && (
                                                    <img
                                                        key={`img-${item.id}`}
                                                        src={item.imagenUrl}
                                                        alt={item.descripcion}
                                                        style={{ width: '100%', height: '100%', objectFit: 'contain' }}
                                                        onError={(e) => {
                                                            e.target.style.display = 'none';
                                                            if (e.target.nextElementSibling) {
                                                                e.target.nextElementSibling.style.display = 'block';
                                                            }
                                                        }}
                                                    />
                                                )}
                                                <div key={`text-${item.id}`} style={{ display: item.imagenUrl ? 'none' : 'block', textAlign: 'center' }}>
                                                    <TextUI color={theme?.colors?.textSecondary}>
                                                        {idRolPrincipal === 1 ? "Imagen no publicada" : "Sin Imagen"}
                                                    </TextUI>
                                                </div>
                                            </div>
                                        </div>

                                        <div style={{ flex: '1 1 60%', display: 'flex', flexDirection: 'column', gap: '16px' }}>
                                            <div style={{ borderBottom: `1px solid ${theme?.colors?.border || '#eee'}`, paddingBottom: '12px', display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                                                <div style={{ flex: 1, minWidth: 0 }}>
                                                    <TextUI size="20px" weight="600" style={{ wordBreak: 'break-word' }}>{item.descripcion}</TextUI>
                                                    <div style={{ display: 'flex', flexDirection: 'column', gap: '4px', marginTop: '10px' }}>
                                                        {item.comentariosRol3 && (
                                                            <div style={{ display: 'flex', gap: '5px', alignItems: 'flex-start' }}>
                                                                <TextUI size="11px" weight="800" color={isDark ? '#f97316' : '#2563eb'} style={{ textTransform: 'uppercase', whiteSpace: 'nowrap' }}>{DICCIONARIO_ROLES[3]}:</TextUI>
                                                                <TextUI size="11px" color={theme?.colors?.textSecondary} style={{ wordBreak: 'break-word', flex: 1 }}>{item.comentariosRol3}</TextUI>
                                                            </div>
                                                        )}
                                                        {item.comentariosRol4 && (
                                                            <div style={{ display: 'flex', gap: '5px', alignItems: 'flex-start' }}>
                                                                <TextUI size="11px" weight="800" color={isDark ? '#94a3b8' : '#ea580c'} style={{ textTransform: 'uppercase', whiteSpace: 'nowrap' }}>{DICCIONARIO_ROLES[4]}:</TextUI>
                                                                <TextUI size="11px" color={theme?.colors?.textSecondary} style={{ wordBreak: 'break-word', flex: 1 }}>{item.comentariosRol4}</TextUI>
                                                            </div>
                                                        )}
                                                        {item.comentariosRol5 && (
                                                            <div style={{ display: 'flex', gap: '5px', alignItems: 'flex-start' }}>
                                                                <TextUI size="11px" weight="800" color={isDark ? '#3b82f6' : '#16a34a'} style={{ textTransform: 'uppercase', whiteSpace: 'nowrap' }}>{DICCIONARIO_ROLES[5]}:</TextUI>
                                                                <TextUI size="11px" color={theme?.colors?.textSecondary} style={{ wordBreak: 'break-word', flex: 1 }}>{item.comentariosRol5}</TextUI>
                                                            </div>
                                                        )}
                                                    </div>
                                                </div>
                                                <div style={{ display: 'flex', gap: '10px', flexDirection: 'column', alignItems: 'flex-end' }}>
                                                    <TextUI size="10px" weight="600" color={theme?.colors?.textSecondary} style={{ textTransform: 'uppercase', marginBottom: '2px' }}>Leyenda de Roles</TextUI>
                                                    <div style={{ display: 'flex', gap: '12px', flexWrap: 'wrap', justifyContent: 'flex-end' }}>
                                                        <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                                                            <div style={{ width: '10px', height: '10px', borderRadius: '2px', backgroundColor: isDark ? '#7c2d12' : '#e3f2fd', border: `1px solid ${isDark ? '#9a3412' : '#bfdbfe'}` }}></div>
                                                            <TextUI size="10px" style={{ textTransform: 'capitalize' }}>{DICCIONARIO_ROLES[3]}</TextUI>
                                                        </div>
                                                        <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                                                            <div style={{ width: '10px', height: '10px', borderRadius: '2px', backgroundColor: isDark ? '#1f2937' : '#fff3e0', border: `1px solid ${isDark ? '#374151' : '#fde68a'}` }}></div>
                                                            <TextUI size="10px" style={{ textTransform: 'capitalize' }}>{DICCIONARIO_ROLES[4]}</TextUI>
                                                        </div>
                                                        <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                                                            <div style={{ width: '10px', height: '10px', borderRadius: '2px', backgroundColor: isDark ? '#172554' : '#e8f5e9', border: `1px solid ${isDark ? '#1e3a8a' : '#a7f3d0'}` }}></div>
                                                            <TextUI size="10px" style={{ textTransform: 'capitalize' }}>{DICCIONARIO_ROLES[5]}</TextUI>
                                                        </div>
                                                    </div>
                                                </div>
                                            </div>

                                            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: '12px', overflow: 'auto', paddingRight: '8px' }}>
                                                {[
                                                    { key: 'codigo', label: "Código Barras", role: 5 },
                                                    { key: 'idEmpresa', label: "Empresa", role: 5 },
                                                    { key: 'codigoProveedor', label: "Cód. Proveedor", role: 5 },
                                                    { key: 'proveedor', label: "Proveedor", role: 5 },
                                                    { key: 'procedencia', label: "Procedencia", role: 5 },
                                                    { key: 'cubicaje', label: "Cubicaje", role: 5 },
                                                    { key: 'descripcionRol5', label: "Descripción Comercial", role: 5 },
                                                    { key: 'nombreExtranjero', label: "Descripción Proveedor", role: 5 },
                                                    { key: 'partidaArancelaria', label: "Posición Arancelaria", role: 5 },
                                                    { key: 'marca', label: "Marca", role: 5 },
                                                    { key: 'diseño', label: "Diseño", role: 3 },
                                                    { key: 'rin', label: "Rin", role: 3 },
                                                    { key: 'serie', label: "Serie", role: 3 },
                                                    { key: 'lonas', label: "Lonas", role: 3 },
                                                    { key: 'ancho', label: "Ancho", role: 3 },
                                                    { key: 'nomenclatura', label: "Nomenclatura", role: 3 },
                                                    { key: 'carga', label: "Índice Carga", role: 3 },
                                                    { key: 'velocidad', label: "Índice Velocidad", role: 3 },
                                                    { key: 'categoria', label: "Categoría", role: 3 },
                                                    { key: 'segmento', label: "Segmento", role: 3 },
                                                    { key: 'aplicacion', label: "Aplicación", role: 3 },
                                                    { key: 'eje', label: "Eje", role: 3 },
                                                ].map(({ key, label, role }) => {
                                                    // En ambos casos "proveedor" guarda el código de socio de negocio de SAP
                                                    // (CardCode), no el nombre, así que siempre se resuelve el nombre legible
                                                    // para mostrarlo: para Llantas/Llantas Moto contra dim_marca_proveedor_procedencia
                                                    // (getProveedorOptions), para el resto de líneas contra proveedoresPorEmpresa.
                                                    const esLlantasItem = item.linea === "LLANTAS" || item.linea === "LLANTAS MOTO";
                                                    const value = key === 'proveedor'
                                                        ? (item.proveedor
                                                            ? (esLlantasItem
                                                                ? (getProveedorOptions(item.idEmpresa, item.marca).find(o => o.value === item.proveedor)?.label || item.proveedor)
                                                                : `${item.proveedor} - ${(proveedoresPorEmpresa[getCodigoProveedorEmpresa(item.idEmpresa)] || []).find(o => o.value === item.proveedor)?.label || ''}`)
                                                            : '')
                                                        : item[key];
                                                    let bgColor = isDark ? '#111827' : '#fafafa';
                                                    let borderColor = isDark ? '#1f2937' : '#eee';

                                                    if (role === 3) {
                                                        bgColor = isDark ? '#7c2d12' : '#e3f2fd'; // Azul claro
                                                        borderColor = isDark ? '#9a3412' : '#bfdbfe';
                                                    } else if (role === 5) {
                                                        bgColor = isDark ? '#172554' : '#e8f5e9'; // Verde claro
                                                        borderColor = isDark ? '#1e3a8a' : '#a7f3d0';
                                                    } else if (role === 4) {
                                                        bgColor = isDark ? '#1f2937' : '#fff3e0'; // Naranja claro
                                                        borderColor = isDark ? '#374151' : '#fde68a';
                                                    }

                                                    return (
                                                        <div key={key} style={{
                                                            backgroundColor: bgColor,
                                                            padding: '12px',
                                                            borderRadius: '6px',
                                                            border: `1px solid ${borderColor}`,
                                                            display: 'flex',
                                                            flexDirection: 'column',
                                                            gap: '6px'
                                                        }}>
                                                            <TextUI size="11px" color={isDark ? '#cbd5e1' : theme?.colors?.textSecondary} style={{ textTransform: 'uppercase', letterSpacing: '0.5px' }}>{label}</TextUI>
                                                            <TextUI size="14px" weight="600" color={isDark ? '#ffffff' : theme?.colors?.text}>
                                                                {key === 'idEmpresa' ? (diccionarioEmpresas[value] || value || '-') : (value || '-')}
                                                            </TextUI>
                                                        </div>
                                                    );
                                                })}
                                            </div>
                                        </div>
                                    </div>

                                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '16px', backgroundColor: theme?.colors?.backgroundCard || '#fafafa', borderRadius: '8px', border: `1px solid ${theme?.colors?.border || '#eee'}` }}>
                                        <ButtonUI
                                            text="Rechazar"
                                            iconLeft="FaTimes"
                                            variant="outlined"
                                            pcolor={theme?.colors?.error || '#dc3545'}
                                            disabled={isProcessingRol1}
                                            onClick={() => {
                                                setItemToReject(item);
                                                setIsRejectModalOpen(true);
                                            }}
                                        />
                                        <div style={{ display: 'flex', alignItems: 'center', gap: '16px' }}>
                                            <ButtonUI
                                                text="Anterior ítem"
                                                iconLeft="FaChevronLeft"
                                                variant="outlined"
                                                disabled={isProcessingRol1 || currentItemIndex <= 0}
                                                onClick={() => setCurrentItemIndex(prev => prev - 1)}
                                            />
                                            <TextUI size="13px" weight="500" color={theme?.colors?.textSecondary}>
                                                Ítem {currentItemIndex + 1} de {itemsFiltrados.length}
                                            </TextUI>
                                            <ButtonUI
                                                text="Siguiente ítem"
                                                iconRight="FaChevronRight"
                                                variant="outlined"
                                                disabled={isProcessingRol1 || currentItemIndex >= itemsFiltrados.length - 1}
                                                onClick={() => setCurrentItemIndex(prev => prev + 1)}
                                            />
                                        </div>
                                        <ButtonUI
                                            text="Aceptar"
                                            iconLeft="FaCheck"
                                            pcolor={theme?.colors?.success || '#28a745'}
                                            isAsync
                                            disabled={isProcessingRol1}
                                            onClick={() => {
                                                toast.success(`Ítem ${item.codigo || item.diseño} aceptado exitosamente`);
                                                return handleActionRol1(item.id, "approve");
                                            }}
                                        />
                                    </div>
                                </div>
                            );
                        }

                        if (esLlantas) {
                            return (
                                <Tabla>
                                    <thead>
                                        <tr>
                                            <Th $fija="left" $w={ANCHO_COL_SELECCION} $align="center">
                                                <CheckboxUI
                                                    checked={itemsFiltrados.length > 0 && itemsFiltrados.every(i => selectedItemIds.has(i.id))}
                                                    onChange={(_, checked) => {
                                                        if (checked) {
                                                            setSelectedItemIds(new Set([...selectedItemIds, ...itemsFiltrados.map(i => i.id)]));
                                                        } else {
                                                            setSelectedItemIds(prev => {
                                                                const newSet = new Set(prev);
                                                                itemsFiltrados.forEach(i => newSet.delete(i.id));
                                                                return newSet;
                                                            });
                                                        }
                                                    }}
                                                />
                                            </Th>
                                            {idRolPrincipal !== 5 && idRolPrincipal !== 3 && idRolPrincipal !== 4 && (
                                                <>
                                                    <Th>Marca</Th>
                                                    <Th>Posición Arancelaria</Th>
                                                    <Th>Medida</Th>
                                                    <Th $min="150px">Diseño</Th>
                                                    <Th>Robustez</Th>
                                                    <Th>Nombre</Th>
                                                </>
                                            )}
                                            {idRolPrincipal === 3 && (
                                                <>
                                                    <Th $w={ANCHO_COL_NOMBRE} $fija="left" $offset={ANCHO_COL_SELECCION}>Nombre</Th>
                                                    <Th $min="200px">Diseño</Th>
                                                    <Th $min="100px">Rin</Th>
                                                    <Th $min="100px">Serie</Th>
                                                    <Th $min="100px">Lonas</Th>
                                                    <Th $min="100px">Ancho</Th>
                                                    <Th $min="150px">Nomenclatura</Th>
                                                    <Th $min="100px">Índice Carga</Th>
                                                    <Th $min="100px">Índice Velocidad</Th>
                                                    <Th $min="150px">Categoría</Th>
                                                    <Th $min="150px">Segmento</Th>
                                                    <Th $min="150px">Aplicación</Th>
                                                    <Th $min="150px">Eje</Th>
                                                    <Th $min="200px">Comentarios</Th>
                                                    <Th $w="100px" $align="center" $fija="right">Acciones</Th>
                                                </>
                                            )}
                                            {idRolPrincipal === 4 && (
                                                <>
                                                    <Th $min="200px">Marca</Th>
                                                    <Th $min="250px">Diseño</Th>
                                                    <Th $w="450px" $fija="left" $offset={ANCHO_COL_SELECCION}>Nombre</Th>
                                                    <Th>Imagen PNG</Th>
                                                    <Th>Imagen WebP</Th>
                                                    <Th $w="130px">Comentarios</Th>
                                                    <Th $w="100px" $align="center" $fija="right">Acciones</Th>
                                                </>
                                            )}
                                            {idRolPrincipal === 5 && (
                                                <>
                                                    <Th>Empresa</Th>
                                                    <Th $min="200px">Marca</Th>
                                                    <Th $min="140px">Tipo</Th>
                                                    <Th $w="380px" $fija="left" $offset={ANCHO_COL_SELECCION}>Nombre</Th>
                                                    <Th $min="150px">Diseño</Th>
                                                    <Th>Letra Diseño</Th>
                                                    <Th>Color Letra</Th>
                                                    <Th $min="300px">Código Barras</Th>
                                                    <Th>Código Proveedor</Th>
                                                    <Th $min="220px">Proveedor</Th>
                                                    <Th $min="160px">Procedencia</Th>
                                                    <Th>Descripción Proveedor</Th>
                                                    <Th>Partida Arancelaria</Th>
                                                    <Th $min="380px">Nombre Del Sistema</Th>
                                                    <Th $align="center" $w="90px">Es nuevo</Th>
                                                    <Th $align="center" $w="140px">Visible EasySales</Th>
                                                    <Th $min="200px">Comentarios</Th>
                                                    <Th $min="100px" $w="100px" $align="center" $fija="right">Acciones</Th>
                                                </>
                                            )}
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {itemsFiltrados.length === 0 ? (
                                            <tr>
                                                <Td colSpan={99} style={{ padding: "20px", textAlign: "center", color: theme?.colors?.textSecondary || "#888" }}>
                                                    No hay ítems de Llantas
                                                </Td>
                                            </tr>
                                        ) : itemsFiltrados.map((item, idx) => (
                                            <Fila key={item.id} $par={idx % 2 === 0} $sel={selectedItemIds.has(item.id)}>
                                                <Td $densa $align="center" $fija="left" $w={ANCHO_COL_SELECCION}>
                                                    <div style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: "6px" }}>
                                                        <NumeroFila>{idx + 1}</NumeroFila>
                                                        <CheckboxUI
                                                            checked={selectedItemIds.has(item.id)}
                                                            onChange={(_, checked) => {
                                                                setSelectedItemIds(prev => {
                                                                    const newSet = new Set(prev);
                                                                    if (checked) newSet.add(item.id);
                                                                    else newSet.delete(item.id);
                                                                    return newSet;
                                                                });
                                                            }}
                                                        />
                                                    </div>
                                                </Td>
                                                {idRolPrincipal !== 5 && idRolPrincipal !== 3 && idRolPrincipal !== 4 && (
                                                    <>
                                                        <Td $densa><InputUI style={{ height: "30px", fontSize: "12px", minHeight: "30px", textTransform: "uppercase", minWidth: "100px" }} value={item.marcaRef || ""} onChange={(v) => actualizarCampoFila(item.id, "marcaRef", v)} /></Td>
                                                        <Td $densa>
                                                            <SelectUI
                                                                options={
                                                                    lineaSeleccionada?.value === "LLANTAS MOTO"
                                                                        ? [{ value: "4011.40.00.00", label: "4011.40.00.00" }]
                                                                        : [
                                                                            { value: "4011.10.10.00", label: "4011.10.10.00" },
                                                                            { value: "4011.20.10.10", label: "4011.20.10.10" },
                                                                            { value: "4011.20.10.90", label: "4011.20.10.90" },
                                                                            { value: "4011.20.90.10", label: "4011.20.90.10" },
                                                                            { value: "4011.20.90.90", label: "4011.20.90.90" },
                                                                            { value: "4011.40.00.00", label: "4011.40.00.00" },
                                                                        ]
                                                                }
                                                                value={item.partidaArancelaria ? { value: item.partidaArancelaria, label: item.partidaArancelaria } : null}
                                                                onChange={(v) => actualizarCampoFila(item.id, "partidaArancelaria", v?.value)}
                                                                minWidth="150px"
                                                                style={{ height: "30px", fontSize: "12px", minHeight: "30px", textTransform: "uppercase" }}
                                                            />
                                                        </Td>
                                                        <Td $densa><InputUI style={{ height: "30px", fontSize: "12px", minHeight: "30px", textTransform: "uppercase", minWidth: "150px" }} value={item.medida || ""} onChange={(v) => actualizarCampoFila(item.id, "medida", v)} /></Td>
                                                        <Td $densa><InputUI style={{ height: "30px", fontSize: "12px", minHeight: "30px", textTransform: "uppercase", minWidth: "100px" }} value={item.diseño || ""} onChange={(v) => actualizarCampoFila(item.id, "diseño", v)} /></Td>
                                                        <Td $densa><InputUI style={{ height: "30px", fontSize: "12px", minHeight: "30px", textTransform: "uppercase", minWidth: "100px" }} value={item.robustez || ""} onChange={(v) => actualizarCampoFila(item.id, "robustez", v)} /></Td>
                                                        <Td $densa><InputUI style={{ height: "30px", fontSize: "12px", minHeight: "30px", textTransform: "uppercase", minWidth: "150px" }} value={item.descripcionConVariables || ""} onChange={(v) => actualizarCampoFila(item.id, "descripcionConVariables", v)} /></Td>
                                                    </>
                                                )}
                                                {idRolPrincipal === 3 && (
                                                    <>
                                                        <Td $densa $fija="left" $offset={ANCHO_COL_SELECCION} $w={ANCHO_COL_NOMBRE}>
                                                            <CeldaLectura title={item.descripcion || ""}>
                                                                {item.descripcion || "-"}
                                                            </CeldaLectura>
                                                        </Td>
                                                        <Td $densa><InputUI style={{ height: "30px", fontSize: "12px", minHeight: "30px", textTransform: "uppercase", minWidth: "100px" }} value={item.diseño || ""} onChange={(v) => actualizarCampoFila(item.id, "diseño", v)} /></Td>
                                                        <Td $densa><InputUI style={{ height: "30px", fontSize: "12px", minHeight: "30px", textTransform: "uppercase", minWidth: "80px" }} value={item.rin || ""} formatValue={handleRinSerieAncho} onChange={(v) => actualizarCampoFila(item.id, "rin", handleRinSerieAncho(v))} /></Td>
                                                        <Td $densa><InputUI style={{ height: "30px", fontSize: "12px", minHeight: "30px", textTransform: "uppercase", minWidth: "80px" }} value={item.serie || ""} formatValue={handleOneDecimalInput} onChange={(v) => actualizarCampoFila(item.id, "serie", handleOneDecimalInput(v))} /></Td>
                                                        <Td $densa><InputUI style={{ height: "30px", fontSize: "12px", minHeight: "30px", textTransform: "uppercase", minWidth: "80px" }} value={item.lonas || ""} formatValue={handleNumericInput} onChange={(v) => actualizarCampoFila(item.id, "lonas", handleNumericInput(v))} /></Td>
                                                        <Td $densa><InputUI style={{ height: "30px", fontSize: "12px", minHeight: "30px", textTransform: "uppercase", minWidth: "80px" }} value={item.ancho || ""} formatValue={handleRinSerieAncho} onChange={(v) => actualizarCampoFila(item.id, "ancho", handleRinSerieAncho(v))} /></Td>
                                                        <Td $densa>
                                                            <SelectUI
                                                                options={TIPOS_LLANTAS}
                                                                value={item.nomenclatura ? { value: item.nomenclatura, label: item.nomenclatura } : null}
                                                                onChange={(v) => actualizarCampoFila(item.id, "nomenclatura", v?.value)}
                                                                minWidth="120px"
                                                                style={{ height: "30px", fontSize: "12px", minHeight: "30px", textTransform: "uppercase" }}
                                                            />
                                                        </Td>
                                                        <Td $densa><InputUI style={{ height: "30px", fontSize: "12px", minHeight: "30px", textTransform: "uppercase", minWidth: "80px" }} value={item.carga || ""} formatValue={handleCargaInput} onChange={(v) => actualizarCampoFila(item.id, "carga", handleCargaInput(v))} /></Td>
                                                        <Td $densa><InputUI style={{ height: "30px", fontSize: "12px", minHeight: "30px", textTransform: "uppercase", minWidth: "80px" }} value={item.velocidad || ""} formatValue={handleVelocidadInput} onChange={(v) => actualizarCampoFila(item.id, "velocidad", handleVelocidadInput(v))} /></Td>
                                                        <Td $densa>
                                                            <SelectUI
                                                                options={Object.keys(getCategoriasPorLinea(item.linea || lineaSeleccionada?.value)).map(k => ({ value: k, label: k }))}
                                                                value={item.categoria ? { value: item.categoria, label: item.categoria } : null}
                                                                onChange={(v) => {
                                                                    actualizarCampoFila(item.id, "categoria", v?.value);
                                                                    actualizarCampoFila(item.id, "segmento", "");
                                                                    actualizarCampoFila(item.id, "aplicacion", "");
                                                                    actualizarCampoFila(item.id, "eje", "");
                                                                }}
                                                                minWidth="140px"
                                                                style={{ height: "30px", fontSize: "12px", minHeight: "30px", textTransform: "uppercase" }}
                                                            />
                                                        </Td>
                                                        <Td $densa>
                                                            <SelectUI
                                                                options={item.categoria && getCategoriasPorLinea(item.linea || lineaSeleccionada?.value)[item.categoria]?.segmentos ? Object.keys(getCategoriasPorLinea(item.linea || lineaSeleccionada?.value)[item.categoria].segmentos).map(k => ({ value: k, label: k })) : []}
                                                                value={item.segmento ? { value: item.segmento, label: item.segmento } : null}
                                                                onChange={(v) => {
                                                                    actualizarCampoFila(item.id, "segmento", v?.value);
                                                                    actualizarCampoFila(item.id, "aplicacion", "");
                                                                    actualizarCampoFila(item.id, "eje", "");
                                                                }}
                                                                minWidth="140px"
                                                                style={{ height: "30px", fontSize: "12px", minHeight: "30px", textTransform: "uppercase" }}
                                                                disabled={!item.categoria}
                                                            />
                                                        </Td>
                                                        <Td $densa>
                                                            <SelectUI
                                                                options={item.categoria && item.segmento && getCategoriasPorLinea(item.linea || lineaSeleccionada?.value)[item.categoria]?.segmentos?.[item.segmento]?.aplicaciones ? Object.keys(getCategoriasPorLinea(item.linea || lineaSeleccionada?.value)[item.categoria].segmentos[item.segmento].aplicaciones).map(k => ({ value: k, label: k })) : []}
                                                                value={item.aplicacion ? { value: item.aplicacion, label: item.aplicacion } : null}
                                                                onChange={(v) => {
                                                                    actualizarCampoFila(item.id, "aplicacion", v?.value);
                                                                    actualizarCampoFila(item.id, "eje", "");
                                                                }}
                                                                minWidth="140px"
                                                                style={{ height: "30px", fontSize: "12px", minHeight: "30px", textTransform: "uppercase" }}
                                                                disabled={!item.segmento}
                                                            />
                                                        </Td>
                                                        <Td $densa>
                                                            <SelectUI
                                                                options={item.categoria && item.segmento && item.aplicacion && getCategoriasPorLinea(item.linea || lineaSeleccionada?.value)[item.categoria]?.segmentos?.[item.segmento]?.aplicaciones?.[item.aplicacion] ? getCategoriasPorLinea(item.linea || lineaSeleccionada?.value)[item.categoria].segmentos[item.segmento].aplicaciones[item.aplicacion].map(k => ({ value: k, label: k })) : []}
                                                                value={item.eje ? { value: item.eje, label: item.eje } : null}
                                                                onChange={(v) => actualizarCampoFila(item.id, "eje", v?.value)}
                                                                minWidth="140px"
                                                                style={{ height: "30px", fontSize: "12px", minHeight: "30px", textTransform: "uppercase" }}
                                                                disabled={!item.aplicacion}
                                                            />
                                                        </Td>
                                                        <Td $densa>
                                                            <InputUI
                                                                style={{ height: "30px", fontSize: "12px", minHeight: "30px", textTransform: "uppercase", minWidth: "180px" }}
                                                                value={item.comentarios || ""}
                                                                onChange={(v) => actualizarCampoFila(item.id, "comentarios", v)}
                                                            />
                                                        </Td>
                                                        <Td $densa $align="center" $fija="right">
                                                            <ButtonUI
                                                                text="Motivo de rechazo"
                                                                variant="outlined"
                                                                pcolor={theme?.colors?.warning || "#ffc107"}
                                                                style={{ padding: "4px 8px", fontSize: "11px", minWidth: "auto" }}
                                                                disabled={!item.fueRechazado}
                                                                onClick={() => {
                                                                    setSelectedRejectionReason(item.motivoRechazo);
                                                                    setIsViewReasonModalOpen(true);
                                                                }}
                                                            />
                                                        </Td>
                                                    </>
                                                )}
                                                {idRolPrincipal === 4 && (
                                                    <>

                                                        <Td $densa>
                                                            <CeldaLectura title={item.marca || "-"}>
                                                                {item.marca || "-"}
                                                            </CeldaLectura>
                                                        </Td>
                                                        <Td $densa>
                                                            <CeldaLectura title={item.diseño || "-"}>
                                                                {item.diseño || "-"}
                                                            </CeldaLectura>
                                                        </Td>
                                                        <Td $densa $fija="left" $offset={ANCHO_COL_SELECCION} $w="450px">
                                                            <CeldaLectura title={item.descripcion || "-"}>
                                                                {item.descripcion || "-"}
                                                            </CeldaLectura>
                                                        </Td>
                                                        <Td $densa>
                                                            <div style={{
                                                                position: 'relative',
                                                                width: '100%',
                                                                height: '40px',
                                                                backgroundColor: isDark ? '#1e293b' : '#f8fafc',
                                                                border: `1px dashed ${isDark ? '#475569' : '#cbd5e1'}`,
                                                                borderRadius: '6px',
                                                                display: 'flex',
                                                                alignItems: 'center',
                                                                justifyContent: 'center',
                                                                cursor: disenioEstaVerificando(item) ? 'wait' : 'pointer',
                                                                opacity: disenioEstaVerificando(item) ? 0.6 : 1,
                                                                transition: 'all 0.2s ease',
                                                                overflow: 'hidden'
                                                            }}
                                                                onMouseEnter={(e) => {
                                                                    e.currentTarget.style.borderColor = theme?.colors?.primary;
                                                                    e.currentTarget.style.backgroundColor = isDark ? '#1e293b' : '#f1f5f9';
                                                                }}
                                                                onMouseLeave={(e) => {
                                                                    e.currentTarget.style.borderColor = isDark ? '#475569' : '#cbd5e1';
                                                                    e.currentTarget.style.backgroundColor = isDark ? '#1e293b' : '#f8fafc';
                                                                }}
                                                                onClick={() => { if (!disenioEstaVerificando(item)) document.getElementById(`png-upload-${item.id}`).click(); }}
                                                                title={disenioEstaVerificando(item) ? "Verificando si el diseño ya tiene imagen en storage..." : (!item.imagenPng && imagenesDisenioExistente[getDisenioKey(item)]?.png?.exists ? "Ya existe una imagen PNG para este diseño. Click para reemplazarla." : undefined)}
                                                            >
                                                                {disenioEstaVerificando(item) ? (
                                                                    <TextUI size="11px" color={theme?.colors?.textSecondary}>Verificando...</TextUI>
                                                                ) : item.imagenPng ? (
                                                                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px', padding: '0 8px', width: '100%' }}>
                                                                        <div style={{ width: '8px', height: '8px', borderRadius: '50%', backgroundColor: '#10b981' }} />
                                                                        <TextUI size="11px" color={theme?.colors?.text} style={{ whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                                                                            {item.imagenPng.name}
                                                                        </TextUI>
                                                                    </div>
                                                                ) : imagenesDisenioExistente[getDisenioKey(item)]?.png?.exists ? (
                                                                    <img
                                                                        src={imagenesDisenioExistente[getDisenioKey(item)]?.png?.previewUrl || imagenesDisenioExistente[getDisenioKey(item)]?.png?.url}
                                                                        alt="Imagen PNG existente"
                                                                        style={{ width: '32px', height: '32px', objectFit: 'contain', borderRadius: '4px' }}
                                                                    />
                                                                ) : (
                                                                    <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                                                                        <span style={{ color: theme?.colors?.primary, fontSize: '14px' }}>📄</span>
                                                                        <TextUI size="11px" color={theme?.colors?.textSecondary} weight="500">Subir PNG</TextUI>
                                                                    </div>
                                                                )}
                                                                <input
                                                                    id={`png-upload-${item.id}`}
                                                                    type="file"
                                                                    accept=".png"
                                                                    disabled={disenioEstaVerificando(item)}
                                                                    style={{ display: 'none' }}
                                                                    onChange={(e) => {
                                                                        const file = e.target.files[0];
                                                                        if (file) {
                                                                            if (file.type !== "image/png") {
                                                                                toast.error("Solo se permiten archivos PNG");
                                                                                return;
                                                                            }
                                                                            if (file.size > 2 * 1024 * 1024) {
                                                                                toast.error("La imagen PNG no debe superar 2MB");
                                                                                return;
                                                                            }
                                                                            actualizarCampoFila(item.id, "imagenPng", file);
                                                                        }
                                                                    }}
                                                                />
                                                            </div>
                                                        </Td>
                                                        <Td $densa>
                                                            <div style={{
                                                                position: 'relative',
                                                                width: '100%',
                                                                height: '40px',
                                                                backgroundColor: isDark ? '#1e293b' : '#f8fafc',
                                                                border: `1px dashed ${isDark ? '#475569' : '#cbd5e1'}`,
                                                                borderRadius: '6px',
                                                                display: 'flex',
                                                                alignItems: 'center',
                                                                justifyContent: 'center',
                                                                cursor: disenioEstaVerificando(item) ? 'wait' : 'pointer',
                                                                opacity: disenioEstaVerificando(item) ? 0.6 : 1,
                                                                transition: 'all 0.2s ease',
                                                                overflow: 'hidden'
                                                            }}
                                                                onMouseEnter={(e) => {
                                                                    e.currentTarget.style.borderColor = theme?.colors?.primary;
                                                                    e.currentTarget.style.backgroundColor = isDark ? '#1e293b' : '#f1f5f9';
                                                                }}
                                                                onMouseLeave={(e) => {
                                                                    e.currentTarget.style.borderColor = isDark ? '#475569' : '#cbd5e1';
                                                                    e.currentTarget.style.backgroundColor = isDark ? '#1e293b' : '#f8fafc';
                                                                }}
                                                                onClick={() => { if (!disenioEstaVerificando(item)) document.getElementById(`webp-upload-${item.id}`).click(); }}
                                                                title={disenioEstaVerificando(item) ? "Verificando si el diseño ya tiene imagen en storage..." : (!item.imagenWebp && imagenesDisenioExistente[getDisenioKey(item)]?.webp?.exists ? "Ya existe una imagen WebP para este diseño. Click para reemplazarla." : undefined)}
                                                            >
                                                                {disenioEstaVerificando(item) ? (
                                                                    <TextUI size="11px" color={theme?.colors?.textSecondary}>Verificando...</TextUI>
                                                                ) : item.imagenWebp ? (
                                                                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px', padding: '0 8px', width: '100%' }}>
                                                                        <div style={{ width: '8px', height: '8px', borderRadius: '50%', backgroundColor: '#10b981' }} />
                                                                        <TextUI size="11px" color={theme?.colors?.text} style={{ whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                                                                            {item.imagenWebp.name}
                                                                        </TextUI>
                                                                    </div>
                                                                ) : imagenesDisenioExistente[getDisenioKey(item)]?.webp?.exists ? (
                                                                    <img
                                                                        src={imagenesDisenioExistente[getDisenioKey(item)]?.webp?.url}
                                                                        alt="Imagen WebP existente"
                                                                        style={{ width: '32px', height: '32px', objectFit: 'contain', borderRadius: '4px' }}
                                                                    />
                                                                ) : (
                                                                    <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                                                                        <span style={{ color: theme?.colors?.primary, fontSize: '14px' }}>🖼️</span>
                                                                        <TextUI size="11px" color={theme?.colors?.textSecondary} weight="500">Subir WEBP</TextUI>
                                                                    </div>
                                                                )}
                                                                <input
                                                                    id={`webp-upload-${item.id}`}
                                                                    type="file"
                                                                    accept=".webp"
                                                                    disabled={disenioEstaVerificando(item)}
                                                                    style={{ display: 'none' }}
                                                                    onChange={(e) => {
                                                                        const file = e.target.files[0];
                                                                        if (file) {
                                                                            if (file.type !== "image/webp") {
                                                                                toast.error("Solo se permiten archivos WEBP");
                                                                                return;
                                                                            }
                                                                            if (file.size > 2 * 1024 * 1024) {
                                                                                toast.error("La imagen WEBP no debe superar 2MB");
                                                                                return;
                                                                            }
                                                                            actualizarCampoFila(item.id, "imagenWebp", file);
                                                                        }
                                                                    }}
                                                                />
                                                            </div>
                                                        </Td>
                                                        <Td $densa>
                                                            <InputUI
                                                                style={{ height: "30px", fontSize: "12px", minHeight: "30px", textTransform: "uppercase", width: "110px" }}
                                                                value={item.comentarios || ""}
                                                                onChange={(v) => actualizarCampoFila(item.id, "comentarios", v)}
                                                            />
                                                        </Td>
                                                        <Td $densa $align="center" $fija="right">
                                                            <ButtonUI
                                                                text="Motivo de rechazo"
                                                                variant="outlined"
                                                                pcolor={theme?.colors?.warning || "#ffc107"}
                                                                style={{ padding: "4px 8px", fontSize: "11px", minWidth: "auto" }}
                                                                disabled={!item.fueRechazado}
                                                                onClick={() => {
                                                                    setSelectedRejectionReason(item.motivoRechazo);
                                                                    setIsViewReasonModalOpen(true);
                                                                }}
                                                            />
                                                        </Td>
                                                    </>
                                                )}
                                                {idRolPrincipal === 5 && (
                                                    <>
                                                        <Td $densa>
                                                            <SelectUI
                                                                options={opcionesEmpresasPermitidas}
                                                                value={item.idEmpresa ? { value: item.idEmpresa, label: diccionarioEmpresas[item.idEmpresa] } : null}
                                                                onChange={(v) => actualizarCampoFila(item.id, "idEmpresa", v?.value)}
                                                                minWidth="130px"
                                                                style={{ height: "30px", fontSize: "12px", minHeight: "30px", textTransform: "uppercase" }}
                                                            />
                                                        </Td>
                                                        <Td $densa>
                                                            <SelectUI
                                                                options={getBrandOptions(item.idEmpresa)}
                                                                value={item.marca ? { value: item.marca, label: item.marca } : null}
                                                                onChange={(v) => actualizarCampoFila(item.id, "marca", v?.value)}
                                                                minWidth="200px"
                                                                style={{ height: "30px", fontSize: "12px", minHeight: "30px", textTransform: "uppercase" }}
                                                                isCreatable={true}
                                                            />
                                                        </Td>
                                                        <Td $densa>
                                                            <SelectUI
                                                                options={getTipoOptionsForMarca(item.marca)}
                                                                value={item.tipo ? { value: item.tipo, label: item.tipo } : null}
                                                                onChange={(v) => actualizarCampoFila(item.id, "tipo", v?.value)}
                                                                minWidth="160px"
                                                                style={{ height: "30px", fontSize: "12px", minHeight: "30px", textTransform: "uppercase" }}
                                                            />
                                                        </Td>
                                                        <Td $densa $fija="left" $offset={ANCHO_COL_SELECCION} $w="380px"><InputUI style={{ height: "30px", fontSize: "12px", minHeight: "30px", textTransform: "uppercase", minWidth: "380px" }} value={item.descripcionRol5 || ""} onChange={(v) => actualizarCampoFila(item.id, "descripcionRol5", v)} /></Td>
                                                        <Td $densa><InputUI maxLength={20} style={{ height: "30px", fontSize: "12px", minHeight: "30px", textTransform: "uppercase", minWidth: "100px" }} value={item.diseño || ""} onChange={(v) => actualizarCampoFila(item.id, "diseño", v.slice(0, 20))} /></Td>
                                                        <Td $densa><InputUI style={{ height: "30px", fontSize: "12px", minHeight: "30px", textTransform: "uppercase", minWidth: "100px" }} value={item.letraDiseño || ""} onChange={(v) => actualizarCampoFila(item.id, "letraDiseño", v)} /></Td>
                                                        <Td $densa>
                                                            <SelectUI
                                                                options={opcionesColorLetra}
                                                                value={item.colorLetra ? { value: item.colorLetra, label: item.colorLetra } : null}
                                                                onChange={(v) => actualizarCampoFila(item.id, "colorLetra", v?.value)}
                                                                minWidth="100px"
                                                                style={{ height: "30px", fontSize: "12px", minHeight: "30px", textTransform: "uppercase" }}
                                                            />
                                                        </Td>
                                                        <Td $densa><InputUI style={{ height: "30px", fontSize: "12px", minHeight: "30px", textTransform: "uppercase", minWidth: "300px" }} value={item.codigo || ""} onChange={(v) => actualizarCampoFila(item.id, "codigo", v)} /></Td>
                                                        <Td $densa><InputUI style={{ height: "30px", fontSize: "12px", minHeight: "30px", textTransform: "uppercase", minWidth: "100px" }} value={item.codigoProveedor || ""} onChange={(v) => actualizarCampoFila(item.id, "codigoProveedor", v)} /></Td>
                                                        <Td $densa>
                                                            {(() => {
                                                                const opcionesProveedor = getProveedorOptions(item.idEmpresa, item.marca);
                                                                return (
                                                                    <SelectUI
                                                                        options={opcionesProveedor}
                                                                        value={item.proveedor ? { value: item.proveedor, label: opcionesProveedor.find(o => o.value === item.proveedor)?.label || item.proveedor } : null}
                                                                        onChange={(v) => actualizarCampoFila(item.id, "proveedor", v?.value)}
                                                                        minWidth="200px"
                                                                        style={{ height: "30px", fontSize: "12px", minHeight: "30px" }}
                                                                    />
                                                                );
                                                            })()}
                                                        </Td>
                                                        <Td $densa>
                                                            <SelectUI
                                                                options={getProcedenciaOptions(item.idEmpresa, item.marca, item.proveedor)}
                                                                value={item.procedencia ? { value: item.procedencia, label: item.procedencia } : null}
                                                                onChange={(v) => actualizarCampoFila(item.id, "procedencia", v?.value)}
                                                                minWidth="160px"
                                                                style={{ height: "30px", fontSize: "12px", minHeight: "30px", textTransform: "uppercase" }}
                                                            />
                                                        </Td>
                                                        <Td $densa><InputUI style={{ height: "30px", fontSize: "12px", minHeight: "30px", textTransform: "uppercase", minWidth: "120px" }} value={item.nombreExtranjero || ""} onChange={(v) => actualizarCampoFila(item.id, "nombreExtranjero", v)} /></Td>
                                                        <Td $densa>
                                                            {(() => {
                                                                // Ya no se elige libremente: se deriva del tipo (core.dim_partidas_arancelarias).
                                                                // Solo se muestra un select cuando el tipo tiene más de una partida válida
                                                                // (hoy: AUTO/CAMIONETA y CAMION); si tiene una sola, se muestra de solo lectura.
                                                                const opcionesPartida = getPartidaArancelariaOptionsForTipo(item.tipo);
                                                                if (opcionesPartida.length > 1) {
                                                                    return (
                                                                        <SelectUI
                                                                            options={opcionesPartida}
                                                                            value={item.partidaArancelaria ? { value: item.partidaArancelaria, label: item.partidaArancelaria } : null}
                                                                            onChange={(v) => actualizarCampoFila(item.id, "partidaArancelaria", v?.value)}
                                                                            minWidth="140px"
                                                                            style={{ height: "30px", fontSize: "12px", minHeight: "30px", textTransform: "uppercase" }}
                                                                        />
                                                                    );
                                                                }
                                                                return (
                                                                    <div style={{ height: "30px", display: "flex", alignItems: "center", fontSize: "12px", minWidth: "140px", color: theme?.colors?.textSecondary, backgroundColor: theme?.colors?.border + "22", padding: "0 8px", borderRadius: "4px", whiteSpace: "nowrap" }}>
                                                                        {item.partidaArancelaria || "—"}
                                                                    </div>
                                                                );
                                                            })()}
                                                        </Td>
                                                        <Td $densa>
                                                            <div style={{ height: "30px", display: "flex", alignItems: "center", fontSize: "11px", textTransform: "uppercase", minWidth: "380px", color: theme?.colors?.textSecondary, backgroundColor: theme?.colors?.border + "22", padding: "0 8px", borderRadius: "4px", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }} title={item.nombreSistema}>{item.nombreSistema || "N/A"}</div>
                                                            {erroresEnvioPorId[item.id] && (
                                                                <div style={{ fontSize: "10px", color: theme?.colors?.danger || "#dc3545", marginTop: "2px", fontWeight: 600 }}>
                                                                    {erroresEnvioPorId[item.id]}
                                                                </div>
                                                            )}
                                                        </Td>
                                                        <Td $densa $align="center">
                                                            <CheckboxUI
                                                                checked={esNuevo(item)}
                                                                onChange={(_, checked) => actualizarCampoFila(item.id, "isNew", checked)}
                                                            />
                                                        </Td>
                                                        <Td $densa $align="center">
                                                            <CheckboxUI
                                                                checked={esVisibleEasySales(item)}
                                                                onChange={(_, checked) => actualizarCampoFila(item.id, "visibleEasySales", checked)}
                                                            />
                                                        </Td>
                                                        <Td $densa>
                                                            <InputUI
                                                                style={{ height: "30px", fontSize: "12px", minHeight: "30px", textTransform: "uppercase", minWidth: "180px" }}
                                                                value={item.comentarios || ""}
                                                                onChange={(v) => actualizarCampoFila(item.id, "comentarios", v)}
                                                            />
                                                        </Td>
                                                    </>
                                                )}
                                                {/* Los roles 3 y 4 ya traen su propia celda de acciones
                                                    ("Motivo de rechazo"), así que esta quedaría vacía y sin
                                                    cabecera: una columna de más en el tbody. */}
                                                {idRolPrincipal !== 3 && idRolPrincipal !== 4 && (
                                                    <Td $align="center" $fija="right">
                                                        {idRolPrincipal === 5 && item.fueRechazado ? (
                                                            <ButtonUI
                                                                text="Motivo Rechazo"
                                                                variant="outlined"
                                                                pcolor={theme?.colors?.warning || "#ffc107"}
                                                                style={{ padding: "4px 8px", fontSize: "11px", minWidth: "auto" }}
                                                                onClick={() => {
                                                                    setSelectedRejectionReason(item.motivoRechazo);
                                                                    setIsViewReasonModalOpen(true);
                                                                }}
                                                            />
                                                        ) : (
                                                            <ButtonUI text="Eliminar" variant="outlined" pcolor={theme?.colors?.error || "#dc3545"} style={{ padding: "4px 8px", fontSize: "11px", minWidth: "auto" }} onClick={() => eliminarItem(item.id)} />
                                                        )}
                                                    </Td>
                                                )}
                                            </Fila>
                                        ))}
                                    </tbody>
                                </Tabla>
                            );
                        } else if (esLubricantes) {
                            return (
                                <Tabla>
                                    <thead>
                                        <tr>
                                            <Th $fija="left" $w={ANCHO_COL_SELECCION} $align="center">
                                                <CheckboxUI
                                                    checked={itemsFiltrados.length > 0 && itemsFiltrados.every(i => selectedItemIds.has(i.id))}
                                                    onChange={(_, checked) => {
                                                        if (checked) {
                                                            setSelectedItemIds(new Set([...selectedItemIds, ...itemsFiltrados.map(i => i.id)]));
                                                        } else {
                                                            setSelectedItemIds(prev => {
                                                                const newSet = new Set(prev);
                                                                itemsFiltrados.forEach(i => newSet.delete(i.id));
                                                                return newSet;
                                                            });
                                                        }
                                                    }}
                                                />
                                            </Th>
                                            {idRolPrincipal !== 5 && (
                                                <>
                                                    <Th>Marca/Familia</Th>
                                                    <Th>Tipo</Th>
                                                    <Th>Viscosidad</Th>
                                                    <Th>Presentación</Th>
                                                    <Th>Nombre</Th>
                                                    <Th $min="200px">Comentarios</Th>
                                                </>
                                            )}
                                            {idRolPrincipal === 5 && (
                                                <>
                                                    <Th>Empresa</Th>
                                                    <Th $min="200px">Marca</Th>
                                                    <Th $min="140px">Tipo</Th>
                                                    <Th $min="380px">Nombre</Th>
                                                    <Th $min="150px">Diseño</Th>
                                                    <Th>Letra Diseño</Th>
                                                    <Th>Color Letra</Th>
                                                    <Th $min="300px">Código Barras</Th>
                                                    <Th>Cód. Proveedor</Th>
                                                    <Th $min="220px">Proveedor</Th>
                                                    <Th>Descripción Proveedor</Th>
                                                    <Th>Partida Arancelaria</Th>
                                                    <Th $min="380px">Nombre Del Sistema</Th>
                                                    <Th $align="center" $w="90px">Es nuevo</Th>
                                                    <Th $align="center" $w="140px">Visible EasySales</Th>
                                                    <Th $min="200px">Comentarios</Th>
                                                    <Th $min="100px" $w="100px" $align="center" $fija="right">Acciones</Th>
                                                </>
                                            )}
                                            <Th $w="100px" $align="center" $fija="right">Acciones</Th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {itemsFiltrados.length === 0 ? (
                                            <tr>
                                                <Td colSpan={99} style={{ padding: "20px", textAlign: "center", color: theme?.colors?.textSecondary || "#888" }}>
                                                    No hay ítems de Lubricantes
                                                </Td>
                                            </tr>
                                        ) : itemsFiltrados.map((item, idx) => (
                                            <Fila key={item.id} $par={idx % 2 === 0} $sel={selectedItemIds.has(item.id)}>
                                                <Td $densa $align="center" $fija="left" $w={ANCHO_COL_SELECCION}>
                                                    <div style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: "6px" }}>
                                                        <NumeroFila>{idx + 1}</NumeroFila>
                                                        <CheckboxUI
                                                            checked={selectedItemIds.has(item.id)}
                                                            onChange={(_, checked) => {
                                                                setSelectedItemIds(prev => {
                                                                    const newSet = new Set(prev);
                                                                    if (checked) newSet.add(item.id);
                                                                    else newSet.delete(item.id);
                                                                    return newSet;
                                                                });
                                                            }}
                                                        />
                                                    </div>
                                                </Td>
                                                {idRolPrincipal !== 5 && (
                                                    <>
                                                        <Td $densa><InputUI style={{ height: "30px", fontSize: "12px", minHeight: "30px", textTransform: "uppercase", minWidth: "150px" }} value={item.marca || ""} onChange={(v) => actualizarCampoFila(item.id, "marca", v)} /></Td>
                                                        <Td $densa><InputUI style={{ height: "30px", fontSize: "12px", minHeight: "30px", textTransform: "uppercase", minWidth: "100px" }} value={item.tipoLub || ""} onChange={(v) => actualizarCampoFila(item.id, "tipoLub", v)} /></Td>
                                                        <Td $densa><InputUI style={{ height: "30px", fontSize: "12px", minHeight: "30px", textTransform: "uppercase", minWidth: "100px" }} value={item.viscosidad || ""} onChange={(v) => actualizarCampoFila(item.id, "viscosidad", v)} /></Td>
                                                        <Td $densa><InputUI style={{ height: "30px", fontSize: "12px", minHeight: "30px", textTransform: "uppercase", minWidth: "150px" }} value={item.presentacion || ""} onChange={(v) => actualizarCampoFila(item.id, "presentacion", v)} /></Td>
                                                        <Td $densa><InputUI style={{ height: "30px", fontSize: "12px", minHeight: "30px", textTransform: "uppercase", minWidth: "150px" }} value={item.descripcionConVariables || ""} onChange={(v) => actualizarCampoFila(item.id, "descripcionConVariables", v)} /></Td>
                                                        {(idRolPrincipal === 3 || idRolPrincipal === 4) && (
                                                            <Td $densa>
                                                                <InputUI
                                                                    style={{ height: "30px", fontSize: "12px", minHeight: "30px", textTransform: "uppercase", minWidth: "180px" }}
                                                                    value={item.comentarios || ""}
                                                                    onChange={(v) => actualizarCampoFila(item.id, "comentarios", v)}
                                                                />
                                                            </Td>
                                                        )}
                                                    </>
                                                )}
                                                {idRolPrincipal === 5 && (
                                                    <>
                                                        <Td $densa>
                                                            <SelectUI
                                                                options={opcionesEmpresasPermitidas}
                                                                value={item.idEmpresa ? { value: item.idEmpresa, label: diccionarioEmpresas[item.idEmpresa] } : null}
                                                                onChange={(v) => actualizarCampoFila(item.id, "idEmpresa", v?.value)}
                                                                minWidth="130px"
                                                                style={{ height: "30px", fontSize: "12px", minHeight: "30px", textTransform: "uppercase" }}
                                                            />
                                                        </Td>
                                                        <Td $densa>
                                                            <SelectUI
                                                                options={getBrandOptions(item.idEmpresa)}
                                                                value={item.marca ? { value: item.marca, label: item.marca } : null}
                                                                onChange={(v) => actualizarCampoFila(item.id, "marca", v?.value)}
                                                                minWidth="200px"
                                                                style={{ height: "30px", fontSize: "12px", minHeight: "30px", textTransform: "uppercase" }}
                                                                isCreatable={true}
                                                            />
                                                        </Td>
                                                        <Td $densa>
                                                            <SelectUI
                                                                options={getTipoOptionsForMarca(item.marca)}
                                                                value={item.tipo ? { value: item.tipo, label: item.tipo } : null}
                                                                onChange={(v) => actualizarCampoFila(item.id, "tipo", v?.value)}
                                                                minWidth="160px"
                                                                style={{ height: "30px", fontSize: "12px", minHeight: "30px", textTransform: "uppercase" }}
                                                            />
                                                        </Td>
                                                        <Td $densa><InputUI style={{ height: "30px", fontSize: "12px", minHeight: "30px", textTransform: "uppercase", minWidth: "380px" }} value={item.descripcionRol5 || ""} onChange={(v) => actualizarCampoFila(item.id, "descripcionRol5", v)} /></Td>
                                                        <Td $densa><InputUI maxLength={20} style={{ height: "30px", fontSize: "12px", minHeight: "30px", textTransform: "uppercase", minWidth: "100px" }} value={item.diseño || ""} onChange={(v) => actualizarCampoFila(item.id, "diseño", v.slice(0, 20))} /></Td>
                                                        <Td $densa><InputUI style={{ height: "30px", fontSize: "12px", minHeight: "30px", textTransform: "uppercase", minWidth: "100px" }} value={item.letraDiseño || ""} onChange={(v) => actualizarCampoFila(item.id, "letraDiseño", v)} /></Td>
                                                        <Td $densa>
                                                            <SelectUI
                                                                options={opcionesColorLetra}
                                                                value={item.colorLetra ? { value: item.colorLetra, label: item.colorLetra } : null}
                                                                onChange={(v) => actualizarCampoFila(item.id, "colorLetra", v?.value)}
                                                                minWidth="100px"
                                                                style={{ height: "30px", fontSize: "12px", minHeight: "30px", textTransform: "uppercase" }}
                                                            />
                                                        </Td>
                                                        <Td $densa><InputUI style={{ height: "30px", fontSize: "12px", minHeight: "30px", textTransform: "uppercase", minWidth: "300px" }} value={item.codigo || ""} onChange={(v) => actualizarCampoFila(item.id, "codigo", v)} /></Td>
                                                        <Td $densa><InputUI style={{ height: "30px", fontSize: "12px", minHeight: "30px", textTransform: "uppercase", minWidth: "100px" }} value={item.codigoProveedor || ""} onChange={(v) => actualizarCampoFila(item.id, "codigoProveedor", v)} /></Td>
                                                        <Td $densa>
                                                            {(() => {
                                                                const codigoEmpresaProveedor = getCodigoProveedorEmpresa(item.idEmpresa);
                                                                const opcionesProveedor = codigoEmpresaProveedor ? (proveedoresPorEmpresa[codigoEmpresaProveedor] || []) : [];
                                                                return (
                                                                    <SelectUI
                                                                        options={opcionesProveedor}
                                                                        value={item.proveedor ? { value: item.proveedor, label: opcionesProveedor.find(o => o.value === item.proveedor)?.label || item.proveedor } : null}
                                                                        onChange={(v) => actualizarCampoFila(item.id, "proveedor", v?.value)}
                                                                        minWidth="200px"
                                                                        style={{ height: "30px", fontSize: "12px", minHeight: "30px" }}
                                                                    />
                                                                );
                                                            })()}
                                                        </Td>
                                                        <Td $densa><InputUI style={{ height: "30px", fontSize: "12px", minHeight: "30px", textTransform: "uppercase", minWidth: "120px" }} value={item.nombreExtranjero || ""} onChange={(v) => actualizarCampoFila(item.id, "nombreExtranjero", v)} /></Td>
                                                        <Td $densa><InputUI style={{ height: "30px", fontSize: "12px", minHeight: "30px", textTransform: "uppercase", minWidth: "140px" }} value={item.partidaArancelaria || ""} onChange={(v) => actualizarCampoFila(item.id, "partidaArancelaria", v)} /></Td>
                                                        <Td $densa>
                                                            <div style={{ height: "30px", display: "flex", alignItems: "center", fontSize: "11px", textTransform: "uppercase", minWidth: "380px", color: theme?.colors?.textSecondary, backgroundColor: theme?.colors?.border + "22", padding: "0 8px", borderRadius: "4px", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }} title={item.nombreSistema}>{item.nombreSistema || "N/A"}</div>
                                                            {erroresEnvioPorId[item.id] && (
                                                                <div style={{ fontSize: "10px", color: theme?.colors?.danger || "#dc3545", marginTop: "2px", fontWeight: 600 }}>
                                                                    {erroresEnvioPorId[item.id]}
                                                                </div>
                                                            )}
                                                        </Td>
                                                        <Td $densa $align="center">
                                                            <CheckboxUI
                                                                checked={esNuevo(item)}
                                                                onChange={(_, checked) => actualizarCampoFila(item.id, "isNew", checked)}
                                                            />
                                                        </Td>
                                                        <Td $densa $align="center">
                                                            <CheckboxUI
                                                                checked={esVisibleEasySales(item)}
                                                                onChange={(_, checked) => actualizarCampoFila(item.id, "visibleEasySales", checked)}
                                                            />
                                                        </Td>
                                                        <Td $densa>
                                                            <InputUI
                                                                style={{ height: "30px", fontSize: "12px", minHeight: "30px", textTransform: "uppercase", minWidth: "180px" }}
                                                                value={item.comentarios || ""}
                                                                onChange={(v) => actualizarCampoFila(item.id, "comentarios", v)}
                                                            />
                                                        </Td>
                                                    </>
                                                )}
                                                <Td $align="center" $fija="right">
                                                    {idRolPrincipal === 5 && item.fueRechazado ? (
                                                        <ButtonUI
                                                            text="Motivo de rechazo"
                                                            variant="outlined"
                                                            pcolor={theme?.colors?.warning || "#ffc107"}
                                                            style={{ padding: "4px 8px", fontSize: "11px", minWidth: "auto" }}
                                                            onClick={() => {
                                                                setSelectedRejectionReason(item.motivoRechazo);
                                                                setIsViewReasonModalOpen(true);
                                                            }}
                                                        />
                                                    ) : (
                                                        <ButtonUI text="Eliminar" variant="outlined" pcolor={theme?.colors?.error || "#dc3545"} style={{ padding: "4px 8px", fontSize: "11px", minWidth: "auto" }} onClick={() => eliminarItem(item.id)} />
                                                    )}
                                                </Td>
                                            </Fila>
                                        ))}
                                    </tbody>
                                </Tabla>
                            );
                        } else if (esHerramientas) {
                            return (
                                <Tabla>
                                    <thead>
                                        <tr>
                                            <Th $fija="left" $w={ANCHO_COL_SELECCION} $align="center">
                                                <CheckboxUI
                                                    checked={itemsFiltrados.length > 0 && itemsFiltrados.every(i => selectedItemIds.has(i.id))}
                                                    onChange={(_, checked) => {
                                                        if (checked) {
                                                            setSelectedItemIds(new Set([...selectedItemIds, ...itemsFiltrados.map(i => i.id)]));
                                                        } else {
                                                            setSelectedItemIds(prev => {
                                                                const newSet = new Set(prev);
                                                                itemsFiltrados.forEach(i => newSet.delete(i.id));
                                                                return newSet;
                                                            });
                                                        }
                                                    }}
                                                />
                                            </Th>
                                            {idRolPrincipal !== 5 && (
                                                <>
                                                    <Th>Nombre</Th>
                                                    <Th $min="200px">Comentarios</Th>
                                                </>
                                            )}
                                            {idRolPrincipal === 5 && (
                                                <>
                                                    <Th>Empresa</Th>
                                                    <Th $min="200px">Marca</Th>
                                                    <Th $min="140px">Tipo</Th>
                                                    <Th $min="380px">Nombre</Th>
                                                    <Th $min="150px">Diseño</Th>
                                                    <Th>Letra Diseño</Th>
                                                    <Th>Color Letra</Th>
                                                    <Th $min="300px">Código Barras</Th>
                                                    <Th>Cód. Proveedor</Th>
                                                    <Th $min="220px">Proveedor</Th>
                                                    <Th>Descripción Proveedor</Th>
                                                    <Th>Partida Arancelaria</Th>
                                                    <Th $min="380px">Nombre Del Sistema</Th>
                                                    <Th $align="center" $w="90px">Es nuevo</Th>
                                                    <Th $align="center" $w="140px">Visible EasySales</Th>
                                                    <Th $min="200px">Comentarios</Th>
                                                    <Th $min="100px" $w="100px" $align="center" $fija="right">Acciones</Th>
                                                </>
                                            )}
                                            <Th $w="100px" $align="center" $fija="right">Acciones</Th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {itemsFiltrados.length === 0 ? (
                                            <tr>
                                                <Td colSpan={99} style={{ padding: "20px", textAlign: "center", color: theme?.colors?.textSecondary || "#888" }}>
                                                    No hay ítems de Herramientas
                                                </Td>
                                            </tr>
                                        ) : itemsFiltrados.map((item, idx) => (
                                            <Fila key={item.id} $par={idx % 2 === 0} $sel={selectedItemIds.has(item.id)}>
                                                <Td $densa $align="center" $fija="left" $w={ANCHO_COL_SELECCION}>
                                                    <div style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: "6px" }}>
                                                        <NumeroFila>{idx + 1}</NumeroFila>
                                                        <CheckboxUI
                                                            checked={selectedItemIds.has(item.id)}
                                                            onChange={(_, checked) => {
                                                                setSelectedItemIds(prev => {
                                                                    const newSet = new Set(prev);
                                                                    if (checked) newSet.add(item.id);
                                                                    else newSet.delete(item.id);
                                                                    return newSet;
                                                                });
                                                            }}
                                                        />
                                                    </div>
                                                </Td>
                                                {idRolPrincipal !== 5 && (
                                                    <>
                                                        <Td $densa><InputUI style={{ height: "30px", fontSize: "12px", minHeight: "30px", textTransform: "uppercase", minWidth: "150px" }} value={item.descripcionConVariables || ""} onChange={(v) => actualizarCampoFila(item.id, "descripcionConVariables", v)} /></Td>
                                                        {(idRolPrincipal === 3 || idRolPrincipal === 4) && (
                                                            <Td $densa>
                                                                <InputUI
                                                                    style={{ height: "30px", fontSize: "12px", minHeight: "30px", textTransform: "uppercase", minWidth: "180px" }}
                                                                    value={item.comentarios || ""}
                                                                    onChange={(v) => actualizarCampoFila(item.id, "comentarios", v)}
                                                                />
                                                            </Td>
                                                        )}
                                                    </>
                                                )}
                                                {idRolPrincipal === 5 && (
                                                    <>
                                                        <Td $densa>
                                                            <SelectUI
                                                                options={opcionesEmpresasPermitidas}
                                                                value={item.idEmpresa ? { value: item.idEmpresa, label: diccionarioEmpresas[item.idEmpresa] } : null}
                                                                onChange={(v) => actualizarCampoFila(item.id, "idEmpresa", v?.value)}
                                                                minWidth="130px"
                                                                style={{ height: "30px", fontSize: "12px", minHeight: "30px", textTransform: "uppercase" }}
                                                            />
                                                        </Td>
                                                        <Td $densa>
                                                            <SelectUI
                                                                options={getBrandOptions(item.idEmpresa)}
                                                                value={item.marca ? { value: item.marca, label: item.marca } : null}
                                                                onChange={(v) => actualizarCampoFila(item.id, "marca", v?.value)}
                                                                minWidth="200px"
                                                                style={{ height: "30px", fontSize: "12px", minHeight: "30px", textTransform: "uppercase" }}
                                                                isCreatable={true}
                                                            />
                                                        </Td>
                                                        <Td $densa>
                                                            <SelectUI
                                                                options={getTipoOptionsForMarca(item.marca)}
                                                                value={item.tipo ? { value: item.tipo, label: item.tipo } : null}
                                                                onChange={(v) => actualizarCampoFila(item.id, "tipo", v?.value)}
                                                                minWidth="160px"
                                                                style={{ height: "30px", fontSize: "12px", minHeight: "30px", textTransform: "uppercase" }}
                                                            />
                                                        </Td>
                                                        <Td $densa><InputUI style={{ height: "30px", fontSize: "12px", minHeight: "30px", textTransform: "uppercase", minWidth: "380px" }} value={item.descripcionRol5 || ""} onChange={(v) => actualizarCampoFila(item.id, "descripcionRol5", v)} /></Td>
                                                        <Td $densa><InputUI maxLength={20} style={{ height: "30px", fontSize: "12px", minHeight: "30px", textTransform: "uppercase", minWidth: "100px" }} value={item.diseño || ""} onChange={(v) => actualizarCampoFila(item.id, "diseño", v.slice(0, 20))} /></Td>
                                                        <Td $densa><InputUI style={{ height: "30px", fontSize: "12px", minHeight: "30px", textTransform: "uppercase", minWidth: "100px" }} value={item.letraDiseño || ""} onChange={(v) => actualizarCampoFila(item.id, "letraDiseño", v)} /></Td>
                                                        <Td $densa>
                                                            <SelectUI
                                                                options={opcionesColorLetra}
                                                                value={item.colorLetra ? { value: item.colorLetra, label: item.colorLetra } : null}
                                                                onChange={(v) => actualizarCampoFila(item.id, "colorLetra", v?.value)}
                                                                minWidth="100px"
                                                                style={{ height: "30px", fontSize: "12px", minHeight: "30px", textTransform: "uppercase" }}
                                                            />
                                                        </Td>
                                                        <Td $densa><InputUI style={{ height: "30px", fontSize: "12px", minHeight: "30px", textTransform: "uppercase", minWidth: "300px" }} value={item.codigo || ""} onChange={(v) => actualizarCampoFila(item.id, "codigo", v)} /></Td>
                                                        <Td $densa><InputUI style={{ height: "30px", fontSize: "12px", minHeight: "30px", textTransform: "uppercase", minWidth: "100px" }} value={item.codigoProveedor || ""} onChange={(v) => actualizarCampoFila(item.id, "codigoProveedor", v)} /></Td>
                                                        <Td $densa>
                                                            {(() => {
                                                                const codigoEmpresaProveedor = getCodigoProveedorEmpresa(item.idEmpresa);
                                                                const opcionesProveedor = codigoEmpresaProveedor ? (proveedoresPorEmpresa[codigoEmpresaProveedor] || []) : [];
                                                                return (
                                                                    <SelectUI
                                                                        options={opcionesProveedor}
                                                                        value={item.proveedor ? { value: item.proveedor, label: opcionesProveedor.find(o => o.value === item.proveedor)?.label || item.proveedor } : null}
                                                                        onChange={(v) => actualizarCampoFila(item.id, "proveedor", v?.value)}
                                                                        minWidth="200px"
                                                                        style={{ height: "30px", fontSize: "12px", minHeight: "30px" }}
                                                                    />
                                                                );
                                                            })()}
                                                        </Td>
                                                        <Td $densa><InputUI style={{ height: "30px", fontSize: "12px", minHeight: "30px", textTransform: "uppercase", minWidth: "120px" }} value={item.nombreExtranjero || ""} onChange={(v) => actualizarCampoFila(item.id, "nombreExtranjero", v)} /></Td>
                                                        <Td $densa><InputUI style={{ height: "30px", fontSize: "12px", minHeight: "30px", textTransform: "uppercase", minWidth: "140px" }} value={item.partidaArancelaria || ""} onChange={(v) => actualizarCampoFila(item.id, "partidaArancelaria", v)} /></Td>
                                                        <Td $densa>
                                                            <div style={{ height: "30px", display: "flex", alignItems: "center", fontSize: "11px", textTransform: "uppercase", minWidth: "380px", color: theme?.colors?.textSecondary, backgroundColor: theme?.colors?.border + "22", padding: "0 8px", borderRadius: "4px", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }} title={item.nombreSistema}>{item.nombreSistema || "N/A"}</div>
                                                            {erroresEnvioPorId[item.id] && (
                                                                <div style={{ fontSize: "10px", color: theme?.colors?.danger || "#dc3545", marginTop: "2px", fontWeight: 600 }}>
                                                                    {erroresEnvioPorId[item.id]}
                                                                </div>
                                                            )}
                                                        </Td>
                                                        <Td $densa $align="center">
                                                            <CheckboxUI
                                                                checked={esNuevo(item)}
                                                                onChange={(_, checked) => actualizarCampoFila(item.id, "isNew", checked)}
                                                            />
                                                        </Td>
                                                        <Td $densa $align="center">
                                                            <CheckboxUI
                                                                checked={esVisibleEasySales(item)}
                                                                onChange={(_, checked) => actualizarCampoFila(item.id, "visibleEasySales", checked)}
                                                            />
                                                        </Td>
                                                        <Td $densa>
                                                            <InputUI
                                                                style={{ height: "30px", fontSize: "12px", minHeight: "30px", textTransform: "uppercase", minWidth: "180px" }}
                                                                value={item.comentarios || ""}
                                                                onChange={(v) => actualizarCampoFila(item.id, "comentarios", v)}
                                                            />
                                                        </Td>
                                                    </>
                                                )}
                                                <Td $align="center" $fija="right">
                                                    {idRolPrincipal === 5 && item.fueRechazado ? (
                                                        <ButtonUI
                                                            text="Motivo de rechazo"
                                                            variant="outlined"
                                                            pcolor={theme?.colors?.warning || "#ffc107"}
                                                            style={{ padding: "4px 8px", fontSize: "11px", minWidth: "auto" }}
                                                            onClick={() => {
                                                                setSelectedRejectionReason(item.motivoRechazo);
                                                                setIsViewReasonModalOpen(true);
                                                            }}
                                                        />
                                                    ) : (
                                                        <ButtonUI text="Eliminar" variant="outlined" pcolor={theme?.colors?.error || "#dc3545"} style={{ padding: "4px 8px", fontSize: "11px", minWidth: "auto" }} onClick={() => eliminarItem(item.id)} />
                                                    )}
                                                </Td>
                                            </Fila>
                                        ))}
                                    </tbody>
                                </Tabla>
                            );
                        }
                        return null;
                    })()}
                </TablaScroll>
                {lineaSeleccionada && idRolPrincipal !== 1 && (
                    <div style={{ padding: "12px 16px", borderTop: `1px solid ${theme?.colors?.border || "#eee"}`, display: "flex", justifyContent: "flex-end" }}>
                        <ButtonUI
                            text={isSubmitting ? "Enviando..." : (idRolPrincipal === 4 && hayVerificacionesPendientes(items.filter(i => i.linea === lineaSeleccionada.value && selectedItemIds.has(i.id))) ? "Verificando imágenes..." : "Enviar a revisión")}
                            iconLeft="FaCheck"
                            disabled={isSubmitting || items.filter(i => i.linea === lineaSeleccionada.value && selectedItemIds.has(i.id)).length === 0 || (idRolPrincipal === 4 && hayVerificacionesPendientes(items.filter(i => i.linea === lineaSeleccionada.value && selectedItemIds.has(i.id))))}
                            onClick={async () => {
                                const currentItems = items.filter(i => i.linea === lineaSeleccionada.value && selectedItemIds.has(i.id));
                                if (currentItems.length === 0) return;
                                if (idRolPrincipal === 4 && hayVerificacionesPendientes(currentItems)) return;

                                if (idRolPrincipal === 5) {
                                    setIsSAPModalOpen(true);
                                    return;
                                }

                                await handleFinalSubmit(currentItems);
                            }}
                            pcolor={theme?.colors?.primary}
                        />
                    </div>
                )}
            </div>

            {/* Sección de Sin aprobar / Aprobados */}
            {lineaSeleccionada && (idRolPrincipal === 3 || idRolPrincipal === 4 || idRolPrincipal === 5) && (() => {
                const itemsSinAprobarSeccion = itemsSinAprobarTodos.filter(i => i.linea === lineaSeleccionada.value);
                const itemsAprobadosSeccion = approvedItems.filter(i => i.linea === lineaSeleccionada.value);
                const listaActivaSeccion = tabAprobados === "aprobados" ? itemsAprobadosSeccion : itemsSinAprobarSeccion;
                const listaFiltradaSeccion = filtrarSeccionAprobados(listaActivaSeccion, searchTermAprobados);

                return (
                    <div style={{ backgroundColor: theme?.colors?.background || "#fff", borderRadius: 8, border: `1px solid ${theme?.colors?.border || "#eee"}`, overflow: "hidden", display: "flex", flexDirection: "column", flex: "0 0 auto", maxHeight: "45vh", marginBottom: "16px" }}>
                        <div style={{ padding: "0 16px", borderBottom: `1px solid ${theme?.colors?.border || "#eee"}`, backgroundColor: theme?.colors?.backgroundLight || "#fafafa" }}>
                            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "8px" }}>
                                <div style={{ display: "flex" }}>
                                    <TabButton type="button" $active={tabAprobados === "sinAprobar"} onClick={() => setTabAprobados("sinAprobar")}>
                                        Sin aprobar ({itemsSinAprobarSeccion.length})
                                    </TabButton>
                                    <TabButton type="button" $active={tabAprobados === "aprobados"} onClick={() => setTabAprobados("aprobados")}>
                                        Aprobados ({itemsAprobadosSeccion.length})
                                    </TabButton>
                                </div>
                                <div style={{ display: "flex", gap: "8px", alignItems: "center", padding: "8px 0" }}>
                                    <InputUI
                                        placeholder="Buscar"
                                        value={searchTermAprobados}
                                        onChange={(v) => setSearchTermAprobados(v)}
                                        iconLeft="FaSearch"
                                        style={{ minWidth: "320px" }}
                                    />
                                    <ButtonUI
                                        iconLeft="FaArrowsRotate"
                                        onClick={handleRefrescarAprobados}
                                        disabled={isRefrescandoAprobados}
                                        pcolor={theme?.colors?.primary}
                                        title="Actualizar listado"
                                    />
                                </div>
                            </div>
                        </div>
                        <TablaScroll>
                            <Tabla>
                                <thead>
                                    <tr>
                                        <Th>Empresa</Th>
                                        <Th $min="250px">Código de barras</Th>
                                        <Th $min="350px">Nombre</Th>
                                        <Th>Marca</Th>
                                        <Th $min="150px">Diseño</Th>
                                        {tabAprobados === "aprobados" ? (
                                            <Th>Código SAP</Th>
                                        ) : (
                                            <Th $min="180px">Fase actual</Th>
                                        )}
                                        <Th $align="center" $w="80px" $fija="right">Detalle</Th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {listaFiltradaSeccion.length === 0 ? (
                                        <tr>
                                            <Td colSpan={7} $align="center">
                                                <TextUI size="12px" color={theme?.colors?.textSecondary}>
                                                    {listaActivaSeccion.length === 0
                                                        ? (tabAprobados === "aprobados" ? "No hay ítems aprobados." : "No hay ítems sin aprobar.")
                                                        : "No se encontraron ítems que coincidan con la búsqueda."}
                                                </TextUI>
                                            </Td>
                                        </tr>
                                    ) : (
                                        listaFiltradaSeccion.map((item, idx) => (
                                            <Fila key={item.id} $par={idx % 2 === 0}>
                                                <Td><TextUI size="12px">{diccionarioEmpresas[item.idEmpresa] || item.EMPRESA || "-"}</TextUI></Td>
                                                <Td><TextUI size="12px">{item.codigo || item.CODIGO_BARRAS || "-"}</TextUI></Td>
                                                <Td><TextUI size="12px">{item.nombreSistema || item.descripcionRol5 || item.descripcion || "-"}</TextUI></Td>
                                                <Td><TextUI size="12px">{item.marca || "-"}</TextUI></Td>
                                                <Td><TextUI size="12px">{item.diseño || item.DISENIO || "-"}</TextUI></Td>
                                                {tabAprobados === "aprobados" ? (
                                                    <Td><TextUI size="12px">{item.CODIGO_SAP || "-"}</TextUI></Td>
                                                ) : (
                                                    <Td>
                                                        <Etiqueta $tono={item.fueRechazado ? "alerta" : "info"}>
                                                            {NOMBRES_FASE[item.FASE_ACTUAL] || (item.FASE_ACTUAL ? `Fase ${item.FASE_ACTUAL}` : "-")}
                                                        </Etiqueta>
                                                    </Td>
                                                )}
                                                <Td $align="center" $fija="right">
                                                    <IconUI
                                                        name="FaEye"
                                                        size={16}
                                                        color={theme?.colors?.primary}
                                                        title="Ver detalle del producto"
                                                        onClick={() => setDetalleItem(item)}
                                                        style={{ cursor: "pointer" }}
                                                    />
                                                </Td>
                                            </Fila>
                                        ))
                                    )}
                                </tbody>
                            </Tabla>
                        </TablaScroll>
                    </div>
                );
            })()}

            <ModalUI
                isOpen={isRejectModalOpen}
                onClose={() => {
                    setIsRejectModalOpen(false);
                    setRejectTargetRoles(new Set());
                    setItemToReject(null);
                }}
                title="Rechazar Ítem"
                saveText="Confirmar Rechazo"
                onSave={() => {
                    if (rejectTargetRoles.size === 0) {
                        toast.warning("Seleccione al menos un rol para rechazar");
                        return;
                    }

                    // Validar que todos los roles seleccionados tengan un motivo escrito
                    for (const roleId of rejectTargetRoles) {
                        if (!rejectObservations[roleId] || rejectObservations[roleId].trim() === "") {
                            toast.warning(`Debe ingresar un motivo de rechazo para el rol: ${DICCIONARIO_ROLES[roleId]}`);
                            return;
                        }
                    }

                    const rolesText = Array.from(rejectTargetRoles).map(r => DICCIONARIO_ROLES[r]).join(", ");
                    toast.error(`Ítem ${itemToReject?.codigo || itemToReject?.diseño} rechazado hacia: ${rolesText}.`);
                    handleActionRol1(itemToReject.id, "reject", Array.from(rejectTargetRoles), rejectObservations);
                    setIsRejectModalOpen(false);
                    setRejectTargetRoles(new Set());
                    setRejectObservations({});
                    setItemToReject(null);
                }}
            >
                <div style={{ padding: "10px 0" }}>
                    <TextUI style={{ marginBottom: "16px" }}>Seleccione a qué rol(es) desea retornar el ítem para corrección:</TextUI>
                    <div style={{ display: "flex", flexDirection: "column", gap: "12px" }}>
                        {[3, 4, 5].map(roleId => (
                            <div key={roleId} style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                                <CheckboxUI
                                    label={DICCIONARIO_ROLES[roleId]}
                                    checked={rejectTargetRoles.has(roleId)}
                                    onChange={(_, checked) => {
                                        setRejectTargetRoles(prev => {
                                            const newSet = new Set(prev);
                                            if (checked) newSet.add(roleId);
                                            else {
                                                newSet.delete(roleId);
                                                setRejectObservations(obs => {
                                                    const newObs = { ...obs };
                                                    delete newObs[roleId];
                                                    return newObs;
                                                });
                                            }
                                            return newSet;
                                        });
                                    }}
                                />
                                {rejectTargetRoles.has(roleId) && (
                                    <InputUI
                                        placeholder={`Escriba el motivo de rechazo para ${DICCIONARIO_ROLES[roleId]}...`}
                                        value={rejectObservations[roleId] || ""}
                                        onChange={(v) => setRejectObservations(prev => ({ ...prev, [roleId]: v }))}
                                        style={{ marginLeft: '28px', fontSize: '12px' }}
                                    />
                                )}
                            </div>
                        ))}
                    </div>
                </div>
            </ModalUI>

            {/* Detalle del ítem aprobado: solo lectura, sin acciones. */}
            <ModalUI
                isOpen={Boolean(detalleItem)}
                onClose={() => setDetalleItem(null)}
                title="Detalle del producto"
                width="760px"
                saveText="Cerrar"
                onSave={() => setDetalleItem(null)}
                showCancelButton={false}
            >
                {detalleItem && (() => {
                    const filas = [
                        { label: "Empresa", valor: diccionarioEmpresas[detalleItem.idEmpresa] || detalleItem.EMPRESA },
                        ...CAMPOS_DETALLE.map(c => ({ label: c.label, valor: c.get(detalleItem) })),
                    ].filter(f => f.valor !== undefined && f.valor !== null && String(f.valor).trim() !== "");

                    const fases = Array.isArray(detalleItem.FASES) ? detalleItem.FASES : [];
                    const rechazada = fases.find(f => f.RECHAZO);
                    const aprobado = detalleItem.APROBADO_MDM === true;
                    const claveImagenesDetalle = getDisenioKey(detalleItem);
                    const infoImagenesDetalle = claveImagenesDetalle ? imagenesDisenioExistente[claveImagenesDetalle] : null;
                    const verificandoImagenesDetalle = claveImagenesDetalle ? Boolean(disenioVerificando[claveImagenesDetalle]) : false;
                    const webpUrlDetalle = infoImagenesDetalle?.webp?.url || detalleItem.RUTA_IMAGEN_WEBP || null;
                    const pngUrlDetalle = infoImagenesDetalle?.png?.previewUrl || infoImagenesDetalle?.png?.url || null;

                    // El ModalBody de ModalUI scrollea sin padding propio: el padding
                    // de este contenedor evita que las tablas queden pegadas a la barra.
                    return (
                        <div style={{ display: "flex", flexDirection: "column", gap: "18px", padding: "4px 14px 6px 2px" }}>
                            {/* Estado actual */}
                            <div style={{ display: "flex", flexWrap: "wrap", gap: "8px", alignItems: "center" }}>
                                <Etiqueta $tono={aprobado ? "exito" : "neutro"}>
                                    {aprobado ? "Aprobado por MDM" : "En proceso"}
                                </Etiqueta>
                                {detalleItem.FASE_ACTUAL !== undefined && detalleItem.FASE_ACTUAL !== null && (
                                    <Etiqueta $tono="neutro">
                                        Fase actual: {NOMBRES_FASE[detalleItem.FASE_ACTUAL] || detalleItem.FASE_ACTUAL}
                                    </Etiqueta>
                                )}
                                <Etiqueta $tono={esNuevo(detalleItem) ? "info" : "neutro"}>
                                    {esNuevo(detalleItem) ? "Producto nuevo" : "Producto existente"}
                                </Etiqueta>
                                {rechazada && <Etiqueta $tono="alerta">Tuvo rechazo</Etiqueta>}
                            </div>

                            {/* Ficha del artículo */}
                            <TablaScroll style={{ maxHeight: "46vh", border: `1px solid ${theme?.colors?.border || "#eee"}`, borderRadius: "8px" }}>
                                <Tabla>
                                    <thead>
                                        <tr>
                                            <Th $w="230px">Campo</Th>
                                            <Th>Valor</Th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {filas.map((f, i) => (
                                            <Fila key={f.label} $par={i % 2 === 0}>
                                                <Td><TextUI size="12px" weight="600">{f.label}</TextUI></Td>
                                                <Td><TextUI size="12px">{String(f.valor)}</TextUI></Td>
                                            </Fila>
                                        ))}
                                    </tbody>
                                </Tabla>
                            </TablaScroll>

                            {/* Imágenes del diseño (SharePoint/PNG y R2/WebP), solo para el coordinador (rol 4):
                                permite ver la imagen publicada actualmente y reemplazarla sin pasar por el flujo
                                de revisión completo. */}
                            {idRolPrincipal === 4 && (
                                <div>
                                    <TextUI size="13px" weight="600" style={{ marginBottom: "8px", display: "block" }}>
                                        Imágenes del diseño
                                    </TextUI>
                                    <div style={{ display: "flex", gap: "24px", flexWrap: "wrap" }}>
                                        {[
                                            { tipo: "png", etiqueta: "Aplicación (PNG)", src: pngUrlDetalle, accept: ".png" },
                                            { tipo: "webp", etiqueta: "Portal (WebP)", src: webpUrlDetalle, accept: ".webp" },
                                        ].map(({ tipo, etiqueta, src, accept }) => (
                                            <div key={tipo} style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: "8px" }}>
                                                <div style={{
                                                    width: "80px",
                                                    height: "80px",
                                                    borderRadius: "8px",
                                                    border: `1px solid ${theme?.colors?.border || "#eee"}`,
                                                    backgroundColor: isDark ? "#1e293b" : "#f8fafc",
                                                    display: "flex",
                                                    alignItems: "center",
                                                    justifyContent: "center",
                                                    overflow: "hidden",
                                                }}>
                                                    {verificandoImagenesDetalle ? (
                                                        <TextUI size="10px" color={theme?.colors?.textSecondary}>Verificando...</TextUI>
                                                    ) : src ? (
                                                        <img
                                                            src={src}
                                                            alt={etiqueta}
                                                            style={{ width: "100%", height: "100%", objectFit: "contain" }}
                                                            onError={(e) => { e.target.style.display = "none"; }}
                                                        />
                                                    ) : (
                                                        <TextUI size="10px" color={theme?.colors?.textSecondary}>Sin imagen</TextUI>
                                                    )}
                                                </div>
                                                <TextUI size="11px" weight="600">{etiqueta}</TextUI>
                                                <ButtonUI
                                                    text={subiendoImagenDetalle[tipo] ? "Subiendo..." : "Actualizar"}
                                                    variant="outlined"
                                                    disabled={subiendoImagenDetalle[tipo] || verificandoImagenesDetalle}
                                                    style={{ padding: "4px 10px", fontSize: "11px", minWidth: "auto" }}
                                                    onClick={() => document.getElementById(`detalle-upload-${tipo}`).click()}
                                                />
                                                <input
                                                    id={`detalle-upload-${tipo}`}
                                                    type="file"
                                                    accept={accept}
                                                    style={{ display: "none" }}
                                                    onChange={(e) => {
                                                        const file = e.target.files[0];
                                                        if (file) handleActualizarImagenDetalle(tipo, file);
                                                        e.target.value = "";
                                                    }}
                                                />
                                            </div>
                                        ))}
                                    </div>
                                </div>
                            )}

                            {/* Trazabilidad por fase */}
                            {fases.length > 0 && (
                                <div>
                                    <TextUI size="13px" weight="600" style={{ marginBottom: "8px", display: "block" }}>
                                        Trazabilidad
                                    </TextUI>
                                    <TablaScroll style={{ border: `1px solid ${theme?.colors?.border || "#eee"}`, borderRadius: "8px" }}>
                                        <Tabla>
                                            <thead>
                                                <tr>
                                                    <Th $w="220px">Fase</Th>
                                                    <Th $w="120px" $align="center">Resultado</Th>
                                                    <Th>Observaciones</Th>
                                                </tr>
                                            </thead>
                                            <tbody>
                                                {[...fases].sort((a, b) => (a.FASE || 0) - (b.FASE || 0)).map((f, i) => (
                                                    <Fila key={f.FASE ?? i} $par={i % 2 === 0}>
                                                        <Td><TextUI size="12px">{NOMBRES_FASE[f.FASE] || `Fase ${f.FASE}`}</TextUI></Td>
                                                        <Td $align="center">
                                                            <Etiqueta $tono={f.RECHAZO ? "alerta" : "exito"}>
                                                                {f.RECHAZO ? "Rechazado" : "Aprobado"}
                                                            </Etiqueta>
                                                        </Td>
                                                        <Td><TextUI size="12px">{f.OBSERVACIONES || f.MOTIVO_RECHAZO || "-"}</TextUI></Td>
                                                    </Fila>
                                                ))}
                                            </tbody>
                                        </Tabla>
                                    </TablaScroll>
                                </div>
                            )}
                        </div>
                    );
                })()}
            </ModalUI>

            <ModalUI
                isOpen={isViewReasonModalOpen}
                onClose={() => {
                    setIsViewReasonModalOpen(false);
                    setSelectedRejectionReason("");
                }}
                title="Motivo de Rechazo"
                saveText="Cerrar"
                onSave={() => setIsViewReasonModalOpen(false)}
                showCancelButton={false}
            >
                <div style={{ padding: "16px", backgroundColor: isDark ? "#1e293b" : "#fff8e1", borderRadius: "8px", border: `1px solid ${isDark ? "#334155" : "#ffe082"}`, marginTop: "10px" }}>
                    <TextUI weight="600" color={theme?.colors?.warning || "#f57c00"} style={{ marginBottom: "8px", display: "block" }}>Observación del Aprobador:</TextUI>
                    <TextUI color={isDark ? "#cbd5e1" : "#5d4037"}>{selectedRejectionReason || "No se especificó un motivo detallado."}</TextUI>
                </div>
            </ModalUI>
            <ModalUI
                isOpen={isReviewModalOpen}
                onClose={() => {
                    setIsReviewModalOpen(false);
                    setSelectedItemsToReviewIds(new Set());
                }}
                title="Seleccionar ítems para revisar"
                width="95vw"
                maxWidth="1300px"
            >
                <div style={{ padding: "20px", display: "flex", flexDirection: "column", gap: "20px" }}>
                    <InputUI
                        placeholder="Buscar por código, nombre, diseño o fabricante..."
                        value={searchTermReview}
                        onChange={(v) => setSearchTermReview(v)}
                        iconLeft="FaSearch"
                    />
                    <TablaScroll style={{ maxHeight: "400px", border: `1px solid ${theme?.colors?.border || "#eee"}`, borderRadius: "8px" }}>
                        <Tabla>
                            <thead>
                                <tr>
                                    <Th $w="46px" $align="center"></Th>
                                    <Th $align="center">Nombre</Th>
                                    <Th $align="center">Código Sap</Th>
                                    <Th $align="center">Diseño</Th>
                                    <Th $align="center">Fabricante</Th>
                                </tr>
                            </thead>
                            <tbody>
                                {itemsToReviewPaginados.map((item, idx) => (
                                    <Fila
                                        key={item.DIT_CODIGO}
                                        $par={idx % 2 === 0}
                                        $sel={selectedItemsToReviewIds.has(item.DIT_CODIGO)}
                                        style={{ cursor: "pointer" }}
                                        onClick={() => {
                                            setSelectedItemsToReviewIds(prev => {
                                                const newSet = new Set(prev);
                                                if (newSet.has(item.DIT_CODIGO)) newSet.delete(item.DIT_CODIGO);
                                                else newSet.add(item.DIT_CODIGO);
                                                return newSet;
                                            });
                                        }}
                                    >
                                        <Td $align="center">
                                            <CheckboxUI
                                                checked={selectedItemsToReviewIds.has(item.DIT_CODIGO)}
                                                onChange={() => { }} // handled by tr onClick
                                            />
                                        </Td>
                                        <Td style={{ color: theme?.colors?.text }}>{item.DIT_NOMBRE}</Td>
                                        <Td style={{ color: theme?.colors?.text }}>{item.DIT_NUEVOIDENTIFICADOR}</Td>
                                        <Td style={{ color: theme?.colors?.text }}>{item.DIT_DISENIO}</Td>
                                        <Td style={{ color: theme?.colors?.text }}>{item.DIT_MARCA}</Td>
                                    </Fila>
                                ))}
                            </tbody>
                        </Tabla>
                    </TablaScroll>
                    {filteredItemsToReview.length > 0 && (
                        <div style={{ display: "flex", justifyContent: "center", alignItems: "center", gap: "12px" }}>
                            <ButtonUI
                                text="Anterior"
                                variant="outlined"
                                disabled={paginaReview <= 1}
                                onClick={() => setPaginaReview(p => p - 1)}
                            />
                            <TextUI size="13px" color={theme?.colors?.textSecondary}>
                                Página {paginaReview} de {totalPaginasReview} ({filteredItemsToReview.length} ítems)
                            </TextUI>
                            <ButtonUI
                                text="Siguiente"
                                variant="outlined"
                                disabled={paginaReview >= totalPaginasReview}
                                onClick={() => setPaginaReview(p => p + 1)}
                            />
                        </div>
                    )}

                    <div style={{ display: "flex", justifyContent: "flex-end", gap: "12px" }}>
                        <ButtonUI
                            text="Cancelar"
                            variant="outlined"
                            onClick={() => {
                                setIsReviewModalOpen(false);
                                setSelectedItemsToReviewIds(new Set());
                            }}
                        />
                        <ButtonUI
                            text={`Agregar (${selectedItemsToReviewIds.size})`}
                            variant="primary"
                            disabled={selectedItemsToReviewIds.size === 0}
                            onClick={async () => {
                                try {
                                    const selectedIds = Array.from(selectedItemsToReviewIds);

                                    // Crear ítems uno por uno en el backend
                                    const promises = selectedIds.map(id => createItemFromDWH("LLANTAS", id));
                                    const responses = await Promise.all(promises);

                                    let addedCount = 0;
                                    let skippedCount = 0;

                                    responses.forEach(resp => {
                                        if (resp && resp.action === "skipped") {
                                            skippedCount++;
                                        } else {
                                            addedCount++;
                                        }
                                    });

                                    if (addedCount > 0) {
                                        toast.success(`${addedCount} items creados desde DWH correctamente`);
                                    }
                                    if (skippedCount > 0) {
                                        toast.info(`${skippedCount} items ya existían y fueron omitidos`);
                                    }

                                    setIsReviewModalOpen(false);
                                    setSelectedItemsToReviewIds(new Set());
                                    setSearchTermReview("");

                                    // Recargar la lista principal para ver los nuevos ítems en Fase 4
                                    fetchItems();
                                } catch (error) {
                                    console.error("Error al crear ítems desde DWH:", error);
                                    toast.error("Error al procesar algunos ítems.");
                                }
                            }}
                        />
                    </div>
                </div>
            </ModalUI>

            <ModalUI
                isOpen={isSAPModalOpen}
                onClose={() => setIsSAPModalOpen(false)}
                title="Confirmar envío a revisión"
                width="420px"
                cancelText="Cancelar"
                saveText="Confirmar"
                onSave={async () => {
                    const currentItems = items.filter(i => i.linea === lineaSeleccionada.value && selectedItemIds.has(i.id));
                    await handleFinalSubmit(currentItems);
                }}
            >
                {(() => {
                    const cantidadAEnviar = items.filter(i => i.linea === lineaSeleccionada.value && selectedItemIds.has(i.id)).length;
                    return (
                        <div style={{ display: "flex", flexDirection: "column", alignItems: "center", textAlign: "center", gap: "12px", padding: "8px 8px 4px" }}>
                            <div style={{
                                width: "56px",
                                height: "56px",
                                borderRadius: "50%",
                                display: "flex",
                                alignItems: "center",
                                justifyContent: "center",
                                backgroundColor: `${theme?.colors?.primary || "#ff6600"}1A`,
                            }}>
                                <IconUI name="FaPaperPlane" size={24} color={theme?.colors?.primary || "#ff6600"} />
                            </div>
                            <TextUI size="16px" weight="600">
                                {`Se enviarán ${cantidadAEnviar} artículo${cantidadAEnviar === 1 ? "" : "s"} a revisión`}
                            </TextUI>
                            <TextUI size="13px" color={theme?.colors?.textSecondary}>
                                Pasarán a la siguiente fase del flujo de aprobación. Los que ya existan quedarán marcados como pendientes.
                            </TextUI>
                        </div>
                    );
                })()}
            </ModalUI>

            <ModalUI
                isOpen={isSAPExportModalOpen}
                onClose={() => setIsSAPExportModalOpen(false)}
                title="Exportar ítems aprobados a SAP"
                width="95vw"
                maxWidth="1300px"
            >
                <div style={{ padding: "20px", display: "flex", flexDirection: "column", gap: "20px" }}>
                    <TextUI size="14px" color={theme?.colors?.textSecondary}>
                        Se muestran todos los ítems aprobados ordenados por fecha de actualización.
                    </TextUI>
                    <InputUI
                        placeholder="Buscar por empresa, código SAP o nombre..."
                        value={searchTermExport}
                        onChange={(v) => setSearchTermExport(v)}
                        iconLeft="FaSearch"
                    />
                    <TablaScroll style={{ maxHeight: "400px", border: `1px solid ${theme?.colors?.border || "#eee"}`, borderRadius: "8px" }}>
                        <Tabla>
                            <thead>
                                <tr>
                                    <Th $align="center" $w="50px">
                                        <CheckboxUI
                                            checked={filteredApprovedItemsForExport.length > 0 && filteredApprovedItemsForExport.every(i => selectedApprovedItemIds.has(i.ID))}
                                            onChange={(_, checked) => {
                                                setSelectedApprovedItemIds(prev => {
                                                    const newSet = new Set(prev);
                                                    filteredApprovedItemsForExport.forEach(i => checked ? newSet.add(i.ID) : newSet.delete(i.ID));
                                                    return newSet;
                                                });
                                            }}
                                        />
                                    </Th>
                                    <Th>Empresa</Th>
                                    <Th>Código SAP</Th>
                                    <Th>Nombre</Th>
                                    <Th>Aprobado el</Th>
                                </tr>
                            </thead>
                            <tbody>
                                {filteredApprovedItemsForExport.length === 0 ? (
                                    <tr>
                                        <Td colSpan={5} style={{ padding: "20px", textAlign: "center", color: theme?.colors?.textSecondary }}>
                                            {approvedItemsForExport.length === 0 ? "No hay ítems aprobados para exportar." : "No se encontraron ítems que coincidan con la búsqueda."}
                                        </Td>
                                    </tr>
                                ) : (
                                    approvedItemsForExportPaginados.map((item, idx) => (
                                        <Fila
                                            key={item.ID}
                                            $par={idx % 2 === 0}
                                            $sel={selectedApprovedItemIds.has(item.ID)}
                                            style={{ cursor: "pointer" }}
                                            onClick={() => {
                                                setSelectedApprovedItemIds(prev => {
                                                    const newSet = new Set(prev);
                                                    if (newSet.has(item.ID)) newSet.delete(item.ID);
                                                    else newSet.add(item.ID);
                                                    return newSet;
                                                });
                                            }}
                                        >
                                            <Td $align="center">
                                                <CheckboxUI
                                                    checked={selectedApprovedItemIds.has(item.ID)}
                                                    onChange={() => { }} // handled by row onClick
                                                />
                                            </Td>
                                            <Td style={{ color: theme?.colors?.text }}>{item.EMPRESA}</Td>
                                            <Td style={{ color: theme?.colors?.text }}>{item.CODIGO_SAP || "-"}</Td>
                                            <Td style={{ color: theme?.colors?.text }}>{item.DESCRIPCION}</Td>
                                            <Td style={{ color: theme?.colors?.textSecondary }}>{new Date(item.updatedAt).toLocaleString()}</Td>
                                        </Fila>
                                    ))
                                )}
                            </tbody>
                        </Tabla>
                    </TablaScroll>
                    {filteredApprovedItemsForExport.length > 0 && (
                        <div style={{ display: "flex", justifyContent: "center", alignItems: "center", gap: "12px" }}>
                            <ButtonUI
                                text="Anterior"
                                variant="outlined"
                                disabled={paginaExport <= 1}
                                onClick={() => setPaginaExport(p => p - 1)}
                            />
                            <TextUI size="13px" color={theme?.colors?.textSecondary}>
                                Página {paginaExport} de {totalPaginasExport} ({filteredApprovedItemsForExport.length} ítems)
                            </TextUI>
                            <ButtonUI
                                text="Siguiente"
                                variant="outlined"
                                disabled={paginaExport >= totalPaginasExport}
                                onClick={() => setPaginaExport(p => p + 1)}
                            />
                        </div>
                    )}
                    <div style={{ display: "flex", justifyContent: "flex-end", gap: "10px", flexWrap: "wrap" }}>
                        {Object.entries(
                            approvedItemsForExport
                                .filter(it => selectedApprovedItemIds.has(it.ID))
                                .reduce((acc, it) => {
                                    if (!acc[it.EMPRESA]) acc[it.EMPRESA] = [];
                                    acc[it.EMPRESA].push({
                                        ...it,
                                        linea: lineaSeleccionada?.value // Necesario para el ecovalor
                                    });
                                    return acc;
                                }, {})
                        ).map(([empresa, items]) => (
                            <ButtonUI
                                key={empresa}
                                text={`Exportar ${empresa} (${items.length})`}
                                iconLeft="FaDownload"
                                onClick={() => generateSAPExport(empresa, items, caracteristicasMDM)}
                                pcolor={theme?.colors?.success || "#28a745"}
                            />
                        ))}
                        {selectedApprovedItemIds.size > 0 && (
                            <ButtonUI
                                text={isSyncingSap ? "Sincronizando..." : `Crear artículos en SAP (${selectedApprovedItemIds.size})`}
                                iconLeft="FaCloudUploadAlt"
                                onClick={handleSyncToSap}
                                disabled={isSyncingSap}
                                pcolor={theme?.colors?.primary || "#0d6efd"}
                            />
                        )}
                    </div>
                </div>
            </ModalUI>
        </div>
    );
}

export default Llantas;