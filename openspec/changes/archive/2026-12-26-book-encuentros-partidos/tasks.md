# Tasks: book-encuentros-partidos

- [x] Agregar `PERMISSIONS.BOOK_MANAGE`, reglas en `firestore.rules` (`book_encuentros`) y `storage.rules` (`/book/**`), y alta en `BACKUP_COLLECTIONS`.
- [x] Crear utilidades puras `src/modules/book/utils/bookUtils.js` y servicio `src/modules/book/services/BookService.js`.
- [x] Crear vista `src/modules/book/views/BookDashboard.vue` (Propuesta A + Lightbox + modal publicación máx. 3 fotos), registrar `/book` y agregar accesos en `SocioDashboard.vue`, `ManagerDashboard.vue` y `AdminSocios.vue`.
- [x] Escribir tests unitarios (`bookUtils.spec.js`), funcionales (`BookDashboard.spec.js`) y RBAC (`permissions.spec.js`, `RouterAuthGuard.spec.js`).
- [x] Ejecutar `npm test`, `npm run build` y desplegar `firestore:rules`, `storage` y `hosting`.
