# Design: admin-config-integraciones

- `src/services/auth/permissions.js`: agregar `PERMISSIONS.INTEGRACIONES_MANAGE = 'integraciones:manage'` (solo `admin`).
- `functions/src/pagosCore.js`: helpers puros `maskSecret`, `sanitizeSecretInput`, `detectMpTokenMode`, `resolveEffectiveSecret`.
- `functions/index.js`:
  - `pagosApi` vincula `secrets: [mpAccessToken, gmailUser, gmailAppPassword]` y expone endpoints `/admin/integraciones`, `/admin/mercadopago`, `/admin/mercadopago/test`, `/admin/mail`, `/admin/mail/test` validando Firebase ID Token + rol `admin` en `usuarios/{uid}`.
  - `getEffectiveMpConfig()` y `getEffectiveMailConfig()` leen `config_secretos/{mercadopago|mail}` con caché 30s (invalidada en cada write) y fallback a Secret Manager.
- `firestore.rules`: `match /config_secretos/{secretId} { allow read, write: if false; }`.
- `src/modules/admin/utils/backupSerializer.js`: `BACKUP_EXCLUDED_COLLECTIONS = Object.freeze(['mail', 'config_secretos'])`.
- `src/modules/admin/services/IntegracionesService.js` y `src/modules/admin/views/AdminIntegraciones.vue` + ruta `/admin/integraciones` + botones en `AdminSocios.vue` y `CajaDashboard.vue`.
