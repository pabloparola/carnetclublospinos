# Proposal: Panel Admin de Integraciones (Mercado Pago y Mail SMTP)

## Intent

Permitir que el usuario con rol `admin` configure, pruebe y actualice desde la app web (`/admin/integraciones`) tanto el **`MP_ACCESS_TOKEN` de Mercado Pago** como las credenciales de **Correo Saliente (Gmail usuario + App Password)** sin necesidad de usar la terminal ni redesplegar Firebase Functions, manteniendo máxima seguridad (tokens nunca devueltos en texto plano al navegador, cerrados en `firestore.rules` y excluidos del backup JSON).

## Scope

### In Scope
- **RBAC (`PERMISSIONS.INTEGRACIONES_MANAGE`):** permiso exclusivo del rol `admin`.
- **Almacenamiento privado de servidor (`config_secretos/mercadopago` y `config_secretos/mail`):**
  - `firestore.rules`: `allow read, write: if false;` (solo accesible por Cloud Functions Admin SDK).
  - `backupSerializer.js`: `config_secretos` agregado a `BACKUP_EXCLUDED_COLLECTIONS` para no exportar jamás credenciales en `/admin/backup`.
- **Backend en `functions/index.js` (`pagosApi` + `sendMailOnCreate`) y `functions/src/pagosCore.js`:**
  - Helpers puros `maskSecret`, `sanitizeSecretInput`, `detectMpTokenMode`, `resolveEffectiveSecret`.
  - Endpoints protegidos por Firebase ID Token + rol `admin` en Firestore:
    - `GET /api/pagos/admin/integraciones` (solo estado y valores enmascarados).
    - `POST /api/pagos/admin/mercadopago` y `POST /api/pagos/admin/mercadopago/test` (prueba real contra `/users/me` y `/checkout/preferences`).
    - `POST /api/pagos/admin/mail` y `POST /api/pagos/admin/mail/test` (verificación SMTP `transporter.verify()` y envío opcional de mail de prueba).
  - Resolución en vivo: `pagosApi` y `sendMailOnCreate` priorizan `config_secretos` (con caché corta invalidada al guardar) y hacen fallback automático a Firebase Secret Manager (`MP_ACCESS_TOKEN`, `GMAIL_USER`, `GMAIL_APP_PASSWORD`).
- **Frontend (`/admin/integraciones` — `AdminIntegraciones.vue` + `IntegracionesService.js`):**
  - Tarjetas para Mercado Pago y Mail SMTP con inputs enmascarados, botones **Probar conexión**, **Guardar** y **Quitar credenciales web**, y accesos directos en `AdminSocios.vue` y `CajaDashboard.vue`.
- **Tests unitarios, funcionales y RBAC.**

### Out of Scope
- Configuración de otros proveedores de pago distintos de Mercado Pago.

## Success Criteria
- [ ] Un `admin` puede cargar/actualizar/probar `MP_ACCESS_TOKEN` y credenciales Gmail SMTP desde `/admin/integraciones` y los cambios aplican en vivo sin redeploy.
- [ ] Ningún otro rol (`socio`, `cajero`, `administrativo`, `manager`, `portero`) puede acceder a `/admin/integraciones` ni a `/api/pagos/admin/*`.
- [ ] `config_secretos` bloquea lectura/escritura directa en `firestore.rules` y queda excluida del backup JSON.
- [ ] `npm test`, `npm run build` y despliegue (`firestore:rules`, `functions`, `hosting`) pasan en verde.
