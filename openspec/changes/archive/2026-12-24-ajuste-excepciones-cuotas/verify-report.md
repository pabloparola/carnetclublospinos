# Verify Report: ajuste-excepciones-cuotas

- **Test suite (`npm test` / Vitest v5.1.2):** `18 passed (18)` archivos, `73 passed (73)` tests (`Duration: 7.21s`, exit code `0`):
  - `tests/unit/cuotasCalculator.spec.js` (`9/9` — `isCuotaCancelada`, cuotas `ajustada` cancelan deuda/habilitan FIFO, planilla y CSV con tipo `AJUSTE` e `Importe Efectivo = 0`, anulación de ajuste por rol/fecha)
  - `tests/unit/backupSerializer.spec.js` (`5/5` — test guardia `firestore.rules` validando `ajustes_cuotas` en `BACKUP_COLLECTIONS`)
  - `tests/functional/CajaDashboard.spec.js` (`5/5` — botón `Ajustar ($0)` solo en cuota más antigua FIFO, modal con motivo obligatorio mín. 10 chars, sin emisión de comprobante, fila `AJUSTE` en Planilla Imputada sin sumar al `Total Imputado`)
- **Build check:** `npm run build` (`vite build` + PWA `generateSW`) exit code `0` (`✓ built in 8.58s`).
- **Deploy check:**
  - `firebase deploy --only firestore:rules --project carnet-club-los-pinos`: OK (`ajustes_cuotas` inmutable)
  - `firebase deploy --only hosting --project carnet-club-los-pinos` (`https://carnet-club-los-pinos.web.app/caja`): OK
- **Verdict:** PASS
