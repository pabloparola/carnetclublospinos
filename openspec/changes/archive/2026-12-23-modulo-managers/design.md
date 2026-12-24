# Design: modulo-managers

- **`src/modules/manager/utils/categorizacion.js`:**
  - Catálogos `CATEGORIAS_POR_DEPORTE` (`RUGBY` y `HOCKEY`).
  - `calcularCategoriaSugerida(deporte, nacimiento, anioReferencia)` y `getCategoriaEfectiva(socio, anioReferencia)`.
  - `isSocioElegibleDeporte(socio)` (`permiteDeporte !== false && actividadId !== 'COLABORADOR' && estado !== 'baja' && estado !== 'rechazado'`).
  - `isSocioHabilitadoEnCategoria(socio, deporte, categoria, anioReferencia)`.
  - `formatLocalDate`, `getMinAttendanceDate`, `isFechaAsistenciaValida` (15 días exactos en calendario local sin desfase UTC), `buildAsistenciaDocId`.
- **`src/modules/manager/services/ManagerDeporteService.js`:**
  - `listSociosPorDeporte(deporte)`: filtra socios elegibles del deporte ordenados alfabéticamente por `apellido`, `nombre`.
  - `actualizarCategoriaYHabilitacion(socioId, { categoria, habilitado })`: actualiza `categoria` y `categoriasHabilitadas` en `socios/{socioId}` (autorizado por `firestore.rules` para `manager` y `admin`).
- **`src/modules/manager/services/AsistenciaService.js`:**
  - `getAsistenciasPorFecha({ deporte, categoria, fecha })`: consulta colección `asistencias` filtrada por `deporte`, `categoria`, `fecha`.
  - `guardarAsistencias({ deporte, categoria, fecha, registros, managerUid })`: valida `isFechaAsistenciaValida(fecha)` y ejecuta `writeBatch` con ID determinístico `{deporte}_{categoriaSlug}_{fecha}_{socioId}`.
- **`src/modules/manager/views/ManagerDashboard.vue`:**
  - Ruta `/manager` protegida con `requiredPermission: PERMISSIONS.ASISTENCIA_MANAGE`.
  - Dos pestañas mobile-first: **Toma de Asistencia** y **Categorías y Equipos**.
