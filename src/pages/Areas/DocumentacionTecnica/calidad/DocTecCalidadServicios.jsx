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
   Calidad › Servicios: servicios y gastos leídos de SAP (con cuenta contable de clase 5), cada
   uno con un NOMBRE SUGERIDO que reúne a los del mismo tipo. No se guarda nada en SAP.
   ===================================================================================== */

const FILTROS = [
  ["empresa", "Empresa"],
  ["grupo", "Grupo SAP"],
  ["activo", "Activo"],
];
const FILTROS_NOMBRE = [
  ["nombre_sugerido", "Nombre sugerido"],
  ["cuenta_compra", "Cuenta contable"],
];
const SIN_FILTROS = { empresa: [], grupo: [], activo: [], nombre_sugerido: [], cuenta_compra: [] };
const OPCIONES_MOSTRAR = [
  { value: "", label: "Todos" },
  { value: "por_definir", label: "Por definir" },
];

const miles = (n) => Number(n).toLocaleString("de-DE");
const CeldasCuenta = ({ cuenta }) => (
  <>
    <td className="cod">{cuenta?.codigo || "—"}</td>
    <td className="srv-cuenta">{cuenta ? cuenta.nombre || "—" : "Sin cuenta"}</td>
  </>
);
/** «SERVICIO DE LLANTAS» → «Servicio de llantas» */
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

  .fg-fila.srv-segunda {
    grid-template-columns: repeat(3, minmax(0, 1fr));
    margin-top: 16px;
  }
  .tabla td.srv-grupo {
    min-width: 17rem;
    white-space: normal;
    overflow-wrap: normal;
    word-break: normal;
  }
  .tabla td.srv-cuenta {
    min-width: 13rem;
    white-space: normal;
  }
  .srv-nombres {
    margin: 18px 0 26px;
  }
  .srv-nombres h2 {
    margin: 0;
    font-size: 1.05rem;
    color: var(--titulo);
  }
  .srv-total {
    margin: 4px 0 12px;
    color: var(--suave);
  }
  .srv-revisar {
    margin-left: 12px;
    border: 0;
    border-radius: 8px;
    padding: 4px 10px;
    font: inherit;
    cursor: pointer;
    background: var(--aviso-fondo);
    color: var(--aviso);
  }
  .srv-elegido {
    margin-bottom: 12px;
    padding: 10px 14px;
    border-radius: 8px;
    background: var(--acento-fondo);
  }
  .srv-elegido p {
    margin: 2px 0 0;
    color: var(--suave);
  }
  .srv-lista {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(340px, 1fr));
    column-gap: 32px;
    border-top: 2px solid var(--marca);
  }
  .srv-fila {
    display: grid;
    grid-template-columns: minmax(0, 17rem) minmax(40px, 1fr) 3rem;
    gap: 12px;
    align-items: center;
    width: 100%;
    padding: 7px 10px;
    border: 0;
    border-bottom: 1px solid var(--borde);
    background: none;
    font: inherit;
    font-size: 0.92rem;
    text-align: left;
    color: var(--texto);
    cursor: pointer;
  }
  .srv-fila:hover,
  .srv-fila[aria-pressed="true"] {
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
    .fg-fila.srv-segunda {
      grid-template-columns: repeat(auto-fit, minmax(170px, 1fr));
    }
    .srv-lista {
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
  const [mostrar, setMostrar] = useState("");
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
    DocTec_ObtenerServiciosArticulos(aplicados, { q: qAplicado, mostrar, pagina: 1 })
      .then((d) => mia === peticion.current && setLista({ filas: d.filas, total: d.total, siguiente: d.siguiente, cargando: false }))
      .catch(() => mia === peticion.current && (setLista((p) => ({ ...p, cargando: false })), setError("No se pudieron cargar los artículos.")));
  }, [aplicados, qAplicado, mostrar, version]);

  const cargarMas = useCallback(() => {
    if (!lista.siguiente || cargandoMas.current) return;
    cargandoMas.current = true;
    const mia = peticion.current;
    DocTec_ObtenerServiciosArticulos(aplicados, { q: qAplicado, mostrar, pagina: lista.siguiente })
      .then((d) => mia === peticion.current && setLista((p) => ({ filas: [...p.filas, ...d.filas], total: d.total, siguiente: d.siguiente, cargando: false })))
      .catch(() => undefined)
      .finally(() => {
        cargandoMas.current = false;
      });
  }, [lista.siguiente, aplicados, qAplicado, mostrar]);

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
      DocTec_ObtenerServiciosArticulos(aplicados, { q: texto, mostrar, pagina: 1 })
        .then((d) => {
          if (mia !== peticionSug.current) return;
          setSugerencias(d.filas.slice(0, 8));
          setActivo(-1);
        })
        .catch(() => mia === peticionSug.current && setSugerencias([]));
    }, 250);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [q, aplicados, mostrar]);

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
  const elegirNombre = (nombre) => {
    const quitar = filtros.nombre_sugerido.length === 1 && filtros.nombre_sugerido[0] === nombre;
    setFiltros((f) => ({ ...f, nombre_sugerido: quitar ? [] : [nombre] }));
    setMostrar(""); // si venía de «por definir», el detalle del nombre saldría vacío
  };
  const quitarFiltros = () => {
    setFiltros(SIN_FILTROS);
    setMostrar("");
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
      await DocTec_DescargarServiciosCsv(aplicados, { q: qAplicado, mostrar });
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
  const nombres = resumen.lista ?? [];
  const mayor = Math.max(...nombres.map((x) => x.n), 1);
  // el detalle de arriba es el del nombre filtrado o, si no hay ninguno, el más grande
  const elegido = nombres.find((x) => filtros.nombre_sugerido.includes(x.nombre)) ?? nombres[0];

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
          <div className="fg-fila srv-segunda">
            {FILTROS_NOMBRE.map(([nombre, etiqueta]) => (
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
              {miles(resumen.total)} de {miles(resumen.corte.total_articulos)} artículos · Fuente: SAP
            </p>
            {(hayFiltros || mostrar) && <ButtonUI text="Quitar filtros" variant="outlined" onClick={quitarFiltros} />}
          </div>
        </form>

        {error && <p className="aviso">{error}</p>}

        <section className="srv-nombres" aria-labelledby="t-nombres-srv">
          <h2 id="t-nombres-srv">Nombres sugeridos de servicios y gastos</h2>
          <p className="srv-total">
            {miles(resumen.nombres)} nombres · {miles(resumen.total)} artículos · Actualizado el {fechaCorte(resumen.corte.fecha_hora)}
            {resumen.por_definir > 0 && (
              <button
                type="button"
                className="srv-revisar"
                onClick={() => {
                  setMostrar("por_definir");
                  setFiltros((f) => ({ ...f, nombre_sugerido: [] }));
                  bajarAlDetalle();
                }}
              >
                {miles(resumen.por_definir)} por definir
              </button>
            )}
          </p>
          {elegido && (
            <div className="srv-elegido" aria-live="polite">
              <strong>
                {frase(elegido.nombre)} · {miles(elegido.n)} artículo{elegido.n === 1 ? "" : "s"} · {miles(elegido.formas)} forma
                {elegido.formas === 1 ? "" : "s"} de escribirlo
              </strong>
              <p>Ejemplos: {elegido.ejemplos.join("  ·  ")}</p>
            </div>
          )}
          <div className="srv-lista">
            {nombres.map((x) => (
              <button type="button" key={x.nombre} className="srv-fila" aria-pressed={filtros.nombre_sugerido.includes(x.nombre)} onClick={() => elegirNombre(x.nombre)}>
                <span>{frase(x.nombre)}</span>
                <span className="srv-pista">
                  <i style={{ width: `${(x.n / mayor) * 100}%` }} />
                </span>
                <span className="n">{miles(x.n)}</span>
              </button>
            ))}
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
              <SelectSimple value={mostrar} onChange={setMostrar} opciones={OPCIONES_MOSTRAR} ariaLabel="Mostrar" />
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
                      <th>Nombre actual</th>
                      <th>Nombre sugerido</th>
                      <th>Código cuenta contable</th>
                      <th>Nombre cuenta contable</th>
                      <th>Grupo SAP</th>
                      <th>Activo</th>
                    </tr>
                  </thead>
                  <tbody>
                    {lista.filas.map((x) => (
                      <tr key={`${x.empresa}|${x.codigo}`}>
                        <td>{x.empresa}</td>
                        <td className="cod">{x.codigo}</td>
                        <td className="nom">{x.nombre}</td>
                        <td>{frase(x.nombre_sugerido)}</td>
                        <CeldasCuenta cuenta={x.compra} />
                        <td className="srv-grupo">{x.grupo || "—"}</td>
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
