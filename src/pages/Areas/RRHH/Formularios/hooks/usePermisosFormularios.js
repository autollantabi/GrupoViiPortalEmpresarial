import { useMemo } from "react";
import { useAuthContext } from "context/authContext";
import { tienePermisoEnRecurso } from "utils/permisosRecurso";

/**
 * Un solo recurso, `rrhh.formularios`; la acción decide el nivel:
 *
 *   "editar" -> crea, arma, edita, publica, cierra, duplica y elimina formularios
 *   "ver"    -> lectura: ve y exporta las respuestas
 *
 * Son independientes a propósito (las respuestas pueden ser datos de salud):
 * quien arma un formulario no ve las respuestas por eso solo.
 *
 * Esto es UX, no seguridad: el back aplica la misma regla en
 * src/config/permisosFormularios.ts y responde 403.
 */
export const RECURSO_FORMULARIOS = "rrhh.formularios";
export const ACCION_CREAR = "editar";
export const ACCION_RESULTADOS = "ver";

export function usePermisosFormularios() {
  const { user } = useAuthContext();

  return useMemo(
    () => ({
      puedeCrear: tienePermisoEnRecurso(user, RECURSO_FORMULARIOS, ACCION_CREAR),
      puedeVerResultados: tienePermisoEnRecurso(user, RECURSO_FORMULARIOS, ACCION_RESULTADOS),
    }),
    [user]
  );
}

export default usePermisosFormularios;
