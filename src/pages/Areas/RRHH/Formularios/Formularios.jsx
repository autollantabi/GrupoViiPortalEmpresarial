import React from "react";
import { Navigate, Route, Routes } from "react-router-dom";
import { usePermisosFormularios } from "./hooks/usePermisosFormularios";
import { FormEditor } from "./pantallas/FormEditor";
import { FormListado } from "./pantallas/FormListado";
import { FormRespuestas } from "./pantallas/FormRespuestas";
import { RUTA_BASE } from "./utils/constantes";

/**
 * RRHH -> Formularios: administración de formularios dinámicos.
 *
 * Una sola opción de menú (recurso `rrhh.formularios`, con `subrutas: true` en
 * src/router/Routes.js) con estas pantallas:
 *   /rrhh/formularios                  listado
 *   /rrhh/formularios/nuevo            constructor (acción "crear")
 *   /rrhh/formularios/:id/editar       constructor (acción "crear")
 *   /rrhh/formularios/:id/respuestas   respuestas y Excel (acción "resultados")
 *
 * Responder vive fuera de aquí: /formulario/:token (público, sin sesión) y
 * /mis-formularios (modo portal, cualquier usuario con sesión).
 *
 * Las rutas que el usuario no puede usar redirigen al listado; es UX, el back
 * aplica la misma regla y responde 403 (src/config/permisosFormularios.ts).
 */
export const Formularios = () => {
  const { puedeCrear, puedeVerResultados } = usePermisosFormularios();

  const soloCrear = (elemento) => (puedeCrear ? elemento : <Navigate to={RUTA_BASE} replace />);
  const soloResultados = (elemento) => (puedeVerResultados ? elemento : <Navigate to={RUTA_BASE} replace />);

  return (
    <Routes>
      <Route index element={<FormListado />} />
      <Route path="nuevo" element={soloCrear(<FormEditor />)} />
      <Route path=":id/editar" element={soloCrear(<FormEditor />)} />
      <Route path=":id/respuestas" element={soloResultados(<FormRespuestas />)} />
      <Route path="*" element={<Navigate to={RUTA_BASE} replace />} />
    </Routes>
  );
};

export default Formularios;
