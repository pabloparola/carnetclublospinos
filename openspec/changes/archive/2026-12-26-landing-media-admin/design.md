# Design: landing-media-admin

- `src/services/auth/permissions.js`: `PERMISSIONS.LANDING_MEDIA_MANAGE = 'landing:media_manage'` (solo `admin`).
- `firestore.rules`: `match /config_landing/{docId} { allow read: if true; allow write: if isAdmin(); }`.
- `storage.rules`: `match /landing/{allPaths=**}` con lectura pública y escritura/borrado exclusiva de `admin` (`image/*`, `< 8 MB`).
- `src/modules/admin/utils/backupSerializer.js`: agregar `config_landing` a `BACKUP_COLLECTIONS`.
- `src/modules/landing/services/LandingMediaService.js`: normalización pura `normalizeLandingMedia`, caché local (`clp_landing_media_v1`), CRUD Firestore + Firebase Storage.
- `src/modules/landing/views/Landing.vue`, `HeroSection.vue`, `SportsSection.vue`: consumo reactivo con fallback sin parpadeo.
- `src/modules/admin/views/AdminLandingMedia.vue` + ruta `/admin/landing` + botón en `AdminSocios.vue`.
