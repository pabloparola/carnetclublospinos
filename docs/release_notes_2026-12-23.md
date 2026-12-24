# Release Notes 2026-12-23

## Registro con mail editable, aprobación de socios y documentación UNGS

- **Resumen de contexto:** Implementación del flujo de mail de bienvenida con template editable en Firestore y envío vía Cloud Function, nueva pantalla `/admin/socios` para aprobar registraciones y fotos de socios, corrección de estilos Tailwind v4 en `src/style.css`, configuración del proyecto Firebase `carnet-club-los-pinos` con `firestore.rules`, documentación académica UNGS en `docs/` y artefactos SDD en `openspec/`.
- **Cambios principales:**
  - `src/services/mail/MailService.js`, `src/modules/admin/services/MailTemplateService.js`, `src/modules/admin/views/AdminMailTemplates.vue` y `functions/`: gestión de plantillas de correo en Firestore y disparo de mail de bienvenida.
  - `src/modules/admin/views/AdminSocios.vue` (y servicios/rutas asociadas en `src/modules/admin/`, `src/router/index.js`): panel administrativo `/admin/socios` para revisión, asignación de código y aprobación de registración/foto.
  - `src/modules/carnet/services/RegistroSocioService.js`: integración del registro de socios con el flujo de bienvenida.
  - `src/style.css`: fix de compatibilidad con Tailwind v4.
  - `.firebaserc`, `firebase.json`, `firestore.rules`: configuración de Firebase (`carnet-club-los-pinos`) y reglas de seguridad de Firestore.
  - `docs/` y `openspec/`: documentación del proyecto UNGS y especificaciones/reportes SDD.
- **Estado de verificación:** `PASS` (`npm run build` exitoso, Hosting y Firestore rules desplegados).


## Tema claro/oscuro, numerador de socios desde 1000 y CRUD completo en Admin

- **Resumen de contexto:** Implementación de tema claro/oscuro en Landing y Registro (`useTheme.js`, `style.css`, `Navbar.vue`, `RegistroSocio.vue`, fix contraste `HeroSection.vue` y `SportsSection.vue`), numerador de socios desde 1000 en `contadores/socios`, edición y eliminación de socios en `/admin/socios`, normalización en mayúsculas de `nombre` y `apellido`, quita de mínimo de 10 caracteres en `nombre`, y archivo SDD de `registro-mail-template` y `tema-claro-oscuro`.
- **Cambios principales:**
  - `src/composables/useTheme.js`, `src/main.js`, `src/style.css`, `src/modules/landing/components/Navbar.vue`, `src/modules/landing/components/HeroSection.vue`, `src/modules/landing/components/SportsSection.vue` y `src/modules/carnet/views/RegistroSocio.vue`: implementación de tema claro/oscuro y ajustes de contraste.
  - `src/modules/admin/services/AdminSocioService.js`, `src/modules/admin/views/AdminSocios.vue` y `firestore.rules`: numerador de socios desde 1000 en `contadores/socios` y soporte de edición y eliminación (CRUD completo) en `/admin/socios`.
  - `src/modules/carnet/models/Socio.js`, `src/modules/carnet/views/RegistroSocio.vue` y `src/modules/admin/views/AdminSocios.vue`: normalización en mayúsculas de `nombre` y `apellido` y eliminación de la validación mínima de 10 caracteres en `nombre`.
  - `openspec/changes/archive/` y `openspec/specs/`: archivado de artefactos SDD `registro-mail-template` y `tema-claro-oscuro`.
- **Estado de verificación:** `PASS` (`npm run build` exitoso, `firestore.rules` y Hosting desplegados en `carnet-club-los-pinos`).


## Carnet digital: tema claro/oscuro, regla de foto aprobada, guardia de sesión, logout, Storage y suite Vitest

