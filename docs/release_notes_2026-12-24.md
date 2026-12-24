# Release Notes 2026-12-24

## Módulo de Caja, Planilla Imputada, Anulación de Cobros y Backup/Restauración de Firestore

- **Resumen de contexto:** Cierre e integración de los 3 cambios archivados (`modulo-caja-cuotas`, `anulacion-cobros-caja`, `backup-firestore-admin`) con soporte completo en plan Spark.
- **Cambios principales:**
  - Módulo `/caja` (`CajaDashboard.vue`, `cuotasCalculator.js`, `TarifaService.js`, `CuotaService.js`): tarifas 2026, descuentos Tarjeta (-10% 12 cuotas), exención `COLABORADOR`, Regla de Oro de actualización de deuda y desglose en 3 tramos (`a vencer`, `vencida` 1–2 meses, `en mora` 3+ meses) reflejado también en `/dashboard`.
  - Pestaña **Planilla Imputada**: medios de cobro desagregados (`Efectivo`, `Transferencia`, `Tarjeta de Crédito -10%`), filtros, totales por método y exportación CSV para Excel.
  - **Anulación de cobros con auditoría inmutable** (`anulaciones_cuotas` en `firestore.rules`): `cajero` solo anula cobranzas del día (hora local), `admin` cualquier recibo; reversión atómica (`writeBatch`), registro del usuario responsable y motivo, inclusión en Planilla Imputada y CSV con importe efectivo `$0` (sin sumar al total).
  - **Backup y Restauración de Firestore** (`/admin/backup`, permiso exclusivo `BACKUP_MANAGE`): exportación JSON lossless de `Timestamp` de las 10 colecciones, restauración merge no destructiva por lotes (400 docs) con vista previa, confirmación `RESTAURAR`, `createOnly` en `anulaciones_cuotas` y test guardia contra `firestore.rules`.
  - Regla en `.gitignore` para excluir archivos locales `backup-club-los-pinos-*.json`.
- **Estado de verificación:** `PASS` (`npm test` 16/16 archivos / 64/64 tests, `npm run build` OK, `firebase deploy` de `firestore.rules` y Hosting OK).
