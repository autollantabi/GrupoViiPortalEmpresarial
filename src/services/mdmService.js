import { axiosInstanceNew } from "config/axiosConfig";

/**
 * Procesa una lista de descripciones de llantas.
 * @param {Array<string>} descripciones - Arreglo de descripciones a procesar
 * @returns {Promise<Array>} - Arreglo con la data procesada
 */
export const parseLlantas = async (descripciones, lineaNegocio) => {
    try {

        const response = await axiosInstanceNew.post(`/mdm/parse-llantas/${lineaNegocio}`, {
            descripciones
        });

        if (response.data && response.data.status === "Ok!") {
            return response.data.data;
        }
        return [];
    } catch (error) {
        console.error("Error en parseLlantas:", error);
        throw error;
    }
};

/** 
 * Obtiene los ítems pendientes según el rol y línea de negocio.
 * @param {number} idRolPrincipal - ID del rol del usuario
 * @param {string} linea - Línea de negocio (LLANTAS, LUBRICANTES, etc)
 * @returns {Promise<Array>}
 */
export const getItemsByRole = async (idRolPrincipal, linea) => {
    try {
        const response = await axiosInstanceNew.get(`/mdm/items/${linea}`, {
            params: { idRolPrincipal }
        });
        if (response.data && response.data.status === "Ok!") {
            return response.data.data;
        }
        return [];
    } catch (error) {
        console.error("Error en getItemsByRole:", error);
        throw error;
    }
};


/**
 * Crea un ítem nuevo (específico para Rol 5).
 * @param {Object} item - Datos del ítem mapeados
 * @returns {Promise<any>}
 */
export const saveItemRole5 = async (item) => {
    try {
        const response = await axiosInstanceNew.post("/mdm/items", item);
        return response.data;
    } catch (error) {
        console.error("Error en saveItemRole5:", error);
        throw error;
    }
};

/**
 * Crea varios ítems nuevos en un solo request (específico para Rol 5).
 * El backend guarda todos los ítems y envía UNA sola notificación por correo listando
 * todos, en vez de una por ítem. Para HERRAMIENTAS sincroniza a SAP de inmediato (todos
 * los ítems en un solo llamado); LLANTAS/LUBRICANTES no se sincronizan hasta la
 * aprobación de Jefatura.
 * @param {Array<Object>} items - Ítems mapeados, mismo shape que `saveItemRole5`
 * @returns {Promise<{status:string, message:string, data:Array, errors?:Array, sapSync?:Object}>}
 */
export const saveItemsRole5Bulk = async (items) => {
    try {
        const response = await axiosInstanceNew.post("/mdm/items/bulk", { items });
        return response.data;
    } catch (error) {
        console.error("Error en saveItemsRole5Bulk:", error);
        throw error;
    }
};

/**
 * Actualiza un ítem (específico para Rol 3).
 * @param {Object} item - Datos del ítem mapeados
 * @returns {Promise<any>}
 */
export const patchItemRole3 = async (item) => {
    try {
        const response = await axiosInstanceNew.patch("/mdm/items", item);
        return response.data;
    } catch (error) {
        console.error("Error en patchItemRole3:", error);
        throw error;
    }
};

/**
 * Autoguardado silencioso de campos sueltos de un ítem mientras el rol los va completando (ej. el
 * Técnico de Herramientas): solo escribe los campos indicados. No avanza de fase ni notifica, y no
 * devuelve respuesta ni muestra mensajes: si falla se ignora, y el siguiente cambio (o el envío a
 * revisión, que manda todos los campos) lo vuelve a intentar.
 * @param {string} lineaNegocio - Ej. "HERRAMIENTAS"
 * @param {number} itemId - ID del ítem
 * @param {Object} campos - Campos en formato del backend, ej. { GRUPO: "X", SUBGRUPO: "" }
 */
export const autoguardarItemMDM = (lineaNegocio, itemId, campos) => {
    axiosInstanceNew
        .patch("/mdm/items", { ID: itemId, LINEA_NEGOCIO: lineaNegocio, ...campos })
        .catch((error) => console.debug("Autoguardado MDM no realizado:", error?.message));
};

/**
 * Actualiza varios ítems en un solo request (avance de fase / reenvío tras rechazo).
 * El backend agrupa los ítems que avanzan a la misma fase (y los reenviados tras
 * rechazo) y envía UNA sola notificación por grupo listando todos sus ítems, en vez de
 * una por ítem.
 * @param {Array<Object>} items - Ítems mapeados, mismo shape que `patchItemRole3`
 * @returns {Promise<{status:string, message:string, data:null, errors?:Array}>}
 */
export const patchItemsRole3Bulk = async (items) => {
    try {
        const response = await axiosInstanceNew.patch("/mdm/items/bulk", { items });
        return response.data;
    } catch (error) {
        console.error("Error en patchItemsRole3Bulk:", error);
        throw error;
    }
};

/**
 * Rechaza una fase específica de un ítem (utilizado por Rol 1).
 * @param {number} itemId - ID del ítem
 * @param {Object} payload - { FASE, RECHAZO, MOTIVO_RECHAZO }
 * @returns {Promise<any>}
 */
