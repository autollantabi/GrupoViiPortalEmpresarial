import React, { useCallback, useEffect, useRef, useState } from "react";
import styled from "styled-components";
import { toast } from "react-toastify";
import {
  DocTec_ActualizarCompletitud,
  DocTec_DescargarCompletitudCsv,
  DocTec_ObtenerCompletitudEvolucion,
  DocTec_ObtenerCompletitudProductos,
  DocTec_ObtenerCompletitudResumen,
} from "./servicios";
import { RaizDoc } from "../estilos/RaizDoc";
import { estilosDatos } from "../comunes/estilosDatos";
import { FiltroMultiple } from "../comunes/FiltroMultiple";
import { SelectSimple } from "../comunes/SelectSimple";
import { ButtonUI } from "components/UI/Components/ButtonUI";
import { LoaderUI } from "components/UI/Components/LoaderUI";

/* =====================================================================================
   Completitud del maestro de productos: qué porcentaje de productos tiene todos sus datos,
   cuáles hay que corregir y qué campo falta más. Migración de apps/completitud (Django).
   ===================================================================================== */

const FILTROS = [
  ["empresa", "Empresa"],
  ["grupo", "Línea de Negocio"],
  ["fabricante", "Fabricante"],
];
const SIN_FILTROS = { empresa: [], grupo: [], fabricante: [] };

