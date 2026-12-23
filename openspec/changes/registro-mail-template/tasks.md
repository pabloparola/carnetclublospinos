# Tasks: registro-mail-template

- [x] Crear `src/modules/admin/services/MailTemplateService.js` (CRUD en `mail_templates` + interpolación y fallback).
- [x] Crear `src/services/mail/MailService.js` (renderizado y encolado en colección `mail`).
- [x] Integrar `MailService.sendRegistroSocioEmail(created)` en `src/modules/carnet/services/RegistroSocioService.js`.
- [x] Crear vista `src/modules/admin/views/AdminMailTemplates.vue` con editor, variables, vista previa y envío de prueba.
- [x] Registrar ruta `/admin/templates-mail` en `src/router/index.js`.
- [x] Verificar compilación de producción (`npm run build`).
