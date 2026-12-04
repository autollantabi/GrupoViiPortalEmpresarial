import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { toast } from "react-toastify";
import styled from "styled-components";
import { useTheme } from "context/ThemeContext";
import { useAuthContext } from "context/authContext";
import { ContainerUI } from "components/UI/Components/ContainerUI";
import { TextUI } from "components/UI/Components/TextUI";
import { ButtonUI } from "components/UI/Components/ButtonUI";
import { IconUI } from "components/UI/Components/IconsUI";
import { ModalUI } from "components/UI/Components/ModalUI";
import {
  aprobarRevisionImagenMDM,
  getImagenRevisionMDM,
  getRevisionesPendientesMDM,
  getRevisionesRechazadasMDM,
  quitarArticuloRevisionImagenMDM,
  rechazarRevisionImagenMDM,
  reemplazarImagenRechazadaMDM,
  reenviarRevisionImagenMDM,
  nuevaVersionImagen,
} from "services/mdmImagenesService";
import { puedeEditarRecurso, tieneRolEnRecurso } from "utils/permisosRecurso";
import {
  CirculoIcono,
  Contenedor,
  Encabezado,
  Fila,
  PantallaCarga,
  Tabla,
  TarjetaFlexible,
  Td,
  Th,
  Vacio,
} from "../AdministracionProductos/compartido";

const RECURSO_REVISION = "mdm.imagenesrevision";
const RECURSO_IMAGENES = "mdm.imagenes";
const ID_ROL_JEFATURA = 1;
const MAX_MOTIVO = 255;

/* ----------------------- Estilos ----------------------- */

const Cuerpo = styled.div`
  flex: 1;
  min-height: 0;
  display: flex;
  gap: 20px;
  padding: 16px;
  overflow: hidden;

  @media (max-width: 900px) {
    flex-direction: column;
    overflow: auto;
  }
`;

const ColumnaImagen = styled.div`
  flex: 0 0 42%;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 10px;
`;

const MarcoImagen = styled.div`
  flex: 1;
  min-height: 260px;
  display: flex;
  align-items: center;
  justify-content: center;
  border: 1px solid ${({ theme }) => theme.colors.border};
  border-radius: 10px;
  background: #f3f4f6;
  overflow: hidden;

  img {
    max-width: 100%;
    max-height: 100%;
    object-fit: contain;
  }
`;

const RutaTemporal = styled.div`
  font-family: monospace;
  font-size: 12px;
  word-break: break-all;
  padding: 6px 8px;
  border-radius: 6px;
  border: 1px dashed ${({ theme }) => theme.colors.border};
  color: ${({ theme }) => theme.colors.textSecondary};
`;

const ColumnaEmpresas = styled.div`
  flex: 1;
  min-width: 0;
  min-height: 0;
  display: flex;
  flex-direction: column;
  gap: 10px;
`;

const ScrollTabla = styled.div`
  flex: 1;
  min-height: 0;
  overflow-y: auto;
  border: 1px solid ${({ theme }) => theme.colors.border};
  border-radius: 10px;
  background: ${({ theme }) => theme.colors.backgroundCard};
`;

/* Fila que separa los artículos de cada empresa */
const FilaEmpresa = styled.td`
  padding: 8px 10px;
  font-weight: 700;
  font-size: 13px;
  background: ${({ theme }) => theme.colors.primary}14;
  color: ${({ theme }) => theme.colors.primary};
  border-bottom: 1px solid ${({ theme }) => theme.colors.border};
`;

const BotonQuitar = styled.button`
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 26px;
  height: 26px;
  border-radius: 6px;
  border: 1px solid ${({ theme }) => theme.colors.error}66;
  background: transparent;
  color: ${({ theme }) => theme.colors.error};
  cursor: pointer;

  &:hover:not(:disabled) {
    background: ${({ theme }) => theme.colors.error}1a;
  }
  &:disabled {
    opacity: 0.35;
    cursor: not-allowed;
  }
`;

const CabeceraImagen = styled.div`
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
`;

const CajaMotivo = styled.div`
  padding: 10px 12px;
  border-radius: 8px;
  border: 1px solid ${({ theme }) => theme.colors.error}55;
  background: ${({ theme }) => theme.colors.error}10;
  display: flex;
  flex-direction: column;
  gap: 4px;
  white-space: pre-wrap;
  word-break: break-word;
`;

const BarraInferior = styled.div`
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 12px;
  padding: 12px 16px;
  border-top: 1px solid ${({ theme }) => theme.colors.border};
`;

