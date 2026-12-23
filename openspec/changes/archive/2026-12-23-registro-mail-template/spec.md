# Spec: registro-mail-template

## Requirements & Scenarios

### 1. Envío al registrar socio
- **Given:** Un aspirante completa el registro válido en `/registro`.
- **When:** `RegistroSocioService.registrarSocio()` crea el documento `Socio` en Firestore.
- **Then:** Se consulta `mail_templates/registro_socio` (o fallback local si no existe), se interpolan los datos del socio y, si `enabled !== false`, se crea un documento en la colección `mail` con `to: [socio.mail]` y `message: { subject, html, text }`.
- **Edge case:** Si falla el encolado en `mail`, se registra `console.warn` y el alta del socio NO se bloquea.

### 2. Edición y vista previa de template
- **Given:** Un administrador accede a `/admin/templates-mail`.
- **When:** Modifica `enabled`, `subject`, `html` o `text` y guarda.
- **Then:** Se persiste en `mail_templates/registro_socio` con `updatedAt: serverTimestamp()`.
- **When:** Hace clic en "Probar" con un email destino.
- **Then:** Guarda el template actual y encola un correo de prueba con datos de ejemplo en `mail`.

### 3. Seguridad HTML
- **When:** Se renderiza `html` con datos provistos por el usuario.
- **Then:** Los valores interpolados en `html` se escapan (`&`, `<`, `>`, `"`, `'`) para evitar inyección HTML.
