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
