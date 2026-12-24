# Verify Report: grupos-familiares

- **Test suite (`npm test` / Vitest v5.1.2):** `19 passed (19)` archivos, `77 passed (77)` tests (`Duration: 9.06s`, exit code `0`):
  - `tests/unit/cuotasCalculator.spec.js` (`11/11` — `validarComposicionGrupoFamiliar` con exclusividad estricta, `calcularCuotaGrupoFamiliar` Base `$91.000` + adicionales deportivos + descuento Tarjeta -10%, y `planificarFacturacionMasiva` facturando solo al titular y omitiendo asociados en `cubiertosPorGrupo`)
  - `tests/unit/permissions.spec.js` (`5/5` — `GRUPOS_FAMILIARES_MANAGE` en `admin`, `administrativo` y `cajero`, negado a `manager`)
  - `tests/unit/backupSerializer.spec.js` (`5/5` — test guardia `firestore.rules` validando `grupos_familiares` en `BACKUP_COLLECTIONS`)
  - `tests/functional/AdminGruposFamiliares.spec.js` (`1/1` — filtrado de solo socios libres, cálculo en vivo Base + adicional deportivo y guardado)
  - `tests/functional/RouterAuthGuard.spec.js` (`7/7` — `/admin/grupos-familiares` permitido a `cajero`/`admin`/`administrativo` y bloqueado a `socio`)
- **Build check:** `npm run build` (`vite build` + PWA `generateSW`) exit code `0` (`✓ built in 8.22s`).
- **Deploy check:**
  - `firebase deploy --only firestore:rules --project carnet-club-los-pinos`: OK (`grupos_familiares`, `integrantesUids` en `cuotas` y campos de grupo para `cajero` en `socios`)
  - `firebase deploy --only hosting --project carnet-club-los-pinos` (`https://carnet-club-los-pinos.web.app/admin/grupos-familiares` y `/caja`): OK
- **Verdict:** PASS
