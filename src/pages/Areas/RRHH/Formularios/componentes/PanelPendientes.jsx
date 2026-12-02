import React, { useMemo, useState } from "react";
import { toast } from "react-toastify";
import { ButtonUI } from "components/UI/Components/ButtonUI";
import IconUI from "components/UI/Components/IconsUI";
import { LoaderUI } from "components/UI/Components/LoaderUI";
import { ModalConfirmacionUI } from "components/UI/Components/ModalConfirmacionUI";
import { useTheme } from "context/ThemeContext";
import {
  EnviarResumenPendientes,
  NotificarPendientes,
  ObtenerSeguimientoFormulario,
} from "services/formulariosService";
import {
  Acciones,
  Aviso,
  CampoBusqueda,
  CirculoIcono,
  Tabla,
  TablaScroll,
  Tarjeta,
  Td,
  TextoTenue,
  Th,
  Vacio,
} from "pages/Areas/RRHH/Colaboradores/componentes/piezas";
import { useConsulta } from "pages/Areas/RRHH/Colaboradores/hooks/useConsulta";
import { usePermisosFormularios } from "../hooks/usePermisosFormularios";
import { formatoFechaHora } from "../utils/fechas";
import { Avance, BarraAvance, TituloSeccion } from "./piezasFormularios";

const TIPO_ENVIO = { resumen_rrhh: "Resumen a RRHH", recordatorio: "Recordatorios" };

/**
 * Quién falta por responder un formulario (colaboradores activos del alcance
 * sin respuesta con su cédula) y los avisos:
 *  - "Enviar resumen a RRHH": la lista de pendientes a RRHH_CORREO_FORMULARIOS.
 *    También sale solo cada día desde 2 días después de publicado.
 *  - "Notificar pendientes": un recordatorio con el enlace a cada pendiente
 *    (exige "editar").
 * Solo funciona si la cédula se valida contra los colaboradores.
 */
