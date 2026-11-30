import React, { useState, useEffect, useCallback } from "react";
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
import {
    getItemsLlantasTecnico,
    guardarItemsLlantasTecnico,
    enviarASiguienteFaseTecnicoLlantas,
    rechazarItemTecnicoLlantas,
    getItemsCaracteristicas,
    parseLlantas,
} from "services/mdmService";

/* ------------------------------------------------------------------ */
/* Nueva interfaz de revisión técnica de Llantas (rol Técnico/Supervisor). */
/* Fase 2 del flujo: edita Nomenclatura/Ancho/Serie/Rin/Lonas/Índice Carga/ */
/* Índice Velocidad (pre-llenados por el parser si el artículo recién     */
/* llega a esta fase) y Categoría/Segmento/Aplicación/Eje (catálogo SAP). */
/* ------------------------------------------------------------------ */

const LINEA_LLANTAS = "LLANTAS";

// Un valor "UF" del parser significa "no se pudo determinar": se trata como vacío,
// igual que en LlantasCreacionArticulos.jsx.
function valorParser(valor) {
    if (valor === undefined || valor === null) return "";
    const texto = String(valor).trim();
    return texto === "" || texto === "UF" ? "" : texto;
}

// Categoría/Segmento/Aplicación/Eje pueden venir del backend como el string crudo
// guardado en items_llantas, o ya como {value,label} una vez que el usuario los
// edita en pantalla. Esta función homogeniza ambos casos para decidir si están
// completos.
function tieneValor(campo) {
    if (campo === null || campo === undefined) return false;
    if (typeof campo === "object") return !!campo.value;
    return String(campo).trim() !== "";
}

function valorSelect(campo) {
    if (campo === null || campo === undefined) return undefined;
    if (typeof campo === "object") return campo.value;
    return campo;
}

// Campos obligatorios para guardar/avanzar en esta fase.
function obtenerCamposInvalidos(item) {
    const invalidos = new Set();
    if (!tieneValor(item.categoria)) invalidos.add("categoria");
    if (!tieneValor(item.segmento)) invalidos.add("segmento");
    if (!tieneValor(item.aplicacion)) invalidos.add("aplicacion");
    if (!tieneValor(item.eje)) invalidos.add("eje");
    return invalidos;
}

function mismosCampos(a, b) {
    if (!a || !b || a.size !== b.size) return false;
    for (const campo of a) if (!b.has(campo)) return false;
    return true;
}

function construirPayloadItemTecnico(item) {
    return {
        ID: item.id,
        NOMENCLATURA: item.nomenclatura,
        ANCHO: item.ancho,
        SERIE: item.serie,
        RIN: item.rin,
        LONAS: item.lonas,
        CARGA: item.carga,
        VELOCIDAD: item.velocidad,
        CATEGORIA: valorSelect(item.categoria),
        SEGMENTO: valorSelect(item.segmento),
        APLICACION: valorSelect(item.aplicacion),
        EJE: valorSelect(item.eje),
    };
}

const COLUMNAS = [
    { key: "seleccion", label: "", width: 44, fija: true },
    { key: "nombreSistema", label: "Nombre Del Sistema", width: 340, fija: true },
    { key: "diseño", label: "Diseño", width: 180 },
    { key: "nomenclatura", label: "Nomenclatura", width: 150 },
    { key: "ancho", label: "Ancho", width: 110 },
    { key: "serie", label: "Serie", width: 110 },
    { key: "rin", label: "Rin", width: 110 },
    { key: "lonas", label: "Lonas", width: 110 },
    { key: "carga", label: "Índice Carga", width: 130 },
    { key: "velocidad", label: "Índice Velocidad", width: 150 },
    { key: "categoria", label: "Categoría", width: 190 },
    { key: "segmento", label: "Segmento", width: 190 },
    { key: "aplicacion", label: "Aplicación", width: 190 },
    { key: "eje", label: "Eje", width: 190 },
    { key: "motivoRechazo", label: "Motivo de Rechazo", width: 190 },
];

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

