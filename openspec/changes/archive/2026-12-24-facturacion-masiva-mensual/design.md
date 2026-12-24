# Design: facturacion-masiva-mensual

## Architecture Decisions
1. **`planPago` como atributo del socio (`socios/{id}`):** Default `'EFECTIVO_TRANSFERENCIA'` cuando está vacío para retrocompatibilidad con socios ya cargados. `firestore.rules` permite a `cajero` actualizar exclusivamente `['planPago', 'updatedAt']` en `socios/{socioId}`.
2. **Migración atómica de impagas (`CuotaService.cambiarPlanPagoSocio`):** Usa un `writeBatch` (o chunks de 400 si superara el límite) que actualiza el socio + cada cuota `pendiente` recalculando `montoOriginal` con `calcularImporteTarifa(tarifa, nuevoPlanPago)`. Las cuotas `pagada` y `ajustada` se preservan sin cambios.
3. **Planificación pura (`planificarFacturacionMasiva`):** Separa completamente la clasificación y los totales estimados en `cuotasCalculator.js`, permitiendo vista previa instantánea con una sola lectura Firestore (`where('periodo', '==', periodo)`) y tests unitarios determinísticos.
4. **Idempotencia + Auditoría inmutable (`facturaciones_mensuales`):** Reutiliza ID determinístico `${socioId}_${YYYY-MM}` en lotes de 400 operaciones y guarda cada corrida en `facturaciones_mensuales` (`allow update, delete: if false`, `createOnly: true` en `BACKUP_COLLECTIONS`).