- **Resumen de contexto:** Habilitación de Firebase Storage (`storage.rules`), tema claro/oscuro en `/dashboard`, regla estricta de `fotoAprobada` con almacenamiento versionado sin sobrescribir la foto aprobada anterior, toggle de botones de foto al hacer clic, foto igualada al tamaño del QR (`9.75rem`), guardia de autenticación en Vue Router (`requiresAuth`), botón Salir (limpieza de sesión/cookies), cabeceras anti-caché PWA en `firebase.json` + recarga por `controllerchange` en `main.js`, configuración de Vitest + `@vue/test-utils` + `jsdom` (19 tests unitarios y funcionales), y archivo SDD de `dashboard-tema-claro-oscuro` y `regla-foto-aprobada-carnet`.
- **Cambios principales:**
  - `storage.rules` y `firebase.json`: habilitación de reglas de Firebase Storage y cabeceras anti-caché PWA para Hosting.
  - `src/modules/carnet/views/SocioDashboard.vue`: tema claro/oscuro en `/dashboard`, regla estricta de `fotoAprobada` con almacenamiento versionado sin sobrescribir la foto aprobada anterior, toggle de botones de foto al hacer clic, foto igualada al tamaño del QR (`9.75rem`) y botón Salir con limpieza de sesión/cookies.
  - `src/router/index.js` y `src/modules/carnet/views/IngresoSocio.vue`: guardia de autenticación en Vue Router (`requiresAuth`) e integración de ingreso/sesión.
  - `src/main.js`: recarga automática por evento `controllerchange` para actualización de PWA.
  - `vitest.config.js`, `package.json`, `package-lock.json` y `tests/`: configuración de Vitest + `@vue/test-utils` + `jsdom` y suite de 6 archivos / 19 tests unitarios y funcionales (`Socio`, `useTheme`, `MailTemplateService`, `RegistroSocio`, `RouterAuthGuard`, `SocioDashboard`).
  - `openspec/changes/archive/` y `openspec/specs/`: archivado de artefactos SDD `dashboard-tema-claro-oscuro` y `regla-foto-aprobada-carnet`.
- **Estado de verificación:** `PASS` (`npm test` 6/6 archivos, 19/19 tests en verde; `npm run build` exitoso; Hosting y Storage rules desplegados en `carnet-club-los-pinos`).


## RBAC multi-rol (6 roles), gestión de usuarios, alta de socios por staff y actividad Colaborador

- **Resumen de contexto:** Implementación de 6 roles multi-rol (`socio`, `portero`, `manager` por deporte, `cajero`, `administrativo` con baja lógica, `admin`) persistidos en `usuarios/{uid}`, pantalla `/admin/usuarios`, alta de socios desde `/admin/socios` (con instancia Auth secundaria sin cerrar sesión) habilitada para `admin`/`administrativo`/`manager`, nueva actividad principal `COLABORADOR` (sin deporte, exenta de cuota), endurecimiento de `firestore.rules` y ampliación de la suite Vitest a 30 tests.
- **Cambios principales:**
  - `src/services/auth/permissions.js`, `src/services/auth/UserAccessService.js`, `src/stores/user/useUserAccess.js` y `src/router/index.js`: modelo RBAC multi-rol (`socio`, `portero`, `manager` por deporte, `cajero`, `administrativo`, `admin`) persistido en `usuarios/{uid}` con resolución de permisos y guardas de navegación.
  - `src/modules/admin/views/AdminUsuarios.vue`: nueva pantalla `/admin/usuarios` para administración de roles y deportes asignados por usuario.
  - `src/firebase.js`, `src/modules/admin/services/AdminSocioService.js`, `src/modules/admin/views/AdminSocios.vue` y `src/modules/carnet/services/RegistroSocioService.js`: alta de socios desde `/admin/socios` mediante instancia Auth secundaria sin cerrar la sesión del operador (habilitada para `admin`, `administrativo` y `manager`) y soporte de baja lógica para `administrativo`.
  - `src/modules/carnet/constants/actividades.js`, `src/modules/carnet/views/RegistroSocio.vue`, `src/modules/carnet/views/SocioDashboard.vue` y `scripts/seed.js`: incorporación de la actividad principal `COLABORADOR` (sin deporte y exenta de cuota).
  - `firestore.rules`: endurecimiento de reglas de seguridad acorde al esquema multi-rol y colección `usuarios/{uid}`.
  - `tests/unit/permissions.spec.js`, `tests/unit/actividades.spec.js`, `tests/functional/RouterAuthGuard.spec.js` y `tests/functional/SocioDashboard.spec.js`: ampliación de la suite Vitest a 8 archivos / 30 tests.
  - `openspec/changes/archive/2026-12-23-roles-y-control-acceso/` y `openspec/specs/roles-y-control-acceso/`: documentación y archivado SDD del cambio de roles y control de acceso.
- **Estado de verificación:** `PASS` (`npm test` 8/8 archivos, 30/30 tests en verde; `npm run build` exitoso; `firestore.rules` y Hosting desplegados en `carnet-club-los-pinos`).


## Cierre circuito registro e ingreso: DNI único, rollback Auth, verificación de mail y recuperación de contraseña

