import axios from "axios";
import {
  API_URL,
  API_URL_NEW,
  API_URL_DDMRP_MV,
} from "./env";

// Crear instancias de axios personalizadas
export const axiosInstance = axios.create({
  baseURL: API_URL,
  timeout: 300000, // 30 segundos
  headers: {
    "Content-Type": "application/json",
  },
});

export const axiosInstanceNew = axios.create({
  baseURL: API_URL_NEW,
  timeout: 300000, // 300 segundos
  headers: {
    "Content-Type": "application/json",
  },
});

/**
 * Backend Python "maestro_articulos" (DDMRP), corre aparte en la misma VM
 * (192.168.0.68:8502). No usa "id-session": es un servicio interno de
 * reportería, sin el interceptor 401 de axiosInstanceNew.
 */
export const axiosInstanceDdmrpMv = axios.create({
  baseURL: API_URL_DDMRP_MV,
  timeout: 600000, // 10 minutos: consulta HANA + Postgres + API externa de Maxximundo
  headers: {
    "Content-Type": "application/json",
  },
});

// Clave de localStorage del token (debe coincidir con authContext ID_SESSION_STORAGE_KEY)
const ID_SESSION_STORAGE_KEY = "app_cache_token";

// Funciones para gestionar la cabecera id-session
export const setAxiosIdSession = (idSession) => {
  if (idSession) {
    axiosInstanceNew.defaults.headers.common["id-session"] = idSession;
  }
};

export const removeAxiosIdSession = () => {
  delete axiosInstanceNew.defaults.headers.common["id-session"];
};

/** Limpia sesión en cliente (token y cabecera). Usado en logout y en interceptor 401. */
export const clearSessionClient = () => {
  removeAxiosIdSession();
  try {
    localStorage.removeItem(ID_SESSION_STORAGE_KEY);
  } catch (e) {
    // localStorage no disponible (entorno privado, etc.)
  }
};

// Configurar interceptores para ambas instancias
const configureInterceptors = (instance) => {
  // Interceptor de solicitud
  instance.interceptors.request.use(
    (config) => {
      // Las dos instancias fijan "Content-Type: application/json" por defecto, lo
      // que pisa el "multipart/form-data; boundary=..." que el navegador pondría
      // solo al mandar un FormData (subida de archivos). Sin esto, el backend
      // recibe el body como si fuera JSON y nunca ve el archivo.
      if (config.data instanceof FormData) {
        delete config.headers["Content-Type"];
      }
      return config;
    },
    (error) => Promise.reject(error)
  );

  // Interceptor de respuesta
  instance.interceptors.response.use(
    (response) => {
      return response;
    },
    async (error) => {
      const originalRequest = error.config;

      // Si el error es por timeout o problemas de red, reintenta hasta 3 veces
      if (
        (error.code === "ECONNABORTED" ||
          error.message?.includes("timeout") ||
          error.message?.includes("Network Error")) &&
        !originalRequest._retry &&
        (originalRequest.retryCount || 0) < 3
      ) {
        originalRequest._retry = true;
        originalRequest.retryCount = (originalRequest.retryCount || 0) + 1;

        // Espera un poco antes de reintentar (usando backoff exponencial)
        const delay = 1000 * Math.pow(2, originalRequest.retryCount - 1);
        await new Promise((resolve) => setTimeout(resolve, delay));

        return instance(originalRequest);
      }

      return Promise.reject(error);
    }
  );
};

// Interceptor 401 solo para API nueva (sesión expirada o inválida): limpiar sesión y redirigir a login
axiosInstanceNew.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401) {
      const url = error.config?.url || "";
      // No redirigir si es la petición de login (credenciales incorrectas)
      if (!url.includes("/auth/login")) {
        clearSessionClient();
        const path = typeof window !== "undefined" ? window.location.pathname : "";
        // /formulario/:token se responde SIN sesión: si quien abre el enlace
        // tenía una sesión vieja guardada, el /auth/me del arranque da 401 y
        // sin esta excepción lo mandaría al login en vez de al formulario.
        if (path !== "/login" && path !== "/recovery" && !path.startsWith("/formulario/")) {
          window.location.href = "/login";
        }
      }
    }
    return Promise.reject(error);
  }
);

/**
 * Deduplicación de GET idénticos en vuelo.
 *
 * Si varios componentes (o el doble efecto de StrictMode en desarrollo) piden
 * el mismo GET (misma URL + params) mientras el primero sigue pendiente, se
 * comparte esa única petición en lugar de lanzar N al backend. Cuando termina
 * (éxito o error) se libera, así que no es una caché: el siguiente GET va al
 * servidor normalmente.
 *
 * Se omite si la petición trae `signal` (AbortController): cancelar un
 * consumidor abortaría la petición compartida de los demás.
 */
const aplicarDedupeGet = (instance) => {
  const adapterBase = axios.getAdapter(instance.defaults.adapter);
  const enVuelo = new Map();

  instance.defaults.adapter = (config) => {
    const metodo = (config.method || "get").toLowerCase();
    if (metodo !== "get" || config.signal || config.responseType === "blob") {
      return adapterBase(config);
    }

    const clave = `${config.baseURL || ""}|${config.url}|${JSON.stringify(
      config.params || {}
    )}|${config.headers?.["id-session"] || ""}`;

    const existente = enVuelo.get(clave);
    if (existente) return existente;

    const promesa = adapterBase(config).finally(() => enVuelo.delete(clave));
    enVuelo.set(clave, promesa);
    return promesa;
  };
};

// Aplicar configuración a todas las instancias
aplicarDedupeGet(axiosInstance);
aplicarDedupeGet(axiosInstanceNew);
aplicarDedupeGet(axiosInstanceDdmrpMv);
configureInterceptors(axiosInstance);
configureInterceptors(axiosInstanceNew);
configureInterceptors(axiosInstanceDdmrpMv);

// Exportar las instancias para uso directo
export default {
  axiosInstance,
  axiosInstanceNew,
  axiosInstanceDdmrpMv,
};
