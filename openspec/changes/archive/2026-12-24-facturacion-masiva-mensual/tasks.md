# Tasks: facturacion-masiva-mensual

- [x] Agregar `planPago` en `Socio.js`, `AdminSocioService.js` y formularios de alta/edición en `AdminSocios.vue`.
- [x] Agregar `normalizePlanPago`, `planIncluyeMes` y `planificarFacturacionMasiva` en `src/modules/caja/utils/cuotasCalculator.js`.
- [x] Implementar `listByPeriodo`, `listFacturaciones`, `cambiarPlanPagoSocio` y `generarFacturacionMasiva` (chunks 400 + `facturaciones_mensuales`) en `src/modules/caja/services/CuotaService.js`.
- [x] Actualizar `firestore.rules` (permiso acotado `planPago` para `cajero` en `socios` + reglas inmutables `facturaciones_mensuales`) e incluir `facturaciones_mensuales` (`createOnly: true`) en `BACKUP_COLLECTIONS` (`backupSerializer.js`).
- [x] Integrar cambio de plan del socio y nueva pestaña **Facturación Masiva** (vista previa, emisión e historial) en `src/modules/caja/views/CajaDashboard.vue`.
- [x] Agregar tests unitarios y funcionales cubriendo calendario por plan (Ene/Dic vs Feb–Nov), cambio de plan sobre impagas, idempotencia y pestaña de Facturación Masiva.
- [x] Ejecutar `npm test`, `npm run build` y desplegar `firestore:rules` + `hosting`.