const Navegacion = styled.div`
  display: flex;
  align-items: center;
  gap: 10px;
`;

const Acciones = styled.div`
  display: flex;
  align-items: center;
  gap: 10px;
  margin-left: auto;
`;

const AreaMotivo = styled.textarea`
  width: 100%;
  min-height: 120px;
  box-sizing: border-box;
  resize: vertical;
  padding: 10px;
  font: inherit;
  border-radius: 8px;
  border: 1px solid ${({ theme }) => theme.colors.border};
  background: ${({ theme }) => theme.colors.backgroundCard};
  color: ${({ theme }) => theme.colors.text};

  &:focus {
    outline: none;
    border-color: ${({ theme }) => theme.colors.primary};
  }
`;

const formatearFecha = (valor) => {
  if (!valor) return "";
  const fecha = new Date(valor);
  return Number.isNaN(fecha.getTime()) ? "" : fecha.toLocaleString("es-EC");
};

/* ----------------------- Pantalla ----------------------- */

/** Revisión de imágenes (solo Jefatura): se muestra una a una con los artículos a los que aplicaría. */
function RevisionImagenes({ modo = "pendientes" }) {
  const rechazadas = modo === "rechazadas";
  const navigate = useNavigate();
  const { theme } = useTheme();
  const { user } = useAuthContext();
  const esJefatura = useMemo(() => tieneRolEnRecurso(user, RECURSO_REVISION, ID_ROL_JEFATURA), [user]);
  /* Pendientes: solo Jefatura. Rechazadas: quien puede editar imágenes (o Jefatura) */
  const tieneAcceso = useMemo(
    () => (rechazadas ? esJefatura || puedeEditarRecurso(user, RECURSO_IMAGENES) : esJefatura),
    [rechazadas, esJefatura, user]
  );
  const inputImagenRef = useRef(null);
  const [versionImagen, setVersionImagen] = useState(() => nuevaVersionImagen());
  const [modalReenvio, setModalReenvio] = useState(false);
  const [articuloAQuitar, setArticuloAQuitar] = useState(null); // { empresa, codigo, nombre }

  const [page, setPage] = useState(1);
  const [revision, setRevision] = useState(null);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(false);
  const [srcImagen, setSrcImagen] = useState(null);
  const [errorImagen, setErrorImagen] = useState(false);

  const [procesando, setProcesando] = useState(false);
  const [modalRechazo, setModalRechazo] = useState(false);
  const [motivo, setMotivo] = useState("");

  const cargar = useCallback(
    async (paginaDeseada) => {
      setLoading(true);
      setError(false);
      try {
        const data = await (rechazadas ? getRevisionesRechazadasMDM : getRevisionesPendientesMDM)({
          page: paginaDeseada,
          size: 1,
        });
        const totalPendientes = data?.Paginacion?.total || 0;

        /* Si ya no existe esa página (p. ej. era la última y se resolvió) se retrocede a la última */
        if (totalPendientes > 0 && !(data?.Items || []).length && paginaDeseada > 1) {
          setPage(Math.min(paginaDeseada - 1, totalPendientes));
          return;
        }
        setTotal(totalPendientes);
        setRevision((data?.Items || [])[0] || null);
      } catch (err) {
        console.error("Error al consultar las imágenes por revisar:", err);
        setRevision(null);
        setTotal(0);
        setError(true);
        toast.error(err?.response?.data?.message || "No se pudo obtener las imágenes por revisar");
      } finally {
        setLoading(false);
      }
    },
    [rechazadas]
  );

  useEffect(() => {
    if (tieneAcceso) cargar(page);
  }, [tieneAcceso, page, cargar]);

  /* La imagen temporal se lee a través del backend (SharePoint no tiene URL pública) */
  useEffect(() => {
    let url = null;
    let cancelado = false;
    setSrcImagen(null);
    setErrorImagen(false);
    if (!revision) return undefined;

    getImagenRevisionMDM(revision.ID, versionImagen)
      .then((blob) => {
        if (cancelado) return;
        url = URL.createObjectURL(blob);
        setSrcImagen(url);
      })
      .catch(() => {
        if (!cancelado) setErrorImagen(true);
      });

    return () => {
      cancelado = true;
      if (url) URL.revokeObjectURL(url);
    };
  }, [revision, versionImagen]);

  /* ------------------------- Acciones ------------------------- */

  const aprobar = async () => {
    if (!revision || procesando) return;
    setProcesando(true);
    try {
      await aprobarRevisionImagenMDM(revision.ID);
      toast.success("Imagen aprobada y publicada en los artículos");
      await cargar(page);
    } catch (err) {
      console.error("Error al aprobar la imagen:", err);
      toast.error(err?.response?.data?.message || "No se pudo aprobar la imagen");
    } finally {
      setProcesando(false);
    }
  };

  const pedirNuevaImagen = () => {
    inputImagenRef.current.value = "";
    inputImagenRef.current.click();
  };

  const alElegirNuevaImagen = async (e) => {
    const archivo = e.target.files?.[0];
    if (!archivo || !revision) return;
    if (archivo.type !== "image/png" && archivo.type !== "image/webp") {
      toast.error("Solo se permiten imágenes PNG o WebP");
      return;
    }
    setProcesando(true);
    try {
      await reemplazarImagenRechazadaMDM(revision.ID, archivo);
      toast.success("Imagen actualizada");
      /* Decimal nuevo: evita ver la imagen anterior guardada en caché */
      setVersionImagen(nuevaVersionImagen());
      await cargar(page);
    } catch (err) {
      console.error("Error al actualizar la imagen:", err);
      toast.error(err?.response?.data?.message || "No se pudo actualizar la imagen");
    } finally {
      setProcesando(false);
    }
  };

  const quitarArticulo = async () => {
    if (!revision || !articuloAQuitar || procesando) return;
    const { empresa, codigo } = articuloAQuitar;
    setArticuloAQuitar(null);
    setProcesando(true);
    try {
      await quitarArticuloRevisionImagenMDM(revision.ID, { empresa, codigo });
      toast.success("Artículo removido de la imagen");
      await cargar(page);
    } catch (err) {
      console.error("Error al remover el artículo:", err);
      toast.error(err?.response?.data?.message || "No se pudo remover el artículo");
    } finally {
      setProcesando(false);
    }
  };

  const reenviar = async () => {
    if (!revision || procesando) return;
    setModalReenvio(false);
    setProcesando(true);
    try {
      await reenviarRevisionImagenMDM(revision.ID);
      toast.success("Imagen enviada a revisión");
      await cargar(page);
    } catch (err) {
      console.error("Error al enviar la imagen a revisión:", err);
      toast.error(err?.response?.data?.message || "No se pudo enviar la imagen a revisión");
    } finally {
      setProcesando(false);
    }
  };

  const abrirRechazo = () => {
    setMotivo("");
    setModalRechazo(true);
  };

  const rechazar = async () => {
    const texto = motivo.trim();
    if (!texto) {
      toast.warn("Escriba el motivo del rechazo");
      return;
    }
    setProcesando(true);
    try {
      await rechazarRevisionImagenMDM(revision.ID, texto);
      toast.success("Imagen rechazada");
      setModalRechazo(false);
      await cargar(page);
    } catch (err) {
      console.error("Error al rechazar la imagen:", err);
      toast.error(err?.response?.data?.message || "No se pudo rechazar la imagen");
    } finally {
      setProcesando(false);
    }
  };

  /* ------------------------- Contenido ------------------------- */

  const renderContenido = () => {
    if (!tieneAcceso) {
      return (
        <Vacio>
          <CirculoIcono $color={theme.colors.error}>
            <IconUI name="FaBan" size={28} color={theme.colors.error} />
          </CirculoIcono>
          <TextUI weight="bold">Acceso restringido</TextUI>
          <TextUI color={theme.colors.textSecondary}>{rechazadas
              ? "No tiene permiso para ver las imágenes rechazadas."
              : "Solo el rol Jefatura puede revisar imágenes."}
          </TextUI>
        </Vacio>
      );
    }

    if (loading && !revision) {
      return (
        <Vacio>
          <CirculoIcono $color={theme.colors.primary}>
            <IconUI name="FaSpinner" size={28} color={theme.colors.primary} />
          </CirculoIcono>
          <TextUI weight="bold">Cargando imágenes por revisar...</TextUI>
        </Vacio>
      );
    }

    if (error) {
      return (
        <Vacio>
          <CirculoIcono $color={theme.colors.error}>
            <IconUI name="FaTriangleExclamation" size={28} color={theme.colors.error} />
          </CirculoIcono>
          <TextUI weight="bold">No se pudo cargar la información</TextUI>
          <ButtonUI text="Reintentar" iconLeft="FaRotateRight" onClick={() => cargar(page)} />
        </Vacio>
      );
    }

    if (!revision) {
      return (
        <Vacio>
          <CirculoIcono>
            <IconUI name="FaCircleCheck" size={28} color={theme.colors.primary} />
          </CirculoIcono>
          <TextUI weight="bold">
            {rechazadas ? "No hay imágenes rechazadas" : "No hay imágenes pendientes de revisión"}
          </TextUI>
        </Vacio>
      );
    }

    const totalArticulos = (revision.Empresas || []).reduce((suma, g) => suma + g.Articulos.length, 0);

    return (
      <>
        <Cuerpo>
          <ColumnaImagen>
            <CabeceraImagen>
              <TextUI weight="bold">{rechazadas ? "Imagen rechazada" : "Imagen a revisar"}</TextUI>
              {rechazadas && (
                <ButtonUI
                  iconLeft="FaPenToSquare"
                  variant="outlined"
                  onClick={pedirNuevaImagen}
                  disabled={procesando}
                  aria-label="Cambiar imagen"
                />
              )}
            </CabeceraImagen>
            <MarcoImagen theme={theme}>
              {srcImagen && <img src={srcImagen} alt="Imagen pendiente de revisión" />}
              {!srcImagen && !errorImagen && <IconUI name="FaSpinner" size={26} color="#9ca3af" />}
              {errorImagen && <IconUI name="FaFileImage" size={40} color="#9ca3af" />}
            </MarcoImagen>
            <RutaTemporal theme={theme}>{revision.TEMP_PATH}</RutaTemporal>
            <TextUI size="12px" color={theme.colors.textSecondary}>
              Creación {formatearFecha(revision.FECHA_CREACION)}
            </TextUI>
            {rechazadas && (
              <CajaMotivo theme={theme}>
                <TextUI weight="bold" color={theme.colors.error}>
                  Motivo Rechazo
                </TextUI>
                <TextUI>{revision.MOTIVO_RECHAZADO || "—"}</TextUI>
                <TextUI size="12px" color={theme.colors.textSecondary}>
                  {formatearFecha(revision.FECHA_RECHAZADO)}
                </TextUI>
              </CajaMotivo>
            )}
          </ColumnaImagen>

          <ColumnaEmpresas>
            <TextUI weight="bold">Se aplicará a estos artículos</TextUI>
            <ScrollTabla theme={theme}>
              <Tabla>
                <thead>
                  <tr>
                    <Th>Código SAP</Th>
                    <Th>Nombre</Th>
                    <Th>Diseño</Th>
                    <Th $ancho="44px" />
                  </tr>
                </thead>
                <tbody>
                  {(revision.Empresas || []).map((grupo) => (
                    <React.Fragment key={grupo.EMPRESA}>
                      <tr>
                        <FilaEmpresa theme={theme} colSpan={4}>
                          {grupo.EMPRESA} · {grupo.Articulos.length} artículo{grupo.Articulos.length === 1 ? "" : "s"}
                        </FilaEmpresa>
                      </tr>
                      {grupo.Articulos.map((articulo, index) => (
                        <Fila key={`${grupo.EMPRESA}|${articulo.CODIGO}`} $par={index % 2 === 0}>
                          <Td>{articulo.CODIGO}</Td>
                          <Td $wrap>{articulo.NOMBRE || "—"}</Td>
                          <Td $wrap>{articulo.DISENIO || "—"}</Td>
                          <Td $align="center">
                            <BotonQuitar
                              theme={theme}
                              type="button"
                              disabled={procesando || totalArticulos <= 1}
                              onClick={() =>
                                setArticuloAQuitar({
                                  empresa: grupo.EMPRESA,
                                  codigo: articulo.CODIGO,
                                  nombre: articulo.NOMBRE,
                                })
                              }
                              title={
                                totalArticulos <= 1
                                  ? "La imagen debe aplicarse al menos a un artículo"
                                  : "Quitar este artículo de la imagen"
                              }
                            >
                              <IconUI name="FaXmark" size={13} color="currentColor" />
                            </BotonQuitar>
                          </Td>
                        </Fila>
                      ))}
                    </React.Fragment>
                  ))}
                </tbody>
              </Tabla>
            </ScrollTabla>
          </ColumnaEmpresas>
        </Cuerpo>

        <BarraInferior theme={theme}>
          <Navegacion>
            <ButtonUI
              iconLeft="FaArrowLeft"
              variant="outlined"
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              disabled={page <= 1 || loading || procesando}
            />
            <TextUI size="13px" color={theme.colors.textSecondary}>
              {page} de {total}
            </TextUI>
            <ButtonUI
              iconLeft="FaArrowRight"
              variant="outlined"
              onClick={() => setPage((p) => Math.min(total, p + 1))}
              disabled={page >= total || loading || procesando}
            />
          </Navegacion>

          <Acciones>
            {rechazadas ? (
              <ButtonUI
                text="Enviar a Revisión"
                iconLeft="FaPaperPlane"
                onClick={() => setModalReenvio(true)}
                disabled={procesando}
              />
            ) : (
              <>
                <ButtonUI
                  text="Rechazar"
                  iconLeft="FaXmark"
                  variant="outlined"
                  pcolor={theme.colors.error}
                  onClick={abrirRechazo}
                  disabled={procesando}
                />
                <ButtonUI text="Aprobar" iconLeft="FaCheck" onClick={aprobar} disabled={procesando} />
              </>
            )}
          </Acciones>
        </BarraInferior>
      </>
    );
  };

  return (
    <ContainerUI
      width="100%"
      height="100%"
      justifyContent="flex-start"
      alignItems="flex-start"
      style={{ padding: 0, overflow: "hidden" }}
    >
      <Contenedor theme={theme}>
        <Encabezado>
          <TextUI weight="bold" size="22px">
            {rechazadas ? "Imágenes rechazadas" : "Revisión de imágenes"}
          </TextUI>
          {tieneAcceso && total > 0 && (
            <TextUI color={theme.colors.textSecondary}>
              {total} {rechazadas ? `rechazada${total === 1 ? "" : "s"}` : `pendiente${total === 1 ? "" : "s"}`}
            </TextUI>
          )}
          {rechazadas && (
            <ButtonUI
              text="Volver"
              iconLeft="FaArrowLeft"
              variant="outlined"
              onClick={() => navigate("/mdm/imagenes")}
              style={{ marginLeft: "auto" }}
            />
          )}
        </Encabezado>

        <TarjetaFlexible theme={theme}>{renderContenido()}</TarjetaFlexible>
      </Contenedor>

      <ModalUI
        isOpen={modalRechazo}
        onClose={() => !procesando && setModalRechazo(false)}
        title="Rechazar imagen"
        maxWidth="520px"
        width="90%"
        saveText="Rechazar"
        cancelText="Cancelar"
        saveButtonColor={theme.colors.error}
        onSave={rechazar}
        closeOnOverlayClick={false}
      >
        <TextUI size="13px" color={theme.colors.textSecondary}>
          Indique el motivo del rechazo. Se guardará junto a la imagen.
        </TextUI>
        <AreaMotivo
          theme={theme}
          value={motivo}
          maxLength={MAX_MOTIVO}
          placeholder="Motivo del rechazo..."
          onChange={(e) => setMotivo(e.target.value)}
        />
        <TextUI size="12px" color={theme.colors.textSecondary} style={{ textAlign: "right" }}>
          {motivo.length}/{MAX_MOTIVO}
        </TextUI>
      </ModalUI>

      <ModalUI
        isOpen={modalReenvio}
        onClose={() => setModalReenvio(false)}
        title="Enviar a revisión"
        maxWidth="460px"
        width="90%"
        saveText="Enviar"
        cancelText="Cancelar"
        onSave={reenviar}
        isAsync={false}
      >
        <TextUI>
          La imagen se enviará nuevamente a revisión. ¿Desea continuar?
        </TextUI>
      </ModalUI>

      <ModalUI
        isOpen={Boolean(articuloAQuitar)}
        onClose={() => setArticuloAQuitar(null)}
        title="Quitar artículo"
        maxWidth="480px"
        width="90%"
        saveText="Quitar"
        cancelText="Cancelar"
        saveButtonColor={theme.colors.error}
        onSave={quitarArticulo}
        isAsync={false}
      >
        <TextUI>
          La imagen ya no se aplicará a{" "}
          <strong>
            {articuloAQuitar?.codigo}
            {articuloAQuitar?.nombre ? ` · ${articuloAQuitar.nombre}` : ""}
          </strong>{" "}
          ({articuloAQuitar?.empresa}). ¿Desea continuar?
        </TextUI>
      </ModalUI>

      <input
        ref={inputImagenRef}
        type="file"
        accept="image/png,image/webp,.png,.webp"
        style={{ display: "none" }}
        onChange={alElegirNuevaImagen}
      />

      {/* Bloquea la pantalla mientras se publica la imagen en los storages */}
      <PantallaCarga visible={procesando && !modalRechazo} mensaje="Procesando..." />
    </ContainerUI>
  );
}

export default RevisionImagenes;
