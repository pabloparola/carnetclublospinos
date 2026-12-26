# Verification Report: mercadopago-checkout-link-pago

### Verdict
**PASS**

### CRITICAL
None

## 1. Ejecución Real de Verificación

| Verificación | Comando | Resultado |
|---|---|---|
| Tests unitarios, funcionales y RBAC | `npm test` (`vitest run`) | **PASS** — 23/23 archivos, 97/97 tests (12.34s) |
| Build producción + PWA Service Worker | `npm run build` (`vite build`) | **PASS** — 2145 módulos, `dist/sw.js` generado en 10.73s |
| Reglas de seguridad Firestore | `firebase deploy --only firestore:rules --project carnet-club-los-pinos` | **PASS** — `firestore.rules` compilado y publicado |
| Cloud Functions Gen2 (`pagosApi` + `sendMailOnCreate`) | `firebase deploy --only functions --project carnet-club-los-pinos` | **PASS** — `pagosApi(us-central1)` creada y `sendMailOnCreate(us-central1)` actualizada (warning no bloqueante de cleanup policy en Artifact Registry) |
| Firebase Hosting + rewrite `/api/pagos/**` | `firebase deploy --only hosting --project carnet-club-los-pinos` | **PASS** — 41 archivos desplegados en `https://carnet-club-los-pinos.web.app` |

## 2. Matriz de Cumplimiento de Requisitos

| Requisito / Escenario | Implementación | Cobertura de Test | Estado |
|---|---|---|---|
| Consulta pública por DNI (`/pagar` y `/pagar/:dni`) sin login, con rate-limit y resolución automática de Grupo Familiar | `functions/index.js` (`handleGetPublicoByDni`), `PagoPublico.vue` | `tests/unit/pagosCore.spec.js`, `tests/functional/PagoPublico.spec.js`, `tests/functional/RouterAuthGuard.spec.js` | PASS |
| Selección FIFO consecutiva (1 o más cuotas desde la más vieja), recálculo servidor (valor lista vigente / Regla de Oro), intento `PENDIENTE` antes del redirect | `functions/src/pagosCore.js`, `functions/index.js` (`handleCreatePreference`), `PagoPublico.vue` | `tests/unit/pagosCore.spec.js`, `tests/functional/PagoPublico.spec.js` | PASS |
| Webhook idempotente (re-consulta MP, `pagos_mp_procesados/{paymentId}` único, comprobantes `REC-XXXXXX` con QR antifraude + mail automático) | `evaluateWebhookPayment` + `handleWebhook` (`runTransaction`) en `functions/index.js` | `tests/unit/pagosCore.spec.js` | PASS |
| Retorno post-pago con descarga de PDF oficial y botones compartir link por WhatsApp / Copiar en `/dashboard` y `/caja` | `PagoPublico.vue`, `SocioDashboard.vue`, `CajaDashboard.vue`, `PagoOnlineService.js` | `tests/functional/PagoPublico.spec.js`, `tests/functional/SocioDashboard.spec.js`, `tests/functional/CajaDashboard.spec.js` | PASS |
| Método `MERCADO_PAGO` en Planilla Imputada + reglas Firestore + Backup | `cuotasCalculator.js`, `firestore.rules`, `backupSerializer.js` | `tests/unit/backupSerializer.spec.js` (guard reglas↔backup), `tests/unit/cuotasCalculator.spec.js` | PASS |

## 3. Estado de Integración Mercado Pago
- Secreto `MP_ACCESS_TOKEN` vinculado a `pagosApi(us-central1)` con permiso `roles/secretmanager.secretAccessor` otorgado al service account de Cloud Run y desplegado en producción (`https://carnet-club-los-pinos.web.app/api/pagos/**`).
- Nota operativa no bloqueante: Artifact Registry informó que aún no hay cleanup policy configurada en `us-central1` (se puede activar en cualquier momento con `firebase functions:artifacts:setpolicy --project carnet-club-los-pinos`).
