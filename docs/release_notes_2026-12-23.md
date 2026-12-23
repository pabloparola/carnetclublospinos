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
