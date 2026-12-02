import React from "react";
import { Navigate, Route, Routes, useParams } from "react-router-dom";
import { ButtonUI } from "components/UI/Components/ButtonUI";
import IconUI from "components/UI/Components/IconsUI";
import { LoaderUI } from "components/UI/Components/LoaderUI";
import { useTheme } from "context/ThemeContext";
import {
  ListarFormulariosDisponibles,
  ObtenerFormularioPortal,
  BuscarColaboradorPortal,
  ResponderFormularioPortal,
} from "services/formulariosService";
import {
  Badge,
  BotonEnlace,
  CirculoIcono,
  Contenedor,
  EnlaceVolver,
  Encabezado,
  Subtitulo,
  Tarjeta,
  TextoTenue,
  Titulo,
  Vacio,
} from "pages/Areas/RRHH/Colaboradores/componentes/piezas";
import { useConsulta } from "pages/Areas/RRHH/Colaboradores/hooks/useConsulta";
import { EstadoNoDisponible } from "./componentes/EstadoNoDisponible";
import { RespondedorFormulario } from "./componentes/RespondedorFormulario";
import { MOTIVO_NO_DISPONIBLE, RUTA_MIS } from "./utils/constantes";
import { formatoFechaHora } from "./utils/fechas";

/**
 * /mis-formularios — formularios de modo PORTAL que el usuario de la sesión
 * puede responder ahora. Es para TODOS los usuarios con sesión (sin recurso:
 * `recurso: null` + `siempreEnMenu` en Routes.js), porque responder no exige
 * ningún permiso; administrar sí (eso vive en RRHH -> Formularios).
 */

const Listado = () => {
  const { theme } = useTheme();
  const { datos, cargando, error, recargar } = useConsulta(
    ({ signal }) => ListarFormulariosDisponibles({ signal }),
    []
  );

  return (
    <Contenedor>
      <Encabezado>
        <div>
          <Titulo>Mis formularios</Titulo>
          <Subtitulo>Formularios abiertos para usted en este momento.</Subtitulo>
        </div>
      </Encabezado>

      <Tarjeta>
        {cargando ? (
          <LoaderUI text="Cargando…" height="200px" />
        ) : error ? (
          <Vacio>
            <span>{error}</span>
            <ButtonUI text="Reintentar" iconLeft="FaArrowsRotate" onClick={recargar} />
          </Vacio>
        ) : datos.length === 0 ? (
          <Vacio>
            <CirculoIcono $tono="info">
              <IconUI name="FaClipboardList" size={26} color={theme?.colors?.info} />
            </CirculoIcono>
            <span>No tiene formularios pendientes.</span>
          </Vacio>
        ) : (
          <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
            {datos.map((f) => (
              <div
                key={f.id}
                style={{
                  display: "flex",
                  flexWrap: "wrap",
                  alignItems: "center",
                  justifyContent: "space-between",
                  gap: 12,
                  padding: "12px 14px",
                  borderRadius: 10,
                  border: `1px solid ${theme?.colors?.border}`,
                }}
              >
                <div style={{ minWidth: 0 }}>
                  <div style={{ fontWeight: 700, color: theme?.colors?.text }}>{f.titulo}</div>
                  <TextoTenue>Disponible hasta el {formatoFechaHora(f.fechaFin)}</TextoTenue>
                </div>
                {f.yaRespondido ? (
                  <Badge $tono="exito">Respondido</Badge>
                ) : (
                  <BotonEnlace to={`${RUTA_MIS}/${f.id}`}>Responder →</BotonEnlace>
                )}
              </div>
            ))}
          </div>
        )}
      </Tarjeta>
    </Contenedor>
  );
};

const Responder = () => {
  const { id } = useParams();
  const { datos: formulario, cargando, error } = useConsulta(
    ({ signal }) => ObtenerFormularioPortal(id, { signal }),
    [id]
  );

  let contenido;
  if (cargando) contenido = <LoaderUI text="Cargando formulario…" height="240px" />;
  else if (error || !formulario) {
    contenido = (
      <EstadoNoDisponible
        titulo="Formulario no disponible"
        mensaje={error || "El formulario no existe o ya no está disponible."}
        icono="FaTriangleExclamation"
        tono="peligro"
      />
    );
  } else if (formulario.yaRespondido) {
    contenido = (
      <EstadoNoDisponible
        titulo={formulario.titulo}
        mensaje="Usted ya respondió este formulario. ¡Gracias!"
        icono="FaCircleCheck"
        tono="exito"
      />
    );
  } else if (!formulario.disponible) {
    contenido = <EstadoNoDisponible titulo={formulario.titulo} mensaje={MOTIVO_NO_DISPONIBLE[formulario.motivo]} />;
  } else {
    contenido = (
      <RespondedorFormulario
        formulario={formulario}
        onEnviar={(respuestas) => ResponderFormularioPortal(id, respuestas)}
        buscarColaborador={(cedula) => BuscarColaboradorPortal(id, cedula)}
      />
    );
  }

  return (
    <Contenedor>
      <EnlaceVolver to={RUTA_MIS}>← Mis formularios</EnlaceVolver>
      {contenido}
    </Contenedor>
  );
};

export const MisFormularios = () => (
  <Routes>
    <Route index element={<Listado />} />
    <Route path=":id" element={<Responder />} />
    <Route path="*" element={<Navigate to={RUTA_MIS} replace />} />
  </Routes>
);

export default MisFormularios;