export const rejectItemPhase = async (itemId, linea, payload) => {
    try {
        const response = await axiosInstanceNew.patch(`/mdm/items/${linea}/${itemId}/fases/rechazo`, payload);
        return response.data;
    } catch (error) {
        console.error("Error en rejectItemPhase:", error);
        throw error;
    }
};

/**
 * Sube imágenes PNG y WebP a un ítem.
 * @param {number|string} id - ID del ítem
 * @param {string} marca - Marca del ítem
 * @param {string} diseño - Diseño del ítem
 * @param {File} imagenPng - Archivo de imagen PNG
 * @param {File} imagenWebp - Archivo de imagen WebP
 * @returns {Promise<any>}
 */
export const uploadItemImages = async (lineaNegocio, id, marca, diseño, imagenPng, imagenWebp) => {
    try {
        const formData = new FormData();
        formData.append("ID", id);
        if (marca) formData.append("MARCA", marca);
        if (diseño) formData.append("DISENIO", diseño);
        if (imagenPng) formData.append("imagenPng", imagenPng);
        if (imagenWebp) formData.append("imagenWebp", imagenWebp);
        // Replicamos la configuración de uploadToCloudflare que ya funciona en este proyecto
        const response = await axiosInstanceNew.post(`/mdm/items/upload-images/${lineaNegocio}`, formData, {
            headers: {
                "Content-Type": "multipart/form-data",
            },
        });
        return response.data;
    } catch (error) {
        console.error("Error en uploadItemImages:", error);
        throw error;
    }
};

/**
 * Sube imágenes a SharePoint (principalmente PNG, enviando WebP como null).
 * @param {string} lineaNegocio - Línea de negocio
 * @param {number|string} id - ID del ítem
 * @param {string} marca - Marca del ítem
 * @param {string} empresa - Empresa
 * @param {string} diseño - Diseño del ítem
 * @param {File} imagenPng - Archivo de imagen PNG
 * @param {File} imagenWebp - Archivo de imagen WebP (usualmente null)
 * @returns {Promise<any>}
 */
export const uploadItemImagesSharepoint = async (lineaNegocio, id, marca, empresa, diseño, imagenPng, imagenWebp) => {
    try {
        const formData = new FormData();
        formData.append("ID", id);
        if (marca) formData.append("MARCA", marca);
        if (empresa) formData.append("EMPRESA", empresa);
        if (diseño) formData.append("DISENIO", diseño);
        if (imagenPng) formData.append("imagenPng", imagenPng);
        if (imagenWebp) formData.append("imagenWebp", imagenWebp);
        const response = await axiosInstanceNew.post(`/mdm/items/upload-images-sharepoint/${lineaNegocio}`, formData, {
            headers: {
                "Content-Type": "multipart/form-data",
            },
        });
        return response.data;
    } catch (error) {
        console.error("Error en uploadItemImagesSharepoint:", error);
        throw error;
    }
};

/**
 * Verifica si el ítem ya tiene imagen (por su diseño/identificador, no por ítem individual) en
 * Cloudflare R2 (webp) y/o SharePoint (png), sin subir ningún archivo. El backend resuelve MARCA
 * y el identificador de imagen desde el propio ítem (DISEÑO para LLANTAS/LLANTAS_MOTO, o vía DWH
 * para LUBRICANTES/HERRAMIENTAS), así que solo hace falta el ID. Aplica a las 3 líneas de negocio.
 * @param {string} lineaNegocio - Línea de negocio (LLANTAS, LLANTAS_MOTO, LUBRICANTES, HERRAMIENTAS)
 * @param {number|string} id - ID del ítem
 * @returns {Promise<{webp: {exists: boolean, url: string|null}, png: {exists: boolean, url: string|null, previewUrl: string|null}}|null>}
 */
export const checkDesignImage = async (lineaNegocio, id) => {
    try {
        const response = await axiosInstanceNew.get(`/mdm/items/check-design-image/${lineaNegocio}`, {
            params: { ID: id }
        });
        if (response.data && response.data.status === "Ok!") {
            return response.data.data;
        }
        return null;
    } catch (error) {
        console.error("Error en checkDesignImage:", error);
        throw error;
    }
};

/**
 * Vincula a un ítem la imagen ya existente en storage para su mismo diseño/identificador (sin
 * volver a subir el archivo), cuando otro ítem con esa misma identidad ya la tiene cargada.
 * Aplica a las 3 líneas de negocio.
 * @param {string} lineaNegocio - Línea de negocio (LLANTAS, LLANTAS_MOTO, LUBRICANTES, HERRAMIENTAS)
 * @param {number|string} id - ID del ítem
 * @returns {Promise<any>}
 */
export const linkExistingItemImage = async (lineaNegocio, id) => {
    try {
        const response = await axiosInstanceNew.post(`/mdm/items/link-existing-image/${lineaNegocio}`, {
            ID: id,
        });
        return response.data;
    } catch (error) {
        console.error("Error en linkExistingItemImage:", error);
        throw error;
    }
};

