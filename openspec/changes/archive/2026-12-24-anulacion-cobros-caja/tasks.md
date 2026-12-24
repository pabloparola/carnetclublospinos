# Tasks: anulacion-cobros-caja

- [x] Agregar permisos `CUOTAS_ANULAR_HOY` (`cajero`) y `CUOTAS_ANULAR_CUALQUIERA` (`admin`) en `src/services/auth/permissions.js`.
- [x] Agregar `getLocalDateString`, `puedeAnularCobro` y soporte de anulaciones (sin sumar al importe) en `buildResumenPlanillaImputada` y `buildPlanillaImputadaCSV` en `src/modules/caja/utils/cuotasCalculator.js`.
- [x] Implementar `CuotaService.anularPago` (`writeBatch` atómico) y `CuotaService.listAnulaciones` en `src/modules/caja/services/CuotaService.js`.
- [x] Agregar reglas inmutables para `anulaciones_cuotas` en `firestore.rules`.
- [x] Integrar botón/modal de anulación por rol, filas anuladas con usuario/motivo y filtro `Todos / Cobros / Anulaciones` en `src/modules/caja/views/CajaDashboard.vue`.
- [x] Agregar tests unitarios y funcionales cubriendo cajero (hoy vs día anterior), admin (cualquier fecha), auditoría de usuario y planilla sin suma de anulaciones.
- [x] Ejecutar `npm test`, `npm run build` y desplegar `firestore:rules` + `hosting`.
