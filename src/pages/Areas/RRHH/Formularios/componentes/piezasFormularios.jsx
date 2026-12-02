import styled from "styled-components";
import { hexToRGBA } from "utils/colors";

/**
 * Piezas visuales propias de Formularios. El resto (Tarjeta, Badge, Aviso,
 * Tabla...) se reutiliza de Colaboradores/componentes/piezas.jsx, con las mismas
 * reglas: cero colores literales, transparencias con hexToRGBA, y márgenes
 * declarados porque Bootstrap reescribe label/h1..h6.
 */

const primario = (theme) => theme?.colors?.primary ?? "#fd4703";

// ── Responder ────────────────────────────────────────────────────────────────

export const HojaFormulario = styled.div`
  display: flex;
  flex-direction: column;
  gap: 16px;
  width: 100%;
  max-width: 820px;
  margin: 0 auto;
`;

/** Cabecera del formulario: franja de color con título y descripción. */
export const CabeceraFormulario = styled.header`
  padding: 24px;
  border-radius: 12px;
  color: ${({ theme }) => theme?.colors?.white ?? "#fff"};
  background: ${({ theme }) => primario(theme)};

  h1 {
    margin: 0;
    font-size: 24px;
    font-weight: 800;
    line-height: 1.25;
    color: inherit;
  }

  p {
    margin: 10px 0 0;
    font-size: 14px;
    line-height: 1.5;
    white-space: pre-line;
    color: inherit;
    opacity: 0.95;
  }
`;

export const TituloSeccion = styled.h2`
  margin: 0;
  font-size: 17px;
  font-weight: 800;
  color: ${({ theme }) => theme?.colors?.text};
`;

export const DescripcionSeccion = styled.p`
  margin: 4px 0 0;
  font-size: 14px;
  line-height: 1.5;
  white-space: pre-line;
  color: ${({ theme }) => theme?.colors?.textSecondary};
`;

export const BloquePregunta = styled.div`
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding: 14px 0;
  border-top: 1px solid ${({ theme }) => theme?.colors?.borderLight};
  scroll-margin-top: 90px;

  &:first-of-type {
    border-top: 0;
  }
`;

export const EnunciadoPregunta = styled.div`
  font-size: 15px;
  font-weight: 700;
  line-height: 1.4;
  color: ${({ theme }) => theme?.colors?.text};

  .numero {
    margin-right: 6px;
    color: ${({ theme }) => theme?.colors?.textSecondary};
  }

  .obligatoria {
    margin-left: 4px;
    color: ${({ theme }) => theme?.colors?.error};
  }
`;

export const AyudaPregunta = styled.div`
  font-size: 13px;
  line-height: 1.45;
  white-space: pre-line;
  color: ${({ theme }) => theme?.colors?.textSecondary};
`;

export const ErrorPregunta = styled.div`
  font-size: 13px;
  font-weight: 600;
  color: ${({ theme }) => theme?.colors?.error};
`;

export const ListaOpciones = styled.div`
  display: flex;
  flex-direction: column;
  gap: 6px;
`;

/**
 * Una opción de radio o checkbox. Es un <label> que envuelve al input nativo:
 * accesible con teclado y lector de pantalla sin trabajo extra, y toda la fila
 * es clicable.
 */
export const OpcionRespuesta = styled.label`
  display: flex;
  align-items: flex-start;
  gap: 10px;
  margin: 0;
  padding: 9px 12px;
  border-radius: 8px;
  cursor: ${({ $deshabilitada }) => ($deshabilitada ? "default" : "pointer")};
  font-size: 14px;
  line-height: 1.4;
  color: ${({ theme }) => theme?.colors?.text};
  border: 1px solid
    ${({ theme, $marcada }) => ($marcada ? primario(theme) : theme?.colors?.border)};
  background: ${({ theme, $marcada }) =>
    $marcada ? hexToRGBA({ hex: primario(theme), alpha: 0.08 }) : "transparent"};

  input {
    flex: none;
    width: 17px;
    height: 17px;
    margin: 1px 0 0;
    accent-color: ${({ theme }) => primario(theme)};
    cursor: inherit;
  }

  &:hover {
    border-color: ${({ theme, $deshabilitada }) => ($deshabilitada ? undefined : primario(theme))};
  }

  &:focus-within {
    outline: 2px solid ${({ theme }) => theme?.colors?.focusRing ?? primario(theme)};
    outline-offset: 1px;
  }
`;

/** Página pública: sin TemplatePaginas, así que pone su propio fondo y márgenes. */
export const PaginaPublica = styled.main`
  min-height: 100vh;
  padding: 32px 16px 48px;
  box-sizing: border-box;
  background: ${({ theme }) => theme?.colors?.background};
`;

