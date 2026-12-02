import React, { useCallback, useEffect, useRef, useState } from "react";
import styled from "styled-components";
import { toast } from "react-toastify";
import {
  DocTec_ActualizarServicios,
  DocTec_DescargarServiciosCsv,
  DocTec_ObtenerServiciosArticulos,
  DocTec_ObtenerServiciosResumen,
} from "./serviciosCatalogo";
import { RaizDoc } from "../estilos/RaizDoc";
import { estilosDatos } from "../comunes/estilosDatos";
import { FiltroMultiple } from "../comunes/FiltroMultiple";
import { SelectSimple } from "../comunes/SelectSimple";
import { ButtonUI } from "components/UI/Components/ButtonUI";
import { InputUI } from "components/UI/Components/InputUI";
import { LoaderUI } from "components/UI/Components/LoaderUI";

/* =====================================================================================
   Calidad › Servicios: maestro de servicios y gastos leído de SAP, con un Tipo y
   una Categoría SUGERIDOS. No es un porcentaje de calidad: en SAP no hay una categoría contra
   la cual comparar. Lo que ninguna regla reconoce queda «Por revisar».
   ===================================================================================== */

const FILTROS = [
  ["empresa", "Empresa"],
  ["grupo", "Grupo SAP"],
  ["activo", "Activo"],
];
// Segunda fila: lo sugerido por el portal (la categoría también se elige al pulsar una fila del resumen)
const FILTROS_SUGERIDOS = [
  ["categoria", "Categoría sugerida"],
  ["tipo", "Tipo sugerido"],
];
// Tercera fila: cuentas asignadas al grupo del artículo (SAP, OGAR, año en curso)
const FILTROS_CUENTAS = [
  ["cuenta_compra", "Cuenta de gasto"],
  ["cuenta_venta", "Cuenta de ingreso"],
];
const SIN_FILTROS = { empresa: [], grupo: [], categoria: [], tipo: [], activo: [], cuenta_compra: [], cuenta_venta: [] };
const OPCIONES_ORIGEN = [
  { value: "", label: "Todos" },
  { value: "Por revisar", label: "Solo por revisar" },
];

const OPCIONES_CUENTAS = [
  { value: "", label: "Todos" },
  { value: "ambas", label: "Gasto e ingreso" },
  { value: "compra", label: "Solo gasto" },
  { value: "venta", label: "Solo ingreso" },
];

