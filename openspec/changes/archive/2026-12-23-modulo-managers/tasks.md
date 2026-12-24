# Tasks: modulo-managers

- [x] Crear motor puro `src/modules/manager/utils/categorizacion.js` (categorías Rugby/Hockey, elegibilidad, ventana de 15 días).
- [x] Crear `src/modules/manager/services/ManagerDeporteService.js` y `src/modules/manager/services/AsistenciaService.js`.
- [x] Crear vista `src/modules/manager/views/ManagerDashboard.vue` con pestañas Toma de Asistencia (alfabética con `fotoAprobada`) y Categorías/Equipos.
- [x] Registrar ruta `/manager` en `src/router/index.js` y enlaces de acceso directo en `SocioDashboard.vue` y `AdminSocios.vue`.
- [x] Agregar tests unitarios (`tests/unit/categorizacion.spec.js`) y funcionales (`tests/functional/ManagerDashboard.spec.js`), actualizar `RouterAuthGuard.spec.js`.
- [x] Ejecutar `npm test`, `npm run build` y desplegar Hosting.
