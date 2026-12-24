# Tasks: comprobantes-qr-cobro-fifo

- [x] Instalar dependencias `jspdf`, `qrcode` y `jsqr`.
- [x] Agregar regla FIFO (`getProximaCuotaCobrable`, `esProximaCuotaCobrable`) en `src/modules/caja/utils/cuotasCalculator.js`.
- [x] Crear utilidades `src/modules/caja/utils/comprobanteUtils.js` y generador PDF `src/modules/caja/utils/comprobantePdf.js`.
- [x] Crear `src/modules/caja/services/ComprobanteService.js` y actualizar `CuotaService.js` (validación FIFO, emisión atómica de comprobante y marcado `anulado` en `anularPago`).
- [x] Agregar plantilla `comprobante_pago` en `MailTemplateService.js` y `sendComprobantePagoEmail` en `MailService.js`.
- [x] Actualizar `firestore.rules` (`comprobantes` solo `admin`/`cajero`, `contadores` habilitado para `cajero`) e incorporar `comprobantes` en `BACKUP_COLLECTIONS` (`backupSerializer.js`).
- [x] Crear programa verificador `src/modules/caja/views/VerificarComprobante.vue`, registrar rutas `/verificar` y `/verificar/:codigo` en `src/router/index.js`, e integrar FIFO + modal de confirmación previa al cobro + acciones PDF/Mail/WhatsApp/Verificar en `CajaDashboard.vue`.
- [x] Agregar tests unitarios y funcionales (FIFO, comprobanteUtils, VerificarComprobante, CajaDashboard, RouterAuthGuard).
- [x] Ejecutar `npm test`, `npm run build` y desplegar `firestore:rules` + `hosting`.
