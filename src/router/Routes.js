import Portal from "pages/home/Portal";
import LoginPage from "pages/auth/LoginPage";
import PasswordRecovery from "pages/auth/PasswordRecovery";
import NotFound from "pages/NotFound";

// Administración
import { ComponenteAdministracionUsuario } from "pages/Areas/Administracion/EleccionAccion";

// App Shell
import AS_GestionCanjes from "pages/Areas/AppShell/AS_GestionCanjes/AS_GestionCanjes";

// Cartera
import { RegistrosBancarios } from "pages/Areas/Cartera/RegistrosBancarios/RegistrosBancarios";
import { DesbloqueoClientes } from "pages/Areas/Cartera/DesbloqueoClientes/DesbloqueoClientes";
import { GestionCheques } from "pages/Areas/Cartera/GestionCheques/GestionCheques";
import { RegistrosBancariosHistorial } from "pages/Areas/Cartera/RegistrosBancariosHistorial/RegistrosBancariosHistorial";
import { Cartera_CargarTransferencias } from "pages/Areas/Cartera/CargarTransferencias/Cartera_CargarTransferencias";

// XCoin
import XC_GestionCanjes from "pages/Areas/XCoin/XC_GestionCanjes/XC_GestionCanjes";

// Linea de Negocio
import Vendedor from "pages/Areas/Negocio/Vendedor/Vendedor";
import Linea from "pages/Areas/Negocio/Linea/Linea";

// Compras
import { Compras_Reportes } from "pages/Areas/Compras/Reportes/Compras_Reportes";
import { Importaciones } from "pages/Areas/Compras/Importaciones/Importaciones";
import { PedidosImportacion } from "pages/Areas/Compras/PedidosImportacion/PedidosImportacion";
import { RegistroPedidos } from "pages/Areas/Compras/RegistroPedidos/RegistroPedidos";
import { Creditos } from "pages/Areas/Compras/Creditos/Creditos";
import { Anticipos } from "pages/Areas/Compras/Anticipos/Anticipos";

// Contabilidad
import { Contabilidad_ConversionArchivosBancos } from "pages/Areas/Contabilidad/ConversionArchivosBancos/Contabilidad_ConversionArchivosBancos";
import { Contabilidad_ReporteFlujoCaja } from "pages/Areas/Contabilidad/FlujoDeCaja/ReporteFlujoCaja";
import { ComisionesMayoristas } from "pages/Areas/Contabilidad/Comisiones/Mayoristas/ReporteComisionesMayoristas";
import { ComisionesTecnicentroContainer } from "pages/Areas/Contabilidad/Comisiones/Tecnicentro/ComisionesTecnicentro";
import { ComisionesTecnicentroCategoriasContainer } from "pages/Areas/Contabilidad/Comisiones/Tecnicentro/ComisionesTecnicentroCategorias";
import { ComisionesLubricantes } from "pages/Areas/Contabilidad/Comisiones/Lubricantes/ReporteComisionesLubricantes";
import { GuiasRemision } from "pages/Areas/Contabilidad/GuiasRemision/GuiasRemision";
import { CalculadoraPrecios } from "pages/Areas/Comercial/CalculadoraPrecios/CalculadoraPrecios";


// Marketing
import { MK_ReporteInventario } from "pages/Areas/Marketing/MK_ReporteInventario";
import { FacturacionMarketing } from "pages/Areas/Marketing/FacturacionMarketing";
import { ComercialMarketing } from "pages/Areas/Marketing/ComercialMarketing";

// RRHH
import { Documentacion } from "pages/Areas/RRHH/Documentacion";
import { Colaboradores } from "pages/Areas/RRHH/Colaboradores/Colaboradores";
import { Formularios } from "pages/Areas/RRHH/Formularios/Formularios";
import { MisFormularios } from "pages/Areas/RRHH/Formularios/MisFormularios";
import { FormularioPublico } from "pages/Areas/RRHH/Formularios/FormularioPublico";

// Mapa de consulta
import { MapaConsulta } from "pages/Areas/MapaConsulta/MapaConsulta";

