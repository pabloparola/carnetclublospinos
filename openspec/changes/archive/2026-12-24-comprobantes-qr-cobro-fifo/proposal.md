# Proposal: Comprobantes PDF/Mail/WhatsApp con QR Verificable y Cobro FIFO

## Intent

Asegurar que las cuotas se cobren estrictamente de la más vieja a la más nueva (FIFO) y emitir al cobrar un comprobante antifraude (descargable en PDF, enviable por mail y por WhatsApp) con código QR único verificable exclusivamente por `cajero` y `admin` desde un programa verificador integrado.

## Scope

### In Scope
- **Cobro FIFO obligatorio:** función pura `getProximaCuotaCobrable()` + bloqueo visual en `/caja` y validación en `CuotaService.registrarPago()` para impedir cobrar períodos posteriores si existe una cuota impaga más antigua.
- **Emisión atómica de comprobante (`comprobantes/{codigo}`):** al cobrar una cuota, en el mismo flujo se genera un número correlativo (`REC-000001` vía `contadores/comprobantes`) y un código criptográfico único (`CLP-YYYY-XXXXXXXXXXXX`), persistiendo el comprobante en Firestore y vinculando `comprobanteCodigo` / `numeroRecibo` en `cuotas/{id}`.
- **Sincronización con anulación:** `CuotaService.anularPago()` marca automáticamente `comprobantes/{codigo}` como `estado: 'anulado'` (con fecha, motivo y usuario) para detectar comprobantes anulados al verificarlos.
- **Generador de PDF (`jspdf` + `qrcode`):** descarga `.pdf` con escudo del club, N° de recibo, socio, período, tarifa, método, importe real, código único y QR embebido apuntando a `/verificar/<codigo>`.
- **Envío por Mail y WhatsApp:**
  - Plantilla editable `comprobante_pago` en `MailTemplateService` + `MailService.sendComprobantePagoEmail()` (cola `mail` lista para Cloud Function en Blaze).
  - Botón **Enviar por WhatsApp** (`wa.me` con teléfono del socio normalizado AR + mensaje del recibo y código).
- **Programa Verificador (`/verificar` y `/verificar/:codigo`):** ruta protegida **solo para `cajero` y `admin`** (`PERMISSIONS.CUOTAS_MANAGE`), con escaneo de QR por cámara (`jsqr`), búsqueda manual por código y consulta directa por URL; muestra estado **VÁLIDO**, **ANULADO** (con auditoría) o **INVÁLIDO / INEXISTENTE** contrastando los datos reales de Firestore.
- **Seguridad y Backup:** reglas en `firestore.rules` para `comprobantes` (`allow read, create, update` solo `admin`/`cajero`, `allow delete: if false`) y `contadores` (`cajero` habilitado para `contadores/comprobantes`); incorporación de `comprobantes` a `BACKUP_COLLECTIONS` (cumpliendo el test guardia).
- **Tests unitarios y funcionales** (FIFO, generación/validación de comprobantes, formato WhatsApp, verificador y guard RBAC).

### Out of Scope
- Facturación electrónica AFIP / CAE.
- Acceso público sin autenticación al verificador (restringido por decisión a `cajero` y `admin`).

## Approach

Instalar `jspdf`, `qrcode` y `jsqr`. Centralizar reglas FIFO, formato de código/recibo y armado de links WhatsApp en `cuotasCalculator.js` y `comprobanteUtils.js`. Persistir `comprobantes/{codigo}` de forma atómica con `registrarPago`/`anularPago`, generar el PDF en cliente (`comprobantePdf.js`) y exponer `/verificar/:codigo?` (`VerificarComprobante.vue`).

## Affected Areas

| Area | Impact | Description |
|------|--------|-------------|
| `package.json` | Modified | Agregar `jspdf`, `qrcode`, `jsqr`. |
| `src/modules/caja/utils/cuotasCalculator.js` | Modified | Regla FIFO (`getProximaCuotaCobrable`, `esProximaCuotaCobrable`). |
| `src/modules/caja/utils/comprobanteUtils.js`, `comprobantePdf.js` | New | Código único, formato `REC-XXXXXX`, normalización WhatsApp AR y generador PDF con QR. |
| `src/modules/caja/services/CuotaService.js`, `ComprobanteService.js` | Modified/New | Validación FIFO, emisión/anulación sincronizada en `comprobantes/{codigo}` y consulta verificadora. |
| `src/modules/caja/views/CajaDashboard.vue`, `VerificarComprobante.vue` | Modified/New | Bloqueo FIFO, acciones PDF/Mail/WhatsApp en recibos y verificador QR con cámara. |
| `src/modules/admin/services/MailTemplateService.js`, `src/services/mail/MailService.js` | Modified | Plantilla editable `comprobante_pago` y `sendComprobantePagoEmail`. |
| `src/router/index.js`, `firestore.rules`, `backupSerializer.js` | Modified | Rutas `/verificar/:codigo?` (cajero/admin), reglas `comprobantes` y alta en `BACKUP_COLLECTIONS`. |

## Risks

| Risk | Likelihood | Mitigation |
|------|------------|------------|
| Permisos de cámara denegados o dispositivo sin cámara en `/verificar` | Med | Siempre ofrecer ingreso manual del código junto al escáner de cámara. |
| Teléfono del socio con formato libre (`11 5555-4444`, `011...`, `+549...`) | Med | Normalizador dedicado `buildWhatsAppReceiptUrl()` con fallback a abrir `wa.me/?text=...` si falta teléfono. |

## Rollback Plan

Revertir `firestore.rules`, `router/index.js`, `backupSerializer.js` y los módulos de comprobantes; las cuotas existentes en Firestore mantienen compatibilidad completa.

## Dependencies

- Paquetes npm: `jspdf`, `qrcode`, `jsqr`.

## Success Criteria

- [ ] No se puede cobrar una cuota nueva mientras exista otra cuota impaga de período anterior (bloqueo en UI y en `CuotaService.registrarPago`).
- [ ] Al cobrar se genera comprobante en `comprobantes/{codigo}` con N° correlativo y QR único, permitiendo descargar PDF, enviar por Mail y enviar por WhatsApp.
- [ ] Al anular un cobro, su comprobante cambia automáticamente a `anulado` y el verificador lo alerta.
- [ ] Solo `cajero` y `admin` pueden acceder a `/verificar` y consultar `comprobantes`; otros roles son redirigidos a `/dashboard?denied=1`.
- [ ] `npm test` (incluyendo test guardia `firestore.rules`), `npm run build` y deploy de `firestore.rules` + Hosting pasan sin errores.