const pct1 = (p) => ((p ?? 0) * 100).toFixed(1).replace(".", ",");
const pct0 = (p) => String(Math.round((p ?? 0) * 100));
const ancho = (p) => `${((p ?? 0) * 100).toFixed(2)}%`;
const miles = (n) => Number(n).toLocaleString("de-DE");
const capfirst = (s) => (s ? s.charAt(0).toUpperCase() + s.slice(1) : s);
const capitalize = (s) => (s ? s.charAt(0).toUpperCase() + s.slice(1).toLowerCase() : s);
const fechaCorte = (iso) =>
  new Date(iso).toLocaleString("es-EC", {
    timeZone: "America/Guayaquil",
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).replace(",", "");

const Estilos = styled.div`
  flex: 1;
  min-height: 0;
  overflow-y: auto;
  padding: 24px 28px 48px;
  container-type: inline-size;

  ${estilosDatos}

  /* ---------- Específico de Completitud ---------- */
  /* Rellenos con los mismos colores de Calidad (los textos conservan los tonos oscuros para que se lean) */
  .bg-verde {
    background: var(--e-correcto);
  }
  .bg-amarillo {
    background: var(--e-sin-clasificar);
  }
  .bg-rojo {
    background: var(--e-inconsistente);
  }
  .com-matriz td.sin {
    color: var(--suave);
    background: var(--bg);
    text-align: center;
  }
  .com-matriz th {
    white-space: normal;
    min-width: 5.2rem;
    font-size: 0.78rem;
    vertical-align: bottom;
  }

  .com-heroes {
    display: grid;
    grid-template-columns: repeat(3, minmax(0, 1fr));
    gap: 14px;
    margin: 0 0 18px;
  }
  .com-hero {
    display: flex;
    flex-direction: column;
    gap: 6px;
    padding: 18px 20px;
    text-align: left;
    font: inherit;
    background: var(--panel);
    border: 1px solid var(--borde);
    border-radius: 12px;
    color: var(--texto);
    cursor: pointer;
  }
  .com-hero:hover {
    border-color: var(--acento);
  }
  .com-hero:focus-visible {
    outline: 2px solid var(--acento);
    outline-offset: 2px;
  }
  .com-hero.sin-enlace {
    cursor: default;
  }
  .com-hero.sin-enlace:hover {
    border-color: var(--borde);
  }
  .com-hero-q {
    font-weight: 700;
    color: var(--suave);
    font-size: 0.95rem;
  }
  .com-hero-cifra {
    font: 700 2.6rem/1.1 var(--fuente-titulo);
    font-variant-numeric: tabular-nums;
    color: var(--sf, var(--titulo));
  }
  .com-hero-texto {
    font-size: 1.7rem;
    padding: 6px 0 2px;
    color: var(--titulo);
  }
  .com-hero-t {
    font-size: 0.92rem;
    color: var(--texto);
  }
  .com-tira {
    display: block;
    height: 10px;
    margin-top: 6px;
    border-radius: 5px;
    background: var(--borde);
    overflow: hidden;
  }
  .com-tira i {
    display: block;
    height: 100%;
  }

  .com-fila2 {
    display: grid;
    grid-template-columns: minmax(0, 1fr) minmax(0, 1.2fr);
    gap: 14px;
    margin: 0 0 18px;
  }
  .com-tarjeta {
    background: var(--panel);
    border: 1px solid var(--borde);
    border-radius: 12px;
    padding: 18px 20px;
    margin: 0 0 18px;
    min-width: 0;
  }
  .com-fila2 .com-tarjeta {
    margin: 0;
  }
  .com-tarjeta h2 {
    margin: 0 0 2px;
    font-size: 1.05rem;
    color: var(--titulo);
  }
  .com-bloque {
    margin: 22px 0 6px;
    font-size: 0.85rem;
    font-weight: 700;
    color: var(--suave);
  }
  .com-nota {
    margin: 2px 0 14px;
    color: var(--suave);
    font-size: 0.88rem;
  }
  .com-cab {
    display: flex;
    flex-wrap: wrap;
    justify-content: space-between;
    align-items: center;
    gap: 8px;
  }
  .com-seg {
    display: inline-flex;
    border: 1px solid var(--borde);
    border-radius: 8px;
    overflow: hidden;
  }
  .com-seg button {
    padding: 5px 12px;
    font: 600 0.85rem var(--fuente);
    color: var(--suave);
    background: none;
    border: 0;
    cursor: pointer;
  }
  .com-seg button.on {
    background: var(--acento-boton);
    color: var(--sobre-acento);
  }
  .com-seg button:not(.on):hover {
    background: var(--acento-fondo);
  }

  .com-barras {
    list-style: none;
    margin: 0;
    padding: 0;
  }
  .com-barras li > button,
  .com-barras li > div {
    display: grid;
    grid-template-columns: 9.5rem minmax(0, 1fr) auto;
    gap: 12px;
    align-items: center;
    width: 100%;
    padding: 7px 8px;
    border: 0;
    background: none;
    text-align: left;
    font: inherit;
    border-radius: 8px;
    color: inherit;
  }
  .com-barras li > button {
    cursor: pointer;
  }
  .com-barras li > button:hover {
    background: var(--acento-fondo);
  }
  .com-barras li > button:focus-visible {
    outline: 2px solid var(--acento);
    outline-offset: -2px;
  }
  .com-campos li > div {
    grid-template-columns: 9.5rem minmax(0, 1fr) 11rem;
  }
  .com-punto {
    display: inline-block;
    width: 12px;
    height: 12px;
    border-radius: 50%;
  }
  .com-punto.si {
    background: var(--e-correcto);
  }
  .com-punto.no {
    background: var(--e-inconsistente);
  }
  .com-punto.na {
    background: var(--borde);
  }
  .com-leyenda {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 6px 16px;
    margin: 0;
    font-size: 0.82rem;
    color: var(--suave);
  }
  .com-leyenda .com-punto {
    width: 10px;
    height: 10px;
    margin-right: 5px;
  }
  .com-productos .com-fab {
    white-space: nowrap;
  }
  .com-productos .com-col {
    text-align: center;
    padding: 6px 4px;
  }
  .com-productos th.com-col {
    white-space: normal;
    min-width: 4.6rem;
    font-size: 0.72rem;
    vertical-align: bottom;
  }
  .com-productos th button {
    padding: 3px 4px;
    border: 0;
    border-radius: 6px;
    background: none;
    font: inherit;
    color: inherit;
    cursor: pointer;
  }
  .com-productos th button:hover {
    background: var(--acento-fondo);
  }
  .com-productos th button.on {
    background: var(--acento-boton);
    color: var(--sobre-acento);
  }
  .com-barras li > button.activa {
    background: var(--acento-fondo);
    font-weight: 700;
  }
  .com-detalle {
    scroll-margin-top: 12px;
  }
  .com-detalle > .com-tarjeta {
    margin-bottom: 10px;
  }
  .com-detalle .com-barra {
    margin-top: 10px;
    padding-top: 0;
    border-top: 0;
  }
  .resumen { display: grid; grid-template-columns: minmax(220px, 300px) minmax(0, 1fr); gap: 28px clamp(20px, 4vw, 56px); align-items: start; margin: 8px 0 40px; }
  .resumen-general h2 { margin: 0; font-size: 1.05rem; color: var(--titulo); }
  .resumen-general .cifra { color: var(--titulo); margin: 0.1em 0 0.25em; font: 700 clamp(2.8rem, 6vw, 3.6rem) / 1 var(--fuente-titulo); }
  .resumen-general .cifra span { font-size: 1.2rem; font-weight: 600; color: var(--suave); margin-left: 6px; }
  .resumen-general .expl { margin: 0 0 0.5em; max-width: 34ch; }
  .resumen-general .fuente { margin: 0 0 16px; color: var(--suave); font-size: 0.88rem; }
  .boton.activo { background: var(--acento-boton); color: var(--sobre-acento); }
  .resumen-lista { max-width: 1100px; }
  .atributos { list-style: none; margin: 0; padding: 0; }
  .attr { display: grid; grid-template-columns: 11rem minmax(40px, 1fr) 4.8rem 4.4rem; gap: 14px; align-items: center; width: 100%; padding: 11px 10px; border: 0; border-bottom: 1px solid var(--borde); background: none; text-align: left; font: inherit; color: inherit; }
  .attr.cab { padding: 0 10px 8px; border-bottom: 2px solid var(--marca); font-size: 0.8rem; font-weight: 700; color: var(--suave); }
  button.attr { cursor: pointer; }
  button.attr:hover, button.attr.activa { background: var(--acento-fondo); }
  button.attr:focus-visible { outline: 2px solid var(--acento); outline-offset: -2px; }
  button.attr.activa .nom { font-weight: 700; }
  .attr .pista { display: block; height: 8px; border-radius: 4px; background: var(--borde); overflow: hidden; }
  .attr .pista i { display: block; height: 100%; border-radius: 4px; }
  .attr .pct { text-align: right; font: 700 1.1rem var(--fuente-titulo); font-variant-numeric: tabular-nums; white-space: nowrap; }
  .attr .rev { text-align: right; color: var(--suave); font-size: 0.92rem; font-variant-numeric: tabular-nums; }
  .aparte-titulo { margin: 22px 0 4px; font-size: 0.85rem; font-weight: 700; color: var(--suave); }
  .detalle h2 { margin: 0 0 14px; font-size: 1.35rem; color: var(--titulo); }
  .detalle { margin-bottom: 28px; }
  .detalle .tabs-atributos { overflow-y: hidden; }
  .graficos { display: grid; grid-template-columns: 1fr 1fr; gap: 32px; margin-bottom: 18px; }
  .graficos figure { margin: 0; min-width: 0; }
  .graficos figcaption { display: flex; flex-wrap: wrap; justify-content: space-between; align-items: center; gap: 8px; min-height: 30px; margin-bottom: 8px; font-weight: 700; font-size: 0.95rem; color: var(--titulo); }
  .columnas { display: flex; align-items: flex-end; gap: 8px; height: 220px; }
  .col { flex: 1; display: flex; flex-direction: column; align-items: center; gap: 4px; height: 100%; min-width: 0; padding: 0; border: 0; background: none; font: inherit; color: inherit; }
  button.col { cursor: pointer; border-radius: 6px; }
  button.col:hover, button.col.activa { background: var(--acento-fondo); }
  .col-zona { flex: 1; min-height: 0; width: 100%; display: flex; flex-direction: column; justify-content: flex-end; align-items: center; gap: 4px; }
  .col-n { font-size: 0.78rem; color: var(--suave); }
  .col-barra { width: 100%; max-width: 64px; min-height: 2px; border-radius: 3px 3px 0 0; }
  .col-etq { font-size: 0.78rem; text-align: center; line-height: 1.15; min-height: 3.6em; }
  .col-etq small { display: block; color: var(--suave); }
  .apiladas { display: flex; flex-direction: column; gap: 7px; max-height: 220px; overflow-y: auto; padding-right: 4px; }
  .ap-fila { display: grid; flex: none; grid-template-columns: 8.2rem minmax(40px, 1fr) 11.5rem; gap: 10px; align-items: center; font-size: 0.85rem; }
  .ap-nom { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .ap-val { color: var(--suave); white-space: nowrap; }
  .ap-barra { display: flex; height: 18px; border-radius: 3px; overflow: hidden; background: var(--borde); }
  .ap-barra i { display: block; height: 100%; }
  .com-estados { display: flex; flex-wrap: wrap; gap: 8px; margin-bottom: 14px; }
  .com-estados button { display: inline-flex; align-items: center; gap: 7px; padding: 6px 14px; border: 1px solid var(--borde); border-radius: 999px; background: var(--panel); font: 600 0.88rem var(--fuente); color: var(--texto); cursor: pointer; }
  .com-estados button.on { border-color: var(--acento); background: var(--acento-fondo); color: var(--acento-texto); }
  .com-estados button:focus-visible { outline: 2px solid var(--acento); outline-offset: 2px; }
  @container (max-width: 900px) {
    .resumen, .graficos { grid-template-columns: 1fr; }
  }
  @container (max-width: 680px) {
    .attr { grid-template-columns: 7rem minmax(30px, 1fr) 4.6rem; gap: 10px; }
    .attr .rev { display: none; }
    .ap-fila { grid-template-columns: 5.5rem minmax(40px, 1fr); }
    .ap-val { grid-column: 2; }
  }
  .com-descarga {
    display: flex;
    justify-content: flex-end;
    margin: 10px 0;
  }
  /* todas las pestañas a la vista, en varias filas si hace falta */
  .detalle .tabs-atributos {
    flex-wrap: wrap;
    overflow: visible;
  }
  .com-filtro-estado {
    max-width: 26rem;
    margin: 0 0 18px;
  }
  .com-por-estado {
    margin: 0 0 18px;
  }
  .com-por-estado figcaption {
    margin-bottom: 8px;
    font-weight: 700;
    font-size: 0.95rem;
    color: var(--titulo);
  }
  .bg-gris {
    background: var(--borde);
  }
  .com-evolucion { margin-top: 36px; }
  .com-evolucion h2 { margin: 0 0 16px; padding-bottom: 8px; border-bottom: 2px solid var(--marca); font-size: 1.35rem; color: var(--titulo); }
  .com-evolucion h3 { margin: 26px 0 8px; font-size: 1rem; color: var(--titulo); }
  .com-evo-cifras { display: flex; flex-wrap: wrap; gap: 20px 48px; margin-bottom: 16px; }
  .com-evo-cifras > div { display: flex; flex-direction: column; }
  .com-evo-cifras b { font: 700 2.4rem/1.05 var(--fuente-titulo); color: var(--titulo); }
  .com-evo-cifras span { font-size: 0.85rem; color: var(--suave); }
  .com-evolucion .tabs-atributos { overflow-y: hidden; margin-bottom: 10px; }
  .com-evo-semanas { display: flex; flex-wrap: wrap; gap: 10px 14px; margin-bottom: 12px; }
  .com-evolucion .sube { color: var(--ok); font-weight: 700; }
  .com-evolucion .baja { color: var(--error); font-weight: 700; }
  svg.com-linea { display: block; width: 100%; max-width: 760px; height: auto; }
  svg.com-linea .guia { stroke: var(--borde); }
  svg.com-linea .eje { fill: var(--suave); font: 12px var(--fuente); }
  svg.com-linea .trazo { fill: none; stroke: var(--acento); stroke-width: 2.5; stroke-linejoin: round; }
  svg.com-linea .punto { fill: var(--acento); stroke: var(--panel); stroke-width: 2; }
  svg.com-linea .valor { fill: var(--texto); font: 700 12px var(--fuente); }
  .com-falta {
    display: inline-block;
    padding: 1px 8px;
    border-radius: 6px;
    background: var(--error-fondo);
    color: var(--error);
    font-weight: 600;
    white-space: nowrap;
  }
  .com-valor {
    display: inline-block;
    max-width: 14rem;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
    vertical-align: middle;
  }
  .com-productos .com-na {
    color: var(--suave);
  }
  .com-detalle .com-busca { flex: 1 1 18rem; }
  .busca-caja { position: relative; }
  .busca-caja input { width: 100%; font: inherit; color: var(--texto); background: var(--bg); border: 1px solid var(--borde); border-radius: 8px; padding: 10px 12px; }
  .busca-caja input:focus-visible { outline: 2px solid var(--acento); outline-offset: 2px; }
  .sugerencias { position: absolute; z-index: 30; left: 0; right: 0; top: calc(100% + 4px); margin: 0; padding: 4px; list-style: none; background: var(--panel); border: 1px solid var(--borde); border-radius: 8px; box-shadow: 0 8px 24px rgba(0, 0, 0, 0.14); max-height: 360px; overflow: auto; font-weight: 400; }
  .sug { display: grid; grid-template-columns: minmax(7.5rem, auto) 1fr; gap: 2px 12px; padding: 8px 10px; border-radius: 6px; cursor: pointer; color: var(--texto); font-size: 0.9rem; }
  .sug .sug-cod { font-family: var(--fuente-mono); font-size: 0.84rem; white-space: nowrap; }
  .sug .sug-nom { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .sug .sug-emp { grid-column: 1 / -1; font-size: 0.76rem; color: var(--suave); }
  .sug[aria-selected="true"], .sug:hover { background: var(--acento-fondo); }
  .sug.todos { display: block; font-weight: 700; color: var(--acento-texto); border-bottom: 1px solid var(--borde); border-radius: 6px 6px 0 0; margin-bottom: 2px; }
  .sug-vacio { padding: 10px; color: var(--suave); font-size: 0.9rem; }
  .com-et {
    font-size: 0.93rem;
  }
  .com-pista {
    display: block;
    height: 10px;
    border-radius: 5px;
    background: var(--borde);
    overflow: hidden;
  }
  .com-pista i {
    display: block;
    height: 100%;
    border-radius: 5px;
  }
  .com-val {
    text-align: right;
    font-variant-numeric: tabular-nums;
    font-weight: 700;
    white-space: nowrap;
  }
  .com-val small {
    font-weight: 400;
    color: var(--suave);
    margin-left: 4px;
  }
  .com-campos li > button {
    grid-template-columns: 9.5rem minmax(0, 1fr) 11rem;
  }

  .com-barra {
    display: flex;
    flex-wrap: wrap;
    gap: 12px 18px;
    align-items: flex-end;
    margin-top: 18px;
    padding-top: 16px;
    border-top: 1px solid var(--borde);
  }
  /* El campo de búsqueda y las listas son InputUI y SelectUI del portal: aquí solo se colocan. */
  .com-barra label {
    display: flex;
    flex-direction: column;
    gap: 5px;
  }
  .com-busca {
    flex: 1 1 18rem;
  }
  .tabla-caja.com-continua {
    max-height: min(70vh, 900px);
  }
  .com-productos td {
    vertical-align: middle;
  }
  .com-ayuda {
    font-weight: 400;
    color: var(--suave);
  }
  .com-chips {
    min-width: 20rem;
    line-height: 2;
  }
  .chip {
    display: inline-block;
    margin: 0 5px 5px 0;
    padding: 2px 10px;
    border-radius: 999px;
    font: 600 0.8rem/1.5 var(--fuente);
    white-space: nowrap;
    color: var(--error);
    background: var(--error-fondo);
    border: 1px solid transparent;
    cursor: pointer;
    transition: border-color 0.12s, transform 0.12s;
  }
  .chip:hover {
    border-color: var(--error);
    transform: translateY(-1px);
  }
  .chip.aviso-chip {
    color: var(--aviso);
    background: var(--aviso-fondo);
  }
  .chip.aviso-chip:hover {
    border-color: var(--aviso);
  }
  .chip.on {
    color: var(--sobre-acento);
    background: var(--acento-boton);
    border-color: var(--acento);
  }
  .chip:focus-visible {
    outline: 2px solid var(--acento);
    outline-offset: 2px;
  }
  .com-pct {
    min-width: 6.5rem;
  }
  .com-mini {
    display: block;
    height: 5px;
    margin-top: 5px;
    border-radius: 3px;
    background: var(--borde);
    overflow: hidden;
  }
  .com-mini i {
    display: block;
    height: 100%;
  }
  .com-vacio {
    padding: 18px;
    text-align: center;
    color: var(--suave);
  }

  /* Resumen por empresa y línea */
  .com-vg {
    display: grid;
    grid-template-columns: minmax(180px, 260px) minmax(0, 1fr);
    gap: 18px 28px;
    align-items: start;
  }
  .com-vg h2 {
    margin: 0;
    font-size: 1.05rem;
    color: var(--titulo);
  }
  .com-vg-tabla {
    overflow-x: auto;
  }
  .com-vg-fila {
    display: grid;
    grid-template-columns: 8rem minmax(30px, 1fr) 3.8rem 4.4rem 5.4rem 3.4rem;
    gap: 10px;
    align-items: center;
    min-width: 440px;
    padding: 11px 10px;
    border-bottom: 1px solid var(--borde);
    text-align: right;
    font-variant-numeric: tabular-nums;
  }
  .com-vg-fila > span:first-child {
    text-align: left;
  }
  .com-vg-fila.cab {
    border-bottom: 2px solid var(--marca);
    font-size: 0.8rem;
    font-weight: 700;
    color: var(--suave);
  }
  .com-vg-fila.total {
    font-weight: 700;
    border-bottom: 0;
  }
  .com-enlace {
    padding: 2px 4px;
    border: 0;
    background: none;
    font: inherit;
    color: var(--acento-texto);
    text-decoration: underline;
    cursor: pointer;
  }
  .com-na {
    color: var(--suave);
  }

  @media (max-width: 1000px) {
    .com-vg {
      grid-template-columns: 1fr;
    }
    .com-heroes,
    .com-fila2 {
      grid-template-columns: 1fr;
    }
  }
  @media (max-width: 560px) {
    .com-barras li > button,
    .com-barras li > div,
    .com-campos li > button {
      grid-template-columns: minmax(0, 1fr) auto;
    }
    .com-pista {
      grid-column: 1 / -1;
      grid-row: 2;
    }
  }
`;

/** Opciones del filtro «Cantidad de campos vacíos». */
const OPCIONES_FALTANTES = [
  { value: "", label: "Cualquiera" },
  { value: "1", label: "Le falta 1 campo" },
  { value: "2", label: "Le faltan 2 campos" },
  { value: "3", label: "Le faltan 3 campos" },
  { value: "4", label: "Le faltan 4 o más" },
];

const Mensaje = ({ children }) => (
  <RaizDoc>
    <div style={{ padding: 28, color: "var(--suave)" }}>{children}</div>
  </RaizDoc>
);

/* ----------------------------- pestaña Resumen ----------------------------- */

function Resumen({ m, cfg, ir, campo, detalle, fuente }) {
  const bloques = [null, ...new Set(m.campos.map((c) => c.bloque).filter(Boolean))];
  return (
    <>
      <section className="resumen" aria-labelledby="t-resumen">
        <div className="resumen-general">
          <h2 id="t-resumen">Índice de completitud</h2>
          <p className="cifra">
            {pct1(m.indice)}
            <span> %</span>
          </p>
          <p className="expl">
            {miles(m.completos)} de {miles(m.total)} productos tienen todos sus datos.
          </p>
          <p className="fuente">{fuente}</p>
          <button type="button" className={`boton secundario${campo ? "" : " activo"}`} aria-pressed={!campo} onClick={() => ir("corregir")}>
            Ver detalle general
          </button>
        </div>

        <div className="resumen-lista">
          <div className="attr cab" aria-hidden="true">
            <span>Campo</span>
            <span>% lleno</span>
            <span />
            <span className="rev">Vacíos</span>
          </div>
          {bloques.map((bloque) => {
            const campos = m.campos.filter((c) => (c.bloque ?? null) === bloque);
            if (!campos.length) return null;
            return (
              <React.Fragment key={bloque ?? "general"}>
                {bloque && <p className="aparte-titulo">{bloque}</p>}
                <ul className="atributos" aria-label={bloque ?? "Campos, de menos a más completo"}>
                  {campos.map((c) => (
                    <li key={c.campo}>
                      <button
                        type="button"
                        className={`attr${c.campo === campo ? " activa" : ""}`}
                        aria-pressed={c.campo === campo}
                        onClick={() => ir("corregir", { campo: c.campo })}
                      >
                        <span className="nom">{c.campo}</span>
                        <span className="pista">
                          <i className={`bg-${c.semaforo}`} style={{ width: ancho(c.pct) }} />
                        </span>
                        <span className="pct">{pct1(c.pct)} %</span>
                        <span className="rev">{miles(c.vacios)}</span>
                      </button>
                    </li>
                  ))}
                </ul>
              </React.Fragment>
            );
          })}
        </div>
      </section>

      {detalle}

      {m.revisar.length > 0 && (
        <section className="com-tarjeta">
          <h2>¿Cuántos están clasificados como {capfirst(cfg.valores_a_revisar.join(" / "))}?</h2>
          <p className="com-nota">
            No cuenta como vacío, pero es una clasificación genérica que conviene revisar. Clic en un campo para ver los
            productos.
          </p>
          <ul className="com-barras">
            {m.revisar.map((c) => (
              <li key={c.campo}>
                <button type="button" onClick={() => ir("revisar", { campo: c.campo })}>
                  <span className="com-et">{c.campo}</span>
                  <span className="com-pista">
                    <i className="bg-amarillo" style={{ width: ancho(c.pct) }} />
                  </span>
                  <span className="com-val">
                    {c.productos} <small>{pct1(c.pct)} %</small>
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}
    </>
  );
}

/* ----------------------------- gráficos del detalle general ----------------------------- */

const ETIQUETA_FALTAN = ["Completos", "Falta 1 campo", "Faltan 2", "Faltan 3", "Faltan 4 o más"];

function GraficosGenerales({ m, n, setN }) {
  const mayor = Math.max(1, ...m.distribucion.map((d) => d.productos));
  return (
    <div className="graficos">
      <figure>
        <figcaption>Productos por campos que les faltan</figcaption>
        <div className="columnas">
          {m.distribucion.map((d) => {
            const contenido = (
              <>
                <span className="col-zona">
                  <span className="col-n">{miles(d.productos)}</span>
                  <span
                    className={`col-barra bg-${d.n === 0 ? "verde" : d.n === 1 ? "amarillo" : "rojo"}`}
                    style={{ height: `${((d.productos / mayor) * 85).toFixed(1)}%` }}
                  />
                </span>
                <span className="col-etq">
                  {ETIQUETA_FALTAN[d.n]}
                  <small>{pct1(d.pct)} %</small>
                </span>
              </>
            );
            return d.n ? (
              <button
                type="button"
                key={d.n}
                className={`col${n === String(d.n) ? " activa" : ""}`}
                aria-pressed={n === String(d.n)}
                title="Ver estos productos en la tabla"
                onClick={() => setN(n === String(d.n) ? "" : String(d.n))}
              >
                {contenido}
              </button>
            ) : (
              <div key={d.n} className="col">
                {contenido}
              </div>
            );
          })}
        </div>
      </figure>
      <figure>
        <figcaption>
          Listos y por corregir, por fabricante
        </figcaption>
        <div className="apiladas">
          {m.ranking.Fabricante.map((e) => (
            <div className="ap-fila" key={e.nombre} title={`${e.nombre}: ${miles(e.listos)} listos y ${miles(e.corregir)} por corregir`}>
              <span className="ap-nom">{e.nombre}</span>
              <span className="ap-barra">
                <i className="bg-verde" style={{ width: ancho(e.pct) }} />
                <i className="bg-rojo" style={{ width: ancho(1 - e.pct) }} />
              </span>
              <span className="ap-val">
                {pct1(e.pct)} % · {miles(e.corregir)} por corregir
              </span>
            </div>
          ))}
        </div>
      </figure>
    </div>
  );
}

/* ----------------------------- evolución semanal ----------------------------- */

const coma = (v, dec = 1) => Number(v).toFixed(dec).replace(".", ",");
const diaMes = (s) => `${s.slice(8, 10)}/${s.slice(5, 7)}`;
const fechaLarga = (s) => `${diaMes(s)}/${s.slice(0, 4)}`;
const claseCambio = (v) => (v ? (v > 0 ? "sube" : "baja") : "");
const conSigno = (v) => (v === null || v === undefined ? "—" : `${v > 0 ? "+" : ""}${coma(v)}`);

function LineaIndice({ puntos }) {
  const valores = puntos.map((p) => p.indice).filter((v) => v !== null);
  if (!valores.length) return null;
  let lo = Math.min(...valores);
  let hi = Math.max(...valores);
  if (hi - lo < 1) {
    lo -= 1;
    hi += 1;
  }
  const margen = (hi - lo) * 0.15;
  lo -= margen;
  hi += margen;
  const x = (i) => (puntos.length === 1 ? 390 : 60 + (i * 640) / (puntos.length - 1));
  const y = (v) => 20 + ((hi - v) / (hi - lo)) * 190;
  const linea = puntos.map((p, i) => (p.indice === null ? null : `${x(i).toFixed(1)},${y(p.indice).toFixed(1)}`)).filter(Boolean);
  return (
    <svg className="com-linea" viewBox="0 0 720 250" role="img" aria-label="Índice de completitud por semana">
      {[0, 1, 2, 3, 4].map((k) => {
        const v = lo + ((hi - lo) * k) / 4;
        return (
          <React.Fragment key={k}>
            <line className="guia" x1="48" x2="710" y1={y(v)} y2={y(v)} />
            <text className="eje" x="40" y={y(v) + 4} textAnchor="end">
              {coma(v)}
            </text>
          </React.Fragment>
        );
      })}
      {linea.length > 1 && <polyline className="trazo" points={linea.join(" ")} />}
      {puntos.map((p, i) =>
        p.indice === null ? null : (
          <React.Fragment key={p.semana}>
            <circle className="punto" cx={x(i)} cy={y(p.indice)} r="5">
              <title>{`${fechaLarga(p.semana)}: ${coma(p.indice, 2)} %`}</title>
            </circle>
            <text className="valor" x={x(i)} y={y(p.indice) - 10} textAnchor="middle">
              {coma(p.indice)}
            </text>
            <text className="eje" x={x(i)} y="242" textAnchor="middle">
              {diaMes(p.semana)}
            </text>
          </React.Fragment>
        )
      )}
    </svg>
  );
}

function TablaSemanas({ titulo, filas, semanas }) {
  return (
    <div className="tabla-caja alta">
      <table className="tabla">
        <thead>
          <tr>
            <th>{titulo}</th>
            {semanas.map((s) => (
              <th key={s} className="num">
                {diaMes(s)}
              </th>
            ))}
            <th className="num">Cambio</th>
          </tr>
        </thead>
        <tbody>
          {filas.map((r) => (
            <tr key={r.nombre}>
              <td>{r.nombre}</td>
              {r.valores.map((v, i) => (
                <td key={i} className="num">
                  {v === null ? "—" : coma(v)}
                </td>
              ))}
              <td className={`num ${claseCambio(r.variacion)}`}>{conSigno(r.variacion)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function Evolucion({ evo, setAnt, setAct }) {
  const [lineaCampos, setLineaCampos] = useState("Llantas"); // pestaña de «Porcentaje lleno por campo»
  // cada fila llega como «Línea · campo»
  const camposDe = (nombre) =>
    (evo?.por_campo ?? [])
      .filter((r) => r.nombre.startsWith(nombre + " · "))
      .map((r) => ({ ...r, nombre: r.nombre.slice(nombre.length + 3) }));
  let contenido;
  if (!evo) contenido = <LoaderUI text="Cargando evolución…" height="120px" />;
  else if (evo.sin_historial) contenido = <p className="aviso">Todavía no se puede guardar el historial de Completitud. Avisa a TI.</p>;
  else if (!evo.hay_datos)
    contenido = (
      <p className="aviso">Aún no hay semanas registradas. Al pulsar «Actualizar datos» se guarda la de esta semana; la línea aparece desde la segunda.</p>
    );
  else
    contenido = (
      <>
        <div className="com-evo-cifras">
          <div>
            <b>{coma(evo.ultima.indice)} %</b>
            <span>índice de la última semana ({fechaLarga(evo.ultima.semana)})</span>
          </div>
          <div>
            <b className={claseCambio(evo.variacion)}>{conSigno(evo.variacion)}</b>
            <span>cambio frente a la semana anterior</span>
          </div>
          <div>
            <b>{evo.puntos.length}</b>
            <span>semana{evo.puntos.length === 1 ? "" : "s"} registrada{evo.puntos.length === 1 ? "" : "s"}</span>
          </div>
        </div>
        <LineaIndice puntos={evo.puntos} />
        {evo.puntos.length < 2 && <p className="com-nota">Hay una sola semana registrada. Desde la segunda se verán la línea y los cambios.</p>}
        <h3>Índice por empresa</h3>
        <TablaSemanas titulo="Empresa" filas={evo.por_empresa} semanas={evo.semanas} />
        <h3>Porcentaje lleno por campo</h3>
        <nav className="tabs-atributos" aria-label="Línea de negocio">
          {["Llantas", "Lubricantes"].map((nombre) => (
            <button
              type="button"
              key={nombre}
              className={`tab${nombre === lineaCampos ? " activa" : ""}`}
              aria-current={nombre === lineaCampos ? "page" : undefined}
              onClick={() => setLineaCampos(nombre)}
            >
              {nombre}
            </button>
          ))}
        </nav>
        <TablaSemanas key={lineaCampos} titulo="Campo" filas={camposDe(lineaCampos)} semanas={evo.semanas} />
        {evo.opciones.length >= 2 && (
          <>
            <h3>Productos que cambiaron entre dos semanas</h3>
            <div className="com-evo-semanas">
              <label className="campo-etq">
                Semana anterior
                <SelectSimple value={evo.ant} onChange={setAnt} opciones={evo.opciones} ariaLabel="Semana anterior" />
              </label>
              <label className="campo-etq">
                Semana actual
                <SelectSimple value={evo.act} onChange={setAct} opciones={evo.opciones} ariaLabel="Semana actual" />
              </label>
            </div>
            {evo.cambios ? (
              <>
                <p className="cuenta">
                  {evo.cambios.mejoran} mejoraron · {evo.cambios.empeoran} empeoraron · {evo.cambios.nuevos} nuevos
                </p>
                <div className="tabla-caja alta">
                  <table className="tabla">
                    <thead>
                      <tr>
                        <th>Empresa</th>
                        <th>Código</th>
                        <th className="num">Antes</th>
                        <th className="num">Ahora</th>
                        <th className="num">Diferencia</th>
                      </tr>
                    </thead>
                    <tbody>
                      {evo.cambios.filas.map((r) => (
                        <tr key={`${r.empresa}|${r.codigo}`}>
                          <td>{r.empresa}</td>
                          <td className="cod">{r.codigo}</td>
                          <td className="num">{r.antes === null ? "—" : coma(r.antes)}</td>
                          <td className="num">{coma(r.ahora)}</td>
                          <td className={`num ${claseCambio(r.diferencia)}`}>{conSigno(r.diferencia)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                {evo.cambios.total > 200 && <p className="cuenta">Se muestran los primeros 200 de {evo.cambios.total}.</p>}
              </>
            ) : (
              <p className="cuenta">Sin cambios entre esas semanas.</p>
            )}
          </>
        )}
      </>
    );
  return (
    <section className="com-evolucion" aria-labelledby="t-evo">
      <h2 id="t-evo">Evolución semanal</h2>
      {contenido}
    </section>
  );
}

/* ----------------------------- buscador con sugerencias ----------------------------- */

/** Buscador por código, nombre o fabricante; mientras se escribe muestra las coincidencias de lo que se está viendo. */
function BuscadorProducto({ filtros, vista, texto, onTexto, onAplicar }) {
  const [sugerencias, setSugerencias] = useState(null);
  const [activo, setActivo] = useState(-1);
  const [enfocado, setEnfocado] = useState(false);
  const peticion = useRef(0);
  const elegido = useRef(""); // lo ya elegido no vuelve a abrir la lista
  const claveVista = JSON.stringify(vista);

  useEffect(() => {
    const buscado = texto.trim();
    if (!enfocado || buscado.length < 2 || buscado === elegido.current) {
      peticion.current += 1;
      setSugerencias(null);
      return undefined;
    }
    const mia = ++peticion.current;
    const espera = setTimeout(() => {
      DocTec_ObtenerCompletitudProductos(filtros, { vista: "corregir", ...JSON.parse(claveVista), q: buscado, pagina: 1 })
        .then((d) => {
          if (mia !== peticion.current) return;
          setSugerencias({ items: d.filas.slice(0, 8), total: d.total, texto: buscado });
          setActivo(-1);
        })
        .catch(() => mia === peticion.current && setSugerencias(null));
    }, 180);
    return () => clearTimeout(espera);
  }, [texto, enfocado, filtros, claveVista]);

  const opciones = sugerencias?.items ?? [];
  const total = opciones.length + 1; // la primera opción es «Ver los N productos con…»
  const elegir = (valor) => {
    elegido.current = valor.trim();
    setSugerencias(null);
    onTexto(valor);
    onAplicar(valor);
  };
  const teclado = (e) => {
    if (e.key === "Enter" && !(sugerencias && activo >= 0)) {
      e.preventDefault();
      elegir(texto.trim());
      return;
    }
    if (!sugerencias) return;
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setActivo((a) => (a + 1) % total);
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActivo((a) => (a - 1 + total) % total);
    } else if (e.key === "Escape") {
      setSugerencias(null);
    } else if (e.key === "Enter") {
      e.preventDefault();
      elegir(activo === 0 ? texto.trim() : opciones[activo - 1].codigo);
    }
  };
  const alElegir = (valor) => (e) => {
    e.preventDefault();
    elegir(valor);
  };

  return (
    <div className="com-busca">
      <label className="campo-etq" htmlFor="q-completitud">
        Buscar por código, nombre o fabricante (escribe para ver coincidencias)
      </label>
      <div className="busca-caja">
        <input
          id="q-completitud"
          type="search"
          value={texto}
          placeholder="Escribe un código o un nombre"
          autoComplete="off"
          role="combobox"
          aria-autocomplete="list"
          aria-expanded={!!sugerencias}
          onChange={(e) => {
            onTexto(e.target.value);
            if (e.target.value === "") onAplicar("");
          }}
          onFocus={() => setEnfocado(true)}
          onBlur={() => setTimeout(() => setEnfocado(false), 120)}
          onKeyDown={teclado}
        />
        {sugerencias && (
          <ul className="sugerencias" role="listbox">
            {!opciones.length ? (
              <li className="sug-vacio">Ningún producto coincide con «{sugerencias.texto}» con los filtros actuales.</li>
            ) : (
              <>
                <li className="sug todos" role="option" aria-selected={activo === 0} onMouseDown={alElegir(sugerencias.texto)}>
                  Ver los {miles(sugerencias.total)} producto{sugerencias.total === 1 ? "" : "s"} con «{sugerencias.texto}»
                </li>
                {opciones.map((it, i) => (
                  <li
                    key={`${it.empresa}|${it.codigo}`}
                    className="sug"
                    role="option"
                    aria-selected={activo === i + 1}
                    onMouseDown={alElegir(it.codigo)}
                  >
                    <span className="sug-cod">{it.codigo}</span>
                    <span className="sug-nom">{it.nombre}</span>
                    <span className="sug-emp">{it.empresa}</span>
                  </li>
                ))}
                {sugerencias.total > opciones.length && (
                  <li className="sug-vacio">
                    Se muestran {opciones.length} de {miles(sugerencias.total)}. Sigue escribiendo para acotar.
                  </li>
                )}
              </>
            )}
          </ul>
        )}
      </div>
    </div>
  );
}

/* ----------------------------- resumen por empresa ----------------------------- */

function PorEmpresa({ vg, onElegir }) {
  const cifra = (empresa, linea, dato) =>
    !dato.total ? (
      <span className="com-na">N/A</span>
    ) : (
      <button
        type="button"
        className="com-enlace"
        title={`Ver el detalle de ${linea} (${miles(dato.total)} productos)`}
        onClick={() => onElegir(empresa, linea)}
      >
        {pct1(dato.indice)} %
      </button>
    );
  const fila = (x, empresa) => (
    <div className={`com-vg-fila${empresa ? "" : " total"}`} role="row" key={x.empresa}>
      <span role="cell">
        {empresa ? (
          <button type="button" className="com-enlace" title={`Ver solo ${empresa}`} onClick={() => onElegir(empresa)}>
            {empresa} ›
          </button>
        ) : (
          x.empresa
        )}
      </span>
      <span role="cell" className="com-pista">
        <i className={`bg-${x.semaforo_indice}`} style={{ width: ancho(x.indice) }} />
      </span>
      <span role="cell">{pct1(x.indice)} %</span>
      <span role="cell">{cifra(empresa, "llantas", x.llantas)}</span>
      <span role="cell">{cifra(empresa, "lubricantes", x.lubricantes)}</span>
      <span role="cell">{miles(x.total)}</span>
    </div>
  );
  return (
    <section className="com-tarjeta com-vg" aria-labelledby="t-vg">
      <div>
        <h2 id="t-vg">Índice general</h2>
        <span className="com-hero-cifra">{pct1(vg.total.indice)} %</span>
        <p className="com-hero-t">
          {miles(vg.total.completos)} de {miles(vg.total.total)} productos tienen todos sus datos.
        </p>
        <p className="com-nota">
          Clic en una cifra para ver el detalle de esa empresa y línea.
        </p>
      </div>
      <div className="com-vg-tabla" role="table" aria-label="Índice de completitud por empresa, de peor a mejor">
        <div className="com-vg-fila cab" role="row">
          <span role="columnheader">Empresa</span>
          <span role="columnheader">Índice</span>
          <span role="columnheader" />
          <span role="columnheader">Llantas</span>
          <span role="columnheader">Lubricantes</span>
          <span role="columnheader">SKU</span>
        </div>
        {vg.filas.map((x) => fila(x, x.empresa))}
        {vg.filas.length > 1 && fila(vg.total, "")}
      </div>
    </section>
  );
}

/* ----------------------------- pestañas Corregir / Revisar ----------------------------- */

/** Campos que ya tienen su columna (o son iguales para toda la tabla): no se repiten como punto. */
const EN_COLUMNA_FIJA = ["Nombre", "Fabricante", "Línea de Negocio"];

/** Opciones del filtro de estado de un campo, con el nombre que usa la API y su color. */
const CLAVE_ESTADO = { Falta: "falta", "Con dato": "con", "No aplica": "na" };
const PUNTO_ESTADO = { Falta: "no", "Con dato": "si", "No aplica": "na" };

/** El valor de la base tal como se lee; a los decimales solo se les quitan los ceros de relleno (6.000000 → 6). */
const valorLegible = (v) => (/^-?\d+\.\d+$/.test(v || "") ? String(Number(v)) : v);

/** Estado de un campo en un producto: lleno, falta o no aplica (el producto no lo lleva). */
const estadoDe = (valor) =>
  valor === undefined ? ["na", "No aplica"] : valor ? ["si", "Con dato"] : ["no", "Falta"];

function TablaProductos({ vista, cfg, estado, campo, alternarCampo, cajaRef, alDesplazar, columnas, avisoVacio }) {
  const { total, siguiente, cargando } = estado;
  const revisar = vista === "revisar";
  // Al cambiar de pestaña, por un instante quedan filas de la vista anterior (otra forma de datos): se descartan.
  const filas = estado.filas.filter((x) => (revisar ? !x.faltan : x.faltan));
  const nombreRevisar = capfirst(cfg.valores_a_revisar.join(" / "));
  return (
    <section className="com-tarjeta">
      <div className="tabla-barra">
        <p className="cuenta">
          {total} producto{total === 1 ? "" : "s"}
        </p>
      </div>
      {!filas.length && !cargando ? (
        <p className="aviso">{avisoVacio ?? "No hay productos con estos filtros."}</p>
      ) : (
        <>
          <div className="tabla-caja com-continua" ref={cajaRef} onScroll={alDesplazar}>
            <table className="tabla com-productos">
              <thead>
                <tr>
                  <th>Empresa</th>
                  <th>Código</th>
                  <th>Nombre</th>
                  <th>Fabricante</th>
                  {revisar ? (
                    <th>Campos con {nombreRevisar}</th>
                  ) : (
                    <>
                      {columnas.map((c) => (
                        <th key={c} className="com-col">
                          <button
                            type="button"
                            className={c === campo ? "on" : ""}
                            aria-pressed={c === campo}
                            title={c === campo ? "Volver al detalle general" : `Abrir el detalle de «${c}»`}
                            onClick={() => alternarCampo(c)}
                          >
                            {c}
                          </button>
                        </th>
                      ))}
                      <th className="num">% completitud</th>
                    </>
                  )}
                </tr>
              </thead>
              <tbody>
                {filas.map((x) => (
                  <tr key={`${x.empresa}|${x.codigo}`}>
                    <td>{x.empresa}</td>
                    <td className="cod">{x.codigo}</td>
                    <td className="nom">{x.nombre}</td>
                    <td className="com-fab">
                      {x.campos?.Fabricante === 0 ? <span className="com-falta">{x.fabricante || "vacío"}</span> : x.fabricante || "—"}
                    </td>
                    {revisar ? (
                      <td>{x.campos.join(", ")}</td>
                    ) : (
                      <>
                        {columnas.map((c) => {
                          const [clase, texto] = estadoDe(x.campos?.[c]);
                          const valor = valorLegible(x.valores?.[c]);
                          return (
                            <td key={c} className="com-col" title={`${c}: ${texto}${valor ? ` · ${valor}` : ""}`}>
                              {clase === "na" ? (
                                <span className="com-na">—</span>
                              ) : clase === "no" ? (
                                <span className="com-falta">{valor || "vacío"}</span>
                              ) : (
                                <span className="com-valor">{valor === "(con dato)" ? "con dato" : valor}</span>
                              )}
                            </td>
                          );
                        })}
                        <td className="num com-pct">
                          <span className={`sf-pill sf-${x.semaforo}`}>{pct0(x.pct)} %</span>
                          <span className="com-mini">
                            <i className={`bg-${x.semaforo}`} style={{ width: `${(x.pct * 100).toFixed(1)}%` }} />
                          </span>
                        </td>
                      </>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="tabla-pie" aria-live="polite">
            {cargando
              ? "Cargando productos…"
              : siguiente
              ? `Mostrando ${miles(filas.length)} de ${miles(total)}. Sigue bajando para ver más.`
              : ""}
          </p>
        </>
      )}
    </section>
  );
}

/* ----------------------------- pantalla ----------------------------- */

export const DocTecCompletitud = () => {
  const [filtros, setFiltros] = useState(SIN_FILTROS);
  const [aplicados, setAplicados] = useState(SIN_FILTROS); // los filtros con un pequeño retraso, para no pedir en cada clic
  const [vista, setVista] = useState("resumen");
  const [q, setQ] = useState("");
  const [qAplicado, setQAplicado] = useState("");
  const [n, setN] = useState("");
  const [campo, setCampo] = useState("");
  const [estados, setEstados] = useState([]); // filtro del detalle de un campo (vacío = todos)

  const [resumen, setResumen] = useState(null);
  const [error, setError] = useState(null);
  const [productos, setProductos] = useState({ filas: [], total: 0, siguiente: null, cargando: false });
  const [descargando, setDescargando] = useState(false);
  const [actualizando, setActualizando] = useState(false);
  const [version, setVersion] = useState(0); // sube al pulsar «Actualizar datos» para volver a pedir todo

  const [evo, setEvo] = useState(null);
  const [ant, setAnt] = useState("");
  const [act, setAct] = useState("");

  const cajaRef = useRef(null);
  const detalleRef = useRef(null);
  const peticion = useRef(0);
  const cargandoMas = useRef(false);

  useEffect(() => {
    const t = setTimeout(() => setAplicados(filtros), 300);
    return () => clearTimeout(t);
  }, [filtros]);

  // Resumen (indicadores + opciones de filtros)
  useEffect(() => {
    let vivo = true;
    DocTec_ObtenerCompletitudResumen(aplicados)
      .then((d) => vivo && (setResumen(d), setError(null)))
      .catch((e) => vivo && setError(e.response?.data?.message ?? "No se pudo cargar la completitud. Revisa que la API esté disponible."));
    return () => {
      vivo = false;
    };
  }, [aplicados, version]);

  // Evolución semanal (no depende de los filtros)
  useEffect(() => {
    let vivo = true;
    DocTec_ObtenerCompletitudEvolucion(ant, act)
      .then((d) => vivo && setEvo(d))
      .catch(() => vivo && setEvo({ hay_datos: false, sin_historial: true }));
    return () => {
      vivo = false;
    };
  }, [ant, act, version]);

  const linea = resumen?.linea ?? null;
  const conDetalle = vista === "resumen" && !!linea;
  // general: productos a corregir; con un campo elegido: sus productos según el estado
  const nPedido = campo ? "" : n;
  const claveEstados = campo ? estados.map((e) => CLAVE_ESTADO[e]).join(",") : "";
  const estadoPedido = claveEstados ? claveEstados.split(",") : [];

  // Tabla continua: primer lote
  useEffect(() => {
    if (!conDetalle) return undefined;
    const mia = ++peticion.current;
    cargandoMas.current = false;
    setProductos({ filas: [], total: 0, siguiente: null, cargando: true });
    DocTec_ObtenerCompletitudProductos(aplicados, { vista: "corregir", q: qAplicado, n: nPedido, campo, estado: estadoPedido, pagina: 1 })
      .then((d) => mia === peticion.current && setProductos({ filas: d.filas, total: d.total, siguiente: d.siguiente, cargando: false }))
      .catch(() => mia === peticion.current && (setProductos((p) => ({ ...p, cargando: false })), setError("No se pudieron cargar los productos.")));
    return undefined;
  }, [conDetalle, aplicados, qAplicado, nPedido, campo, claveEstados, version]);

  // Siguiente lote cuando se llega al final de la tabla
  const cargarMas = useCallback(() => {
    if (!productos.siguiente || cargandoMas.current) return;
    cargandoMas.current = true;
    const mia = peticion.current;
    DocTec_ObtenerCompletitudProductos(aplicados, { vista: "corregir", q: qAplicado, n: nPedido, campo, estado: estadoPedido, pagina: productos.siguiente })
      .then((d) => {
        if (mia !== peticion.current) return;
        setProductos((p) => ({ filas: [...p.filas, ...d.filas], total: d.total, siguiente: d.siguiente, cargando: false }));
      })
      .catch(() => undefined)
      .finally(() => {
        cargandoMas.current = false;
      });
  }, [productos.siguiente, aplicados, qAplicado, nPedido, campo, claveEstados]);

  const alDesplazar = useCallback(() => {
    const c = cajaRef.current;
    if (c && c.scrollTop + c.clientHeight >= c.scrollHeight - 500) cargarMas();
  }, [cargarMas]);

  // Si el primer lote no llena la caja, se pide el siguiente
  useEffect(() => {
    alDesplazar();
  }, [productos.filas.length, alDesplazar]);

  // «corregir» ya no es una pestaña: es el detalle que está debajo de los campos
  const ir = (nuevaVista, extra = {}) => {
    const alDetalle = nuevaVista === "corregir";
    setVista(alDetalle ? "resumen" : nuevaVista);
    setQ("");
    setQAplicado("");
    setN(extra.n || "");
    setCampo(extra.campo || "");
    setEstados(extra.campo ? ["Falta"] : []);
    if (alDetalle) setTimeout(() => detalleRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }), 50);
  };

  const hayFiltros = Object.values(filtros).some((v) => v.length);

  // Al cambiar de línea de negocio los campos son otros: se vuelve al resumen de esa línea
  useEffect(() => {
    setVista("resumen");
    setN("");
    setCampo("");
    setQ("");
    setQAplicado("");
  }, [linea]);

  // Desde el resumen por empresa: sin línea filtra la empresa; con línea abre su detalle
  const elegirEmpresa = (empresa, elegida) => {
    const disponibles = resumen.opciones.grupo;
    const grupo = elegida ? disponibles.filter((g) => (g === "LUBRICANTES") === (elegida === "lubricantes")) : [];
    setFiltros((f) => ({ ...f, empresa: empresa ? [empresa] : f.empresa, grupo }));
  };

  const actualizar = async () => {
    setActualizando(true);
    try {
      const r = await DocTec_ActualizarCompletitud();
      toast.success(`Completitud actualizada: ${miles(r.productos)} productos leídos de la base.`);
      if (r.guardado === false) toast.warn("Los datos están al día, pero no se pudo guardar la semana en el historial. Avisa a TI.");
      setVersion((v) => v + 1);
    } catch (e) {
      toast.error(e.response?.data?.message ?? "No se pudo actualizar la completitud. Revisa que la API y la base estén disponibles.");
    } finally {
      setActualizando(false);
    }
  };

  const descargar = async () => {
    setDescargando(true);
    try {
      // en el detalle de una línea se descarga lo que se está viendo
      await DocTec_DescargarCompletitudCsv(aplicados, conDetalle ? { q: qAplicado, n: nPedido, campo, estado: estadoPedido } : {});
    } catch {
      setError("No se pudo descargar el CSV.");
    } finally {
      setDescargando(false);
    }
  };

  if (error && !resumen) return <Mensaje>{error}</Mensaje>;
  if (!resumen)
    return (
      <RaizDoc>
        <LoaderUI text="Cargando completitud…" height="100%" />
      </RaizDoc>
    );

  const { corte, config: cfg, m, opciones, vista_general: general } = resumen;
  const campoActual = m.campos.find((c) => c.campo === campo);
  const porEstadoDelCampo = campoActual
    ? [
        ["Con dato", campoActual.evaluados - campoActual.vacios, "verde"],
        ["Falta", campoActual.vacios, "rojo"],
        ["No aplica", m.total - campoActual.evaluados, "gris"],
      ]
    : [];
  const abrirCampo = (c) => {
    setCampo(c);
    setEstados(c ? ["Falta"] : []);
  };
  const detalle = (
    <section ref={detalleRef} className="detalle com-detalle" aria-labelledby="t-detalle">
      <h2 id="t-detalle">Detalle: {campo || "General"}</h2>
      <nav className="tabs-atributos" aria-label="Campo del detalle">
        {[...m.orden, ""].map((c) => (
          <button
            type="button"
            key={c || "general"}
            className={`tab${c === campo ? " activa" : ""}`}
            aria-current={c === campo ? "page" : undefined}
            onClick={() => abrirCampo(c)}
          >
            {c || "General"}
          </button>
        ))}
      </nav>

      {campo ? (
        <>
          <div className="com-filtro-estado">
            <FiltroMultiple
              etiqueta={`Filtrar por estado de ${campo}`}
              opciones={Object.keys(CLAVE_ESTADO)}
              seleccion={estados}
              onChange={setEstados}
              marca={(o) => <span className={`com-punto ${PUNTO_ESTADO[o]}`} />}
              pie={`${miles(productos.total)} productos`}
            />
          </div>
          <figure className="com-por-estado">
            <figcaption>Productos por estado</figcaption>
            <div className="columnas">
              {porEstadoDelCampo.map(([nombre, cuantos, color]) => {
                const activa = estados.length === 1 && estados[0] === nombre;
                return (
                  <button
                    type="button"
                    key={nombre}
                    className={`col${activa ? " activa" : ""}`}
                    aria-pressed={activa}
                    title="Ver estos productos en la tabla"
                    onClick={() => setEstados([nombre])}
                  >
                    <span className="col-zona">
                      <span className="col-n">{miles(cuantos)}</span>
                      <span
                        className={`col-barra bg-${color}`}
                        style={{ height: `${((cuantos / Math.max(1, m.total)) * 85).toFixed(1)}%` }}
                      />
                    </span>
                    <span className="col-etq">
                      {nombre}
                      <small>{pct1(m.total ? cuantos / m.total : 0)} %</small>
                    </span>
                  </button>
                );
              })}
            </div>
          </figure>
        </>
      ) : (
        <GraficosGenerales m={m} n={n} setN={setN} />
      )}

      <form className="com-barra" onSubmit={(e) => { e.preventDefault(); setQAplicado(q); }}>
        <BuscadorProducto
          filtros={aplicados}
          vista={{ n: nPedido, campo, estado: estadoPedido }}
          texto={q}
          onTexto={setQ}
          onAplicar={setQAplicado}
        />
        {!campo && (
          <label className="campo-etq">
            Cantidad de campos vacíos
            <SelectSimple value={n} onChange={setN} opciones={OPCIONES_FALTANTES} ariaLabel="Cantidad de campos vacíos" />
          </label>
        )}
      </form>

      <div className="com-descarga">
        <ButtonUI text={descargando ? "Descargando…" : "Descargar esta vista (CSV)"} variant="outlined" onClick={descargar} disabled={descargando} />
      </div>

      <TablaProductos
        columnas={(campo ? [campo] : [...m.campos].sort((a, b) => b.vacios - a.vacios).map((c) => c.campo)).filter(
          (c) => !EN_COLUMNA_FIJA.includes(c)
        )}
        avisoVacio={campo && estados.length === 1 && estados[0] === "Falta" && !qAplicado ? `Ningún producto sin «${campo}».` : undefined}
        vista="corregir"
        cfg={cfg}
        estado={productos}
        campo={campo}
        alternarCampo={(c) => abrirCampo(c === campo ? "" : c)}
        cajaRef={cajaRef}
        alDesplazar={alDesplazar}
      />
    </section>
  );

  return (
    <RaizDoc>
      <Estilos>
        <div className="titulo-fila">
          <h1>{cfg.titulo}</h1>
          <ButtonUI text={actualizando ? "Actualizando…" : "Actualizar datos"} variant="outlined" onClick={actualizar} disabled={actualizando} />
        </div>

        <form className="filtros-generales" onSubmit={(e) => { e.preventDefault(); setQAplicado(q); }} aria-labelledby="t-filtros">
          <h2 id="t-filtros">Filtros</h2>
          <div className="fg-fila">
            {FILTROS.map(([nombre, etiqueta]) => (
              <FiltroMultiple
                key={nombre}
                etiqueta={etiqueta}
                opciones={opciones[nombre]}
                seleccion={filtros[nombre]}
                onChange={(sel) => setFiltros((f) => ({ ...f, [nombre]: sel }))}
              />
            ))}
          </div>
          <div className="fg-pie">
            <p className="fg-cuenta">
              {miles(m.total)} de {miles(corte.total)} productos · Actualizado el {fechaCorte(corte.fecha_hora)}
            </p>
            {hayFiltros && (
              <ButtonUI text="Quitar filtros" variant="outlined" onClick={() => setFiltros(SIN_FILTROS)} />
            )}
          </div>

        </form>

        {error && <p className="aviso">{error}</p>}

        {m.total === 0 ? (
          <p className="aviso">Ningún producto cumple los filtros. Prueba quitando alguno.</p>
        ) : general ? (
          <>
            {filtros.grupo.length > 0 && <p className="aviso">Para ver el detalle elige líneas de una sola clase: llantas o lubricantes.</p>}
            <PorEmpresa vg={general} onElegir={elegirEmpresa} />
            <Evolucion evo={evo} setAnt={setAnt} setAct={setAct} />
          </>
        ) : (
          <Resumen
            m={m}
            cfg={cfg}
            ir={ir}
            campo={campo}
            detalle={detalle}
            fuente={
              <>
                Fuente: {cfg.fuente_tabla} (PostgreSQL)
                <br />
                Actualizado el {fechaCorte(corte.fecha_hora)}
              </>
            }
          />
        )}
      </Estilos>
    </RaizDoc>
  );
};
