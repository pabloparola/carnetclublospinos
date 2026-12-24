# Proposal: Anulación de Cobros y Auditoría en Planilla de Caja

## Intent

Permitir corregir errores de cobranza en `/caja` anulando cuotas pagadas con control estricto por rol (`cajero` solo cobranzas del día; `admin` cualquier recibo), conservando un registro inmutable de auditoría con el usuario responsable e incluyendo las anulaciones en la Planilla Imputada sin alterar los totales cobrados.

## Scope

### In Scope
- Permisos diferenciados: `cajero` anula solo cobros con `fechaPago === hoy` (hora local); `admin` anula cobros de cualquier fecha.
- Reversión atómica (`writeBatch`) de la cuota pagada a `estado: 'pendiente'` (`montoPagado: 0`, `fechaPago: ''`) + creación de registro inmutable en `anulaciones_cuotas` con motivo obligatorio y datos del usuario que anuló (`anuladoPorUid`, `anuladoPorEmail`, `anuladoPorNombre`, `anuladoPorRol`).
- Acción **Anular** con modal de confirmación/motivo en `/caja` (tanto en **Cobranza y Cuotas** como en **Planilla Imputada**).
- Integración de anulaciones en **Planilla Imputada** y exportación **CSV (Excel)** con importe efectivo `$0` (no suman al total general ni a los subtotales por método de pago), filtro rápido (`Todos` / `Cobros` / `Anulaciones`) y columna de usuario/motivo de anulación.
- Reglas de Firestore para `anulaciones_cuotas` (lectura staff de caja, creación validando `anuladoPorUid == request.auth.uid`, actualización/borrado prohibidos).
- Tests unitarios y funcionales de reglas por rol/fecha, reversión y planilla sin suma de anulaciones.

### Out of Scope
- Emisión de notas de crédito fiscales / AFIP o integración con pasarelas de pago externas.
- Anulación parcial de una cuota (siempre se anula el recibo completo).

## Approach

Usar fecha local (`YYYY-MM-DD`) en `cuotasCalculator.js` y `CuotaService.js` para evaluar cobranzas del día sin desfases UTC. Al anular, ejecutar `writeBatch` que revierte `cuotas/{id}` a pendiente y crea un documento inmutable en `anulaciones_cuotas`. Combinar `cuotas` pagadas + `anulaciones_cuotas` en `buildResumenPlanillaImputada` excluyendo anulaciones de las sumatorias.

## Affected Areas

| Area | Impact | Description |
|------|--------|-------------|
| `src/services/auth/permissions.js` | Modified | Agregar permisos `CUOTAS_ANULAR_HOY` (`cajero`) y `CUOTAS_ANULAR_CUALQUIERA` (`admin`). |
| `src/modules/caja/utils/cuotasCalculator.js` | Modified | `getLocalDateString`, `puedeAnularCobro`, planilla combinada sin sumar anulaciones y CSV con columna `Tipo`/`Importe Efectivo`/`Anulado Por`. |
| `src/modules/caja/services/CuotaService.js` | Modified | `anularPago` atómico (`writeBatch`) y `listAnulaciones()`. |
| `src/modules/caja/views/CajaDashboard.vue` | Modified | Botón/modal de anulación por rol, filas anuladas en Planilla Imputada y filtro de registro de anulaciones. |
| `firestore.rules` | Modified | Reglas inmutables para colección `anulaciones_cuotas`. |
| `tests/unit/cuotasCalculator.spec.js`, `tests/functional/CajaDashboard.spec.js` | Modified | Cobertura de permisos `cajero` (solo hoy) vs `admin` (cualquier fecha) y totales sin anulaciones. |

## Risks

| Risk | Likelihood | Mitigation |
|------|------------|------------|
| Desfase horario UTC después de las 21:00 AR en `fechaPago` | Med | Normalizar `fechaPago` y `hoy` con `getLocalDateString()` en hora local. |
| Sumar por error anulaciones en Excel o tarjetas de totales | Low | Excluir `tipo === 'ANULACION'` en el agregador puro y exportar `Importe Efectivo = 0` en CSV. |

## Rollback Plan

Revertir `firestore.rules` (eliminar bloque `anulaciones_cuotas`) y los cambios en `src/modules/caja/` y `permissions.js`; los documentos de `anulaciones_cuotas` no afectan lecturas existentes de `cuotas`.

## Dependencies

- Cambio base `modulo-caja-cuotas` (en curso en `src/modules/caja/`).

## Success Criteria

- [ ] `cajero` puede anular un cobro de hoy y ve bloqueados los cobros de días anteriores.
- [ ] `admin` puede anular cobros de cualquier fecha.
- [ ] Toda anulación guarda motivo y usuario responsable en `anulaciones_cuotas` (inmutable) y deja la cuota nuevamente `pendiente`.
- [ ] La Planilla Imputada y el CSV muestran las anulaciones identificando quién las realizó sin sumar al importe total ni por método de pago.
- [ ] `npm test`, `npm run build` y deploy de Firestore Rules + Hosting pasan sin errores.
