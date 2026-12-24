# Verify Report: anulacion-cobros-caja

- **Test suite (`npm test` / Vitest v5.1.2):** `14 passed (14)` archivos, `57 passed (57)` tests (`Duration: 5.95s`, exit code `0`):
  - `tests/unit/permissions.spec.js` (`5/5` — `CUOTAS_ANULAR_HOY` en `cajero`, `CUOTAS_ANULAR_CUALQUIERA` exclusivo de `admin`)
  - `tests/unit/cuotasCalculator.spec.js` (`7/7` — `puedeAnularCobro` cajero hoy vs día anterior / admin cualquier fecha, planilla con anulaciones sin sumar al importe y CSV con `Tipo=ANULACION`, `Importe Efectivo=0` y `Anulado Por`)
  - `tests/functional/CajaDashboard.spec.js` (`4/4` — modal de anulación con motivo, cajero solo anula cobros del día, admin anula recibos de cualquier fecha, auditoría visible en Planilla Imputada sin sumar al `Total Imputado`)
- **Build check:** `npm run build` (`vite build` + PWA `generateSW`) exit code `0` (`✓ built in 5.04s`).
- **Deploy check:**
  - `firebase deploy --only firestore:rules --project carnet-club-los-pinos` (`anulaciones_cuotas` inmutable): OK
  - `firebase deploy --only hosting --project carnet-club-los-pinos` (`https://carnet-club-los-pinos.web.app/caja`): OK
- **Verdict:** PASS
