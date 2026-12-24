# Proposal: Plan de Pago por Socio y Facturación Masiva Mensual

## Intent

Evitar la emisión manual socio por socio al inicio de cada mes incorporando un campo de plan de pago habitual (`planPago`) en cada socio, migrando automáticamente sus cuotas impagas cuando cambia de plan, y agregando una pestaña de **Facturación Masiva Mensual** en `/caja` con vista previa, ejecución idempotente por lotes e historial de corridas.

## Scope

### In Scope
- **Campo `planPago` en Socio (`socios/{id}`):** `'EFECTIVO_TRANSFERENCIA'` (10 cuotas, Feb–Nov, valor por defecto) o `'TARJETA_CREDITO'` (12 cuotas, Ene–Dic, 10% desc.). Configurable en `/admin/socios` (alta/edición) y en `/caja` (ficha del socio).
- **Cambio de plan con recálculo automático de impagas:** `CuotaService.cambiarPlanPagoSocio()` ejecuta un `writeBatch` atómico que actualiza `socios/{id}.planPago` y reasigna todas las cuotas `pendiente` del socio al nuevo plan/método (recalculando `montoOriginal` con la tarifa vigente y descuento correspondiente), sin tocar cuotas `pagada` ni `ajustada`.
- **Motor puro `planificarFacturacionMasiva()` (`cuotasCalculator.js`):** clasifica socios para un período `YYYY-MM` en:
  - **A emitir:** socios `estado === 'activo'`, no exentos/Colaboradores, sin cuota previa en ese período y cuyo `planPago` incluya ese mes (Ene/Dic solo `TARJETA_CREDITO`; Feb–Nov ambos planes).
  - **Omitidos:** ya emitidos ese mes, excluidos por calendario de su plan (ej. Efectivo en Ene/Dic), exentos/Colaboradores, o inactivos (`pendiente_aprobacion`, `baja`, `rechazado`).
  - Calcula totales estimados por tarifa y por plan.
- **Emisión idempotente por lotes + auditoría (`facturaciones_mensuales`):** `CuotaService.generarFacturacionMasiva()` escribe cuotas faltantes en chunks de hasta 400 docs (`writeBatch`) y guarda registro inmutable en `facturaciones_mensuales` (período, fecha, operador, emitidas, omitidas, total proyectado).
- **Pestaña `Facturación Masiva` en `/caja`:** selector Año/Mes (por defecto mes actual), filtro opcional por actividad, vista previa revisable, confirmación explícita e historial de corridas.
- **Seguridad y Backup:** `firestore.rules` (habilitar `cajero` a actualizar solo `['planPago', 'updatedAt']` en `socios`; reglas inmutables para `facturaciones_mensuales`) e inclusión de `facturaciones_mensuales` (`createOnly: true`) en `BACKUP_COLLECTIONS` (validado por test guardia).
- **Tests unitarios y funcionales** (calendario Ene/Dic vs Feb–Nov, migración de impagas al cambiar plan, idempotencia, vista previa y ejecución masiva).

### Out of Scope
- Cron automático programado de facturación sin intervención humana (disparo manual controlado por cajero/admin).
- Envío masivo automático de mails al emitir cuotas.

## Approach

Agregar `planPago` al modelo `Socio`, extender `cuotasCalculator.js` con `planIncluyeMes()` y `planificarFacturacionMasiva()`, sumar `listByPeriodo()`, `cambiarPlanPagoSocio()` y `generarFacturacionMasiva()` en `CuotaService.js`, y añadir la pestaña y selector de plan en `CajaDashboard.vue` y `AdminSocios.vue`.

## Affected Areas

| Area | Impact | Description |
|------|--------|-------------|
| `src/modules/carnet/models/Socio.js`, `AdminSocioService.js`, `AdminSocios.vue` | Modified | Soporte de campo `planPago` en alta/edición de socio. |
| `src/modules/caja/utils/cuotasCalculator.js` | Modified | `normalizePlanPago`, `planIncluyeMes`, `planificarFacturacionMasiva`. |
| `src/modules/caja/services/CuotaService.js` | Modified | `listByPeriodo`, `listFacturaciones`, `cambiarPlanPagoSocio`, `generarFacturacionMasiva` (chunks 400 + auditoría). |
| `src/modules/caja/views/CajaDashboard.vue` | Modified | Selector/cambio de plan del socio con migración de impagas y pestaña **Facturación Masiva** con vista previa e historial. |
| `firestore.rules`, `backupSerializer.js` | Modified | Permiso acotado `planPago` para `cajero`, reglas `facturaciones_mensuales` y alta en `BACKUP_COLLECTIONS`. |
| `tests/unit/cuotasCalculator.spec.js`, `tests/functional/CajaDashboard.spec.js` | Modified | Cobertura de calendario por plan, cambio de plan y facturación masiva. |

## Risks

| Risk | Likelihood | Mitigation |
|------|------------|------------|
| Emitir cuotas duplicadas al correr el mes dos veces | Low | ID determinístico `${socioId}_${YYYY-MM}` + pre-consulta `listByPeriodo` que omite ya emitidos. |
| Facturar en Enero/Diciembre a socios de Efectivo | Low | Validación automática en `planIncluyeMes()` + desglose explícito en vista previa. |

## Rollback Plan

Revertir `firestore.rules`, `backupSerializer.js` y cambios en `src/modules/caja/` y `AdminSocios.vue`; los socios sin `planPago` caen por defecto en `EFECTIVO_TRANSFERENCIA`.

## Dependencies

- Ninguna externa.

## Success Criteria

- [ ] Cada socio tiene `planPago` (`EFECTIVO_TRANSFERENCIA` Feb–Nov o `TARJETA_CREDITO` Ene–Dic -10%); al cambiarlo, todas sus cuotas `pendiente` se actualizan al nuevo plan sin alterar pagadas ni ajustadas.
- [ ] Facturación masiva en Enero/Diciembre emite solo a socios activos con `TARJETA_CREDITO`; en Feb–Nov emite a todos los activos no exentos sin duplicar existentes.
- [ ] Vista previa muestra exactamente a emitir y omitidos antes de confirmar; cada corrida queda registrada de forma inmutable en `facturaciones_mensuales`.
- [ ] `npm test` (incluyendo test guardia `firestore.rules`), `npm run build` y deploy pasan sin errores.
