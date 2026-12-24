# Tasks: backup-firestore-admin

- [x] Agregar `PERMISSIONS.BACKUP_MANAGE` (exclusivo `admin`) en `src/services/auth/permissions.js`.
- [x] Crear motor puro `src/modules/admin/utils/backupSerializer.js` (colecciones, serialización de `Timestamp`, validación y chunking).
- [x] Crear `src/modules/admin/services/BackupService.js` (`exportBackup`, `restoreBackup` con `createOnly` en `anulaciones_cuotas`) y ajustar `allow create` para `admin` en `firestore.rules`.
- [x] Crear vista `src/modules/admin/views/AdminBackup.vue`, registrar ruta `/admin/backup` en `src/router/index.js` y agregar accesos directos en `AdminSocios.vue` y `AdminUsuarios.vue`.
- [x] Agregar tests unitarios (`tests/unit/backupSerializer.spec.js`, `permissions.spec.js`) y funcionales (`tests/functional/AdminBackup.spec.js`, `RouterAuthGuard.spec.js`).
- [x] Ejecutar `npm test`, `npm run build` y desplegar `firestore:rules` + `hosting`.
