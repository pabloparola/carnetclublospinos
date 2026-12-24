# Verify Report: roles-y-control-acceso

- **Test suite (`npm test` / Vitest v5.1.2):** `7 passed (7)` archivos, `27 passed (27)` tests (`Duration: 4.04s`, exit code `0`):
  - `tests/unit/permissions.spec.js` (`5/5` — 6 roles, multi-rol, deportes de manager, `SOCIOS_BAJA` vs `SOCIOS_DELETE`, `ROLES_MANAGE`)
  - `tests/functional/RouterAuthGuard.spec.js` (`5/5` — sesión requerida, bloqueo a `socio` en `/admin/*`, permiso `administrativo` en `/admin/socios` vs bloqueo en `/admin/usuarios`, acceso total a `admin`)
  - `tests/functional/SocioDashboard.spec.js` (`6/6`), `RegistroSocio.spec.js` (`3/3`), `Socio.spec.js` (`2/2`), `useTheme.spec.js` (`3/3`), `MailTemplateService.spec.js` (`3/3`)
- **Build check:** `npm run build` (`vite build`) exit code `0` (`✓ built in 5.24s`).
- **Bootstrap admin:** `usuarios/bYWMlxQmuYO5NtMOLQOxrPidfn12` (`p.parola@gmail.com`) creado con `roles: ["socio", "admin"]`.
- **Verdict:** PASS
