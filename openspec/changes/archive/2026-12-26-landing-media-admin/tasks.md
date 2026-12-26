# Tasks: landing-media-admin

- [x] Agregar permiso `LANDING_MEDIA_MANAGE`, reglas en `firestore.rules` y `storage.rules`, y colección `config_landing` en `BACKUP_COLLECTIONS`.
- [x] Crear `src/modules/landing/services/LandingMediaService.js` y conectar `Landing.vue`, `HeroSection.vue` (soporte 1 o varias fotos rotativas) y `SportsSection.vue`.
- [x] Crear vista `src/modules/admin/views/AdminLandingMedia.vue`, registrar ruta `/admin/landing` en `src/router/index.js` y botón en `AdminSocios.vue`.
- [x] Agregar tests unitarios (`landingMedia.spec.js`), funcionales (`AdminLandingMedia.spec.js`, `Landing.spec.js`) y RBAC (`RouterAuthGuard.spec.js`, `permissions.spec.js`).
- [x] Ejecutar `npm test`, `npm run build` y desplegar `firestore:rules`, `storage` y `hosting`.