// ── Constructor ──────────────────────────────────────────────────────────────

export const TarjetaSeccionEditor = styled.section`
  display: flex;
  flex-direction: column;
  gap: 12px;
  padding: 16px;
  border-radius: 12px;
  background: ${({ theme }) => theme?.colors?.backgroundCard};
  border: 1px solid ${({ theme }) => theme?.colors?.border};
  border-top: 4px solid ${({ theme }) => primario(theme)};
`;

export const TarjetaPreguntaEditor = styled.div`
  display: flex;
  flex-direction: column;
  gap: 10px;
  padding: 14px;
  border-radius: 10px;
  background: ${({ theme }) => theme?.colors?.background};
  border: 1px solid
    ${({ theme, $error }) => ($error ? theme?.colors?.error : theme?.colors?.borderLight)};
`;

export const FilaEditor = styled.div`
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
`;

export const CampoCrece = styled.div`
  flex: 1 1 240px;
  min-width: 0;
`;

/** Botón de icono (subir, bajar, quitar). Nativo para no pelear con el ancho de ButtonUI. */
export const BotonIcono = styled.button`
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex: none;
  width: 32px;
  height: 32px;
  padding: 0;
  border-radius: 6px;
  cursor: pointer;
  color: ${({ theme, $peligro }) => ($peligro ? theme?.colors?.error : theme?.colors?.textSecondary)};
  background: transparent;
  border: 1px solid ${({ theme }) => theme?.colors?.border};

  &:hover:not(:disabled) {
    color: ${({ theme, $peligro }) => ($peligro ? theme?.colors?.error : primario(theme))};
    border-color: ${({ theme, $peligro }) => ($peligro ? theme?.colors?.error : primario(theme))};
  }

  &:disabled {
    opacity: 0.35;
    cursor: default;
  }

  &:focus-visible {
    outline: 2px solid ${({ theme }) => theme?.colors?.focusRing ?? primario(theme)};
    outline-offset: 1px;
  }
`;

/** Recuadro de la regla "Mostrar si…". */
export const CajaCondicion = styled.div`
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding: 10px 12px;
  border-radius: 8px;
  font-size: 13px;
  color: ${({ theme }) => theme?.colors?.text};
  background: ${({ theme }) => hexToRGBA({ hex: theme?.colors?.info ?? "#17a2b8", alpha: 0.08 })};
  border: 1px dashed ${({ theme }) => hexToRGBA({ hex: theme?.colors?.info ?? "#17a2b8", alpha: 0.5 })};
`;

/** Chip seleccionable para las opciones de una condición. */
export const ChipOpcion = styled.button`
  padding: 4px 10px;
  border-radius: 999px;
  font-size: 12px;
  font-weight: 600;
  cursor: pointer;
  text-align: left;
  color: ${({ theme, $activo }) => ($activo ? theme?.colors?.white ?? "#fff" : theme?.colors?.text)};
  background: ${({ theme, $activo }) => ($activo ? theme?.colors?.info : theme?.colors?.backgroundCard)};
  border: 1px solid ${({ theme, $activo }) => ($activo ? theme?.colors?.info : theme?.colors?.border)};
`;

export const ListaErrores = styled.ul`
  margin: 6px 0 0;
  padding-left: 18px;
`;

/** Columna de la vista previa en el constructor: se queda a la vista al hacer scroll. */
export const ColumnaPegajosa = styled.div`
  position: sticky;
  top: 16px;
  max-height: calc(100vh - 140px);
  overflow-y: auto;
`;

export const DosColumnas = styled.div`
  display: grid;
  gap: 16px;
  grid-template-columns: minmax(0, 1fr);
  align-items: start;

  @media (min-width: 1280px) {
    grid-template-columns: minmax(0, 1.15fr) minmax(0, 1fr);
  }
`;

// ── Avance por pasos (una sección por pantalla) ──────────────────────────────

export const Avance = styled.div`
  display: flex;
  flex-direction: column;
  gap: 6px;
  font-size: 12px;
  font-weight: 700;
  color: ${({ theme }) => theme?.colors?.textSecondary};
`;

export const BarraAvance = styled.div`
  height: 6px;
  border-radius: 999px;
  overflow: hidden;
  background: ${({ theme }) => hexToRGBA({ hex: primario(theme), alpha: 0.15 })};

  > span {
    display: block;
    height: 100%;
    width: ${({ $porcentaje }) => $porcentaje}%;
    border-radius: inherit;
    background: ${({ theme }) => primario(theme)};
    transition: width 0.25s ease;
  }
`;

export const BotoneraPasos = styled.div`
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 12px;

  .relleno {
    flex: 1;
  }
`;