/**
 * Obtiene los ítems del DWH por línea de negocio.
 * @param {string} lineaNegocio - Línea de negocio (LLANTAS, LUBRICANTES, etc)
 * @returns {Promise<Array>}
 */
export const getItemsDWHByLinea = async (lineaNegocio) => {
    try {
        const response = await axiosInstanceNew.get(`/mdm/itemsDWH/linea-negocio/${lineaNegocio}`);
        if (response.data && response.data.status === "Ok!") {
            return response.data.data;
        }
        return [];
    } catch (error) {
        console.error("Error en getItemsDWHByLinea:", error);
        throw error;
    }
};

/**
 * Crea un ítem a partir de la data del DWH.
 * @param {string} lineaNegocio - Línea de negocio (LLANTAS, LUBRICANTES, etc)
 * @param {number|string} codigoItem - El DIT_CODIGO del ítem en DWH
 * @returns {Promise<any>}
 */
export const createItemFromDWH = async (lineaNegocio, codigoItem) => {
    try {
        const response = await axiosInstanceNew.post(`/mdm/items/from-dwh/${lineaNegocio}/${codigoItem}`);
        return response.data;
    } catch (error) {
        console.error("Error en createItemFromDWH:", error);
        throw error;
    }
};

/**
 * Aprueba un ítem en el MDM (específico para Rol 1).
 * @param {number|string} id - ID del ítem
 * @returns {Promise<any>}
 */
export const approveItemMDM = async (id, linea) => {
    try {
        const response = await axiosInstanceNew.patch(`/mdm/items/${linea}/${id}/aprobado-mdm`, {
            APROBADO_MDM: true
        });
        return response.data;
    } catch (error) {
        console.error("Error en approveItemMDM:", error);
        throw error;
    }
};

/**
 * Obtiene el mapeo de marcas y partidas arancelarias desde el DWH.
 * @returns {Promise<Array>}
 */
export const getNeumaticosDWH = async () => {
    try {
        const response = await axiosInstanceNew.get("/dwh-postgres/neumaticos");
        if (response.data && response.data.status === "Ok!") {
            return response.data.data;
        }
        return [];
    } catch (error) {
        console.error("Error en getNeumaticosDWH:", error);
        throw error;
    }
};

/**
 * Obtiene las combinaciones de marca, proveedor y procedencia por empresa y línea de negocio,
 * desde core.dim_marca_proveedor_procedencia (DWH Postgres).
 * @returns {Promise<Array>}
 */
export const getMarcaProveedorProcedencia = async () => {
    try {
        const response = await axiosInstanceNew.get("/dwh-postgres/marca-proveedor-procedencia");
        if (response.data && response.data.status === "Ok!") {
            return response.data.data;
        }
        return [];
    } catch (error) {
        console.error("Error en getMarcaProveedorProcedencia:", error);
        throw error;
    }
};

/**
 * Obtiene el catálogo de empresas desde core.dim_empresas (DWH Postgres).
 * @returns {Promise<Array>}
 */
export const getEmpresasDWH = async () => {
    try {
        const response = await axiosInstanceNew.get("/dwh-postgres/empresas");
        if (response.data && response.data.status === "Ok!") {
            return response.data.data;
        }
        return [];
    } catch (error) {
        console.error("Error en getEmpresasDWH:", error);
        throw error;
    }
};

/**
 * Obtiene el catálogo de colores de letra para Llantas/Llantas Moto, desde
 * portal_empresarial.color_letra_llanta (DWH Postgres).
 * @returns {Promise<Array>}
 */
export const getColorLetraLlanta = async () => {
    try {
        const response = await axiosInstanceNew.get("/dwh-postgres/color-letra-llanta");
        if (response.data && response.data.status === "Ok!") {
            return response.data.data;
        }
        return [];
    } catch (error) {
        console.error("Error en getColorLetraLlanta:", error);
        throw error;
    }
};

/**
 * Obtiene los artículos activos del MDM de Llantas (portal_empresarial.items_llantas),
 * en orden de creación ascendente, para hidratar LlantasCreacionArticulos.jsx.
 * @returns {Promise<Array>}
 */
export const getItemsLlantas = async () => {
    try {
        const response = await axiosInstanceNew.get("/mdm/items-llantas");
        if (response.data && response.data.status === "Ok!") {
            return response.data.data;
        }
        return [];
    } catch (error) {
        console.error("Error en getItemsLlantas:", error);
        throw error;
    }
};

/**
 * Guarda en lote los artículos del MDM de Llantas. Las líneas inválidas no impiden
 * que el resto del lote se guarde: vienen reportadas en la respuesta (`errors`, por
 * índice dentro de `items`).
 * @param {Array<Object>} items
 * @returns {Promise<{ creados: Array, errors: Array }>}
 */
