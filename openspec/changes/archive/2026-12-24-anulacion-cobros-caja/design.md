# Design: anulacion-cobros-caja

## Architecture Decisions
1. **Colección dedicada `anulaciones_cuotas` (append-only):** Guardar las anulaciones en una colección separada garantiza que, si el cajero anula un cobro erróneo y vuelve a cobrar la misma cuota con el medio de pago correcto, tanto la anulación previa como el cobro válido coexisten sin pisarse.
2. **Fecha local (`getLocalDateString`):** En Argentina (`UTC-3`), `toISOString().slice(0, 10)` cambia de día a las 21:00. Tanto `registrarPago` como `puedeAnularCobro` y `anularPago` usan fecha local `YYYY-MM-DD`.
3. **Doble defensa de permisos:**
   - UI y función pura `puedeAnularCobro(cuota, roles, todayStr)` + validación explícita dentro de `CuotaService.anularPago`.
   - `firestore.rules`: `anulaciones_cuotas` solo acepta `create` de `admin`/`cajero` con `anuladoPorUid == request.auth.uid`, y `allow update, delete: if false`.
4. **Agregación segura en Planilla Imputada:** `buildResumenPlanillaImputada(cuotasPagadas, filtros, anulaciones)` normaliza cobros (`tipo: 'COBRO'`) y anulaciones (`tipo: 'ANULACION'`) en una lista unificada ordenada por fecha descendente, sumando únicamente filas `tipo === 'COBRO'` a `totalCobrado`, `totalCantidad` y `resumenPorMetodo`.