export const PanelPendientes = ({ formulario }) => {
  const { theme } = useTheme();
  const { puedeCrear } = usePermisosFormularios();
  const [busqueda, setBusqueda] = useState("");
  const [enviando, setEnviando] = useState(null);
  const [confirmar, setConfirmar] = useState(false);

  const { datos, cargando, error, recargar } = useConsulta(
    ({ signal }) => ObtenerSeguimientoFormulario(formulario.id, { signal }),
    [formulario.id]
  );

  const filtrados = useMemo(() => {
    const lista = datos?.pendientes ?? [];
    const texto = busqueda.trim().toLowerCase();
    if (!texto) return lista;
    return lista.filter((p) =>
      [p.nombreCompleto, p.cedula, p.empresa, p.area].some((v) => (v ?? "").toLowerCase().includes(texto))
    );
  }, [datos, busqueda]);

  const ejecutar = async (tipo) => {
    setEnviando(tipo);
    try {
      const r = tipo === "resumen" ? await EnviarResumenPendientes(formulario.id) : await NotificarPendientes(formulario.id);
      if (r?.fallidos > 0) toast.warning(r.mensaje);
      else toast.success(r?.mensaje ?? "Enviado.");
      recargar();
    } catch (e) {
      toast.error(e.message);
    } finally {
      setEnviando(null);
    }
  };

  if (cargando) {
    return (
      <Tarjeta>
        <LoaderUI text="Calculando pendientes…" height="200px" />
      </Tarjeta>
    );
  }

  if (error) {
    return (
      <Tarjeta>
        <Vacio>
          <span>{error}</span>
          <ButtonUI text="Reintentar" iconLeft="FaArrowsRotate" onClick={recargar} />
        </Vacio>
      </Tarjeta>
    );
  }

  if (!datos.disponible) {
    return <Aviso $tono="info">{datos.motivo}</Aviso>;
  }

  const pendientes = datos.pendientes.length;
  const sinCorreo = datos.pendientes.filter((p) => !p.correo).length;
  const porcentaje = datos.total ? Math.round((datos.respondidos / datos.total) * 100) : 0;
  const abierto = formulario.estado === "publicado" && new Date(formulario.fechaFin) > new Date();

  return (
    <>
      <Tarjeta>
        <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "space-between", gap: 12 }}>
          <Avance style={{ flex: "1 1 260px" }}>
            <span>
              {datos.respondidos} de {datos.total} colaboradores respondieron ({porcentaje}%) · faltan {pendientes}
            </span>
            <BarraAvance $porcentaje={porcentaje} aria-hidden="true">
              <span />
            </BarraAvance>
            <TextoTenue>
              {datos.empresasObjetivo?.length
                ? "Alcance: solo las empresas elegidas en el formulario."
                : "Alcance: todos los colaboradores activos del grupo."}{" "}
              El resumen a RRHH sale solo cada día desde 2 días después de publicado, mientras falte alguien.
            </TextoTenue>
          </Avance>
          <Acciones>
            <ButtonUI text="Actualizar" iconLeft="FaArrowsRotate" variant="outlined" onClick={recargar} />
            <ButtonUI
              text={enviando === "resumen" ? "Enviando…" : "Enviar resumen a RRHH"}
              iconLeft="FaEnvelope"
              variant="outlined"
              onClick={() => ejecutar("resumen")}
              disabled={!abierto || pendientes === 0 || Boolean(enviando)}
            />
            {puedeCrear && (
              <ButtonUI
                text={enviando === "recordatorio" ? "Enviando…" : "Notificar pendientes"}
                iconLeft="FaPaperPlane"
                onClick={() => setConfirmar(true)}
                disabled={!abierto || pendientes - sinCorreo === 0 || Boolean(enviando)}
              />
            )}
          </Acciones>
        </div>
        {!abierto && (
          <Aviso $tono="info" style={{ marginTop: 12 }}>
            El formulario no está abierto para respuestas: los avisos están desactivados.
          </Aviso>
        )}
      </Tarjeta>

      <Tarjeta $sinRelleno>
        {pendientes === 0 ? (
          <Vacio>
            <CirculoIcono $tono="exito">
              <IconUI name="FaCircleCheck" size={26} color={theme?.colors?.success} />
            </CirculoIcono>
            <span>Todos los colaboradores del alcance ya respondieron.</span>
          </Vacio>
        ) : (
          <>
            <div style={{ padding: 12 }}>
              <CampoBusqueda style={{ maxWidth: 360 }}>
                <IconUI name="FaMagnifyingGlass" size={14} color={theme?.colors?.textSecondary} />
                <input
                  value={busqueda}
                  onChange={(e) => setBusqueda(e.target.value)}
                  placeholder="Buscar por nombre, cédula, empresa o área"
                />
              </CampoBusqueda>
            </div>
            <TablaScroll>
              <Tabla>
                <thead>
                  <tr>
                    <Th>Colaborador</Th>
                    <Th>Cédula</Th>
                    <Th>Empresa</Th>
                    <Th>Área</Th>
                    <Th>Correo</Th>
                  </tr>
                </thead>
                <tbody>
                  {filtrados.map((p) => (
                    <tr key={p.personaId}>
                      <Td style={{ fontWeight: 600 }}>{p.nombreCompleto}</Td>
                      <Td>{p.cedula}</Td>
                      <Td>{p.empresa}</Td>
                      <Td>{p.area}</Td>
                      <Td style={{ color: p.correo ? undefined : theme?.colors?.error }}>
                        {p.correo ?? "Sin correo"}
                      </Td>
                    </tr>
                  ))}
                </tbody>
              </Tabla>
            </TablaScroll>
          </>
        )}
      </Tarjeta>

      {datos.ultimosEnvios.length > 0 && (
        <Tarjeta>
          <TituloSeccion style={{ fontSize: 15, marginBottom: 8 }}>Últimos avisos</TituloSeccion>
          <TablaScroll>
            <Tabla>
              <thead>
                <tr>
                  <Th>Fecha</Th>
                  <Th>Tipo</Th>
                  <Th>Resultado</Th>
                  <Th>Por</Th>
                </tr>
              </thead>
              <tbody>
                {datos.ultimosEnvios.map((e) => (
                  <tr key={`${e.creadoEn}-${e.tipo}`}>
                    <Td>{formatoFechaHora(e.creadoEn)}</Td>
                    <Td>{TIPO_ENVIO[e.tipo] ?? e.tipo}</Td>
                    <Td style={{ color: e.exitoso ? undefined : theme?.colors?.error }}>{e.mensaje}</Td>
                    <Td>{e.disparadoPor === "sistema" ? "Automático" : e.disparadoPor}</Td>
                  </tr>
                ))}
              </tbody>
            </Tabla>
          </TablaScroll>
        </Tarjeta>
      )}

      <ModalConfirmacionUI
        isOpen={confirmar}
        onClose={() => setConfirmar(false)}
        onConfirm={async () => {
          setConfirmar(false);
          await ejecutar("recordatorio");
        }}
        title="Notificar pendientes"
        message={
          `Se enviará un recordatorio con el enlace del formulario a ${pendientes - sinCorreo} colaborador(es).` +
          (sinCorreo ? ` ${sinCorreo} no tienen correo registrado y no recibirán nada.` : "")
        }
        confirmText="Enviar recordatorios"
      />
    </>
  );
};

export default PanelPendientes;