// DDMRP
import { Ddmrp_Report } from "pages/Areas/Ddmrp/Ddmrp_Report";

import { ReporteriaComercial } from "pages/Areas/Reporteria/Comercial/ReporteriaComercial";
import { ReporteriaCobranzas } from "pages/Areas/Reporteria/Cobranzas/ReporteriaCobranzas";
import { ReporteriaTecnicentro } from "pages/Areas/Reporteria/Tecnicentro/ReporteriaTecnicentro";
import { ReporteriaGestionGerentes } from "pages/Areas/Reporteria/GestionGerentes/ReporteriaGestionGerentes";
import { ReporteriaCamiones } from "pages/Areas/Reporteria/Camiones/ReporteriaCamiones";
import { ReporteriaComercialFlashdeVentas } from "pages/Areas/Reporteria/ComercialFlashdeVentas/ReporteriaComercialFlashdeVentas";
import { ReporteriaCoordenadas } from "pages/Areas/Reporteria/Coordenadas/ReporteriaCoordenadas";
import { ReporteriaPricing } from "pages/Areas/Reporteria/Pricing/ReporteriaPricing";
import { Marketing5w2h } from "pages/Areas/Marketing/Marketing.5w2h";
import { ReporteriaTecnicentroComercial } from "pages/Areas/Reporteria/TecnicentroComercial/ReporteriaTecnicentroComercial";
import { ReporteriaImportaciones } from "pages/Areas/Reporteria/Importaciones/ReporteriaImportaciones";
import { ReporteriaGarantiasHerramientas } from "pages/Areas/Reporteria/Garantias/Herramientas/ReporteriaGarantiasHerramientas";
import { ReporteriaCartera } from "pages/Areas/Reporteria/Cartera/ReporteriaCartera";
import { ReporteriaLubricantes } from "pages/Areas/Reporteria/Lubricantes/ReporteriaLubricantes";
import { ReporteriaTalentoHumano } from "pages/Areas/Reporteria/TalentoHumano/ReporteriaTalentoHumano";
import { ReporteriaConsolidado } from "pages/Areas/Reporteria/Consolidado/ReporteriaConsolidado";
import { ReporteriaAnalisisCartera } from "pages/Areas/Reporteria/AnalisisCartera/ReporteriaAnalisisCartera";
import AS_UsuariosApp from "pages/Areas/AppShell/AS_UsuariosApp/AS_UsuariosApp";
import Llantas from "pages/Areas/MDM/MDM_Crud/Llantas";
import Lubricantes from "pages/Areas/MDM/MDM_Crud/Lubricantes";
import Herramientas from "pages/Areas/MDM/MDM_Crud/Herramientas";
import HerramientasMantenimiento from "pages/Areas/MDM/MDM_Crud/HerramientasMantenimiento";
import Clientes from "pages/Areas/MDM/MDM_Crud/Clientes";
import ClienteDetalle from "pages/Areas/MDM/MDM_Crud/ClienteDetalle";
import LiquidacionesPrecios from "pages/Areas/MDM/MDM_Crud/LiquidacionesPrecios";
import LiquidacionPrecioDetalle from "pages/Areas/MDM/MDM_Crud/LiquidacionPrecioDetalle";
import AdministracionProductos from "pages/Areas/MDM/AdministracionProductos/AdministracionProductos";
import MDMImagenes from "pages/Areas/MDM/Imagenes/MDMImagenes";
import RevisionImagenes from "pages/Areas/MDM/Imagenes/RevisionImagenes";
import RechazadasImagenes from "pages/Areas/MDM/Imagenes/RechazadasImagenes";
import CopiarProductos from "pages/Areas/MDM/AdministracionProductos/CopiarProductos";
import ImportarProductos, { ImportarPrecios } from "pages/Areas/MDM/AdministracionProductos/ImportarProductos";
import CopiarDesdeFactura, { CopiarPreciosDesdeFactura } from "pages/Areas/MDM/AdministracionProductos/CopiarDesdeFactura";
import CopiarPrecios from "pages/Areas/MDM/AdministracionProductos/CopiarPrecios";
import ActualizarPreciosArchivo from "pages/Areas/MDM/AdministracionProductos/ActualizarPreciosArchivo";
import ActualizarPrecios from "pages/Areas/MDM/AdministracionProductos/ActualizarPrecios";
import AS_HabShellForm from "pages/Areas/AppShell/AS_HabShellForm/AS_HabShellForm";
import AS_PuntosExtras from "pages/Areas/AppShell/AS_PuntosExtras/AS_PuntosExtras";
import { VisitasAsignar } from "pages/Areas/Visitas/Asignar/VisitasAsignar";
import { VisitasAsignadas } from "pages/Areas/Visitas/Asignadas/VisitasAsignadas";
import { ReporteriaComecialTecnicentro } from "pages/Areas/Reporteria/ComercialTecnicentro/ReporteriaComercialTecnicentro"
import { ReporteClienteSinCompra } from "pages/Areas/Reporteria/ClientesSinCompra/ClientesSinCompra";
import { ReporteCalificacionScoreCrediticio } from "pages/Areas/Reporteria/CalificacionScoreCrediticio/CalificacionScoreCrediticio";
import { ReporteInventariosQuedados } from "pages/Areas/Reporteria/InventariosQuedados/InventariosQuedados";
import { ReporteImportacionesCobus } from "pages/Areas/Reporteria/ImportacionesCobus/ImportacionesCobus";
import { ReporteTopVendedores } from "pages/Areas/Reporteria/TopVendedores/TopVendedores";
import { ReporteVentasLubricantes } from "pages/Areas/Reporteria/VentasLubricantes/VentasLubricantes";
import { ReporteVentasClientesPorMes } from "pages/Areas/Reporteria/VentasClientesPorMes/VentasClientesPorMes";
import { ClientesEnrutados } from "pages/Areas/Reporteria/ClientesEnrutados/ClientesEnrutados";
import { ReporteAnalisisPorCliente } from "pages/Areas/Reporteria/AnalisisPorCliente/AnalisisPorCliente";
import { ReporteriaComecialTecnicentroOld } from "pages/Areas/Reporteria/ComercialTecnicentroOld/ReporteriaComercialTecnicentroOld";
import { ReporteListaPrecios } from "pages/Areas/Reporteria/ListaPrecios/ListaPrecios";
import { ReportePareto } from "pages/Areas/Reporteria/ReportePareto/ReportePareto";
import { ReportePricingNeumaticos } from "pages/Areas/Reporteria/PricingNeumaticos/PricingNeumaticos";
import { ReporteAutomaxNeumaticos } from "pages/Areas/Reporteria/AutomaxNeumaticos/ReporteAutomaxNeumaticos";
import StreamlitEmbed from "pages/Areas/Cobus/Cobus";
import ViaticosEmbed from "pages/Areas/Viaticos/Viaticos";
import { ReporteIkonixUnidadesVendidas } from "pages/Areas/Reporteria/IkonixUnidadesVendidas/ReporteIkonixUnidadesVendidas";
import { ReporteTop200ClientesIkonix } from "pages/Areas/Reporteria/NuevoReporte/NuevoReporte";
import { ReporteInventarioBodegaHerramientas } from "pages/Areas/Reporteria/InventarioBodegaHerramientas/ReporteInventarioBodegaHerramientas";
import { rutasDocumentacionTecnica } from "pages/Areas/DocumentacionTecnica";
import { ReporteCobusCostarica } from "pages/Areas/Reporteria/ReporteCobus/CobusCostarica";
import { ReporteCobusEcuador } from "pages/Areas/Reporteria/ReporteCobus/CobusEcuador";
import { ReporteUltimaVentaStockLlantas } from "pages/Areas/Reporteria/UltimaVentaStockLlantas/UltimaVentaStockLlantas";


