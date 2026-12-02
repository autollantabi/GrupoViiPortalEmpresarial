import React, { useState } from "react";
import { useNavigate } from "react-router-dom";
import { toast } from "react-toastify";
import { ButtonUI } from "components/UI/Components/ButtonUI";
import IconUI from "components/UI/Components/IconsUI";
import { LoaderUI } from "components/UI/Components/LoaderUI";
import { ModalConfirmacionUI } from "components/UI/Components/ModalConfirmacionUI";
import { useTheme } from "context/ThemeContext";
import {
  CambiarEstadoFormulario,
  DuplicarFormulario,
  EliminarFormulario,
  ListarFormularios,
} from "services/formulariosService";
import {
  Acciones,
  Badge,
  CirculoIcono,
  Contenedor,
  Encabezado,
  Subtitulo,
  Tabla,
  TablaScroll,
  Tarjeta,
  Td,
  TextoTenue,
  Th,
  Titulo,
  Vacio,
} from "pages/Areas/RRHH/Colaboradores/componentes/piezas";
import { useConsulta } from "pages/Areas/RRHH/Colaboradores/hooks/useConsulta";
import { usePermisosFormularios } from "../hooks/usePermisosFormularios";
import { BotonIcono, FilaEditor } from "../componentes/piezasFormularios";
import { enlacePublico, ESTADOS, RUTA_BASE } from "../utils/constantes";
import { formatoFechaHora } from "../utils/fechas";

/** ¿Está recibiendo respuestas en este momento? */
const abiertoAhora = (f) => {
  const ahora = Date.now();
  return f.estado === "publicado" && ahora >= new Date(f.fechaInicio) && ahora <= new Date(f.fechaFin);
};

const copiar = async (texto) => {
  try {
    await navigator.clipboard.writeText(texto);
    toast.success("Enlace copiado.");
  } catch {
    // Sin permiso de portapapeles (http, navegador viejo): se muestra para copiar a mano.
    window.prompt("Copie el enlace:", texto);
  }
};

/**
 * /rrhh/formularios — listado de formularios. Las acciones dependen del
 * permiso: "crear" edita/publica/cierra/duplica/elimina, "resultados" ve las
 * respuestas (ver hooks/usePermisosFormularios.js).
 */
