import React, { useCallback, useEffect, useRef, useState } from "react";
import styled from "styled-components";
import { toast } from "react-toastify";
import {
  DocTec_ActualizarCompletitud,
  DocTec_DescargarCompletitudCsv,
  DocTec_ObtenerCompletitudDuplicados,
  DocTec_ObtenerCompletitudProductos,
  DocTec_ObtenerCompletitudResumen,
} from "./servicios";
import { RaizDoc } from "../estilos/RaizDoc";
import { estilosDatos } from "../comunes/estilosDatos";
import { FiltroMultiple } from "../comunes/FiltroMultiple";
import { SelectSimple } from "../comunes/SelectSimple";
import { ButtonUI } from "components/UI/Components/ButtonUI";
import { InputUI } from "components/UI/Components/InputUI";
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

  ${estilosDatos}

  /* ---------- Específico de Completitud ---------- */
  .com-n {
    display: inline-block;
    margin-left: 4px;
    padding: 0 7px;
    border-radius: 999px;
    font-size: 0.78rem;
    background: var(--borde);
    color: var(--texto);
    text-transform: none;
    letter-spacing: 0;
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

function Resumen({ m, cfg, dim, setDim, ir }) {
  return (
    <>
      <section className="com-heroes" aria-label="Indicadores principales">
        <button type="button" className="com-hero" onClick={() => ir("corregir")}>
          <span className="com-hero-q">¿Cuántos productos tienen todos sus datos?</span>
          <span className={`com-hero-cifra sf-${m.semaforo_completos}`}>{pct1(m.pct_completos)} %</span>
          <span className="com-hero-t">
            {m.completos} de {m.total} productos están listos.
          </span>
          <span className="com-tira" role="img" aria-label={`${m.completos} listos, ${m.por_corregir} por corregir`}>
            <i className="bg-verde" style={{ width: ancho(m.pct_completos) }} />
          </span>
        </button>
        <button type="button" className="com-hero" onClick={() => ir("corregir")}>
          <span className="com-hero-q">¿Cuántos hay que corregir?</span>
          <span className="com-hero-cifra">{m.por_corregir}</span>
          <span className="com-hero-t">
            {pct1(m.pct_corregir)} % de los productos tiene al menos un campo vacío. Ver la lista →
          </span>
        </button>
        <button
          type="button"
          className={`com-hero${m.peor ? "" : " sin-enlace"}`}
          onClick={() => m.peor && ir("corregir", { campo: m.peor.campo })}
        >
          <span className="com-hero-q">¿Qué dato falta más?</span>
          {m.peor ? (
            <>
              <span className="com-hero-cifra com-hero-texto">{m.peor.campo}</span>
              <span className="com-hero-t">
                Vacío en {m.peor.vacios} productos ({pct1(m.peor.pct_vacios)} %). Ver cuáles →
              </span>
            </>
          ) : (
            <>
              <span className="com-hero-cifra com-hero-texto">Ninguno</span>
              <span className="com-hero-t">Todos los campos están llenos.</span>
            </>
          )}
        </button>
      </section>

      <div className="com-fila2">
        <section className="com-tarjeta">
          <h2>¿Cuántos campos le faltan a cada producto?</h2>
          <p className="com-nota">Clic en una fila para ver esos productos.</p>
          <ul className="com-barras">
            {m.distribucion.map((d) => {
              const etiqueta = d.n === 0 ? "Ninguno (completos)" : d.n === 4 ? "4 o más" : String(d.n);
              const color = d.n === 0 ? "bg-verde" : d.n === 1 ? "bg-amarillo" : "bg-rojo";
              const contenido = (
                <>
                  <span className="com-et">{etiqueta}</span>
                  <span className="com-pista">
                    <i className={color} style={{ width: ancho(d.pct) }} />
                  </span>
                  <span className="com-val">{d.productos}</span>
                </>
              );
              return (
                <li key={d.n}>
                  {d.n ? (
                    <button type="button" onClick={() => ir("corregir", { n: String(d.n) })}>
                      {contenido}
                    </button>
                  ) : (
                    <div>{contenido}</div>
                  )}
                </li>
              );
            })}
          </ul>
        </section>

        <section className="com-tarjeta">
          <div className="com-cab">
            <h2>¿Dónde están los productos por corregir?</h2>
            <span className="com-seg">
              {["Empresa", "Fabricante"].map((d) => (
                <button key={d} type="button" className={dim === d ? "on" : ""} aria-current={dim === d} onClick={() => setDim(d)}>
                  {d}
                </button>
              ))}
            </span>
          </div>
          <p className="com-nota">Ordenado por más productos por corregir.</p>
          <div className="tabla-caja alta">
            <table className="tabla">
              <thead>
                <tr>
                  <th>{dim}</th>
                  <th className="num">Productos</th>
                  <th className="num">Listos</th>
                  <th className="num">Por corregir</th>
                  <th className="num">% listos</th>
                </tr>
              </thead>
              <tbody>
                {m.ranking[dim].map((e) => (
                  <tr key={e.nombre}>
                    <td>{e.nombre}</td>
                    <td className="num">{e.total}</td>
                    <td className="num">{e.listos}</td>
                    <td className="num">{e.corregir}</td>
                    <td className="num">
                      <span className={`sf-pill sf-${e.semaforo}`}>{pct1(e.pct)} %</span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      </div>

      <section className="com-tarjeta">
        <h2>% de completitud por campo</h2>
        <p className="com-nota">
          De peor a mejor. Clic en un campo para ver los productos que lo tienen vacío. Verde desde{" "}
          {cfg.semaforo.verde.toFixed(2).replace(".", ",")}, amarillo desde {cfg.semaforo.amarillo.toFixed(2).replace(".", ",")}.
        </p>
        {[null, ...new Set(m.campos.map((c) => c.bloque).filter(Boolean))].map((bloque) => {
          const campos = m.campos.filter((c) => (c.bloque ?? null) === bloque);
          if (!campos.length) return null;
          return (
            <React.Fragment key={bloque ?? "general"}>
              {bloque && <p className="com-bloque">{bloque}</p>}
              <ul className="com-barras com-campos">
                {campos.map((c) => (
                  <li key={c.campo}>
                    <button type="button" onClick={() => ir("corregir", { campo: c.campo })}>
                      <span className="com-et">{c.campo}</span>
                      <span className="com-pista">
                        <i className={`bg-${c.semaforo}`} style={{ width: ancho(c.pct) }} />
                      </span>
                      <span className="com-val">
                        <span className={`sf-pill sf-${c.semaforo}`}>{pct1(c.pct)} %</span> <small>{c.vacios} vacíos</small>
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            </React.Fragment>
          );
        })}
      </section>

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

      <section className="com-tarjeta">
        <h2>Línea de Negocio × campo</h2>
        <p className="com-nota">% de productos con el campo lleno. En gris: el campo no aplica a esa línea.</p>
        <div className="tabla-caja">
          <table className="tabla com-matriz">
            <thead>
              <tr>
                <th>Línea de Negocio</th>
                <th className="num">Productos</th>
                {m.orden.map((c) => (
                  <th key={c} className="num">
                    {c}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {m.matriz.map((g) => (
                <tr key={g.grupo}>
                  <td>{g.grupo}</td>
                  <td className="num">{g.total}</td>
                  {g.celdas.map((c, i) =>
                    c.pct === null ? (
                      <td key={i} className="num sin">
                        —
                      </td>
                    ) : (
                      <td key={i} className={`num sf-${c.semaforo}-celda`}>
                        {pct0(c.pct)} %
                      </td>
                    )
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </>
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
        {pct1(dato.pct)} %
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
        <i className={`bg-${x.semaforo}`} style={{ width: ancho(x.pct) }} />
      </span>
      <span role="cell">{pct1(x.pct)} %</span>
      <span role="cell">{cifra(empresa, "llantas", x.llantas)}</span>
      <span role="cell">{cifra(empresa, "lubricantes", x.lubricantes)}</span>
      <span role="cell">{miles(x.total)}</span>
    </div>
  );
  return (
    <section className="com-tarjeta com-vg" aria-labelledby="t-vg">
      <div>
        <h2 id="t-vg">Índice general</h2>
        <span className={`com-hero-cifra sf-${vg.total.semaforo}`}>{pct1(vg.total.pct)} %</span>
        <p className="com-hero-t">
          {miles(vg.total.completos)} de {miles(vg.total.total)} productos tienen todos sus datos.
        </p>
        <p className="com-nota">Clic en una cifra para ver el detalle de esa empresa y línea.</p>
      </div>
      <div className="com-vg-tabla" role="table" aria-label="Completitud por empresa, de peor a mejor">
        <div className="com-vg-fila cab" role="row">
          <span role="columnheader">Empresa</span>
          <span role="columnheader">Completos</span>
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

function TablaProductos({ vista, cfg, estado, campo, alternarCampo, cajaRef, alDesplazar }) {
  const { total, siguiente, cargando } = estado;
  const revisar = vista === "revisar";
  // Al cambiar de pestaña, por un instante quedan filas de la vista anterior (otra forma de datos): se descartan.
  const filas = estado.filas.filter((x) => (revisar ? x.campos : x.faltan));
  const nombreRevisar = capfirst(cfg.valores_a_revisar.join(" / "));
  return (
    <section className="com-tarjeta">
      <div className="tabla-barra">
        <p className="cuenta">
          {total} producto{total === 1 ? "" : "s"}
        </p>
      </div>
      {!filas.length && !cargando ? (
        <p className="aviso">No hay productos con estos filtros.</p>
      ) : (
        <>
          <div className="tabla-caja com-continua" ref={cajaRef} onScroll={alDesplazar}>
            <table className="tabla com-productos">
              <thead>
                <tr>
                  <th>Empresa</th>
                  <th>Código</th>
                  <th>Línea de Negocio</th>
                  <th>Nombre</th>
                  <th>Fabricante</th>
                  {revisar ? (
                    <th>Campos con {nombreRevisar}</th>
                  ) : (
                    <>
                      <th>
                        Campos faltantes <small className="com-ayuda">(clic en uno para filtrar)</small>
                      </th>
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
                    <td>{x.grupo}</td>
                    <td className="nom">{x.nombre}</td>
                    <td>{x.fabricante || "—"}</td>
                    <td className="com-chips">
                      {(revisar ? x.campos : x.faltan).map((c) => (
                        <button
                          type="button"
                          key={c}
                          className={`chip${revisar ? " aviso-chip" : ""}${c === campo ? " on" : ""}`}
                          title={c === campo ? "Quitar este filtro" : `Ver solo los que tienen «${c}» ${revisar ? "" : "vacío"}`}
                          onClick={() => alternarCampo(c)}
                        >
                          {c}
                        </button>
                      ))}
                    </td>
                    {!revisar && (
                      <td className="num com-pct">
                        <span className={`sf-pill sf-${x.semaforo}`}>{pct0(x.pct)} %</span>
                        <span className="com-mini">
                          <i className={`bg-${x.semaforo}`} style={{ width: `${(x.pct * 100).toFixed(1)}%` }} />
                        </span>
                      </td>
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
  const [dim, setDim] = useState("Empresa");
  const [q, setQ] = useState("");
  const [qAplicado, setQAplicado] = useState("");
  const [n, setN] = useState("");
  const [campo, setCampo] = useState("");

  const [resumen, setResumen] = useState(null);
  const [error, setError] = useState(null);
  const [productos, setProductos] = useState({ filas: [], total: 0, siguiente: null, cargando: false });
  const [duplicados, setDuplicados] = useState(null);
  const [descargando, setDescargando] = useState(false);
  const [actualizando, setActualizando] = useState(false);
  const [version, setVersion] = useState(0); // sube al pulsar «Actualizar datos» para volver a pedir todo

  const cajaRef = useRef(null);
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

  // Tabla continua: primer lote
  useEffect(() => {
    if (vista !== "corregir" && vista !== "revisar") return undefined;
    const mia = ++peticion.current;
    cargandoMas.current = false;
    setProductos({ filas: [], total: 0, siguiente: null, cargando: true });
    DocTec_ObtenerCompletitudProductos(aplicados, { vista, q: qAplicado, n: vista === "corregir" ? n : "", campo, pagina: 1 })
      .then((d) => mia === peticion.current && setProductos({ filas: d.filas, total: d.total, siguiente: d.siguiente, cargando: false }))
      .catch(() => mia === peticion.current && (setProductos((p) => ({ ...p, cargando: false })), setError("No se pudieron cargar los productos.")));
    return undefined;
  }, [vista, aplicados, qAplicado, n, campo, version]);

  // Códigos repetidos
  useEffect(() => {
    if (vista !== "duplicados") return undefined;
    let vivo = true;
    setDuplicados(null);
    DocTec_ObtenerCompletitudDuplicados(aplicados)
      .then((d) => vivo && setDuplicados(d))
      .catch(() => vivo && setError("No se pudieron cargar los códigos repetidos."));
    return () => {
      vivo = false;
    };
  }, [vista, aplicados, version]);

  // Siguiente lote cuando se llega al final de la tabla
  const cargarMas = useCallback(() => {
    if (!productos.siguiente || cargandoMas.current) return;
    cargandoMas.current = true;
    const mia = peticion.current;
    DocTec_ObtenerCompletitudProductos(aplicados, { vista, q: qAplicado, n: vista === "corregir" ? n : "", campo, pagina: productos.siguiente })
      .then((d) => {
        if (mia !== peticion.current) return;
        setProductos((p) => ({ filas: [...p.filas, ...d.filas], total: d.total, siguiente: d.siguiente, cargando: false }));
      })
      .catch(() => undefined)
      .finally(() => {
        cargandoMas.current = false;
      });
  }, [productos.siguiente, aplicados, vista, qAplicado, n, campo]);

  const alDesplazar = useCallback(() => {
    const c = cajaRef.current;
    if (c && c.scrollTop + c.clientHeight >= c.scrollHeight - 500) cargarMas();
  }, [cargarMas]);

  // Si el primer lote no llena la caja, se pide el siguiente
  useEffect(() => {
    alDesplazar();
  }, [productos.filas.length, alDesplazar]);

  const ir = (nuevaVista, extra = {}) => {
    setVista(nuevaVista);
    setQ("");
    setQAplicado("");
    setN(extra.n || "");
    setCampo(extra.campo || "");
  };

  const hayFiltros = Object.values(filtros).some((v) => v.length);

  // Al cambiar de línea de negocio los campos son otros: se vuelve al resumen de esa línea
  const linea = resumen?.linea ?? null;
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
      await DocTec_DescargarCompletitudCsv(aplicados);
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
  const lista = m.orden;
  const nombreRevisar = capitalize(cfg.valores_a_revisar.join(" / ") || "—");
  const tabs = [
    { clave: "resumen", nombre: "Resumen", n: null },
    { clave: "corregir", nombre: "Productos a corregir", n: m.por_corregir },
    { clave: "revisar", nombre: `Clasificados como ${nombreRevisar}`, n: m.n_revisar },
    { clave: "duplicados", nombre: "Códigos repetidos", n: resumen.n_duplicados },
  ];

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
              {miles(m.total)} de {miles(corte.total)} productos · {cfg.titulo} · Fuente: {cfg.fuente_tabla} (PostgreSQL) · Corte del{" "}
              {fechaCorte(corte.fecha_hora)}
            </p>
            {hayFiltros && (
              <ButtonUI text="Quitar filtros" variant="outlined" onClick={() => setFiltros(SIN_FILTROS)} />
            )}
            <ButtonUI text={descargando ? "Descargando…" : "Descargar CSV"} variant="outlined" onClick={descargar} disabled={descargando} />
          </div>

          {!general && (vista === "corregir" || vista === "revisar") && (
            <div className="com-barra">
              <label className="campo-etq com-busca">
                Buscar por código, nombre o fabricante
                <InputUI type="search" value={q} onChange={setQ} placeholder="Escribe y pulsa Enter" />
              </label>
              {vista === "corregir" && (
                <label className="campo-etq">
                  Cantidad de campos vacíos
                  <SelectSimple value={n} onChange={setN} opciones={OPCIONES_FALTANTES} ariaLabel="Cantidad de campos vacíos" />
                </label>
              )}
              <label className="campo-etq">
                {vista === "corregir" ? "Campo vacío" : "Campo"}
                <SelectSimple value={campo} onChange={setCampo} opciones={[{ value: "", label: "Cualquiera" }, ...lista.map((c) => ({ value: c, label: c }))]} ariaLabel="Campo" />
              </label>
            </div>
          )}
        </form>

        {!general && (
        <nav className="tabs-atributos" aria-label="Vistas de completitud">
          {tabs.map((t) => (
            <button
              type="button"
              key={t.clave}
              className={`tab${t.clave === vista ? " activa" : ""}`}
              aria-current={t.clave === vista ? "page" : undefined}
              onClick={() => ir(t.clave)}
            >
              {t.nombre}
              {t.n !== null && <span className="com-n">{t.n}</span>}
            </button>
          ))}
        </nav>
        )}

        {error && <p className="aviso">{error}</p>}

        {m.total === 0 ? (
          <p className="aviso">Ningún producto cumple los filtros. Prueba quitando alguno.</p>
        ) : general ? (
          <>
            {filtros.grupo.length > 0 && <p className="aviso">Para ver el detalle elige líneas de una sola clase: llantas o lubricantes.</p>}
            <PorEmpresa vg={general} onElegir={elegirEmpresa} />
          </>
        ) : vista === "resumen" ? (
          <Resumen m={m} cfg={cfg} dim={dim} setDim={setDim} ir={ir} />
        ) : vista === "corregir" || vista === "revisar" ? (
          <TablaProductos
            vista={vista}
            cfg={cfg}
            estado={productos}
            campo={campo}
            alternarCampo={(c) => setCampo((actual) => (actual === c ? "" : c))}
            cajaRef={cajaRef}
            alDesplazar={alDesplazar}
          />
        ) : (
          <section className="com-tarjeta">
            <h2>Códigos llenos pero repetidos</h2>
            <p className="com-nota">Mismo valor en más de un producto de la misma empresa.</p>
            {duplicados === null ? (
              <LoaderUI text="Cargando…" height="80px" />
            ) : !duplicados.length ? (
              <p className="cuenta">No hay códigos repetidos con los filtros actuales.</p>
            ) : (
              <div className="tabla-caja">
                <table className="tabla">
                  <thead>
                    <tr>
                      <th>Campo</th>
                      <th>Valor</th>
                      <th className="num">Repeticiones</th>
                      <th>Empresa</th>
                      <th>Código</th>
                      <th>Línea de Negocio</th>
                      <th>Nombre</th>
                    </tr>
                  </thead>
                  <tbody>
                    {duplicados.map((d, i) => (
                      <tr key={i}>
                        <td>{d.campo}</td>
                        <td className="cod">{d.valor}</td>
                        <td className="num">{d.repeticiones}</td>
                        <td>{d.empresa}</td>
                        <td className="cod">{d.codigo}</td>
                        <td>{d.grupo}</td>
                        <td className="nom">{d.nombre}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        )}
      </Estilos>
    </RaizDoc>
  );
};
