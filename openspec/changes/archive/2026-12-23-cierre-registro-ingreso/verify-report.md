# Verify Report: cierre-registro-ingreso

- **Test suite (`npm test` / Vitest v5.1.2):** `10 passed (10)` archivos, `37 passed (37)` tests (`Duration: 4.07s`, exit code `0`):
  - `tests/unit/RegistroSocioService.spec.js` (`3/3` — bloqueo DNI duplicado, rollback `deleteUser` ante error de Firestore, reserva `dnis/{dni}`)
  - `tests/functional/IngresoSocio.spec.js` (`2/2` — validación y envío de `sendPasswordResetEmail`)
  - `tests/functional/SocioDashboard.spec.js` (`8/8` — sync `mailVerificado`, banner/botón reenviar verificación, motivos de rechazo)
  - Resto de suites (`Socio`, `actividades`, `permissions`, `useTheme`, `MailTemplateService`, `RegistroSocio`, `RouterAuthGuard`) en verde.
- **Build check:** `npm run build` (`vite build`) exit code `0` (`✓ built in 4.66s`).
- **Deploy check:** `firestore.rules` (`match /dnis/{dni}`) y Hosting desplegados en `carnet-club-los-pinos`, y backfill `dnis/22387265` aplicado.
- **Verdict:** PASS
