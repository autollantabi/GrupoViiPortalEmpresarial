import React from "react";
import { useParams } from "react-router-dom";
import { LoaderUI } from "components/UI/Components/LoaderUI";
import {
  BuscarColaboradorPublico,
  ObtenerFormularioPublico,
  ResponderFormularioPublico,
} from "services/formulariosService";
import { useConsulta } from "pages/Areas/RRHH/Colaboradores/hooks/useConsulta";
import { EstadoNoDisponible } from "./componentes/EstadoNoDisponible";
import { HojaFormulario, PaginaPublica } from "./componentes/piezasFormularios";
import { RespondedorFormulario } from "./componentes/RespondedorFormulario";
import { MOTIVO_NO_DISPONIBLE } from "./utils/constantes";
import { formatoFechaHora } from "./utils/fechas";

/**
 * /formulario/:token — responder un formulario de modo PÚBLICO, sin iniciar
 * sesión (ruta `public: true` en src/router/Routes.js, sin TemplatePaginas).
 *
 * El back trata como inexistente (404) un borrador o un formulario de modo
 * portal, así que este enlace no revela nada de los que no son públicos. La
 * regla de "una respuesta por persona" la aplica el back con la pregunta
 * identificador (la cédula) y responde 409 si ya existe.
 */
export const FormularioPublico = () => {
  const { token } = useParams();
  const { datos: formulario, cargando, error } = useConsulta(
    ({ signal }) => ObtenerFormularioPublico(token, { signal }),
    [token]
  );

  let contenido;
  if (cargando) {
    contenido = (
      <HojaFormulario>
        <LoaderUI text="Cargando formulario…" height="240px" />
      </HojaFormulario>
    );
  } else if (error || !formulario) {
    contenido = (
      <EstadoNoDisponible
        titulo="Formulario no disponible"
        mensaje={error || "El formulario no existe o ya no está disponible."}
        icono="FaTriangleExclamation"
        tono="peligro"
      />
    );
  } else if (!formulario.disponible) {
    contenido = (
      <EstadoNoDisponible titulo={formulario.titulo} mensaje={MOTIVO_NO_DISPONIBLE[formulario.motivo]}>
        {formulario.motivo === "no_iniciado" && (
          <span>Se abre el {formatoFechaHora(formulario.fechaInicio)}.</span>
        )}
      </EstadoNoDisponible>
    );
  } else {
    contenido = (
      <RespondedorFormulario
        formulario={formulario}
        onEnviar={(respuestas) => ResponderFormularioPublico(token, respuestas)}
        buscarColaborador={(cedula) => BuscarColaboradorPublico(token, cedula)}
      />
    );
  }

  return <PaginaPublica>{contenido}</PaginaPublica>;
};

export default FormularioPublico;