export const guardarItemsLlantas = async (items) => {
    try {
        const response = await axiosInstanceNew.post("/mdm/items-llantas", { items });
        return {
            creados: response.data?.data || [],
            errors: response.data?.errors || [],
        };
    } catch (error) {
        const data = error?.response?.data;
        if (data) {
            return { creados: data.data || [], errors: data.errors || [], message: data.message };
        }
        console.error("Error en guardarItemsLlantas:", error);
        throw error;
    }
};

/**
 * Guarda cada artículo (igual que guardarItemsLlantas) y además avanza su fase: a
 * Técnico si no estaba rechazado, o de vuelta a la fase que lo rechazó si sí lo
 * estaba (se da por resuelto el motivo de rechazo).
 * @param {Array<Object>} items
 * @returns {Promise<{ creados: Array, errors: Array }>}
 */
export const enviarARevisionLlantas = async (items) => {
    try {
        const response = await axiosInstanceNew.post("/mdm/items-llantas/enviar-a-revision", { items });
        return {
            creados: response.data?.data || [],
            errors: response.data?.errors || [],
        };
    } catch (error) {
        const data = error?.response?.data;
        if (data) {
            return { creados: data.data || [], errors: data.errors || [], message: data.message };
        }
        console.error("Error en enviarARevisionLlantas:", error);
        throw error;
    }
};

/**
 * Obtiene los artículos activos del MDM de Llantas que están en la fase Técnico,
 * para hidratar LlantasRevisionTecnica.jsx.
 * @returns {Promise<Array>}
 */
export const getItemsLlantasTecnico = async () => {
    try {
        const response = await axiosInstanceNew.get("/mdm/items-llantas-tecnico");
        if (response.data && response.data.status === "Ok!") {
            return response.data.data;
        }
        return [];
    } catch (error) {
        console.error("Error en getItemsLlantasTecnico:", error);
        throw error;
    }
};

/**
 * Guarda en lote los campos técnicos de los artículos en fase Técnico.
 * @param {Array<Object>} items
 * @returns {Promise<{ creados: Array, errors: Array }>}
 */
export const guardarItemsLlantasTecnico = async (items) => {
    try {
        const response = await axiosInstanceNew.post("/mdm/items-llantas-tecnico", { items });
        return {
            creados: response.data?.data || [],
            errors: response.data?.errors || [],
        };
    } catch (error) {
        const data = error?.response?.data;
        if (data) {
            return { creados: data.data || [], errors: data.errors || [], message: data.message };
        }
        console.error("Error en guardarItemsLlantasTecnico:", error);
        throw error;
    }
};

/**
 * Guarda cada artículo (igual que guardarItemsLlantasTecnico) y además avanza su
 * fase: a Marketing si no estaba rechazado, o de vuelta a la fase que lo rechazó si
 * sí lo estaba.
 * @param {Array<Object>} items
 * @returns {Promise<{ creados: Array, errors: Array }>}
 */
export const enviarASiguienteFaseTecnicoLlantas = async (items) => {
    try {
        const response = await axiosInstanceNew.post("/mdm/items-llantas-tecnico/enviar-siguiente-fase", { items });
        return {
            creados: response.data?.data || [],
            errors: response.data?.errors || [],
        };
    } catch (error) {
        const data = error?.response?.data;
        if (data) {
            return { creados: data.data || [], errors: data.errors || [], message: data.message };
        }
        console.error("Error en enviarASiguienteFaseTecnicoLlantas:", error);
        throw error;
    }
};

/**
 * Rechaza un artículo desde la fase Técnico: lo devuelve a Compras marcado como
 * rechazado, con el motivo ingresado.
 * @param {number} id
 * @param {string} motivo
 * @returns {Promise<Object>}
 */
export const rechazarItemTecnicoLlantas = async (id, motivo) => {
    try {
        const response = await axiosInstanceNew.post("/mdm/items-llantas-tecnico/rechazar", { ID: id, MOTIVO: motivo });
        return response.data?.data || null;
    } catch (error) {
        const data = error?.response?.data;
        if (data) {
            throw new Error(data.message || "Error al rechazar el artículo");
        }
        console.error("Error en rechazarItemTecnicoLlantas:", error);
        throw error;
    }
};

/**
 * Obtiene las características de los ítems (categorías, segmentos, aplicaciones, ejes).
 * @returns {Promise<Object>}
 */
export const getItemsCaracteristicas = async () => {
    try {
        const response = await axiosInstanceNew.get("/mdm/items-caracteristicas");
        if (response.data && response.data.status === "Ok!") {
            return response.data.data;
        }
        return {};
    } catch (error) {
        console.error("Error en getItemsCaracteristicas:", error);
        throw error;
    }
};

/**
 * Obtiene el código de marca del DWH.
 * @returns {Promise<any>}
 */
export const getCodigoMarca = async (companyName) => {
    try {
        const response = await axiosInstanceNew.get(`/dwh-postgres/codigo-marca/${companyName}`);
        return response.data;
    } catch (error) {
        console.error("Error al obtener codigo marca:", error);
        throw error;
    }
};

/**
 * Obtiene los tipos de unidades por empresa.
 * @param {string} companyName - Nombre de la empresa
 * @returns {Promise<any>}
 */
