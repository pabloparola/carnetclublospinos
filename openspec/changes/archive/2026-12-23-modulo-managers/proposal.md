# Proposal: modulo-managers

## Intent

Construir el **Módulo de Managers / Entrenadores (`/manager`)** para que los managers deportivos (acotados a su deporte asignado: `RUGBY` y/o `HOCKEY`, además de `admin`) puedan:
1. Ver el padrón deportivo con la **categoría sugerida automáticamente** según año de nacimiento, **cambiar manualmente la categoría** de cualquier jugador para armar equipos y **habilitar/deshabilitar** su participación deportiva.
2. Tomar y editar **asistencia rápida** desde una **lista alfabética con fotos (`fotoAprobada`)** diseñada mobile-first para usar al costado de la cancha, respetando la restricción de **hasta 15 días atrás** (`agents.md`).

## Scope

### In Scope
- **Motor puro de categorización y fechas (`src/modules/manager/utils/categorizacion.js`):**
  - Catálogos completos de categorías para `RUGBY` (`Escuelita`, `M8`..`M14`, `M15`..`M19`, `Plantel Superior`, `Veteranos`) y `HOCKEY` (`Décima`, `Novena`, `Octava`, `Séptima`, `Sexta`, `Quinta`, `Mayores`, `Cuarta`).
  - Cálculo automático de categoría sugerida por año de nacimiento (`edad = anioActual - anioNacimiento`, alineado con los años de `agents.md` para 2026 y proyectable a años futuros; `Veteranos` en Rugby como opción manual para `>= 35` o cuando el manager lo asigne).
  - Validación de ventana de asistencia usando fecha local `YYYY-MM-DD` (sin desfase UTC): únicamente entre `hoy - 15 días` y `hoy`.
- **Servicio deportivo y de asistencia:**
  - `src/modules/manager/services/ManagerDeporteService.js`: listar socios del deporte (excluyendo `COLABORADOR` / `permiteDeporte === false` y socios en `baja`/`rechazado`), cambiar categoría manualmente (`categoria`), resetear a sugerida y habilitar/deshabilitar participación en categorías (`categoriasHabilitadas`).
  - `src/modules/manager/services/AsistenciaService.js`: **Enfoque A** — 1 documento por asistencia con ID determinístico `asistencias/{deporte}_{categoriaSlug}_{fecha}_{socioId}` (`socio_id`, `usuario_manager_id`, `deporte`, `categoria`, `fecha`, `presente`, `updatedAt`), guardado atómico con `writeBatch`, y validación estricta de ventana de 15 días.
- **Vista `src/modules/manager/views/ManagerDashboard.vue` (ruta `/manager`):**
  - Acceso protegido por `PERMISSIONS.ASISTENCIA_MANAGE` (`manager` y `admin`) y botón de acceso directo en `SocioDashboard.vue` y `AdminSocios.vue`.
  - Selector de deporte acotado a `deportesAsignados` del manager (o ambos para `admin`).
  - **Pestaña 1 — Toma de Asistencia:** selector de categoría y fecha (con `min`/`max` de 15 días), búsqueda, lista alfabética (`Apellido, Nombre`) con `fotoAprobada` (o iniciales si no tiene foto aprobada), toggle rápido Presente/Ausente, botones *Todos presentes / Ninguno*, contador en vivo y guardado batch.
  - **Pestaña 2 — Categorías y Equipos:** tabla/tarjetas mobile-first con categoría sugerida por nacimiento, selector manual para cambiar a cualquier categoría del deporte, switch de habilitado/deshabilitado en el equipo y botón de acceso a *Nuevo Socio* (`/admin/socios`).
- **Tests unitarios y funcionales en Vitest (`npm test`):**
  - `tests/unit/categorizacion.spec.js`: todos los cortes de edad de Rugby y Hockey, socios sin nacimiento y ventana exacta de 15 días (hoy, día -15, día -16 rechazado, mañana rechazado).
  - `tests/functional/ManagerDashboard.spec.js`: exclusión de `COLABORADOR`, cambio manual de categoría, habilitación/deshabilitación y toma/guardado de asistencia alfabética con foto aprobada.

### Out of Scope
- Reportes estadísticos históricos exportables (PDF/Excel) de asistencias por temporada.
- Módulos de Caja/Cuotas (`/caja`) y Escáner QR de Portería (`/porteria`).

## Approach

1. Implementar las funciones puras en `categorizacion.js` (cero dependencias de Firebase, 100% testables en milisegundos).
2. Persistir cambios de categoría/habilitación directamente en `socios/{socioId}` aprovechando la regla existente en `firestore.rules` (`['categoria', 'categoriasHabilitadas', 'actividadId']`) y persistir asistencias en `asistencias/{id}` mediante `writeBatch` (Enfoque A).
3. Diseñar `ManagerDashboard.vue` mobile/tablet-first con tarjetas grandes tocables con el pulgar para agilizar la toma de asistencia en campo.
