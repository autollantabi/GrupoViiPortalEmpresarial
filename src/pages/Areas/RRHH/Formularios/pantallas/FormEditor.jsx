import React, { useEffect, useMemo, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { toast } from "react-toastify";
import { ButtonUI } from "components/UI/Components/ButtonUI";
import { CheckboxUI } from "components/UI/Components/CheckboxUI";
import { InputUI } from "components/UI/Components/InputUI";
import { LoaderUI } from "components/UI/Components/LoaderUI";
import { SelectUI } from "components/UI/Components/SelectUI";
import {
  ActualizarFormulario,
  CrearFormulario,
  ListarEmpresasFormularios,
  ObtenerFormulario,
} from "services/formulariosService";
import { CampoLabel } from "pages/Areas/RRHH/Colaboradores/componentes/CampoLabel";
import {
  Acciones,
  AreaTexto,
  Aviso,
  Badge,
  Contenedor,
  EnlaceVolver,
  Encabezado,
  FilaFormulario,
  Subtitulo,
  Tarjeta,
  Titulo,
  TituloTarjeta,
  Vacio,
} from "pages/Areas/RRHH/Colaboradores/componentes/piezas";
import { useConsulta } from "pages/Areas/RRHH/Colaboradores/hooks/useConsulta";
import { EditorEstructura } from "../componentes/EditorEstructura";
import { ColumnaPegajosa, DosColumnas, ListaErrores } from "../componentes/piezasFormularios";
import { RespondedorFormulario } from "../componentes/RespondedorFormulario";
import { ESTADOS, MODOS_ACCESO, nuevaPregunta, nuevaSeccion, RUTA_BASE } from "../utils/constantes";
import { inputLocalAIso, isoAInputLocal, ventanaPorOmision } from "../utils/fechas";
import { validarEstructura } from "../utils/logicaFormulario";

const OPCIONES_MODO = MODOS_ACCESO.map(({ value, label }) => ({ value, label }));

const formularioVacio = () => {
  const seccion = nuevaSeccion("Datos informativos");
  seccion.preguntas = [{ ...nuevaPregunta("texto_corto"), titulo: "Número de cédula", identificador: true }];
  return {
    titulo: "",
    descripcion: "",
    mensajeFinal: "",
    modoAcceso: "publico",
    empresasObjetivo: null,
    ...ventanaPorOmision(),
    estructura: { secciones: [seccion] },
  };
};

/**
 * Crear (/rrhh/formularios/nuevo) o editar (/rrhh/formularios/:id/editar) un
 * formulario. A la izquierda el constructor; a la derecha una vista previa en
 * vivo donde se puede responder para probar las condiciones.
 *
 * Con respuestas, las preguntas y el modo quedan CONGELADOS (el back lo exige:
 * cambiarlas dejaría respuestas que ya no corresponden a nada). Se sigue
 * pudiendo cambiar el título, los textos y las fechas; para cambiar preguntas,
 * se duplica el formulario desde el listado.
 */
export const FormEditor = () => {
  const { id } = useParams();
  const esNuevo = !id;
  const navegar = useNavigate();

  const consulta = useConsulta(
    ({ signal }) => (esNuevo ? Promise.resolve(null) : ObtenerFormulario(id, { signal })),
    [id]
  );

  const empresas = useConsulta(({ signal }) => ListarEmpresasFormularios({ signal }), []);
  const [datos, setDatos] = useState(null);
  const [errores, setErrores] = useState([]);
  const [guardando, setGuardando] = useState(false);
  const [conVistaPrevia, setConVistaPrevia] = useState(true);

  useEffect(() => {
    if (esNuevo) setDatos(formularioVacio());
    else if (consulta.datos) setDatos(consulta.datos);
  }, [esNuevo, consulta.datos]);

  const bloqueado = (datos?.totalRespuestas ?? 0) > 0;
  const erroresEstructura = useMemo(
    () => (datos ? validarEstructura(datos.estructura, datos.modoAcceso) : []),
    [datos]
  );

  if (!esNuevo && consulta.cargando) {
    return (
      <Contenedor>
        <Tarjeta>
          <LoaderUI text="Cargando formulario…" height="240px" />
        </Tarjeta>
      </Contenedor>
    );
  }

  if (!esNuevo && consulta.error) {
    return (
      <Contenedor>
        <EnlaceVolver to={RUTA_BASE}>← Formularios</EnlaceVolver>
        <Tarjeta>
          <Vacio>
            <span>{consulta.error}</span>
            <ButtonUI text="Reintentar" iconLeft="FaArrowsRotate" onClick={consulta.recargar} />
          </Vacio>
        </Tarjeta>
      </Contenedor>
    );
  }

  if (!datos) return null;

  const cambiar = (cambio) => setDatos((previos) => ({ ...previos, ...cambio }));

  const guardar = async () => {
    const lista = [];
    if ((datos.titulo ?? "").trim().length < 3) lista.push("El título debe tener al menos 3 caracteres.");
    const inicio = new Date(datos.fechaInicio);
    const fin = new Date(datos.fechaFin);
    if (Number.isNaN(inicio.getTime()) || Number.isNaN(fin.getTime())) {
      lista.push("Indique la fecha y hora de inicio y de fin.");
    } else if (fin <= inicio) {
      lista.push("La fecha de fin debe ser posterior a la de inicio.");
    }
    lista.push(...erroresEstructura);
    setErrores(lista);
    if (lista.length > 0) {
      toast.error("Revise los errores del formulario.");
      window.scrollTo?.({ top: 0, behavior: "smooth" });
      return;
    }

    const cuerpo = {
      titulo: datos.titulo,
      descripcion: datos.descripcion || null,
      mensajeFinal: datos.mensajeFinal || null,
      modoAcceso: datos.modoAcceso,
      fechaInicio: datos.fechaInicio,
      fechaFin: datos.fechaFin,
      estructura: datos.estructura,
      empresasObjetivo: datos.empresasObjetivo?.length ? datos.empresasObjetivo : null,
    };

    setGuardando(true);
    try {
      if (esNuevo) {
        const creado = await CrearFormulario(cuerpo);
        toast.success("Formulario creado en borrador. Publíquelo desde el listado cuando esté listo.");
        navegar(`${RUTA_BASE}/${creado.id}/editar`, { replace: true });
      } else {
        const actualizado = await ActualizarFormulario(id, cuerpo);
        setDatos(actualizado);
        toast.success("Formulario guardado.");
      }
    } catch (e) {
      setErrores([e.message]);
      toast.error(e.message);
    } finally {
      setGuardando(false);
    }
  };

  const estado = ESTADOS[datos.estado ?? "borrador"];
  const ayudaModo = MODOS_ACCESO.find((m) => m.value === datos.modoAcceso)?.ayuda;
  const opcionesEmpresas = (empresas.datos ?? []).map((e) => ({ value: e.id, label: e.nombre }));

  return (
    <Contenedor>
      <EnlaceVolver to={RUTA_BASE}>← Formularios</EnlaceVolver>

      <Encabezado>
        <div>
          <Titulo>
            {esNuevo ? "Nuevo formulario" : "Editar formulario"}{" "}
            {!esNuevo && <Badge $tono={estado.tono}>{estado.label}</Badge>}
          </Titulo>
          <Subtitulo>
            {bloqueado
              ? `Tiene ${datos.totalRespuestas} respuesta(s): solo se pueden cambiar los textos y las fechas.`
              : "Arme las secciones y preguntas. La vista previa muestra cómo lo verá quien responde."}
          </Subtitulo>
        </div>
        <Acciones>
          <CheckboxUI
            label="Vista previa"
            checked={conVistaPrevia}
            onChange={(_n, marcado) => setConVistaPrevia(marcado)}
          />
          <ButtonUI text={guardando ? "Guardando…" : "Guardar"} iconLeft="FaFloppyDisk" onClick={guardar} disabled={guardando} />
        </Acciones>
      </Encabezado>

      {errores.length > 0 && (
        <Aviso $tono="peligro">
          <strong>No se pudo guardar:</strong>
          <ListaErrores>
            {errores.map((e) => (
              <li key={e}>{e}</li>
            ))}
          </ListaErrores>
        </Aviso>
      )}

      <DosColumnas style={conVistaPrevia ? undefined : { gridTemplateColumns: "minmax(0, 1fr)" }}>
        <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
          <Tarjeta>
            <TituloTarjeta>Datos generales</TituloTarjeta>
            <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
              <CampoLabel etiqueta="Título" requerido>
                <InputUI value={datos.titulo} onChange={(v) => cambiar({ titulo: v })} maxLength={500} />
              </CampoLabel>
              <CampoLabel etiqueta="Descripción" ayuda="Se muestra debajo del título, en la cabecera del formulario.">
                <AreaTexto
                  value={datos.descripcion ?? ""}
                  onChange={(e) => cambiar({ descripcion: e.target.value })}
                  maxLength={2000}
                />
              </CampoLabel>
              <FilaFormulario $min={230}>
                <CampoLabel etiqueta="Abre" requerido>
                  <InputUI
                    type="datetime-local"
                    value={isoAInputLocal(datos.fechaInicio)}
                    onChange={(v) => cambiar({ fechaInicio: inputLocalAIso(v) })}
                  />
                </CampoLabel>
                <CampoLabel etiqueta="Cierra" requerido>
                  <InputUI
                    type="datetime-local"
                    value={isoAInputLocal(datos.fechaFin)}
                    onChange={(v) => cambiar({ fechaFin: inputLocalAIso(v) })}
                  />
                </CampoLabel>
                <CampoLabel etiqueta="Quién responde" ayuda={bloqueado ? "No se puede cambiar: ya tiene respuestas." : ayudaModo}>
                  <SelectUI
                    options={OPCIONES_MODO}
                    value={OPCIONES_MODO.find((o) => o.value === datos.modoAcceso)}
                    onChange={(o) => cambiar({ modoAcceso: o.value })}
                    isSearchable={false}
                    isDisabled={bloqueado}
                    minWidth="100%"
                    maxWidth="100%"
                    menuPortalTarget={typeof document !== "undefined" ? document.body : undefined}
                  />
                </CampoLabel>
              </FilaFormulario>
              <CampoLabel
                etiqueta="Quiénes deben responderlo"
                ayuda="Para el seguimiento de pendientes (exige validar la cédula contra los colaboradores). Sin empresas elegidas: todos los colaboradores activos del grupo."
              >
                <SelectUI
                  isMulti
                  options={opcionesEmpresas}
                  value={opcionesEmpresas.filter((o) => (datos.empresasObjetivo ?? []).includes(o.value))}
                  onChange={(elegidas) => cambiar({ empresasObjetivo: (elegidas ?? []).map((o) => o.value) })}
                  placeholder="Todos los colaboradores activos del grupo"
                  minWidth="100%"
                  maxWidth="100%"
                  menuPortalTarget={typeof document !== "undefined" ? document.body : undefined}
                />
              </CampoLabel>
              <CampoLabel etiqueta="Mensaje al enviar" ayuda="Lo que ve la persona después de enviar. Opcional.">
                <AreaTexto
                  value={datos.mensajeFinal ?? ""}
                  onChange={(e) => cambiar({ mensajeFinal: e.target.value })}
                  maxLength={1000}
                  style={{ minHeight: 52 }}
                />
              </CampoLabel>
              <Aviso $tono="info">
                Cada persona puede responder <strong>una sola vez</strong>:{" "}
                {datos.modoAcceso === "publico"
                  ? "se controla con la pregunta marcada como «Identifica a la persona» (la cédula)."
                  : "se controla con su usuario del portal."}
              </Aviso>
            </div>
          </Tarjeta>

          {bloqueado ? (
            <Aviso $tono="aviso">
              Las preguntas están bloqueadas porque el formulario ya tiene respuestas. Para cambiarlas, duplique el
              formulario desde el listado: la copia queda en borrador, con un enlace nuevo y sin respuestas.
            </Aviso>
          ) : (
            <>
              {erroresEstructura.length > 0 && (
                <Aviso $tono="aviso">
                  <strong>Pendiente antes de guardar:</strong>
                  <ListaErrores>
                    {erroresEstructura.slice(0, 6).map((e) => (
                      <li key={e}>{e}</li>
                    ))}
                  </ListaErrores>
                </Aviso>
              )}
              <EditorEstructura
                estructura={datos.estructura}
                onCambiar={(estructura) => cambiar({ estructura })}
              />
            </>
          )}
        </div>

        {conVistaPrevia && (
          <ColumnaPegajosa>
            <RespondedorFormulario
              formulario={{
                titulo: datos.titulo || "Formulario sin título",
                descripcion: datos.descripcion,
                mensajeFinal: datos.mensajeFinal,
                estructura: datos.estructura,
              }}
              vistaPrevia
            />
          </ColumnaPegajosa>
        )}
      </DosColumnas>
    </Contenedor>
  );
};

export default FormEditor;
