# Tasks: ajuste-excepciones-cuotas

- [x] Agregar `isCuotaCancelada`, soporte `estado: 'ajustada'` en deuda/FIFO/anulación y tipo `AJUSTE` (sin sumar) en `buildResumenPlanillaImputada` / `buildPlanillaImputadaCSV` en `src/modules/caja/utils/cuotasCalculator.js`.
- [x] Implementar `CuotaService.ajustarCuota()` (FIFO + motivo obligatorio + `writeBatch` atómico con `ajustes_cuotas` sin emitir comprobante), consulta `['pagada', 'ajustada']` y anulación de ajustes en `src/modules/caja/services/CuotaService.js`.
- [x] Agregar reglas inmutables para `ajustes_cuotas` en `firestore.rules` e incluir `ajustes_cuotas` (`createOnly: true`) en `BACKUP_COLLECTIONS` (`backupSerializer.js`).
- [x] Integrar botón **Ajustar ($0)** (FIFO), modal de confirmación con motivo obligatorio, filas `AJUSTE` con motivo/usuario y filtro `Solo Ajustes` en `src/modules/caja/views/CajaDashboard.vue`.
- [x] Agregar tests unitarios y funcionales cubriendo FIFO, motivo obligatorio, no-suma en caja, CSV y anulación de ajustes.
- [x] Ejecutar `npm test`, `npm run build` y desplegar `firestore:rules` + `hosting`.
