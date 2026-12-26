# Spec: admin-config-integraciones

## Requirements & Scenarios

### 1. Acceso exclusivo de administrador
- **Given:** Un usuario autenticado con rol `admin` navega a `/admin/integraciones`.
- **Then:** El router permite el acceso y carga el estado enmascarado de Mercado Pago y Mail desde `GET /api/pagos/admin/integraciones`.
- **Given:** Un usuario con rol `administrativo`, `cajero` o `socio` intenta acceder a `/admin/integraciones` o llamar a `/api/pagos/admin/*`.
- **Then:** El router redirige a `/dashboard?denied=1` y el backend rechaza con `403 Forbidden`.

### 2. Configuración y prueba en vivo de Mercado Pago
- **Given:** El administrador pega un `MP_ACCESS_TOKEN` en `/admin/integraciones`.
- **When:** Pulsa **Probar conexión**.
- **Then:** El backend consulta `GET /users/me` y prueba `POST /checkout/preferences` en Mercado Pago informando si Checkout Pro está autorizado o el código/motivo exacto de rechazo (ej. `403 UNAUTHORIZED`).
- **When:** Pulsa **Guardar configuración**.
- **Then:** Guarda el token en `config_secretos/mercadopago` (inaccesible desde cliente), invalida la caché del servidor y devuelve solo el token enmascarado; `/pagar/:dni` comienza a usarlo de inmediato sin redeploy.

### 3. Configuración y prueba en vivo de Correo Saliente (SMTP / Gmail)
- **Given:** El administrador ingresa usuario Gmail, App Password y nombre de remitente en `/admin/integraciones`.
- **When:** Pulsa **Probar conexión** (con o sin destinatario de prueba).
- **Then:** El backend verifica la conexión SMTP con `nodemailer` (y envía un correo de prueba si se indicó destinatario).
- **When:** Pulsa **Guardar configuración**.
- **Then:** Guarda en `config_secretos/mail` y `sendMailOnCreate` utiliza esas credenciales en vivo (con fallback a Secret Manager si se quitan las credenciales web).

### 4. Seguridad y exclusión de Backup
- **Then:** `firestore.rules` define `match /config_secretos/{secretId} { allow read, write: if false; }` y `BACKUP_EXCLUDED_COLLECTIONS` incluye `'config_secretos'`, garantizando que jamás se exporten secretos en `/admin/backup`.
