# Tasks: mercadopago-checkout-link-pago

- [x] Implementar núcleo puro testeable `functions/src/pagosCore.js` (FIFO consecutivo, Regla de Oro valor lista, `external_reference`, rate-limit, validación webhook) y endpoint `pagosApi` en `functions/index.js` + rewrite `/api/pagos/**` en `firebase.json`.
- [x] Agregar `MERCADO_PAGO` en `METODOS_COBRO` (`src/modules/caja/utils/cuotasCalculator.js`) y actualizar `firestore.rules` + `BACKUP_COLLECTIONS` (`pagos_intentos`, `pagos_mp_procesados`).
- [x] Crear `src/modules/pagos/services/PagoOnlineService.js` y vista pública `src/modules/pagos/views/PagoPublico.vue` (`/pagar` y `/pagar/:dni` sin login, FIFO, Checkout Pro, retorno con descarga PDF).
- [x] Integrar botones "Pagar con Mercado Pago" y "Compartir link de pago (WhatsApp/Copiar)" en `SocioDashboard.vue` y `CajaDashboard.vue`, y soporte `MERCADO_PAGO` en Planilla Imputada y CSV.
- [x] Agregar tests unitarios (`tests/unit/pagosCore.spec.js`) y funcionales (`tests/functional/PagoPublico.spec.js`, `RouterAuthGuard.spec.js`).
- [x] Ejecutar `npm test`, `npm run build` y desplegar `firestore:rules`, `functions` (`pagosApi`) y `hosting` (activación de cobro real pendiente de cargar `MP_ACCESS_TOKEN` en Secret Manager).
