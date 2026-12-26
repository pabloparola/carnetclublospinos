# Release Notes 2026-12-26

## Pasarela Mercado Pago (Checkout Pro), Link Público `/pagar/:dni` y Panel Admin de Integraciones

- **Resumen de contexto:** Cierre e integración de los cambios archivados `mercadopago-checkout-link-pago` y `admin-config-integraciones` para habilitar cobros online con Mercado Pago (para socios y terceros no socios como padres/tutores) y permitir al administrador configurar y probar en vivo las credenciales de Mercado Pago y correo SMTP desde la web sin usar la terminal.
- **Cambios principales:**
  - **Backend Pagos Online (`functions/src/pagosCore.js`, `functions/index.js` -> `pagosApi`, rewrite `/api/pagos/**` en `firebase.json`):**
    - `GET /api/pagos/publico/:dni`: consulta pública con rate-limit (IP + DNI), datos mínimos sin abrir `firestore.rules` y resolución automática de Grupo Familiar.
    - `POST /api/pagos/preference`: validación FIFO consecutiva en servidor (1 o más cuotas desde la más vieja), recálculo de importes por Regla de Oro al valor lista vigente, creación de `pagos_intentos/{intentoId}` antes del redirect y `external_reference` parseable (`clp1|<socioId>|<intentoId>`).
    - `POST /api/pagos/webhook`: re-consulta directa a Mercado Pago, idempotencia atómica con `pagos_mp_procesados/{paymentId}`, imputación de cuotas (`MERCADO_PAGO`), emisión de comprobantes oficiales `REC-XXXXXX` con QR antifraude y envío automático de mail.
  - **Vista pública sin login (`/pagar` y `/pagar/:dni`, `PagoPublico.vue`, `PagoOnlineService.js`):** consulta por DNI, selector consecutivo FIFO, redirección a Checkout Pro, retorno verificando estado real desde Firestore y descarga directa de comprobantes PDF.
  - **Carnet (`/dashboard`) y Caja (`/caja`):** botones **"Pagar con Mercado Pago"**, **"Copiar link pago"** y **"WhatsApp pago"** (`SocioDashboard.vue`, `CajaDashboard.vue`), más soporte completo del método `MERCADO_PAGO` en Planilla Imputada, filtros, totales y CSV (`cuotasCalculator.js`).
  - **Panel Admin de Integraciones (`/admin/integraciones`, permiso exclusivo `INTEGRACIONES_MANAGE`, `AdminIntegraciones.vue`, `IntegracionesService.js`):** carga, enmascaramiento, activación/desactivación y prueba en vivo de `MP_ACCESS_TOKEN` (`/users/me` + `/checkout/preferences`) y Correo Saliente SMTP (`nodemailer.verify()` + envío de correo de prueba opcional), con resolución dinámica Panel Web → fallback Secret Manager en `pagosApi` y `sendMailOnCreate` sin redeploy.
  - **Seguridad y Backup:** `pagos_intentos` y `pagos_mp_procesados` en `firestore.rules` y `BACKUP_COLLECTIONS` (`createOnly: true`); `config_secretos` bloqueada al navegador (`allow read, write: if false`) y excluida explícitamente en `BACKUP_EXCLUDED_COLLECTIONS` para nunca exportar credenciales en backups.
- **Estado de verificación:** `PASS` (`npm test` 24/24 archivos / 99/99 tests, `npm run build` OK, `firebase deploy` de `firestore.rules`, `hosting` y `functions` `pagosApi` + `sendMailOnCreate` OK).
