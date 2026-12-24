# Proposal: QR Dinámico en Carnet Digital y Módulo de Portería (`/porteria`)

## Intent

Evitar el plagio o reenvío de capturas de pantalla del carnet digital mediante un código QR dinámico rotativo (con soporte offline en la PWA) y proveer una pantalla móvil/tablet en `/porteria` para que los porteros y staff validen identidad (foto aprobada), estado de cuenta corriente y registren los ingresos diarios al club.

## Scope

### In Scope
- **QR Dinámico anti-plagio (`src/modules/carnet/utils/carnetQr.js`):** payload firmado por ventana de 60 segundos (`CLP1|<uid>|<slot>|<sig8>`), rotación automática con cuenta regresiva visible en `/dashboard`, validación de firma y expiración (±1 ventana de tolerancia de reloj) rechazando capturas vencidas.
- **Soporte offline del carnet (`/dashboard`):** persistencia local segura del último perfil del socio en `localStorage` para mostrar el carnet y su QR dinámico rotando incluso sin conexión en la puerta del club.
- **Módulo de Portería (`/porteria` — `PorteriaDashboard.vue`):**
  - Acceso protegido por `PERMISSIONS.CARNET_VALIDATE` (`portero`, `manager`, `cajero`, `administrativo`, `admin`), con accesos directos desde `/dashboard` y `/admin/socios`.
  - Escáner QR con cámara (`jsqr`) + búsqueda manual por DNI o N° de Socio (respaldo si el socio no tiene batería).
  - Tarjeta de validación de alto contraste mostrando **solo `fotoAprobada`**, nombre, N° de socio, actividad/categoría, vínculo de Grupo Familiar y semáforo claro (`HABILITADO`, `AVISO DEUDA VENCIDA`, `RESTRINGIDO EN MORA`, `DENEGADO / QR VENCIDO`).
  - Registro inmutable de ingresos del día en `accesos_porteria` (`PorteriaService.js`) + contador y listado en vivo de ingresos de hoy.
- **Seguridad y Backup:** reglas inmutables para `accesos_porteria` en `firestore.rules` e inclusión en `BACKUP_COLLECTIONS` (`createOnly: true`, validado por el test guardia).
- **Tests unitarios, funcionales y RBAC.**

### Out of Scope
- Molinetes físicos o hardware NFC/RFID.
- Registro de visitas no socios / invitados eventuales.

## Approach

Implementar generación/validación determinística TOTP-like en `carnetQr.js` (compatible 100% offline), integrarla en `SocioDashboard.vue`, construir `PorteriaService.js` y `PorteriaDashboard.vue` reutilizando `jsqr`, `evaluarEstadoDeudaSocio` y `CuotaService.listByUid` (incluyendo deuda de Grupo Familiar).

## Affected Areas

| Area | Impact | Description |
|------|--------|-------------|
| `src/modules/carnet/utils/carnetQr.js` | New | Generación, firma y validación de QR dinámico rotativo cada 60s. |
| `src/modules/carnet/views/SocioDashboard.vue` | Modified | QR dinámico con temporizador de rotación, caché offline y botón acceso `/porteria`. |
| `src/modules/porteria/services/PorteriaService.js`, `views/PorteriaDashboard.vue` | New | Validación por QR/DNI, semáforo con foto aprobada y registro de ingresos diarios. |
| `src/router/index.js`, `AdminSocios.vue`, `firestore.rules`, `backupSerializer.js` | Modified | Ruta `/porteria`, reglas `accesos_porteria` y alta en `BACKUP_COLLECTIONS`. |
| `tests/` | New/Modified | Tests unitarios de QR dinámico, funcionales de `/porteria` y guard RBAC. |

## Risks

| Risk | Likelihood | Mitigation |
|------|------------|------------|
| Leve desfase horario entre celular del socio y del portero | Med | Tolerancia de ±1 ventana (±60s) en `validateCarnetQrToken()`. |
| Celular del socio sin batería o cámara bloqueada en portería | Med | Buscador manual por DNI o N° de Socio junto al escáner de cámara. |

## Rollback Plan

Revertir `firestore.rules`, `router/index.js`, `backupSerializer.js`, `SocioDashboard.vue` y eliminar `src/modules/porteria/` y `carnetQr.js`.

## Dependencies

- `jsqr` y `qrcode.vue` (ya instalados en `package.json`).

## Success Criteria

- [ ] El QR en `/dashboard` rota cada 60s con cuenta regresiva visible y funciona offline.
- [ ] `/porteria` valida QR dinámico vigente, rechaza QR vencidos (capturas) o adulterados, y permite búsqueda manual por DNI/N°.
- [ ] Muestra únicamente `fotoAprobada` y el estado real de cuenta (incluida deuda de Grupo Familiar).
- [ ] Registra ingresos inmutables en `accesos_porteria` y `npm test` (con guardia `firestore.rules`), `npm run build` y deploy pasan sin errores.
