import React, { useMemo, useState } from "react";
import { useParams } from "react-router-dom";
import { ButtonUI } from "components/UI/Components/ButtonUI";
import IconUI from "components/UI/Components/IconsUI";
import { LoaderUI } from "components/UI/Components/LoaderUI";
import { ModalUI } from "components/UI/Components/ModalUI";
import { useTheme } from "context/ThemeContext";
import { ListarRespuestasFormulario, ObtenerFormulario } from "services/formulariosService";
import {
  Acciones,
  Aviso,
  Badge,
  CampoBusqueda,
  CirculoIcono,
  Contenedor,
  DatoContenedor,
  DatoEtiqueta,
  DatoValor,
  EnlaceVolver,
  Encabezado,
  Fila,
  Subtitulo,
  Tabla,
  TablaScroll,
  Tarjeta,
  Td,
  Th,
  Titulo,
  Vacio,
} from "pages/Areas/RRHH/Colaboradores/componentes/piezas";
import { useConsulta } from "pages/Areas/RRHH/Colaboradores/hooks/useConsulta";
import { PanelPendientes } from "../componentes/PanelPendientes";
import { BotonIcono, TituloSeccion } from "../componentes/piezasFormularios";
import { ESTADOS, RUTA_BASE } from "../utils/constantes";
import { exportarRespuestasExcel, textoRespuesta } from "../utils/exportarRespuestas";
import { formatoFechaHora } from "../utils/fechas";

/** Quién respondió: el usuario en modo portal, el identificador (cédula) en público. */
const quien = (formulario, r) =>
  formulario.modoAcceso === "portal" ? r.usuarioNombre || `Usuario ${r.usuarioId}` : r.identificador || "—";

/** Detalle de una respuesta: solo las preguntas que la persona vio y contestó, en orden. */
const DetalleRespuesta = ({ formulario, respuesta, onCerrar }) => {
  if (!respuesta) return null;
  return (
    <ModalUI
      isOpen
      onClose={onCerrar}
      title={`Respuesta de ${quien(formulario, respuesta)}`}
      maxWidth="760px"
      showSaveButton={false}
      cancelText="Cerrar"
    >
      <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
        <Subtitulo style={{ margin: 0 }}>Enviada el {formatoFechaHora(respuesta.enviadoEn)}</Subtitulo>
        {(formulario.estructura?.secciones ?? []).map((seccion, si) => {
          const contestadas = seccion.preguntas.filter((p) => respuesta.respuestas?.[p.id] !== undefined);
          if (contestadas.length === 0) return null;
          return (
            <div key={seccion.id} style={{ display: "flex", flexDirection: "column", gap: 8 }}>
              <TituloSeccion style={{ fontSize: 14 }}>
                S{si + 1}. {seccion.titulo || "Sección"}
                {seccion.descripcion ? ` — ${seccion.descripcion}` : ""}
              </TituloSeccion>
              {contestadas.map((p) => (
                <DatoContenedor key={p.id}>
                  <DatoEtiqueta style={{ textTransform: "none", letterSpacing: 0 }}>{p.titulo}</DatoEtiqueta>
                  <DatoValor style={{ whiteSpace: "pre-line" }}>
                    {textoRespuesta(p, respuesta.respuestas[p.id])}
                  </DatoValor>
                </DatoContenedor>
              ))}
            </div>
          );
        })}
      </div>
    </ModalUI>
  );
};

/**
 * /rrhh/formularios/:id/respuestas — exige la acción "resultados". Tabla
 * compacta (quién y cuándo) con el detalle en un modal, y la matriz completa
 * (una columna por pregunta) en el Excel.
 */