export const getTiposUnidades = async (companyName) => {
    try {
        const response = await axiosInstanceNew.get(`/mdm/tipos-unidades/${companyName}`);
        return response.data;
    } catch (error) {
        console.error("Error al obtener tipos de unidades:", error);
        throw error;
    }
};

/**
 * Obtiene los grupos de unidades por empresa.
 * @param {string} empresa - Nombre o ID de la empresa
 * @returns {Promise<any>}
 */
export const getGruposUnidades = async (empresa) => {
    try {
        const response = await axiosInstanceNew.get(`/mdm/grupos-unidades/${empresa}`);
        return response.data;
    } catch (error) {
        console.error("Error al obtener grupos de unidades:", error);
        throw error;
    }
};

/**
 * Obtiene los grupos de unidades alternativas por empresa e ID.
 * @param {string} empresa - Nombre o ID de la empresa
 * @param {number|string} id - ID
 * @returns {Promise<any>}
 */
export const getGruposUnidadesAlternativas = async (empresa, id) => {
    try {
        const response = await axiosInstanceNew.get(`/mdm/grupos-unidades-alternativas/${empresa}/${id}`);
        return response.data;
    } catch (error) {
        console.error("Error al obtener grupos de unidades alternativas:", error);
        throw error;
    }
};

/**
 * Sincroniza items aprobados hacia SAP: el front solo envía los IDs seleccionados,
 * el backend consulta los items, homologa los campos y llama al integrador SAP.
 * @param {string} lineaNegocio - LLANTAS | LUBRICANTES | HERRAMIENTAS
 * @param {Array<number>} ids - IDs de items del portal a sincronizar
 * @returns {Promise<Object>} - { LineaNegocio, Total, Exitosos, Fallidos, PorEmpresa, ItemsOmitidos }
 */
export const syncItemsToSap = async (lineaNegocio, ids) => {
    const response = await axiosInstanceNew.post(`/mdm/items/${lineaNegocio}/sync-sap`, { ids });
    return response.data;
};

/**
 * Obtiene (sin enviarlo) el request que se mandaría a SAP para un item del portal.
 * Si el item ya tiene CODIGO_SAP, `Modo` es ACTUALIZACION (flujo aún no implementado).
 * @param {string} lineaNegocio - HERRAMIENTAS (LLANTAS y LUBRICANTES aún responden 501)
 * @param {number} id - ID del item en el portal
 * @returns {Promise<Object>} - { Modo, ActualizacionImplementada, CodigoSap, Metodo, Endpoint, Body, Nota }
 */
export const getSapRequestItem = async (lineaNegocio, id) => {
    const response = await axiosInstanceNew.get(`/mdm/items/${lineaNegocio}/${id}/sap-request`);
    return response.data;
};

/**
 * Obtiene los grupos, subgrupos y tipos para Herramientas.
 * @returns {Promise<Array>}
 */
export const getGruposHerramientas = async () => {
    try {
        const response = await axiosInstanceNew.get('/mdm/grupos-herramientas/');
        return response.data?.data || [];
    } catch (error) {
        console.error("Error en getGruposHerramientas:", error);
        return [];
    }
};

/* ------------------------------------------------------------------ */
/* MDM de Clientes                                                     */
/* ------------------------------------------------------------------ */

/**
 * Listado paginado de los clientes del MDM.
 *
 * La paginación y los filtros los resuelve la base de datos: la tabla
 * portal_empresarial_dev.item_cliente puede crecer mucho y nunca se trae
 * completa al navegador.
 *
 * @param {Object} filtros
 * @param {number} [filtros.page=1] - Página solicitada (1 en adelante)
 * @param {number} [filtros.size=15] - Registros por página
 * @param {string} [filtros.empresa] - AUTOLLANTA | MAXXIMUNDO | STOX | IKONIX | AUTOMAX
 * @param {string} [filtros.estado] - PENDIENTE | APROBADO | RECHAZADO
 * @param {string} [filtros.busqueda] - Texto libre; busca por código o nombre
 * @param {string} [filtros.identificacion] - Número de identificación exacto (sin "C" inicial)
 * @param {string} [filtros.nombre] - Nombre del cliente; coincidencia parcial
 * @returns {Promise<{Paginacion: Object, Clientes: Array}>}
 */
export const getClientesMDM = async ({
    page = 1,
    size = 15,
    empresa = null,
    estado = null,
    busqueda = null,
    identificacion = null,
    nombre = null,
} = {}) => {
    try {
        const params = { page, size };
        if (empresa) params.empresa = empresa;
        if (estado) params.estado = estado;
        if (busqueda) params.busqueda = busqueda;
        if (identificacion) params.identificacion = identificacion;
        if (nombre) params.nombre = nombre;

        const response = await axiosInstanceNew.get("/mdm/clientes", { params });

        if (response.data && response.data.status === "Ok!") {
            return response.data.data;
        }
        return { Paginacion: null, Clientes: [] };
    } catch (error) {
        console.error("Error en getClientesMDM:", error);
        throw error;
    }
};

