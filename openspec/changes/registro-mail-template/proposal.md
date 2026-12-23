# Proposal: registro-mail-template

## Intent

Permitir que al registrarse un nuevo socio, el sistema envíe automáticamente un correo de bienvenida/confirmación cuyo asunto y cuerpo (HTML y texto plano) puedan editarse dinámicamente desde un template sin necesidad de redesplegar la aplicación.

## Scope

### In Scope
- Colección `mail_templates` en Firestore (`registro_socio`) con fallback local por defecto.
- Servicio `MailTemplateService` con interpolación segura de variables (`{{nombre}}`, `{{apellido}}`, `{{dni}}`, `{{mail}}`, `{{actividad}}`, `{{estado}}`, `{{clubNombre}}`, `{{anio}}`).
- Servicio `MailService` para encolar correos en la colección `mail` de Firestore (compatible con Firebase Trigger Email / Cloud Function).
- Integración no bloqueante en `RegistroSocioService.registrarSocio()`.
- Vista administrativa `/admin/templates-mail` (`AdminMailTemplates.vue`) con editor, inserción de variables, vista previa en vivo y envío de prueba.

### Out of Scope
- Configuración de credenciales SMTP en Firebase Console / extensión `firestore-send-mail`.
- Plantillas para otros eventos (aprobación de socio, rechazo de foto, recordatorio de cuota).
