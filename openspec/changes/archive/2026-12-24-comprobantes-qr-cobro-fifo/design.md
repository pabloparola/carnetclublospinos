# Design: comprobantes-qr-cobro-fifo

## Architecture Decisions
1. **FIFO determinístico:** `getProximaCuotaCobrable(cuotas)` ordena las cuotas no pagadas por `periodo` (`YYYY-MM`) ascendente y retorna la primera. `CuotaService.registrarPago` valida FIFO siempre (usando `cuotasSocio` si fue provisto o consultando `listBySocioId`).
2. **Colección `comprobantes/{codigo}` privada para `cajero`/`admin`:**
   - Código único no enumerable (`CLP-YYYY-` + 12 chars base32 sin caracteres ambiguos `0/O/1/I`, generados vía `crypto.getRandomValues`).
   - Numerador correlativo `contadores/comprobantes` (`REC-000001`).
   - `firestore.rules`: `allow read, create, update: if hasAnyRole(['admin', 'cajero']); allow delete: if false;`.
   - Anular un cobro actualiza `comprobantes/{codigo}` a `estado: 'anulado'` en el mismo `writeBatch` atómico, impidiendo que recibos PDF previamente descargados sigan pasando como válidos.
3. **PDF cliente + Mail + WhatsApp:**
   - `comprobantePdf.js` usa `jspdf` + `qrcode` para renderizar un PDF A5/A4 limpio con logo (`/images/logo-los-pinos.png`), grilla de datos y QR de alta resolución.
   - `MailService.sendComprobantePagoEmail` encola el correo en `mail` usando `mail_templates/comprobante_pago` (editable en `/admin/templates-mail`, despachable por Cloud Function en Blaze).
   - `buildWhatsAppReceiptUrl` normaliza teléfonos argentinos a formato internacional `549...` y abre `https://wa.me/...`.
4. **Verificador QR (`/verificar/:codigo?`):** `VerificarComprobante.vue` usa `getUserMedia` (`facingMode: 'environment'`) + `canvas` + `jsqr` con detención limpia de cámara en `onBeforeUnmount`, más ingreso manual de código y extracción automática desde URLs completas.