/**
 * Detalle de un cliente del MDM (cabecera + direcciones).
 * @param {number|string} id - ic_serial del cliente
 * @returns {Promise<Object|null>}
 */
export const getClienteMDM = async (id) => {
    try {
        const response = await axiosInstanceNew.get(`/mdm/clientes/${id}`);

        if (response.data && response.data.status === "Ok!") {
            return response.data.data;
        }
        return null;
    } catch (error) {
        console.error("Error en getClienteMDM:", error);
        throw error;
    }
};

/**
 * ¿Ya existe un cliente con ese código (C + identificación) en la empresa?
 * @param {string} empresa
 * @param {string} codigo - Con o sin la "C" inicial
 * @returns {Promise<{EXISTE: boolean, CLIENTE: ({ID: number, CODIGO: string, NOMBRE: string, ESTADO: string}|null)}>}
 */
export const existeClienteMDM = async (empresa, codigo) => {
    const response = await axiosInstanceNew.get("/mdm/clientes/existe", {
        params: { empresa, codigo },
    });
    return response.data?.data || { EXISTE: false, CLIENTE: null };
};

/**
 * Crea un cliente nuevo en el MDM (estado PENDIENTE). Requiere el permiso "editar"
 * sobre mdm.clientes. Los fallos llegan como error de axios: 400 (dato inválido, con
 * `campo`), 403 (sin permiso) y 409 (ya existe, con `existente`).
 * @param {Object} cliente - Ficha completa + DIRECCIONES (PRINCIPAL y GENERAL)
 * @returns {Promise<Object>} El cliente creado
 */
export const crearClienteMDM = async (cliente) => {
    const response = await axiosInstanceNew.post("/mdm/clientes", cliente);
    return response.data?.data;
};

/**
 * Guarda la ficha de un cliente del MDM.
 * @param {number|string} id - ic_serial del cliente
 * @param {Object} cliente - Cabecera + direcciones ya recortadas
 * @returns {Promise<Object>} El cliente tal como quedó guardado
 */
export const actualizarClienteMDM = async (id, cliente) => {
    const response = await axiosInstanceNew.patch(`/mdm/clientes/${id}`, cliente);
    return response.data?.data;
};

/**
 * "Sincronizar en SAP": guarda la ficha (validando cada campo), crea el socio de
 * negocio en SAP y, con la respuesta de SAP, guarda el código SAP y aprueba el
 * cliente. Los fallos llegan como error de axios con `response.status`:
 * 400 dato inválido (con `campo`), 409 rechazado/ya existe en SAP/el código SAP no existe,
 * 422 SAP rechazó la creación, 502 sin comunicación con SAP.
 * @param {number|string} id - ic_serial del cliente
 * @param {Object} cliente - La misma ficha que recibe actualizarClienteMDM
 * @returns {Promise<{data: Object, sap: {compania: string, codigo: string, mensaje: string}}>}
 */
export const sincronizarClienteSapMDM = async (id, cliente) => {
    const response = await axiosInstanceNew.post(`/mdm/clientes/${id}/sincronizar-sap`, cliente);
    return { data: response.data?.data, sap: response.data?.sap };
};

/**
 * Cotizaciones de un cliente dentro de su empresa.
 * @param {number|string} id - ic_serial del cliente
 * @returns {Promise<Array>}
 */
export const getCotizacionesCliente = async (id) => {
    try {
        const response = await axiosInstanceNew.get(`/mdm/clientes/${id}/cotizaciones`);
        if (response.data && response.data.status === "Ok!") {
            return response.data.data || [];
        }
        return [];
    } catch (error) {
        console.error("Error en getCotizacionesCliente:", error);
        throw error;
    }
};

/**
 * Detalle de una cotización con sus artículos.
 * @param {number|string} id - ico_serial de la cotización
 * @returns {Promise<Object|null>}
 */
export const getCotizacionMDM = async (id) => {
    try {
        const response = await axiosInstanceNew.get(`/mdm/cotizaciones/${id}`);
        if (response.data && response.data.status === "Ok!") {
            return response.data.data;
        }
        return null;
    } catch (error) {
        console.error("Error en getCotizacionMDM:", error);
        throw error;
    }
};

/**
 * Códigos RI de impuesto sobre la renta de una empresa (core.dim_codigo_impuesto)
 * y cuáles van marcados según Entrega Retención.
 * @param {string} empresa - AUTOLLANTA | MAXXIMUNDO | STOX | IKONIX | AUTOMAX
 * @returns {Promise<{CODIGOS: Array<{CODIGO: string, NOMBRE: string}>, SELECCIONADOS: {SI: string[], NO: string[]}}>}
 */
export const getCodigosImpuestoMDM = async (empresa) => {
    const vacio = { CODIGOS: [], SELECCIONADOS: { SI: [], NO: [] } };
    try {
        const response = await axiosInstanceNew.get(`/mdm/codigos-impuesto/${empresa}`);
        if (response.data && response.data.status === "Ok!") {
            return response.data.data || vacio;
        }
        return vacio;
    } catch (error) {
        console.error("Error en getCodigosImpuestoMDM:", error);
        throw error;
    }
};

