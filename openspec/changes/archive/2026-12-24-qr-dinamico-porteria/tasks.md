# Tasks: qr-dinamico-porteria

- [x] Crear motor puro de QR dinámico `src/modules/carnet/utils/carnetQr.js` (rotación cada 60s, firma y validación anti-captura).
- [x] Integrar QR dinámico rotativo con cuenta regresiva, soporte offline local y acceso directo a `/porteria` en `src/modules/carnet/views/SocioDashboard.vue`.
- [x] Crear `src/modules/porteria/services/PorteriaService.js` y vista `src/modules/porteria/views/PorteriaDashboard.vue` (escáner cámara `jsqr`, búsqueda por DNI/N°, foto aprobada, semáforo y registro de ingresos del día).
- [x] Registrar ruta `/porteria` (`PERMISSIONS.CARNET_VALIDATE`) en `src/router/index.js`, agregar acceso en `AdminSocios.vue`, actualizar `firestore.rules` (`accesos_porteria`) e incluir `accesos_porteria` (`createOnly: true`) en `BACKUP_COLLECTIONS`.
- [x] Agregar tests unitarios (`carnetQr.spec.js`), funcionales (`PorteriaDashboard.spec.js`, `SocioDashboard.spec.js`) y RBAC (`RouterAuthGuard.spec.js`).
- [x] Ejecutar `npm test`, `npm run build` y desplegar `firestore:rules` + `hosting`.
