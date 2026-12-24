# Verify Report: regla-foto-aprobada-carnet

- **Test suite (`npm test` / Vitest v5.1.2):** `5 passed (5)` archivos, `15 passed (15)` tests (`Duration: 2.34s`, exit code `0`):
  - `tests/functional/SocioDashboard.spec.js` (`4/4`):
    1. Sin foto aprobada → no muestra `<img>`, muestra botones.
    2. Foto subida sin aprobar (`foto != ""`, `fotoAprobada == ""`) → no muestra `<img>`, muestra `"Foto pendiente de aprobación"`.
    3. Foto aprobada → muestra `fotoAprobada`, oculta botones hasta clic en la foto.
    4. Cambio de foto teniendo aprobada previa → sube a ruta versionada `socios/{uid}/foto-{timestamp}.jpg`, mantiene `fotoAprobada` anterior visible y muestra `"Nueva foto pendiente de aprobación"`.
- **Build check:** `npm run build` (`vite build`) exit code `0` (`✓ built in 4.53s`).
- **Deploy check:** `firebase deploy --only hosting --project carnet-club-los-pinos` completado (`https://carnet-club-los-pinos.web.app`).
- **Verdict:** PASS