const miles = (n) => Number(n).toLocaleString("de-DE");
const CeldasCuenta = ({ cuenta }) => (
  <>
    <td className="cod">{cuenta?.codigo || "—"}</td>
    <td className="srv-cuenta">{cuenta ? cuenta.nombre || "—" : "Sin cuenta"}</td>
  </>
);
/** «SERVICIOS DE TALLER» → «Servicios de taller» */
const frase = (t) => (t ? t.charAt(0) + t.slice(1).toLowerCase() : "—");
const fechaCorte = (iso) =>
  new Date(iso)
    .toLocaleString("es-EC", { timeZone: "America/Guayaquil", day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit", hour12: false })
    .replace(",", "");

const Estilos = styled.div`
  flex: 1;
  min-height: 0;
  overflow-y: auto;
  padding: 24px 28px 48px;

  ${estilosDatos}

  .fg-fila.srv-sugeridos {
    grid-template-columns: repeat(3, minmax(0, 1fr));
    margin-top: 16px;
  }
  .tabla td.srv-grupo {
    min-width: 17rem;
    white-space: normal;
    overflow-wrap: normal;
    word-break: normal;
  }
  .fg-fila.srv-cuentas {
    grid-template-columns: repeat(2, minmax(0, 1fr));
    margin-top: 16px;
  }
  .tabla td.srv-cuenta {
    min-width: 13rem;
    white-space: normal;
  }
  .srv-resumen {
    display: grid;
    grid-template-columns: minmax(220px, 300px) minmax(0, 1fr);
    gap: 28px clamp(20px, 4vw, 56px);
    margin: 18px 0 26px;
  }
  .srv-resumen h2 {
    margin: 0;
    font-size: 1.05rem;
  }
  .srv-cifra {
    color: var(--titulo);
    margin: 0.1em 0 0.25em;
    font: 700 clamp(2.8rem, 6vw, 3.6rem) / 1 var(--fuente-titulo);
  }
  .srv-cifra span {
    font-size: 1.2rem;
    font-weight: 600;
    color: var(--suave);
  }
  .srv-fuente {
    color: var(--suave);
    font-size: 0.88rem;
  }
  .srv-revisar {
    border: 0;
    border-radius: 8px;
    padding: 7px 12px;
    font: inherit;
    cursor: pointer;
    background: var(--aviso-fondo);
    color: var(--aviso);
  }
  .srv-cab {
    display: flex;
    justify-content: space-between;
    padding: 0 10px 8px;
    border-bottom: 2px solid var(--marca);
    font-size: 0.8rem;
    color: var(--suave);
  }
  .srv-categorias {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(340px, 1fr));
    column-gap: 32px;
  }
  .srv-fila {
    display: grid;
    grid-template-columns: minmax(0, 15rem) minmax(40px, 1fr) 3.5rem;
    gap: 12px;
    align-items: center;
    width: 100%;
    padding: 8px 10px;
    border: 0;
    border-bottom: 1px solid var(--borde);
    background: none;
    font: inherit;
    font-size: 0.92rem;
    text-align: left;
    color: var(--texto);
    cursor: pointer;
  }
  .srv-fila[aria-pressed="true"] {
    background: var(--acento-fondo);
  }
  .srv-fila:hover {
    background: var(--acento-fondo);
  }
  .srv-fila .n {
    text-align: right;
    font-variant-numeric: tabular-nums;
  }
  .srv-pista {
    display: block;
    height: 8px;
    border-radius: 4px;
    background: var(--borde);
    overflow: hidden;
  }
  .srv-pista i {
    display: block;
    height: 100%;
    border-radius: 4px;
    background: var(--marca);
  }
  .srv-detalle {
    border-top: 2px solid var(--marca);
    padding-top: 14px;
  }
  .srv-detalle h2 {
    margin: 0 0 10px;
    color: var(--titulo);
  }
  .srv-barra {
    display: flex;
    flex-wrap: wrap;
    gap: 12px 18px;
    align-items: flex-end;
    justify-content: space-between;
    margin-bottom: 12px;
  }
  .srv-barra label {
    display: flex;
    flex-direction: column;
    gap: 5px;
  }
  .srv-sug-caja {
    position: relative;
    flex: 1 1 18rem;
  }
  .srv-sug-caja > label {
    width: 100%;
  }
  .srv-sug {
    position: absolute;
    z-index: 20;
    top: 100%;
    left: 0;
    right: 0;
    margin: 4px 0 0;
    padding: 4px;
    list-style: none;
    background: var(--panel);
    border: 1px solid var(--borde);
    border-radius: 10px;
    box-shadow: 0 8px 24px rgba(0, 0, 0, 0.14);
    max-height: 320px;
    overflow-y: auto;
  }
  .srv-sug li {
    display: grid;
    grid-template-columns: 8.5rem minmax(0, 1fr) auto;
    gap: 10px;
    padding: 7px 10px;
    border-radius: 7px;
    cursor: pointer;
    font-size: 0.9rem;
  }
  .srv-sug li.activo,
  .srv-sug li:hover {
    background: var(--acento-fondo);
  }
  .srv-sug small {
    color: var(--suave);
  }
  .tabla-caja.srv-continua {
    max-height: min(70vh, 900px);
  }
  @media (max-width: 1000px) {
    .fg-fila.srv-sugeridos,
    .fg-fila.srv-cuentas {
      grid-template-columns: repeat(auto-fit, minmax(170px, 1fr));
    }
    .srv-resumen {
      grid-template-columns: 1fr;
    }
  }
`;

const Mensaje = ({ children }) => (
  <RaizDoc>
    <div style={{ padding: 28, color: "var(--suave)" }}>{children}</div>
  </RaizDoc>
);

export const DocTecCalidadServicios = () => {
  const [filtros, setFiltros] = useState(SIN_FILTROS);
  const [aplicados, setAplicados] = useState(SIN_FILTROS); // con un pequeño retraso, para no pedir en cada clic
  const [q, setQ] = useState("");
  const [qAplicado, setQAplicado] = useState("");
  const [origen, setOrigen] = useState("");
  const [cuentas, setCuentas] = useState("");
  const [abierto, setAbierto] = useState(false);
  const [sugerencias, setSugerencias] = useState(null);
  const [activo, setActivo] = useState(-1);

  const [resumen, setResumen] = useState(null);
  const [error, setError] = useState(null);
  const [lista, setLista] = useState({ filas: [], total: 0, siguiente: null, cargando: false });
  const [ocupado, setOcupado] = useState("");
  const [version, setVersion] = useState(0); // sube al pulsar «Actualizar datos»

  const cajaRef = useRef(null);
  const detalleRef = useRef(null);
  const peticion = useRef(0);
  const peticionSug = useRef(0);
  const cargandoMas = useRef(false);

  useEffect(() => {
    const t = setTimeout(() => setAplicados(filtros), 300);
    return () => clearTimeout(t);
  }, [filtros]);

  useEffect(() => {
    let vivo = true;
    DocTec_ObtenerServiciosResumen(aplicados)
      .then((d) => vivo && (setResumen(d), setError(null)))
      .catch((e) => vivo && setError(e.response?.data?.message ?? "No se pudo cargar los servicios. Revisa que la API esté disponible."));
    return () => {
      vivo = false;
    };
  }, [aplicados, version]);

  // Tabla continua: primer lote
  useEffect(() => {
    const mia = ++peticion.current;
    cargandoMas.current = false;
    setLista({ filas: [], total: 0, siguiente: null, cargando: true });
    DocTec_ObtenerServiciosArticulos(aplicados, { q: qAplicado, origen, cuentas, pagina: 1 })
      .then((d) => mia === peticion.current && setLista({ filas: d.filas, total: d.total, siguiente: d.siguiente, cargando: false }))
      .catch(() => mia === peticion.current && (setLista((p) => ({ ...p, cargando: false })), setError("No se pudieron cargar los artículos.")));
  }, [aplicados, qAplicado, origen, cuentas, version]);

  const cargarMas = useCallback(() => {
    if (!lista.siguiente || cargandoMas.current) return;
    cargandoMas.current = true;
    const mia = peticion.current;
    DocTec_ObtenerServiciosArticulos(aplicados, { q: qAplicado, origen, cuentas, pagina: lista.siguiente })
      .then((d) => mia === peticion.current && setLista((p) => ({ filas: [...p.filas, ...d.filas], total: d.total, siguiente: d.siguiente, cargando: false })))
      .catch(() => undefined)
      .finally(() => {
        cargandoMas.current = false;
      });
  }, [lista.siguiente, aplicados, qAplicado, origen, cuentas]);

  const alDesplazar = useCallback(() => {
    const c = cajaRef.current;
    if (c && c.scrollTop + c.clientHeight >= c.scrollHeight - 500) cargarMas();
  }, [cargarMas]);
  useEffect(() => {
    alDesplazar();
  }, [lista.filas.length, alDesplazar]);

  // Sugerencias al escribir: no tocan la tabla hasta que se elige una o se pulsa Enter
  useEffect(() => {
    const texto = q.trim();
    if (!texto) {
      setQAplicado("");
      setSugerencias(null);
      return undefined;
    }
    if (texto === qAplicado || texto.length < 2) return undefined;
    const mia = ++peticionSug.current;
    const t = setTimeout(() => {
      DocTec_ObtenerServiciosArticulos(aplicados, { q: texto, origen, cuentas, pagina: 1 })
        .then((d) => {
          if (mia !== peticionSug.current) return;
          setSugerencias(d.filas.slice(0, 8));
          setActivo(-1);
        })
        .catch(() => mia === peticionSug.current && setSugerencias([]));
    }, 250);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [q, aplicados, origen, cuentas]);

  const aplicarBusqueda = (texto) => {
    setQ(texto);
    setQAplicado(texto);
    setAbierto(false);
  };
  const alTeclear = (e) => {
    if (e.key === "ArrowDown" && sugerencias?.length) {
      e.preventDefault();
      setAbierto(true);
      setActivo((a) => (a + 1) % sugerencias.length);
    } else if (e.key === "ArrowUp" && sugerencias?.length) {
      e.preventDefault();
      setActivo((a) => (a <= 0 ? sugerencias.length - 1 : a - 1));
    } else if (e.key === "Enter") {
      e.preventDefault();
      aplicarBusqueda(abierto && sugerencias?.[activo] ? sugerencias[activo].codigo : q.trim());
    } else if (e.key === "Escape") {
      setAbierto(false);
    }
  };

  const bajarAlDetalle = () => setTimeout(() => detalleRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }), 50);
  const elegirCategoria = (categoria) => {
    setFiltros((f) => ({ ...f, categoria: f.categoria.length === 1 && f.categoria[0] === categoria ? [] : [categoria] }));
    setOrigen(""); // si venía de «por revisar», el detalle de la categoría saldría vacío
    bajarAlDetalle();
  };
  const quitarFiltros = () => {
    setFiltros(SIN_FILTROS);
    setOrigen("");
    setCuentas("");
  };

  const actualizar = async () => {
    setOcupado("actualizar");
    try {
      const r = await DocTec_ActualizarServicios();
      toast.success(`Listado actualizado: ${miles(r.articulos)} artículos leídos de SAP.`);
      setVersion((v) => v + 1);
    } catch (e) {
      toast.error(e.response?.data?.message ?? "No se pudo actualizar. Revisa que la API y SAP estén disponibles.");
    } finally {
      setOcupado("");
    }
  };
  const descargar = async () => {
    setOcupado("csv");
    try {
      await DocTec_DescargarServiciosCsv(aplicados, { q: qAplicado, origen, cuentas });
    } catch {
      setError("No se pudo descargar el CSV.");
    } finally {
      setOcupado("");
    }
  };

  if (error && !resumen) return <Mensaje>{error}</Mensaje>;
  if (!resumen)
    return (
      <RaizDoc>
        <LoaderUI text="Cargando servicios…" height="100%" />
      </RaizDoc>
    );

  const hayFiltros = Object.values(filtros).some((v) => v.length);
  // Una fila por categoría: si la misma existe en varios tipos, se suman
  const porCategoria = {};
  resumen.tipos.forEach((t) => t.categorias.forEach((c) => (porCategoria[c.categoria] = (porCategoria[c.categoria] ?? 0) + c.n)));
  const categorias = Object.entries(porCategoria)
    .map(([categoria, n]) => ({ categoria, n }))
    .sort((a, b) => b.n - a.n);
  const mayor = Math.max(...categorias.map((c) => c.n), 1);

  return (
    <RaizDoc>
      <Estilos>
        <div className="titulo-fila">
          <h1>Calidad de Servicios</h1>
          <ButtonUI text={ocupado === "actualizar" ? "Actualizando…" : "Actualizar datos"} variant="outlined" onClick={actualizar} disabled={!!ocupado} />
        </div>

        <form className="filtros-generales" onSubmit={(e) => e.preventDefault()} aria-labelledby="t-filtros-srv">
          <h2 id="t-filtros-srv">Filtros generales</h2>
          <div className="fg-fila">
            {FILTROS.map(([nombre, etiqueta]) => (
              <FiltroMultiple
                key={nombre}
                etiqueta={etiqueta}
                opciones={resumen.opciones[nombre]}
                seleccion={filtros[nombre]}
                onChange={(sel) => setFiltros((f) => ({ ...f, [nombre]: sel }))}
              />
            ))}
          </div>
          <div className="fg-fila srv-sugeridos">
            {FILTROS_SUGERIDOS.map(([nombre, etiqueta]) => (
              <FiltroMultiple
                key={nombre}
                etiqueta={etiqueta}
                opciones={resumen.opciones[nombre]}
                seleccion={filtros[nombre]}
                onChange={(sel) => setFiltros((f) => ({ ...f, [nombre]: sel }))}
              />
            ))}
          </div>
          <div className="fg-fila srv-cuentas">
            {FILTROS_CUENTAS.map(([nombre, etiqueta]) => (
              <FiltroMultiple
                key={nombre}
                etiqueta={etiqueta}
                opciones={resumen.opciones[nombre] ?? []}
                seleccion={filtros[nombre]}
                onChange={(sel) => setFiltros((f) => ({ ...f, [nombre]: sel }))}
              />
            ))}
          </div>
          <div className="fg-pie">
            <p className="fg-cuenta">
              {miles(resumen.total)} de {miles(resumen.corte.total_articulos)} artículos · Fuente: SAP (maestro de artículos y cuentas del grupo según OGAR, año en curso)
            </p>
            {(hayFiltros || origen || cuentas) && <ButtonUI text="Quitar filtros" variant="outlined" onClick={quitarFiltros} />}
          </div>
        </form>

        {error && <p className="aviso">{error}</p>}

        <section className="srv-resumen" aria-labelledby="t-resumen-srv">
          <div>
            <h2 id="t-resumen-srv">Artículos clasificados</h2>
            <p className="srv-cifra">
              {miles(resumen.clasificados)}
              <span> de {miles(resumen.total)}</span>
            </p>
            <p>Tipo y categoría sugeridos en base al nombre y al grupo SAP; no se guardan en SAP.</p>
            {resumen.por_revisar > 0 && (
              <button
                type="button"
                className="srv-revisar"
                onClick={() => {
                  setOrigen("Por revisar");
                  bajarAlDetalle();
                }}
              >
                {miles(resumen.por_revisar)} por revisar
              </button>
            )}
            <p className="srv-fuente">Actualizado el {fechaCorte(resumen.corte.fecha_hora)}</p>
          </div>
          <div>
            <div className="srv-cab" aria-hidden="true">
              <span>Categoría sugerida</span>
              <span>Artículos</span>
            </div>
            <div className="srv-categorias">
              {categorias.map((c) => (
                <button type="button" key={c.categoria} className="srv-fila" aria-pressed={filtros.categoria.includes(c.categoria)} onClick={() => elegirCategoria(c.categoria)} title="Ver sus artículos">
                  <span>{frase(c.categoria)}</span>
                  <span className="srv-pista">
                    <i style={{ width: `${(c.n / mayor) * 100}%` }} />
                  </span>
                  <span className="n">{miles(c.n)}</span>
                </button>
              ))}
            </div>
          </div>
        </section>

        <section className="srv-detalle" ref={detalleRef} aria-labelledby="t-lista-srv">
          <h2 id="t-lista-srv">Detalle</h2>
          <div className="srv-barra">
            <div className="srv-sug-caja" onKeyDown={alTeclear} onBlur={(e) => !e.currentTarget.contains(e.relatedTarget) && setAbierto(false)}>
              <label className="campo-etq">
                Buscar por código o nombre
                <InputUI
                  type="search"
                  value={q}
                  onChange={(v) => {
                    setQ(v);
                    setAbierto(true);
                  }}
                  placeholder="Escribe un código o un nombre"
                />
              </label>
              {abierto && sugerencias && q.trim().length >= 2 && q.trim() !== qAplicado && (
                <ul className="srv-sug" role="listbox" aria-label="Sugerencias">
                  {sugerencias.length === 0 ? (
                    <li style={{ display: "block", cursor: "default" }}>
                      <small>Sin coincidencias</small>
                    </li>
                  ) : (
                    sugerencias.map((f, i) => (
                      <li
                        key={`${f.empresa}|${f.codigo}`}
                        role="option"
                        aria-selected={i === activo}
                        className={i === activo ? "activo" : ""}
                        onMouseDown={(e) => e.preventDefault()}
                        onClick={() => aplicarBusqueda(f.codigo)}
                      >
                        <span>{f.codigo}</span>
                        <span>{f.nombre}</span>
                        <small>{f.empresa}</small>
                      </li>
                    ))
                  )}
                </ul>
              )}
            </div>
            <label className="campo-etq">
              Mostrar
              <SelectSimple value={origen} onChange={setOrigen} opciones={OPCIONES_ORIGEN} ariaLabel="Mostrar" />
            </label>
            <label className="campo-etq">
              Cuentas
              <SelectSimple value={cuentas} onChange={setCuentas} opciones={OPCIONES_CUENTAS} ariaLabel="Cuentas" />
            </label>
            <ButtonUI text={ocupado === "csv" ? "Descargando…" : "Descargar esta vista (CSV)"} variant="outlined" onClick={descargar} disabled={!!ocupado} />
          </div>

          <p className="cuenta">
            {miles(lista.total)} artículo{lista.total === 1 ? "" : "s"}
          </p>
          {!lista.filas.length && !lista.cargando ? (
            <p className="aviso">Ningún artículo cumple los filtros. Prueba quitando alguno.</p>
          ) : (
            <>
              <div className="tabla-caja srv-continua" ref={cajaRef} onScroll={alDesplazar}>
                <table className="tabla">
                  <thead>
                    <tr>
                      <th>Empresa</th>
                      <th>Código</th>
                      <th>Nombre</th>
                      <th>Grupo SAP</th>
                      {cuentas !== "venta" && (
                        <>
                          <th>Cód. cuenta de gasto</th>
                          <th>Cuenta de gasto</th>
                        </>
                      )}
                      {cuentas !== "compra" && (
                        <>
                          <th>Cód. cuenta de ingreso</th>
                          <th>Cuenta de ingreso</th>
                        </>
                      )}
                      <th>Categoría sugerida</th>
                      <th>Tipo sugerido</th>
                      <th>Activo</th>
                    </tr>
                  </thead>
                  <tbody>
                    {lista.filas.map((x) => (
                      <tr key={`${x.empresa}|${x.codigo}`}>
                        <td>{x.empresa}</td>
                        <td className="cod">{x.codigo}</td>
                        <td className="nom">{x.nombre}</td>
                        <td className="srv-grupo">{x.grupo || "—"}</td>
                        {cuentas !== "venta" && <CeldasCuenta cuenta={x.compra} />}
                        {cuentas !== "compra" && <CeldasCuenta cuenta={x.venta} />}
                        <td>{frase(x.categoria)}</td>
                        <td>{frase(x.tipo)}</td>
                        <td>{x.activo || "—"}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <p className="tabla-pie" aria-live="polite">
                {lista.cargando
                  ? "Cargando artículos…"
                  : lista.siguiente
                  ? `Mostrando ${miles(lista.filas.length)} de ${miles(lista.total)}. Sigue bajando para ver más.`
                  : ""}
              </p>
            </>
          )}
        </section>
      </Estilos>
    </RaizDoc>
  );
};