/**
 * Rutas activas de una empresa (core.dim_rutas). Cada una trae su SERIAL, que es
 * lo que se guarda en el cliente.
 * @param {string} empresa - AUTOLLANTA | MAXXIMUNDO | STOX | IKONIX | AUTOMAX
 * @returns {Promise<Array<{SERIAL: number, NOMBRE: string}>>}
 */
export const getRutasMDM = async (empresa) => {
    try {
        const response = await axiosInstanceNew.get(`/mdm/rutas/${empresa}`);
        if (response.data && response.data.status === "Ok!") {
            return response.data.data || [];
        }
        return [];
    } catch (error) {
        console.error("Error en getRutasMDM:", error);
        throw error;
    }
};

/**
 * Calificaciones por score de una empresa (core.dim_calificacion_score: A, AA, AAA, B, C, D, E).
 * @param {string} empresa - AUTOLLANTA | MAXXIMUNDO | STOX | IKONIX | AUTOMAX
 * @returns {Promise<Array<{SERIAL: number, CODIGO: number, VALOR: string, DESCRIPCION: string}>>}
 */
export const getCalificacionesScoreMDM = async (empresa) => {
    try {
        const response = await axiosInstanceNew.get(`/mdm/calificaciones-score/${empresa}`);
        if (response.data && response.data.status === "Ok!") {
            return response.data.data || [];
        }
        return [];
    } catch (error) {
        console.error("Error en getCalificacionesScoreMDM:", error);
        throw error;
    }
};

/**
 * Condiciones de pago activas de una empresa (core.dim_codigo_condicion_pago).
 * @param {string} empresa - AUTOLLANTA | MAXXIMUNDO | STOX | IKONIX | AUTOMAX
 * @returns {Promise<Array<{SERIAL: number, CODIGO: number, NOMBRE: string}>>}
 */
export const getCondicionesPagoMDM = async (empresa) => {
    try {
        const response = await axiosInstanceNew.get(`/mdm/condiciones-pago/${empresa}`);
        if (response.data && response.data.status === "Ok!") {
            return response.data.data || [];
        }
        return [];
    } catch (error) {
        console.error("Error en getCondicionesPagoMDM:", error);
        throw error;
    }
};

/**
 * Vendedores activos de una empresa (core.dim_vendedores, activos y de EasySales).
 * @param {string} empresa - AUTOLLANTA | MAXXIMUNDO | STOX | IKONIX | AUTOMAX
 * @returns {Promise<Array<{CODIGO: string, NOMBRE: string}>>}
 */
export const getVendedoresMDM = async (empresa) => {
    try {
        const response = await axiosInstanceNew.get(`/mdm/vendedores/${empresa}`);
        if (response.data && response.data.status === "Ok!") {
            return response.data.data || [];
        }
        return [];
    } catch (error) {
        console.error("Error en getVendedoresMDM:", error);
        throw error;
    }
};

/* ------------------------------------------------------------------ */
/* Liquidación de precios (MDM de precios)                             */
/* ------------------------------------------------------------------ */

/**
 * Genera una liquidación de precios (queda PENDIENTE) con lo leído del Excel.
 * Los fallos llegan como error de axios: 400 (dato inválido), 409 (ya existe una
 * liquidación para esa importación; trae `existente`).
 * @param {Object} liquidacion - { importacion_id, numero_importacion, numero_pi, fecha_liquidacion, dai, detalle }
 */
export const crearLiquidacionPrecios = async (liquidacion) => {
    const response = await axiosInstanceNew.post("/mdm/liquidacion-precios", liquidacion);
    return response.data;
};

/**
 * Listado de liquidaciones de precios.
 * @param {Object} [filtros] - { empresa, estado, busqueda }
 * @returns {Promise<Array>}
 */
export const getLiquidacionesPrecios = async ({ empresa = null, estado = null, busqueda = null } = {}) => {
    try {
        const params = {};
        if (empresa) params.empresa = empresa;
        if (estado) params.estado = estado;
        if (busqueda) params.busqueda = busqueda;

        const response = await axiosInstanceNew.get("/mdm/liquidacion-precios", { params });
        if (response.data && response.data.status === "Ok!") {
            return response.data.data;
        }
        return [];
    } catch (error) {
        console.error("Error en getLiquidacionesPrecios:", error);
        throw error;
    }
};

/**
 * Cabecera y artículos de una liquidación.
 * @param {number|string} id
 * @returns {Promise<Object|null>}
 */
export const getLiquidacionPrecios = async (id) => {
    try {
        const response = await axiosInstanceNew.get(`/mdm/liquidacion-precios/${id}`);
        if (response.data && response.data.status === "Ok!") {
            return response.data.data;
        }
        return null;
    } catch (error) {
        console.error("Error en getLiquidacionPrecios:", error);
        throw error;
    }
};

/**
 * Guarda PVD y margen de los artículos tal como están en pantalla.
 * @param {number|string} id
 * @param {Array<{ID:number, PVD:number|null, MARGEN:number|null}>} detalle
 */
