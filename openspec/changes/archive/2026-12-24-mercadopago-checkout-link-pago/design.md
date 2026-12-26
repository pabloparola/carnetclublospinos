# Design: mercadopago-checkout-link-pago

## Architecture

- **Backend HTTP Unificado (`functions/index.js` -> `pagosApi` en `us-central1`):**
  - Expuesto en el mismo dominio vía Firebase Hosting rewrite `/api/pagos/**` -> `pagosApi`.
  - Núcleo puro en `functions/src/pagosCore.js` (importable y testeable con Vitest):
    - `validateFifoSelection(allPendientes, requestedIds)`
    - `buildExternalReference(socioId, intentoId)` / `parseExternalReference(ref)`
    - `calcularMontoVigenteServer(cuota, tarifasMap, hoy)` (misma Regla de Oro que frontend, valor lista vigente sin descuento ni recargo)
    - `checkRateLimit(key, nowMs)` (ventana deslizante en memoria)
    - `verifyMercadoPagoSignature(...)` (opcional cuando `MP_WEBHOOK_SECRET` está seteado)
  - Secreto `MP_ACCESS_TOKEN` vía `defineSecret('MP_ACCESS_TOKEN')` (nunca en Firestore).
- **Colecciones Firestore nuevas:**
  - `pagos_intentos/{intentoId}`: `{ intentoId, socioId, socioUid, socioDni, socioNombre, socioCodigo, socioEmail, esGrupoFamiliar, cuotaIds, cuotasDetalle, montoTotal, estado, preferenceId, initPoint, mpPaymentId, comprobantesCodigos, origen, createdAt, updatedAt }`
  - `pagos_mp_procesados/{mpPaymentId}`: `{ mpPaymentId, intentoId, socioId, monto, processedAt }` (garantía de idempotencia atómica dentro de `runTransaction`).
- **Frontend (`src/modules/pagos/`):**
  - `src/modules/pagos/services/PagoOnlineService.js`: cliente `fetch` para `/api/pagos/publico/:dni`, `/api/pagos/preference`, `/api/pagos/intento/:intentoId` y helper `buildPublicPagoLink(dni)` + `buildWhatsAppPagoLink(socio, total)`.
  - `src/modules/pagos/views/PagoPublico.vue`: rutas públicas `/pagar` y `/pagar/:dni`.
  - Integración en `SocioDashboard.vue`, `CajaDashboard.vue`, `cuotasCalculator.js` (`METODOS_COBRO.MERCADO_PAGO`), `src/router/index.js`, `firestore.rules`, `backupSerializer.js`.