// Mismo naranja pastel que en LlantasCreacionArticulos.jsx, para identificar de un
// vistazo las filas de artículos rechazados en cualquier fase.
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

// display:inline-block (en vez del block por defecto) es necesario para que el
// wrapper abrace el ancho real del select en vez de estirarse al 100% de la celda.
const CampoInvalido = styled.div`
    display: inline-block;
    vertical-align: middle;
    outline: ${({ $invalido, theme }) => ($invalido ? `1.5px solid ${theme?.colors?.error || "#dc3545"}` : "none")};
    outline-offset: 1px;
    border-radius: 6px;
`;

const CampoLabel = styled.label`
    font-size: 12px;
    font-weight: 500;
    color: ${({ theme }) => theme?.colors?.textSecondary || "#6c757d"};
`;

const TextareaField = styled.textarea`
    width: 100%;
    min-height: 72px;
    padding: 8px 10px;
    font-size: 13px;
    font-family: inherit;
    border: 1px solid ${({ theme }) => theme?.colors?.border || theme?.colors?.inputBorder || "#dee2e6"};
    border-radius: 5px;
    background: ${({ theme }) => theme?.colors?.inputBackground || theme?.colors?.backgroundCard || "#fff"};
    color: ${({ theme }) => theme?.colors?.text || "#000"};
    resize: vertical;
    box-sizing: border-box;

    &:focus {
        border-color: ${({ theme }) => theme?.colors?.inputFocus || theme?.colors?.primary || "#3c3c3b"};
        outline: none;
    }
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

const LlantasRevisionTecnica = () => {
    const { theme } = useTheme();

    const [items, setItems] = useState([]);
    const [selectedItemIds, setSelectedItemIds] = useState(new Set());
    const menuPortalTarget = typeof document !== "undefined" ? document.body : null;

    const [catalogoCategorias, setCatalogoCategorias] = useState([]);
    const [catalogoSegmentos, setCatalogoSegmentos] = useState([]);
    const [catalogoAplicaciones, setCatalogoAplicaciones] = useState([]);
    const [catalogoEjes, setCatalogoEjes] = useState([]);

    const [camposInvalidos, setCamposInvalidos] = useState({});
    const [erroresGuardado, setErroresGuardado] = useState({});
    const [guardando, setGuardando] = useState(false);
    const [enviandoSiguienteFase, setEnviandoSiguienteFase] = useState(false);
    const [modalMotivoRechazo, setModalMotivoRechazo] = useState(null);
    const [modalRechazar, setModalRechazar] = useState(null);
    const [motivoRechazoInput, setMotivoRechazoInput] = useState("");
    const [cargandoItems, setCargandoItems] = useState(true);

    useEffect(() => {
        getItemsCaracteristicas()
            .then(data => {
                setCatalogoCategorias((data?.CATEGORIAS || []).map(c => ({ value: c.code, label: c.name })));
                setCatalogoSegmentos((data?.SEGMENTOS || []).map(c => ({ value: c.code, label: c.name })));
                setCatalogoAplicaciones((data?.APLICACIONES || []).map(c => ({ value: c.code, label: c.name })));
                setCatalogoEjes((data?.EJES || []).map(c => ({ value: c.code, label: c.name })));
            })
            .catch(err => console.error("Error fetching items caracteristicas:", err));
    }, []);

    // Trae el listado y, para los artículos que todavía no se guardaron nunca en
    // Técnico (guardadoTecnico=false), llama una sola vez al parser con todas sus
    // descripciones para pre-llenar Nomenclatura/Ancho/Serie/Rin/Lonas/Índice
    // Carga/Índice Velocidad -- quedan editables, el técnico los confirma o corrige
    // antes de guardar. Los que ya se guardaron antes NO se vuelven a parsear: se
    // respeta lo que ya quedó persistido (pudo haber sido corregido a mano).
    const cargarItems = useCallback(async () => {
        setCargandoItems(true);
        try {
            const data = await getItemsLlantasTecnico();
            const porPrellenar = data.filter(it => !it.guardadoTecnico);

            const parseadosPorId = {};
            if (porPrellenar.length > 0) {
                try {
                    const resultados = await parseLlantas(porPrellenar.map(it => it.descripcion), LINEA_LLANTAS);
                    porPrellenar.forEach((it, idx) => {
                        parseadosPorId[it.id] = resultados?.[idx] || {};
                    });
                } catch (err) {
                    console.error("Error al analizar descripciones para prellenar:", err);
                }
            }

            const normalizados = data.map(it => {
                if (it.guardadoTecnico) return { ...it, modificado: false };
                const parsed = parseadosPorId[it.id] || {};
                return {
                    ...it,
                    nomenclatura: it.nomenclatura || valorParser(parsed.tipo_medida),
                    ancho: it.ancho || valorParser(parsed.ancho),
                    serie: it.serie || valorParser(parsed.serie),
                    rin: it.rin || valorParser(parsed.rin),
                    lonas: it.lonas || valorParser(parsed.lonas),
                    carga: it.carga || valorParser(parsed.carga),
                    velocidad: it.velocidad || valorParser(parsed.velocidad),
                    // Nunca guardado en Técnico: siempre necesita al menos un guardado.
                    modificado: true,
                };
            });

            setItems(prev => {
                const idsCargados = new Set(normalizados.map(it => it.id));
                const sinDuplicados = prev.filter(it => !idsCargados.has(it.id));
                return [...normalizados, ...sinDuplicados];
            });
        } catch (err) {
            console.error("Error fetching items llantas tecnico:", err);
        } finally {
            setCargandoItems(false);
        }
    }, []);

    useEffect(() => {
        cargarItems();
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    // Limpia en vivo el resaltado de una fila en cuanto deja de faltarle algo.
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

    const actualizarCampoFila = useCallback((id, campo, valor) => {
        setItems(prev => prev.map(it => (it.id === id ? { ...it, [campo]: valor, modificado: true } : it)));
    }, []);

    // Guarda SOLO las filas modificadas. Si ninguna cambió, avisa de inmediato sin
    // llamar al backend (mismo criterio que LlantasCreacionArticulos.jsx).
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
            const payload = porEnviar.map(construirPayloadItemTecnico);
            const { creados, errors } = await guardarItemsLlantasTecnico(payload);

            const nuevosErroresGuardado = {};
            errors.forEach(({ index, message }) => {
                const item = porEnviar[index];
                if (item) nuevosErroresGuardado[item.id] = message;
            });
            setErroresGuardado(prev => ({ ...prev, ...nuevosErroresGuardado }));

            if (creados.length > 0) {
                const idsGuardados = new Set(
                    creados.map(c => porEnviar[c._enviadoIndex]?.id).filter(id => id !== undefined),
                );
                setItems(prev => prev.map(it => (
                    idsGuardados.has(it.id) ? { ...it, modificado: false, guardadoTecnico: true } : it
                )));
                setErroresGuardado(prev => {
                    const siguiente = { ...prev };
                    idsGuardados.forEach(id => delete siguiente[id]);
                    return siguiente;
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
            console.error("Error al guardar items llantas tecnico:", err);
            toast.error("Error al guardar los artículos.");
        } finally {
            setGuardando(false);
        }
    };

    // Envía a la siguiente fase los artículos SELECCIONADOS: valida, guarda, y el
    // backend avanza su fase (a Marketing, o de vuelta a la fase que lo rechazó si
    // el artículo lo estaba). Los que avanzan salen de esta pantalla.
    const enviarASiguienteFase = async () => {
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

        setEnviandoSiguienteFase(true);
        try {
            const payload = porEnviar.map(construirPayloadItemTecnico);
            const { creados, errors } = await enviarASiguienteFaseTecnicoLlantas(payload);

            const nuevosErroresGuardado = {};
            errors.forEach(({ index, message }) => {
                const item = porEnviar[index];
                if (item) nuevosErroresGuardado[item.id] = message;
            });
            setErroresGuardado(prev => ({ ...prev, ...nuevosErroresGuardado }));

            if (creados.length > 0) {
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
                    ? "Artículo enviado a la siguiente fase."
                    : `${creados.length} artículos enviados a la siguiente fase.`);
            } else if (creados.length > 0 && errors.length > 0) {
                toast.warning(`${creados.length} de ${porEnviar.length} artículos enviados; revisa los demás.`);
            } else if (errors.length > 0) {
                toast.error("No se pudo enviar ningún artículo a la siguiente fase. Revisa los errores.");
            }
        } catch (err) {
            console.error("Error al enviar a la siguiente fase:", err);
            toast.error("Error al enviar a la siguiente fase.");
        } finally {
            setEnviandoSiguienteFase(false);
        }
    };

    // Rechaza el artículo del modal de rechazo: lo devuelve a Compras marcado como
    // rechazado con el motivo ingresado. Un artículo rechazado deja de pertenecer a
    // esta fase, así que se saca del listado local.
    const confirmarRechazo = async () => {
        if (!modalRechazar) return;
        const motivo = motivoRechazoInput.trim();
        if (!motivo) {
            toast.error("El motivo de rechazo es requerido.");
            return;
        }

        const id = modalRechazar.id;
        try {
            await rechazarItemTecnicoLlantas(id, motivo);
            setItems(prev => prev.filter(it => it.id !== id));
            setSelectedItemIds(prev => {
                const next = new Set(prev);
                next.delete(id);
                return next;
            });
            setErroresGuardado(prev => {
                const siguiente = { ...prev };
                delete siguiente[id];
                return siguiente;
            });
            setCamposInvalidos(prev => {
                const siguiente = { ...prev };
                delete siguiente[id];
                return siguiente;
            });
            setModalRechazar(null);
            setMotivoRechazoInput("");
            toast.success("Artículo rechazado correctamente.");
        } catch (err) {
            console.error("Error al rechazar el artículo:", err);
            toast.error(err?.message || "Error al rechazar el artículo.");
        }
    };

    const resolverValorSelect = (campo, catalogo) => {
        if (campo === null || campo === undefined || campo === "") return null;
        if (typeof campo === "object") return campo;
        const encontrado = catalogo.find(o => o.value === campo);
        return encontrado || { value: campo, label: campo };
    };

    const renderSelectCaracteristica = (item, key, catalogo, placeholder) => (
        <CampoInvalido $invalido={camposInvalidos[item.id]?.has(key)}>
            <SelectUI
                placeholder={placeholder}
                options={catalogo}
                value={resolverValorSelect(item[key], catalogo)}
                onChange={(v) => actualizarCampoFila(item.id, key, v)}
                minWidth="160px"
                menuPortalTarget={menuPortalTarget}
            />
        </CampoInvalido>
    );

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
            case "nombreSistema": {
                const mensaje = camposInvalidos[item.id]?.size > 0
                    ? "No cumple con los campos requeridos"
                    : erroresGuardado[item.id];
                return (
                    <div>
                        <TextUI size="12px">{item.nombreSistema}</TextUI>
                        {mensaje && <MensajeError>{mensaje}</MensajeError>}
                    </div>
                );
            }
            case "diseño":
                return <TextUI size="12px">{item.diseño}</TextUI>;
            case "nomenclatura":
            case "ancho":
            case "serie":
            case "rin":
            case "lonas":
            case "carga":
            case "velocidad":
                return (
                    <InputUI
                        style={{ height: "30px", fontSize: "12px", minHeight: "30px", width: "100%" }}
                        value={item[key] || ""}
                        onChange={(v) => actualizarCampoFila(item.id, key, v)}
                    />
                );
            case "categoria":
                return renderSelectCaracteristica(item, "categoria", catalogoCategorias, "Categoría");
            case "segmento":
                return renderSelectCaracteristica(item, "segmento", catalogoSegmentos, "Segmento");
            case "aplicacion":
                return renderSelectCaracteristica(item, "aplicacion", catalogoAplicaciones, "Aplicación");
            case "eje":
                return renderSelectCaracteristica(item, "eje", catalogoEjes, "Eje");
            case "motivoRechazo":
                if (item.rechazado) {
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
                }
                // Un artículo ya rechazado (desde cualquier fase posterior a Técnico) no
                // puede volver a rechazarse: ese caso se maneja reenviándolo a la
                // siguiente fase, que resuelve el rechazo existente.
                return (
                    <ButtonUI
                        text="Rechazar"
                        iconLeft="FaBan"
                        variant="outlined"
                        pcolor={theme?.colors?.error || "#dc3545"}
                        title="Rechazar artículo"
                        width="100%"
                        style={{
                            fontSize: "11px",
                            padding: "4px 6px",
                            minWidth: "auto",
                            overflow: "hidden",
                            textOverflow: "ellipsis",
                            whiteSpace: "nowrap",
                        }}
                        onClick={() => {
                            setMotivoRechazoInput("");
                            setModalRechazar(item);
                        }}
                    />
                );
            default:
                return item[key] || "";
        }
    };

    return (
        <PageWrap>
            {(guardando || enviandoSiguienteFase) && (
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
                    disabled={guardando || enviandoSiguienteFase || cargandoItems}
                    style={{ minWidth: "auto", padding: "8px 10px" }}
                    title="Recargar listado"
                />
                <ButtonUI
                    text={guardando ? "Guardando..." : "Guardar"}
                    iconLeft="FaFloppyDisk"
                    variant="outlined"
                    pcolor={theme?.colors?.primary}
                    onClick={guardarItems}
                    disabled={guardando || enviandoSiguienteFase}
                />
                <ButtonUI
                    text={enviandoSiguienteFase ? "Enviando..." : "Enviar a siguiente fase"}
                    iconLeft="FaPaperPlane"
                    variant="outlined"
                    pcolor={theme?.colors?.primary}
                    onClick={enviarASiguienteFase}
                    disabled={guardando || enviandoSiguienteFase || selectedItemIds.size === 0}
                />
            </Toolbar>

            {cargandoItems ? (
                <EstadoVacio>
                    <LoaderUI text="Procesando..." primaryColor={theme?.colors?.primary} />
                </EstadoVacio>
            ) : items.length === 0 ? (
                <EstadoVacio>
                    <TextUI size="14px" weight="600">Todavía no hay artículos en revisión técnica</TextUI>
                    <TextUI size="12px" color={theme?.colors?.textSecondary}>
                        Los artículos aparecen acá cuando Compras los envía a la siguiente fase.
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
                                            $ultimaFija={col.key === "nombreSistema"}
                                            $width={col.width}
                                            $align={col.key === "seleccion" ? "center" : undefined}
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
                                                $ultimaFija={col.key === "nombreSistema"}
                                                $width={col.width}
                                                $align={col.key === "seleccion" ? "center" : undefined}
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

            <ModalUI
                isOpen={!!modalRechazar}
                onClose={() => setModalRechazar(null)}
                title="Rechazar Artículo"
                showSaveButton={true}
                onSave={confirmarRechazo}
                saveText="Rechazar"
                saveButtonColor={theme?.colors?.error}
                cancelText="Cancelar"
                maxWidth="420px"
            >
                {modalRechazar && (
                    <div style={{ display: "flex", flexDirection: "column", gap: "14px" }}>
                        <div style={{ display: "flex", flexDirection: "column", gap: "4px" }}>
                            <CampoLabel theme={theme}>Descripción</CampoLabel>
                            <TextUI size="13px">{modalRechazar.nombreSistema}</TextUI>
                        </div>
                        <div style={{ display: "flex", flexDirection: "column", gap: "4px" }}>
                            <CampoLabel theme={theme}>Motivo de rechazo</CampoLabel>
                            <TextareaField
                                theme={theme}
                                rows={3}
                                value={motivoRechazoInput}
                                onChange={(e) => setMotivoRechazoInput(e.target.value)}
                                placeholder="Describe el motivo del rechazo"
                            />
                        </div>
                    </div>
                )}
            </ModalUI>
        </PageWrap>
    );
};

export default LlantasRevisionTecnica;
