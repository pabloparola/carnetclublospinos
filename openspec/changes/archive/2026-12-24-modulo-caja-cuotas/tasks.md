# Tasks: modulo-caja-cuotas

- [x] Crear motor puro `src/modules/caja/utils/cuotasCalculator.js` (tarifas 2026, descuentos, exención Colaborador, Regla de Oro).
- [x] Crear `src/modules/caja/services/TarifaService.js` y `src/modules/caja/services/CuotaService.js`.
- [x] Crear vista `src/modules/caja/views/CajaDashboard.vue` (`/caja`) y registrarla en `src/router/index.js`.
- [x] Integrar indicador/color de deuda y acceso directo a `/caja` en `SocioDashboard.vue` y `AdminSocios.vue`.
- [x] Descomponer la deuda de cuenta corriente en 3 tramos (`a_vencer`, `vencida` 1-2 meses, `en_mora` 3+ meses) en `cuotasCalculator.js`, `CajaDashboard.vue` y `SocioDashboard.vue`.
- [x] Implementar pestaña **Planilla Imputada** en `/caja` con cobro desagregado (`Efectivo`, `Transferencia`, `Tarjeta de Crédito -10%`), filtros, totales por método de pago y exportación CSV (Excel).
- [x] Agregar tests unitarios (`tests/unit/cuotasCalculator.spec.js`) y funcionales (`tests/functional/CajaDashboard.spec.js`, `SocioDashboard.spec.js`, `RouterAuthGuard.spec.js`).
- [x] Ejecutar `npm test`, `npm run build` y desplegar Hosting.