export const guardarDetalleLiquidacionPrecios = async (id, detalle) => {
    const response = await axiosInstanceNew.put(`/mdm/liquidacion-precios/${id}/detalle`, { DETALLE: detalle });
    return response.data;
};

/**
 * Registra en SAP el PVP sin IVA de los artículos guardados (LISTA A) y aprueba la liquidación.
 * @param {number|string} id
 */
export const sincronizarLiquidacionPreciosSap = async (id) => {
    const response = await axiosInstanceNew.post(`/mdm/liquidacion-precios/${id}/sincronizar-sap`);
    return response.data;
};

/**
 * Documentos del expediente de un cliente (Cloudflare R2, bucket maxximundo-tws, carpeta PREAPROBADO).
 * @param {number|string} id - ic_serial del cliente
 * @returns {Promise<Array<{NOMBRE: string, CLAVE: string, TIPO_MIME: string, CATEGORIA: "imagen"|"pdf"|"otro", TAMANIO_BYTES: number, MODIFICADO: string|null}>>}
 */
export const getDocumentosClienteMDM = async (id) => {
    try {
        const response = await axiosInstanceNew.get(`/mdm/clientes/${id}/documentos`);
        if (response.data && response.data.status === "Ok!") {
            return response.data.data || [];
        }
        return [];
    } catch (error) {
        console.error("Error en getDocumentosClienteMDM:", error);
        throw error;
    }
};

/**
 * Contenido de un documento del cliente como Blob, para mostrarlo en el visor.
 * Va por el API y no por un enlace directo: el bucket es privado y la sesión viaja
 * en la cabecera id-session, que un <img src> o un <iframe src> no llevarían.
 * @param {number|string} id - ic_serial del cliente
 * @param {string} clave - CLAVE del documento
 * @param {string} tipoMime - TIPO_MIME del documento (decide cómo lo muestra el navegador)
 * @returns {Promise<Blob>}
 */
export const getArchivoDocumentoClienteMDM = async (id, clave, tipoMime) => {
    try {
        const response = await axiosInstanceNew.get(`/mdm/clientes/${id}/documentos/archivo`, {
            params: { clave },
            responseType: "blob",
        });
        return new Blob([response.data], { type: tipoMime || response.data.type });
    } catch (error) {
        // Con responseType blob el JSON de error también llega como blob: se lee para dar el mensaje real
        let mensaje = null;
        const datos = error?.response?.data;
        if (datos instanceof Blob) {
            try {
                mensaje = JSON.parse(await datos.text())?.message ?? null;
            } catch {
                mensaje = null;
            }
        }
        console.error("Error en getArchivoDocumentoClienteMDM:", error);
        throw new Error(mensaje || "No se pudo abrir el documento");
    }
};

/**
 * Divisiones de una empresa (core.dim_division: H Herramientas, L Lubricantes, M Motos, N Neumáticos).
 * @param {string} empresa - AUTOLLANTA | MAXXIMUNDO | STOX | IKONIX | AUTOMAX
 * @returns {Promise<Array<{CODIGO: string, NOMBRE: string}>>}
 */
export const getDivisionesMDM = async (empresa) => {
    try {
        const response = await axiosInstanceNew.get(`/mdm/divisiones/${empresa}`);
        if (response.data && response.data.status === "Ok!") {
            return response.data.data || [];
        }
        return [];
    } catch (error) {
        console.error("Error en getDivisionesMDM:", error);
        throw error;
    }
};

/**
 * Segmentaciones de cliente de una empresa (core.dim_segmentacion_cliente). Cada una depende de un
 * canal y una división: la pantalla filtra por las que tenga elegidas el cliente.
 * @param {string} empresa - AUTOLLANTA | MAXXIMUNDO | STOX | IKONIX | AUTOMAX
 * @returns {Promise<Array<{CODIGO: string, NOMBRE: string, CANAL: string, DIVISION: string}>>}
 */
export const getSegmentacionesMDM = async (empresa) => {
    try {
        const response = await axiosInstanceNew.get(`/mdm/segmentaciones/${empresa}`);
        if (response.data && response.data.status === "Ok!") {
            return response.data.data || [];
        }
        return [];
    } catch (error) {
        console.error("Error en getSegmentacionesMDM:", error);
        throw error;
    }
};

/**
 * Canales de una empresa (core.dim_opciones_canal: B2B, B2C, KKA, MAY).
 * @param {string} empresa - AUTOLLANTA | MAXXIMUNDO | STOX | IKONIX | AUTOMAX
 * @returns {Promise<Array<{CODIGO: string, NOMBRE: string}>>}
 */
export const getCanalesMDM = async (empresa) => {
    try {
        const response = await axiosInstanceNew.get(`/mdm/canales/${empresa}`);
        if (response.data && response.data.status === "Ok!") {
            return response.data.data || [];
        }
        return [];
    } catch (error) {
        console.error("Error en getCanalesMDM:", error);
        throw error;
    }
};
