# Design: registro-mail-template

## Architecture Decisions

- **Persistencia de templates:** Firestore `mail_templates/registro_socio` vía `MailTemplateService` (`src/modules/admin/services/MailTemplateService.js`). Se mantiene `DEFAULT_TEMPLATES` en código como fallback si el documento aún no existe o falla la lectura.
- **Cola de envío:** Firestore `mail` vía `MailService.sendFromTemplate()` (`src/services/mail/MailService.js`), siguiendo el esquema `{ to, message: { subject, html, text }, meta }` esperado por la extensión oficial de Firebase `firestore-send-mail`.
- **Integración en registración:** `RegistroSocioService.registrarSocio()` (`src/modules/carnet/services/RegistroSocioService.js`) invoca `MailService.sendRegistroSocioEmail(created)` tras persistir el socio, dentro de un `try/catch` no bloqueante.
- **UI Admin:** `src/modules/admin/views/AdminMailTemplates.vue` montada en `/admin/templates-mail` (`src/router/index.js`), diseño mobile/tablet-first con Tailwind CSS y Lucide icons.
