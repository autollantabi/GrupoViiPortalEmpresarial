import React from "react";
import IconUI from "components/UI/Components/IconsUI";
import { useTheme } from "context/ThemeContext";
import { CirculoIcono, Tarjeta, Vacio } from "pages/Areas/RRHH/Colaboradores/componentes/piezas";
import { HojaFormulario } from "./piezasFormularios";

/** Tarjeta de "no se puede responder" (fuera de fechas, cerrado, ya respondió, no existe). */
export const EstadoNoDisponible = ({ titulo, mensaje, icono = "FaCircleInfo", tono = "info", children }) => {
  const { theme } = useTheme();
  const color = { info: theme?.colors?.info, peligro: theme?.colors?.error, exito: theme?.colors?.success }[tono];

  return (
    <HojaFormulario>
      <Tarjeta>
        <Vacio>
          <CirculoIcono $tono={tono}>
            <IconUI name={icono} size={26} color={color} />
          </CirculoIcono>
          {titulo && <strong style={{ fontSize: 17, color: theme?.colors?.text }}>{titulo}</strong>}
          <span>{mensaje}</span>
          {children}
        </Vacio>
      </Tarjeta>
    </HojaFormulario>
  );
};

export default EstadoNoDisponible;