// Configuración centralizada - Una sola fuente de verdad
// Ahora usa recursos en lugar de módulos/secciones
// Si no se especifica path, se genera automáticamente desde el recurso
// Rutas con public: true no usan layout ni protección (login, recovery, 404)
export const RoutesConfig = [
  //// ================================= RUTAS PÚBLICAS =================================
  {
    path: "/login",
    title: "Inicio de sesión",
    component: LoginPage,
    public: true,
  },
  {
    path: "/recovery",
    title: "Recuperar contraseña",
    component: PasswordRecovery,
    public: true,
  },
  {
    // Responder un formulario de modo público por enlace, SIN sesión. El back
    // devuelve 404 para borradores y formularios de modo portal.
    path: "/formulario/:token",
    title: "Formulario",
    component: FormularioPublico,
    public: true,
  },
  //// ================================= RUTAS PROTEGIDAS =================================
  {
    path: "/",
    title: "Inicio",
    icon: "FaHouse",
    component: Portal,
    recurso: null, // No requiere recurso, solo autenticación
  },
  {
    // Formularios de modo portal que el usuario puede responder. Sin recurso:
    // responder no exige permisos, así que lo ve todo usuario con sesión.
    // `siempreEnMenu` lo pone en el menú aunque no tenga recurso (ver
    // getSidebarItems en SimpleRouter.jsx).
    path: "/mis-formularios",
    title: "Mis formularios",
    icon: "FaClipboardList",
    component: MisFormularios,
    recurso: null,
    subrutas: true,
    siempreEnMenu: true,
  },
  // ================================= ADMINISTRACION =================================
  {
    title: "Administración",
    icon: "FaGears",
    component: ComponenteAdministracionUsuario,
    recurso: "administracion",
  },
  // ================================= APP SHELL =================================
  // Metadata de grupos (rootOnly: no genera ruta, solo nombre/icono en sidebar)
  {
    recurso: "appshell",
    title: "App Shell",
    icon: "SiShell",
    rootOnly: true,
  },
  {
    title: "Gestión de canjes",
    component: AS_GestionCanjes,
    recurso: "appshell.gestioncanjes",
  },
  {
    title: "Usuarios App",
    component: AS_UsuariosApp,
    recurso: "appshell.usuariosapp",
  },
  {
    title: "Hab Shell Form",
    component: AS_HabShellForm,
    recurso: "appshell.habshellform",
  },
  {
    title: "Puntos Extras",
    component: AS_PuntosExtras,
    recurso: "appshell.puntosextra",
  },
  // ================================= CARTERA =================================
  {
    recurso: "cartera",
    title: "Cartera",
    icon: "FaWallet",
    rootOnly: true,
  },
  {
    title: "Subir Archivo",
    component: Cartera_CargarTransferencias,
    recurso: "cartera.subirarchivo",
  },
  {
    title: "Registros Bancarios",
    component: RegistrosBancarios,
    recurso: "cartera.registrosbancarios",
    // Recursos alternativos para acceder a esta misma ruta
    recursosAlternativos: ["contabilidad.registrosbancarios"],
  },
  {
    title: "Registros Historicos",
    component: RegistrosBancariosHistorial,
    recurso: "cartera.registroshistoricos",
  },
  {
    title: "Gestión Cheques",
    component: GestionCheques,
    recurso: "cartera.gestioncheques",
  },
  {
    title: "Desbloqueo Clientes",
    component: DesbloqueoClientes,
    recurso: "cartera.desbloqueoclientes",
  },
  // ================================= COMPRAS =================================
  {
    recurso: "compras",
    title: "Compras",
    icon: "FaCartFlatbed",
    rootOnly: true,
  },
  {
    title: "Reportes",
    component: Compras_Reportes,
    recurso: "compras.graficas",
  },
  {
    title: "Registro Pedidos",
    component: RegistroPedidos,
    recurso: "compras.registropedidos",
  },
  {
    title: "Importaciones",
    component: Importaciones,
    recurso: "compras.importaciones",
  },
  {
    title: "Pedidos Importación",
    component: PedidosImportacion,
    recurso: "compras.pedidosimportacion",
  },
  {
    title: "Créditos",
    component: Creditos,
    recurso: "compras.creditos",
  },
  {
    title: "Anticipos",
    component: Anticipos,
    recurso: "compras.anticipos",
  },
  // ================================= CONTABILIDAD =================================
  {
    recurso: "contabilidad",
    title: "Contabilidad",
    icon: "FaCalculator",
    rootOnly: true,
  },
  {
    title: "Conversión",
    component: Contabilidad_ConversionArchivosBancos,
    recurso: "contabilidad.conversion",
  },
  {
    title: "Reporte Flujo de Caja",
    component: Contabilidad_ReporteFlujoCaja,
    recurso: "contabilidad.reporteflujocaja",
  },
  {
    title: "Mayoristas",
    component: ComisionesMayoristas,
    recurso: "contabilidad.comisiones.mayoristas",
  },
  {
    title: "Reportes",
    component: ComisionesTecnicentroContainer,
    recurso: "contabilidad.comisiones.tecnicentro.reportes",
  },
  {
    title: "Categorías",
    component: ComisionesTecnicentroCategoriasContainer,
    recurso: "contabilidad.comisiones.tecnicentro.productos",
  },
  {
    title: "Lubricantes",
    component: ComisionesLubricantes,
    recurso: "contabilidad.comisiones.lubricantes",
  },

  // ================================= GUÍAS DE REMISIÓN =================================
  // Menú principal (ya no cuelga de Contabilidad). Los permisos siguen asignados al recurso "contabilidad.guiasremision" en
  // usuarios-rol-contexto, por eso va como recurso alternativo: da acceso, rol y empresas igual que antes, sin migrar datos.
  {
    title: "Guías de Remisión",
    icon: "FaFileLines",
    component: GuiasRemision,
    recurso: "guiasremision",
    recursosAlternativos: ["contabilidad.guiasremision"],
  },

  // ================================= XCOIN =================================
  {
    recurso: "xcoin",
    title: "XCoin",
    icon: "FaCoins",
    rootOnly: true,
  },
  {
    title: "Gestión de canjes",
    component: XC_GestionCanjes,
    recurso: "xcoin.admin",
    recursosAlternativos: ["xcoin.viewer"],
  },
  // ================================= COMERCIAL =================================
  {
    recurso: "comercial",
    title: "Comercial",
    icon: "FaStore",
    rootOnly: true,
  },
  {
    title: "Calculadora de precios",
    component: CalculadoraPrecios,
    recurso: "comercial.calculadoraprecios",
  },
  // ================================= MAPA DE CONSULTA =================================
  {
    title: "Mapa de consulta",
    icon: "FaMapLocationDot",
    component: MapaConsulta,
    recurso: "mapaconsulta",
  },
  // ================================= LINEA DE NEGOCIO =================================
  {
    recurso: "negocio",
    title: "Linea de negocio",
    icon: "FaBriefcase",
    rootOnly: true,
  },
  {
    title: "Vendedor",
    component: Vendedor,
    recurso: "negocio.vendedor",
  },
  {
    title: "Linea",
    component: Linea,
    recurso: "negocio.linea",
  },
  // ================================= MARKETING =================================
  {
    recurso: "marketing",
    title: "Marketing",
    icon: "FaRegClipboard",
    rootOnly: true,
  },
  {
    title: "Inventario",
    component: MK_ReporteInventario,
    recurso: "marketing.inventario",
  },
  {
    title: "Comercial",
    component: ComercialMarketing,
    recurso: "marketing.comercial",
  },
  {
    title: "5W2H",
    component: Marketing5w2h,
    recurso: "marketing.5w2h",
  },
  // ================================= DDMRP =================================
  {
    recurso: "ddmrp",
    title: "DDMRP",
    icon: "FaBoxesStacked",
    rootOnly: true,
  },
  {
    title: "Reporte DDMRP",
    component: Ddmrp_Report,
    recurso: "ddmrp.reporte",
  },
  // ================================= MDM =================================
  {
    recurso: "mdm",
    title: "MDM",
    icon: "FaCheck",
    rootOnly: true,
  },
  {
    title: "Llantas",
    component: Llantas,
    recurso: "mdm.llantas",
  },
  {
    title: "Lubricantes",
    component: Lubricantes,
    recurso: "mdm.lubricantes",
  },
  {
    title: "Herramientas",
    component: Herramientas,
    recurso: "mdm.herramientas",
  },
  {
    // Pantalla temporal para que el Técnico (rol 3) complete grupo/tipo/subgrupos y corrija nombres.
    // Recurso propio, pero también da acceso quien tenga mdm.herramientas; el contenido solo se muestra al rol Técnico.
    title: "Herramientas Mantenimiento",
    component: HerramientasMantenimiento,
    recurso: "mdm.herramientasmantenimiento",
    recursosAlternativos: ["mdm.herramientas"],
  },
  {
    title: "Clientes",
    component: Clientes,
    recurso: "mdm.clientes",
  },
  {
    // Se abre al hacer clic en una fila del listado, no desde el menú.
    // Comparte el recurso con el listado para heredar sus permisos.
    title: "Detalle de Cliente",
    component: ClienteDetalle,
    recurso: "mdm.clientes",
    path: "/mdm/clientes/:id",
    hideInSidebar: true,
  },
  {
    title: "Liquidación de precios",
    component: LiquidacionesPrecios,
    recurso: "mdm.liquidacionprecios",
  },
  {
    // Se abre al hacer clic en una fila del listado, no desde el menú.
    title: "Detalle de Liquidación de precios",
    component: LiquidacionPrecioDetalle,
    recurso: "mdm.liquidacionprecios",
    path: "/mdm/liquidacionprecios/:id",
    hideInSidebar: true,
  },
  {
    title: "Administración de productos",
    component: AdministracionProductos,
    recurso: "mdm.administracionproductos",
  },
  {
    title: "Administración de Imágenes",
    component: MDMImagenes,
    recurso: "mdm.imagenes",
  },
  {
    // Solo el rol Jefatura (el backend vuelve a validarlo); recurso propio "mdm.imagenesrevision"
    title: "Revisión de Imágenes",
    component: RevisionImagenes,
    recurso: "mdm.imagenesrevision",
  },
  {
    // Se abre desde el botón "Mostrar rechazados" de Administración de Imágenes, no desde el menú.
    title: "Imágenes rechazadas",
    component: RechazadasImagenes,
    recurso: "mdm.imagenes",
    path: "/mdm/imagenes/rechazadas",
    hideInSidebar: true,
  },
  {
    // Se abre desde la acción "Duplicar a empresa" del listado, no desde el menú.
    title: "Copiar Productos",
    component: CopiarProductos,
    recurso: "mdm.administracionproductos",
    path: "/mdm/administracionproductos/copiar",
    hideInSidebar: true,
  },
  {
    // Se abre desde el botón "Cargar desde archivo" del listado, no desde el menú.
    title: "Copiar productos desde archivo",
    component: ImportarProductos,
    recurso: "mdm.administracionproductos",
    path: "/mdm/administracionproductos/importar",
    hideInSidebar: true,
  },
  {
    // Se abre desde "Acciones > Cargar desde factura" del listado, no desde el menú.
    title: "Copiar productos desde factura",
    component: CopiarDesdeFactura,
    recurso: "mdm.administracionproductos",
    path: "/mdm/administracionproductos/factura",
    hideInSidebar: true,
  },
  {
    title: "Copiar precios desde factura",
    component: CopiarPreciosDesdeFactura,
    recurso: "mdm.administracionproductos",
    path: "/mdm/administracionproductos/precios/factura",
    hideInSidebar: true,
  },
  {
    title: "Copiar precios desde archivo",
    component: ImportarPrecios,
    recurso: "mdm.administracionproductos",
    path: "/mdm/administracionproductos/precios/importar",
    hideInSidebar: true,
  },
  {
    title: "Actualizar precios",
    component: ActualizarPrecios,
    recurso: "mdm.administracionproductos",
    path: "/mdm/administracionproductos/actualizar-precios/seleccion",
    hideInSidebar: true,
  },
  {
    title: "Actualizar precios desde archivo",
    component: ActualizarPreciosArchivo,
    recurso: "mdm.administracionproductos",
    path: "/mdm/administracionproductos/actualizar-precios/archivo",
    hideInSidebar: true,
  },
  {
    title: "Copiar precios",
    component: CopiarPrecios,
    recurso: "mdm.administracionproductos",
    path: "/mdm/administracionproductos/precios/copiar",
    hideInSidebar: true,
  },
  // ================================= RRHH =================================
  {
    recurso: "rrhh",
    title: "Recursos Humanos",
    icon: "FaPeopleGroup",
    rootOnly: true,
  },

  {
    title: "Documentación",
    component: Documentacion,
    recurso: "rrhh.documentacion",
  },

  {
    title: "Directorio personal",
    icon: "FaUsers",
    component: Colaboradores,
    // Un solo recurso: basta con tenerlo asignado (con cualquier acción) para
    // entrar al módulo. Dentro, usePermisosColaboradores decide gestión
    // completa vs. solo consulta según la acción "editar" sobre este mismo
    // recurso (ver hooks/usePermisos.js), no según un recurso distinto.
    recurso: "rrhh.colaboradores",
    // Registra /rrhh/colaboradores/* para que la sección declare sus propias
    // sub-rutas: tablero, listado, ficha, alta y edición. El ítem del menú sigue
    // apuntando a /rrhh/colaboradores limpio.
    // Ver generateRoutes() en src/router/SimpleRouter.jsx
    subrutas: true,
  },

  {
    title: "Formularios",
    icon: "FaClipboardList",
    component: Formularios,
    // Basta tener el recurso asignado para entrar. Dentro, la acción decide:
    // "editar" crea y arma formularios y "ver" lee las respuestas (ver
    // pages/Areas/RRHH/Formularios/hooks/usePermisosFormularios.js).
    recurso: "rrhh.formularios",
    subrutas: true,
  },

  // ================================= REPORTERIA =================================
  {
    recurso: "reportes",
    title: "Reportería",
    icon: "FaChartLine",
    rootOnly: true,
  },

  {
    title: "Pricing",
    component: ReporteriaPricing,
    recurso: "reportes.pricing",
  },
  {
    title: "Comercial",
    component: ReporteriaComercial,
    recurso: "reportes.comercial",
  },
  {
    title: "Tecni. Comercial",
    component: ReporteriaTecnicentroComercial,
    recurso: "reportes.tecnicentrocomercial",
  },
  {
    title: "Comercial Tecnicentro",
    component: ReporteriaComecialTecnicentro,
    recurso: "reportes.comercialtecnicentro",
  },
  {
    title: "Comercial Tecnicentro Antiguo",
    component: ReporteriaComecialTecnicentroOld,
    recurso: "reportes.comercialtecnicentroold",
  },
  {
    title: "Flash de Ventas",
    component: ReporteriaComercialFlashdeVentas,
    recurso: "reportes.flashventas",
  },
  {
    title: "Importaciones",
    component: ReporteriaImportaciones,
    recurso: "reportes.importaciones",
  },
  {
    title: "Coordenadas",
    component: ReporteriaCoordenadas,
    recurso: "reportes.coordenadas",
  },
  {
    title: "Garantias Herramientas",
    component: ReporteriaGarantiasHerramientas,
    recurso: "reportes.garantiasherramientas",
  },
  {
    title: "Cobranzas",
    component: ReporteriaCobranzas,
    recurso: "reportes.cobranzas",
  },
  {
    title: "Gestión Gerentes",
    component: ReporteriaGestionGerentes,
    recurso: "reportes.gestiongerentes",
  },
  {
    title: "Tecnicentro",
    component: ReporteriaTecnicentro,
    recurso: "reportes.tecnicentro",
  },
  {
    title: "Camiones",
    component: ReporteriaCamiones,
    recurso: "reportes.camiones",
  },
  {
    title: "Consolidado Cartera",
    component: ReporteriaConsolidado,
    recurso: "reportes.consolidado",
  },
  {
    title: "Casos Cartera",
    component: ReporteriaCartera,
    recurso: "reportes.cartera",
  },
  {
    title: "Cartera",
    component: ReporteriaAnalisisCartera,
    recurso: "reportes.analisiscartera",
  },
  {
    title: "Lubricantes",
    component: ReporteriaLubricantes,
    recurso: "reportes.lubricantes",
  },
  {
    title: "Talento Humano",
    component: ReporteriaTalentoHumano,
    recurso: "reportes.talentohumano",
  },
  {
    title: "Clientes sin compra",
    component: ReporteClienteSinCompra,
    recurso: "reportes.clientessincompra",
  },
  {
    title: "Calificación de Score Crediticio",
    component: ReporteCalificacionScoreCrediticio,
    recurso: "reportes.calificacionscorecrediticio",
  },
  {
    title: "Inventarios Quedados",
    component: ReporteInventariosQuedados,
    recurso: "reportes.inventariosquedados",
  },
  {
    title: "Importaciones Cobus",
    component: ReporteImportacionesCobus,
    recurso: "reportes.importacionescobus",
  },
  {
    title: "Cobus Costa Rica",
    component: ReporteCobusCostarica,
    recurso: "reportes.cobuscostarica",
  },
  {
    title: "Cobus Ecuador",
    component: ReporteCobusEcuador,
    recurso: "reportes.cobusecuador",
  },
  {
    title: "Top Clientes",
    component: ReporteTopVendedores,
    recurso: "reportes.topvendedores",
  },
  {
    title: "Ventas Lubricantes",
    component: ReporteVentasLubricantes,
    recurso: "reportes.ventaslubricantes",
  },
  {
    title: "Ventas Clientes Por Mes",
    component: ReporteVentasClientesPorMes,
    recurso: "reportes.ventasclientespormes",
  },
  {
    title: "Clientes Enrutados",
    component: ClientesEnrutados,
    recurso: "reportes.clientesenrutados",
  },
  {
    title: "Análisis por cliente",
    component: ReporteAnalisisPorCliente,
    recurso: "reportes.analisisporcliente",
  },
  {
    title: "Lista Precios",
    component: ReporteListaPrecios,
    recurso: "reportes.listaprecios",
  },
  {
    title: "Reporte Pareto",
    component: ReportePareto,
    recurso: "reportes.reportepareto",
  },
  {
    title: "Pricing Neumáticos Nuevo",
    component: ReportePricingNeumaticos,
    recurso: "reportes.pricingneumaticos",
  },
  {
    title: "Automax Neumáticos",
    component: ReporteAutomaxNeumaticos,
    recurso: "reportes.automaxneumaticos",
  },
  {
    title: "Unidades Vendidas",
    component: ReporteIkonixUnidadesVendidas,
    recurso: "reportes.unidadesvendidas",
  },
  {
    title: "Top 200 clientes Ikonix",
    component: ReporteTop200ClientesIkonix,
    recurso: "reportes.top200clientesikonix",
  },
  {
    title: "Inventario Bodega Herramientas",
    component: ReporteInventarioBodegaHerramientas,
    recurso: "reportes.inventariobodegaherramientas"
  },
  {
    title: "Ultima Venta y Stock Llantas",
    component: ReporteUltimaVentaStockLlantas,
    recurso: "reportes.ultimaventastockllantas",
  },
  // ================================= VISITAS =================================
  {
    recurso: "visitas",
    title: "Visitas",
    icon: "FaPersonWalking",
    rootOnly: true,
  },
  {
    title: "Asignar",
    component: VisitasAsignar,
    recurso: "visitas.asignar",
  },
  {
    title: "Asignadas",
    component: VisitasAsignadas,
    recurso: "visitas.asignadas",
  },
  // ================================= DOCUMENTACIÓN TÉCNICA =================================
  ...rutasDocumentacionTecnica,
  // ================================= 404 (debe ir al final) =================================
  {
    path: "*",
    title: "No encontrado",
    component: NotFound,
    public: true,
  },

  {
    title: "Cobus",
    icon: "FaDatabase",
    component: StreamlitEmbed,
    recurso: "cobus",
  },
  {
    title: "Víaticos",
    icon: "FaMoneyBill1Wave",
    component: ViaticosEmbed,
    recurso: "viaticos",
  },

];
