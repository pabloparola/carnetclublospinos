# Proposal: Pasarela Mercado Pago (Checkout Pro) y Link Público por DNI

## Intent

Permitir que socios (desde `/dashboard`) y terceros no socios como padres/tutores de menores (desde un link permanente público `/pagar` y `/pagar/:dni`, sin login) paguen una o más cuotas pendientes en orden FIFO mediante **Mercado Pago Checkout Pro directo**, con acreditación automática e idempotente vía webhook, emisión automática de comprobante oficial con QR antifraude + envío de mail, y trazabilidad completa en Caja.

## Scope

### In Scope
- **Backend seguro en Cloud Functions Gen2 (`functions/`, plan Blaze):**
  - Endpoint `GET /api/pagos/publico/:dni`: consulta pública con rate-limit (IP + DNI) sin abrir `firestore.rules`. Resuelve al socio (y si es asociado de Grupo Familiar, resuelve la cuenta del titular), recalcula deuda vigente con **Regla de Oro** y devuelve solo datos mínimos (nombre, apellido, N° de socio, actividad/grupo y cuotas pendientes ordenadas FIFO).
  - Endpoint `POST /api/pagos/preference`: acepta socio autenticado (Bearer ID Token) o consulta pública por DNI; recibe solo `cuotaIds` (sin importes del cliente), valida selección **FIFO consecutiva** (1 o más desde la más vieja), recalcula el total en servidor al valor lista vigente (sin descuento ni recargo), crea `pagos_intentos/{intentoId}` en estado `PENDIENTE` antes del redirect, crea la Preference en Checkout Pro (`MP_ACCESS_TOKEN` en Firebase Secret Manager, fail-closed `503` si falta) con `external_reference: "clp1|<socioId>|<intentoId>"`, `notification_url` y `back_urls`, y devuelve `initPoint`.
  - Endpoint `GET /api/pagos/intento/:intentoId`: consulta segura del estado real del intento (`PENDIENTE`, `APROBADO`, `RECHAZADO`, `ERROR`) y, si está `APROBADO`, retorna los comprobantes generados para descargar PDF en el acto.
  - Endpoint `POST /api/pagos/webhook`: webhook idempotente de Mercado Pago. Re-consulta `GET /v1/payments/{id}` a MP, verifica `status === 'approved'`, monto y `external_reference`, y en transacción atómica en Firestore (`pagos_mp_procesados/{paymentId}` único) evita doble cobro, actualiza el intento a `APROBADO`, marca cuotas como `pagada` (`metodoPago: 'MERCADO_PAGO'`), genera comprobantes oficiales `REC-XXXXXX` con QR antifraude en `comprobantes/{codigo}` y encola el mail automático en `mail/`.
- **Rewrite en Hosting (`firebase.json`):** `/api/pagos/**` redirigido a la Cloud Function `pagosApi` (`us-central1`).
- **Frontend — Página Pública de Pago (`/pagar` y `/pagar/:dni`):**
  - Vista mobile-first `PagoPublico.vue` sin login: buscador por DNI o carga directa por `/pagar/:dni`, selección de 1 o más cuotas consecutivas desde la más vieja (FIFO), botón **"Pagar con Mercado Pago"**, vista de retorno tras pago consultando el estado real del intento y descarga directa de comprobante PDF con QR.
- **Frontend — Carnet del Socio (`/dashboard`) y Caja (`/caja`):**
  - En `SocioDashboard.vue`: botón **"Pagar con Mercado Pago"** (para titulares o asociados con deuda familiar/propia) y botón **"Compartir link de pago"** (copiar link `/pagar/:dni` o enviar por WhatsApp).
  - En `CajaDashboard.vue`: botón **"Link de pago / WhatsApp"** en la cuenta corriente del socio y soporte del método `MERCADO_PAGO` en **Planilla Imputada**, filtros, totales y CSV (`cuotasCalculator.js`).
- **Seguridad y Backup:**
  - `firestore.rules`: colecciones `pagos_intentos` (lectura dueño/staff, escritura solo servidor) y `pagos_mp_procesados` (solo servidor, lectura `admin`/`cajero`).
  - `backupSerializer.js`: incorporación de `pagos_intentos` y `pagos_mp_procesados` en `BACKUP_COLLECTIONS` (`createOnly: true`), validado por el test guardia.
  - `MP_ACCESS_TOKEN` vive exclusivamente en Firebase Secret Manager (nunca en Firestore ni en backups).
- **Tests unitarios, funcionales y de integración lógica (Vitest).**

### Out of Scope
- Marketplace split / OAuth multi-cuenta / pagos presenciales con POS Point.
- Débito automático recurrente por suscripción (Preapproval).

## Approach

Replicar el patrón probado de SiGeCreApi (`Preference` al click + `pagos_intentos` antes del redirect + webhook idempotente con re-consulta a MP y registro único de `paymentId`), encapsulando la lógica pura del servidor en `functions/src/pagosCore.js` para cubrirla con Vitest sin depender de red externa.

## Risks

| Risk | Likelihood | Mitigation |
|------|------------|------------|
| Doble imputación por reintentos del webhook de MP | Med | Documento marcador `pagos_mp_procesados/{paymentId}` dentro de `runTransaction` atómica; replay responde `200` no-op. |
| Consulta masiva (scraping) de DNIs en `/api/pagos/publico/:dni` | Med | Rate limit por IP y por DNI (HTTP `429`), respuesta mínima sin PII sensible (sin mail, teléfono, foto ni fecha de nacimiento). |
| Falta de `MP_ACCESS_TOKEN` cargado al desplegar `functions` | High | `defineSecret('MP_ACCESS_TOKEN')` en Firebase Secret Manager; deploy de `functions` se activa apenas el secreto esté cargado (y fail-closed `503` si está vacío). |

## Rollback Plan

Revertir el rewrite `/api/pagos/**` en `firebase.json`, `firestore.rules`, `backupSerializer.js`, vistas Vue y eliminar la función `pagosApi`.

## Success Criteria

- [ ] Un papá no socio abre `/pagar/<dni>` sin login, ve las cuotas pendientes vigentes (incluido Grupo Familiar), selecciona 1 o más consecutivas (FIFO) y es redirigido a Mercado Pago Checkout Pro.
- [ ] Un socio desde `/dashboard` puede iniciar el pago o compartir el link permanente `/pagar/<dni>` por WhatsApp; en `/caja` el cajero también puede copiar/enviar el link y ver cobros `MERCADO_PAGO` en Planilla Imputada y CSV.
- [ ] El webhook acredita de forma idempotente (sin doble cobro ante replays), emite comprobantes `REC-XXXXXX` con QR antifraude y encola el mail automático.
- [ ] `npm test`, `npm run build` y `firestore.rules` ↔ `BACKUP_COLLECTIONS` pasan en verde.