export const FormListado = () => {
  const { theme } = useTheme();
  const navegar = useNavigate();
  const { puedeCrear, puedeVerResultados } = usePermisosFormularios();
  const { datos, cargando, error, recargar } = useConsulta(({ signal }) => ListarFormularios({ signal }), []);
  const [confirmacion, setConfirmacion] = useState(null);

  const ejecutar = async (accion, exito) => {
    try {
      await accion();
      toast.success(exito);
      recargar();
    } catch (e) {
      toast.error(e.message);
    }
  };

  const pedirConfirmacion = (f, tipo) => {
    const textos = {
      publicar: {
        title: "Publicar formulario",
        message: `«${f.titulo}» recibirá respuestas entre el ${formatoFechaHora(f.fechaInicio)} y el ${formatoFechaHora(
          f.fechaFin
        )}.`,
        confirmText: "Publicar",
        confirmColor: theme?.colors?.success,
        iconName: "FaPaperPlane",
        accion: () => CambiarEstadoFormulario(f.id, "publicado"),
        exito: "Formulario publicado.",
      },
      cerrar: {
        title: "Cerrar formulario",
        message: `«${f.titulo}» dejará de recibir respuestas. Puede volver a publicarlo después.`,
        confirmText: "Cerrar",
        iconName: "FaLock",
        accion: () => CambiarEstadoFormulario(f.id, "cerrado"),
        exito: "Formulario cerrado.",
      },
      eliminar: {
        title: "Eliminar formulario",
        message: `¿Eliminar «${f.titulo}»? No tiene respuestas.`,
        confirmText: "Eliminar",
        iconName: "FaTriangleExclamation",
        accion: () => EliminarFormulario(f.id),
        exito: "Formulario eliminado.",
      },
    };
    setConfirmacion(textos[tipo]);
  };

  const duplicar = async (f) => {
    try {
      const copia = await DuplicarFormulario(f.id);
      toast.success("Copia creada en borrador.");
      navegar(`${RUTA_BASE}/${copia.id}/editar`);
    } catch (e) {
      toast.error(e.message);
    }
  };

  return (
    <Contenedor>
      <Encabezado>
        <div>
          <Titulo>Formularios</Titulo>
          <Subtitulo>Cuestionarios con preguntas condicionales y ventana de respuesta.</Subtitulo>
        </div>
        {puedeCrear && (
          <Acciones>
            <ButtonUI text="Nuevo formulario" iconLeft="FaPlus" onClick={() => navegar(`${RUTA_BASE}/nuevo`)} />
          </Acciones>
        )}
      </Encabezado>

      <Tarjeta $sinRelleno>
        {cargando ? (
          <LoaderUI text="Cargando…" height="240px" />
        ) : error ? (
          <Vacio>
            <CirculoIcono $tono="peligro">
              <IconUI name="FaTriangleExclamation" size={26} color={theme?.colors?.error} />
            </CirculoIcono>
            <span>{error}</span>
            <ButtonUI text="Reintentar" iconLeft="FaArrowsRotate" onClick={recargar} />
          </Vacio>
        ) : datos.length === 0 ? (
          <Vacio>
            <CirculoIcono $tono="info">
              <IconUI name="FaClipboardList" size={26} color={theme?.colors?.info} />
            </CirculoIcono>
            <span>Todavía no hay formularios.</span>
          </Vacio>
        ) : (
          <TablaScroll>
            <Tabla>
              <thead>
                <tr>
                  <Th>Formulario</Th>
                  <Th>Estado</Th>
                  <Th>Quién responde</Th>
                  <Th>Ventana</Th>
                  <Th style={{ textAlign: "right" }}>Respuestas</Th>
                  <Th style={{ textAlign: "right" }}>Acciones</Th>
                </tr>
              </thead>
              <tbody>
                {datos.map((f) => {
                  const estado = ESTADOS[f.estado];
                  const abierto = abiertoAhora(f);
                  return (
                    <tr key={f.id}>
                      <Td style={{ maxWidth: 380 }}>
                        <div style={{ fontWeight: 700 }}>{f.titulo}</div>
                        <TextoTenue>{f.totalPreguntas} pregunta(s)</TextoTenue>
                      </Td>
                      <Td>
                        <Badge $tono={estado.tono}>{estado.label}</Badge>{" "}
                        {f.estado === "publicado" && (
                          <TextoTenue>{abierto ? "· Abierto" : "· Fuera de fechas"}</TextoTenue>
                        )}
                      </Td>
                      <Td>{f.modoAcceso === "publico" ? "Público (enlace)" : "Usuarios del portal"}</Td>
                      <Td style={{ whiteSpace: "nowrap" }}>
                        <div>{formatoFechaHora(f.fechaInicio)}</div>
                        <TextoTenue>hasta {formatoFechaHora(f.fechaFin)}</TextoTenue>
                      </Td>
                      <Td style={{ textAlign: "right", fontWeight: 700 }}>{f.totalRespuestas}</Td>
                      <Td>
                        <FilaEditor style={{ justifyContent: "flex-end", flexWrap: "nowrap" }}>
                          {puedeVerResultados && (
                            <BotonIcono
                              type="button"
                              title="Ver respuestas"
                              onClick={() => navegar(`${RUTA_BASE}/${f.id}/respuestas`)}
                            >
                              <IconUI name="FaChartColumn" size={14} />
                            </BotonIcono>
                          )}
                          {f.modoAcceso === "publico" && f.estado === "publicado" && (
                            <BotonIcono
                              type="button"
                              title="Copiar enlace público"
                              onClick={() => copiar(enlacePublico(f.tokenPublico))}
                            >
                              <IconUI name="FaLink" size={14} />
                            </BotonIcono>
                          )}
                          {puedeCrear && (
                            <>
                              <BotonIcono
                                type="button"
                                title="Editar"
                                onClick={() => navegar(`${RUTA_BASE}/${f.id}/editar`)}
                              >
                                <IconUI name="FaPen" size={14} />
                              </BotonIcono>
                              {f.estado === "publicado" ? (
                                <BotonIcono type="button" title="Cerrar" onClick={() => pedirConfirmacion(f, "cerrar")}>
                                  <IconUI name="FaLock" size={14} />
                                </BotonIcono>
                              ) : (
                                <BotonIcono
                                  type="button"
                                  title={f.estado === "cerrado" ? "Volver a publicar" : "Publicar"}
                                  onClick={() => pedirConfirmacion(f, "publicar")}
                                >
                                  <IconUI name="FaPaperPlane" size={14} />
                                </BotonIcono>
                              )}
                              <BotonIcono type="button" title="Duplicar" onClick={() => duplicar(f)}>
                                <IconUI name="FaCopy" size={14} />
                              </BotonIcono>
                              <BotonIcono
                                type="button"
                                title={f.totalRespuestas > 0 ? "Tiene respuestas: no se puede eliminar" : "Eliminar"}
                                $peligro
                                disabled={f.totalRespuestas > 0}
                                onClick={() => pedirConfirmacion(f, "eliminar")}
                              >
                                <IconUI name="FaTrash" size={14} />
                              </BotonIcono>
                            </>
                          )}
                        </FilaEditor>
                      </Td>
                    </tr>
                  );
                })}
              </tbody>
            </Tabla>
          </TablaScroll>
        )}
      </Tarjeta>

      <ModalConfirmacionUI
        isOpen={Boolean(confirmacion)}
        onClose={() => setConfirmacion(null)}
        onConfirm={async () => {
          const { accion, exito } = confirmacion;
          setConfirmacion(null);
          await ejecutar(accion, exito);
        }}
        title={confirmacion?.title}
        message={confirmacion?.message}
        confirmText={confirmacion?.confirmText}
        confirmColor={confirmacion?.confirmColor}
        iconName={confirmacion?.iconName}
      />
    </Contenedor>
  );
};

export default FormListado;
