# Verify Report: backup-firestore-admin

- **Test suite (`npm test` / Vitest v5.1.2):** `16 passed (16)` archivos, `64 passed (64)` tests (`Duration: 6.86s`, exit code `0`):
  - `tests/unit/backupSerializer.spec.js` (`5/5` — serialización/deserialización lossless de `Timestamp`, armado de payload de 10 colecciones, validación estricta, chunking en lotes de 400 y **test guardia contra `firestore.rules`**)
  - `tests/unit/permissions.spec.js` (`5/5` — `BACKUP_MANAGE` exclusivo de `admin`)
  - `tests/functional/AdminBackup.spec.js` (`2/2` — exportación JSON, vista previa, confirmación `RESTAURAR` y conteo de omitidos en `anulaciones_cuotas`)
  - `tests/functional/RouterAuthGuard.spec.js` (`7/7` — `/admin/backup` permitido a `admin` y bloqueado a `administrativo`)
- **Build check:** `npm run build` (`vite build` + PWA `generateSW`) exit code `0` (`✓ built in 5.72s`).
- **Deploy check:**
  - `firebase deploy --only firestore:rules --project carnet-club-los-pinos`: OK
  - `firebase deploy --only hosting --project carnet-club-los-pinos` (`https://carnet-club-los-pinos.web.app/admin/backup`): OK
- **Verdict:** PASS
