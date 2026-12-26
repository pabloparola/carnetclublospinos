# Tasks: admin-config-integraciones

- [x] Agregar permiso `INTEGRACIONES_MANAGE` en `src/services/auth/permissions.js`.
- [x] Agregar helpers puros de enmascaramiento/resolución en `functions/src/pagosCore.js`, endpoints admin y carga dinámica de secretos en `functions/index.js`, regla cerrada `config_secretos` en `firestore.rules` y exclusión en `backupSerializer.js`.
- [x] Crear `src/modules/admin/services/IntegracionesService.js`, vista `src/modules/admin/views/AdminIntegraciones.vue`, ruta `/admin/integraciones` en `src/router/index.js` y botones en `AdminSocios.vue` y `CajaDashboard.vue`.
- [x] Agregar tests unitarios (`pagosCore.spec.js`, `permissions.spec.js`), funcionales (`AdminIntegraciones.spec.js`) y RBAC (`RouterAuthGuard.spec.js`).
- [x] Ejecutar `npm test`, `npm run build` y desplegar `firestore:rules`, `functions` y `hosting`.