export const FormRespuestas = () => {
  const { id } = useParams();
  const { theme } = useTheme();
  const [busqueda, setBusqueda] = useState("");
  const [abierta, setAbierta] = useState(null);
  const [vista, setVista] = useState("respuestas");

  const { datos, cargando, error, recargar } = useConsulta(
    async ({ signal }) => {
      const [formulario, respuestas] = await Promise.all([
        ObtenerFormulario(id, { signal }),
        ListarRespuestasFormulario(id, { signal }),
      ]);
      return { formulario, respuestas };
    },
    [id]
  );

  const filtradas = useMemo(() => {
    if (!datos) return [];
    const texto = busqueda.trim().toLowerCase();
    if (!texto) return datos.respuestas;
    return datos.respuestas.filter((r) => quien(datos.formulario, r).toLowerCase().includes(texto));
  }, [datos, busqueda]);

  if (cargando) {
    return (
      <Contenedor>
        <Tarjeta>
          <LoaderUI text="Cargando respuestas…" height="240px" />
        </Tarjeta>
      </Contenedor>
    );
  }

  if (error) {
    return (
      <Contenedor>
        <EnlaceVolver to={RUTA_BASE}>← Formularios</EnlaceVolver>
        <Tarjeta>
          <Vacio>
            <CirculoIcono $tono="peligro">
              <IconUI name="FaTriangleExclamation" size={26} color={theme?.colors?.error} />
            </CirculoIcono>
            <span>{error}</span>
            <ButtonUI text="Reintentar" iconLeft="FaArrowsRotate" onClick={recargar} />
          </Vacio>
        </Tarjeta>
      </Contenedor>
    );
  }

  const { formulario, respuestas } = datos;
  const estado = ESTADOS[formulario.estado];
  const etiquetaQuien = formulario.modoAcceso === "portal" ? "Usuario" : "Identificador";

  return (
    <Contenedor>
      <EnlaceVolver to={RUTA_BASE}>← Formularios</EnlaceVolver>

      <Encabezado>
        <div>
          <Titulo>
            {formulario.titulo} <Badge $tono={estado.tono}>{estado.label}</Badge>
          </Titulo>
          <Subtitulo>
            {respuestas.length} respuesta(s) · abierto del {formatoFechaHora(formulario.fechaInicio)} al{" "}
            {formatoFechaHora(formulario.fechaFin)}
          </Subtitulo>
        </div>
        <Acciones>
          <ButtonUI text="Actualizar" iconLeft="FaArrowsRotate" variant="outlined" onClick={recargar} />
          <ButtonUI
            text="Exportar a Excel"
            iconLeft="FaFileExcel"
            onClick={() => exportarRespuestasExcel(formulario, respuestas)}
            disabled={respuestas.length === 0}
          />
        </Acciones>
      </Encabezado>

      <Aviso $tono="aviso">
        Estas respuestas pueden contener datos sensibles. Úselas solo para el fin con el que se recogieron.
      </Aviso>

      <div style={{ display: "flex", gap: 8 }}>
        <ButtonUI
          text={`Respuestas (${respuestas.length})`}
          iconLeft="FaInbox"
          variant={vista === "respuestas" ? "contained" : "outlined"}
          onClick={() => setVista("respuestas")}
        />
        <ButtonUI
          text="Pendientes"
          iconLeft="FaUsers"
          variant={vista === "pendientes" ? "contained" : "outlined"}
          onClick={() => setVista("pendientes")}
        />
      </div>

      {vista === "pendientes" ? (
        <PanelPendientes formulario={formulario} />
      ) : (
        <Tarjeta $sinRelleno>
          {respuestas.length === 0 ? (
            <Vacio>
              <CirculoIcono $tono="info">
                <IconUI name="FaInbox" size={26} color={theme?.colors?.info} />
              </CirculoIcono>
              <span>Todavía no hay respuestas.</span>
            </Vacio>
          ) : (
            <>
              <div style={{ padding: 12 }}>
                <CampoBusqueda style={{ maxWidth: 360 }}>
                  <IconUI name="FaMagnifyingGlass" size={14} color={theme?.colors?.textSecondary} />
                  <input
                    value={busqueda}
                    onChange={(e) => setBusqueda(e.target.value)}
                    placeholder={`Buscar por ${etiquetaQuien.toLowerCase()}`}
                  />
                </CampoBusqueda>
              </div>
              <TablaScroll>
                <Tabla>
                  <thead>
                    <tr>
                      <Th>N°</Th>
                      <Th>{etiquetaQuien}</Th>
                      <Th>Enviado</Th>
                      <Th style={{ textAlign: "right" }}>Detalle</Th>
                    </tr>
                  </thead>
                  <tbody>
                    {filtradas.map((r) => (
                      <Fila key={r.id} $clickable onClick={() => setAbierta(r)}>
                        <Td>{respuestas.length - respuestas.indexOf(r)}</Td>
                        <Td style={{ fontWeight: 600 }}>{quien(formulario, r)}</Td>
                        <Td>{formatoFechaHora(r.enviadoEn)}</Td>
                        <Td style={{ textAlign: "right" }}>
                          <BotonIcono
                            type="button"
                            title="Ver respuesta"
                            onClick={(e) => {
                              e.stopPropagation();
                              setAbierta(r);
                            }}
                          >
                            <IconUI name="FaEye" size={14} />
                          </BotonIcono>
                        </Td>
                      </Fila>
                    ))}
                  </tbody>
                </Tabla>
              </TablaScroll>
            </>
          )}
        </Tarjeta>
      )}

      <DetalleRespuesta formulario={formulario} respuesta={abierta} onCerrar={() => setAbierta(null)} />
    </Contenedor>
  );
};

export default FormRespuestas;