- **Resumen de contexto:** Implementación del índice `dnis/{dni}` (`DniRegistryService.js` + `firestore.rules` solo `get`), validación de DNI único en registro y administración, rollback `deleteUser` en `RegistroSocioService.js` ante fallos de Firestore, sincronización automática de `mailVerificado` + botón reenviar verificación + motivos de rechazo en `SocioDashboard.vue`, badge de verificación en `AdminSocios.vue`, flujo *"¿Olvidaste tu contraseña?"* en `IngresoSocio.vue`, ampliación de Vitest a 37 tests y archivo SDD `cierre-registro-ingreso`.
- **Cambios principales:**
  - `src/modules/carnet/services/DniRegistryService.js` y `firestore.rules`: creación del índice `dnis/{dni}` con regla de acceso solo `get` para validación segura de DNI.
  - `src/modules/carnet/services/RegistroSocioService.js` y `src/modules/admin/services/AdminSocioService.js`: validación de DNI único en registro y administración, más rollback `deleteUser` en Firebase Auth ante fallos de escritura en Firestore.
  - `src/modules/carnet/views/SocioDashboard.vue`: sincronización automática de `mailVerificado`, botón para reenviar verificación de correo y visualización de motivos de rechazo.
  - `src/modules/admin/views/AdminSocios.vue`: badge de estado de verificación de correo en el panel administrativo.
  - `src/modules/carnet/views/IngresoSocio.vue`: flujo *"¿Olvidaste tu contraseña?"* para recuperación de contraseña.
  - `tests/unit/RegistroSocioService.spec.js`, `tests/functional/IngresoSocio.spec.js` y `tests/functional/SocioDashboard.spec.js`: ampliación de la suite Vitest a 10 archivos / 37 tests.
  - `openspec/changes/archive/2026-12-23-cierre-registro-ingreso/` y `openspec/specs/cierre-registro-ingreso/`: documentación y archivado SDD del cambio `cierre-registro-ingreso`.
- **Estado de verificación:** `PASS` (`npm test` 10/10 archivos, 37/37 tests en verde; `npm run build` exitoso; `firestore.rules` y Hosting desplegados en `carnet-club-los-pinos`).


## Módulo de Managers (/manager): categorización Rugby/Hockey, equipos manuales y toma de asistencia

- **Resumen de contexto:** Implementación del motor puro `categorizacion.js` (Rugby Escuelita..M19/Plantel Superior/Veteranos y Hockey Décima..Cuarta con ventana local de hasta 15 días), servicios `ManagerDeporteService` y `AsistenciaService` (Enfoque A con ID determinístico y `writeBatch`), vista mobile-first `/manager` (`ManagerDashboard.vue`) con lista alfabética con `fotoAprobada` y reasignación manual de categorías excluyendo `COLABORADOR`, enlaces en `/dashboard` y `/admin/socios`, 44 tests Vitest en verde y archivo SDD `modulo-managers`.
- **Cambios principales:**
  - `src/modules/manager/utils/categorizacion.js`: motor puro de categorización deportiva (Rugby Escuelita..M19/Plantel Superior/Veteranos y Hockey Décima..Cuarta) y validación de ventana local de hasta 15 días.
  - `src/modules/manager/services/ManagerDeporteService.js` y `src/modules/manager/services/AsistenciaService.js`: gestión de planteles/categorías manuales excluyendo `COLABORADOR` y registro de asistencia con Enfoque A (ID determinístico y `writeBatch`).
  - `src/modules/manager/views/ManagerDashboard.vue`: vista mobile-first `/manager` con lista alfabética, visualización de `fotoAprobada`, toma de asistencia y reasignación manual de categorías.
  - `src/router/index.js`, `src/modules/carnet/views/SocioDashboard.vue` y `src/modules/admin/views/AdminSocios.vue`: configuración de ruta `/manager` y enlaces de navegación desde `/dashboard` y `/admin/socios`.
  - `tests/unit/categorizacion.spec.js`, `tests/functional/ManagerDashboard.spec.js` y `tests/functional/RouterAuthGuard.spec.js`: ampliación de la suite Vitest a 12 archivos / 44 tests.
  - `openspec/changes/archive/2026-12-23-modulo-managers/` y `openspec/specs/modulo-managers/`: documentación y archivado SDD del cambio `modulo-managers`.
- **Estado de verificación:** `PASS` (`npm test` 12/12 archivos, 44/44 tests en verde; `npm run build` exitoso; Hosting desplegado en `carnet-club-los-pinos`).
