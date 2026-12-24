# Release Notes 2026-12-24

## Módulo de Caja, Planilla Imputada, Anulación de Cobros y Backup/Restauración de Firestore

- **Resumen de contexto:** Cierre e integración de los 3 cambios archivados (`modulo-caja-cuotas`, `anulacion-cobros-caja`, `backup-firestore-admin`) con soporte completo en plan Spark.
- **Cambios principales:**
  - Módulo `/caja` (`CajaDashboard.vue`, `cuotasCalculator.js`, `TarifaService.js`, `CuotaService.js`): tarifas 2026, descuentos Tarjeta (-10% 12 cuotas), exención `COLABORADOR`, Regla de Oro de actualización de deuda y desglose en 3 tramos (`a vencer`, `vencida` 1–2 meses, `en mora` 3+ meses) reflejado también en `/dashboard`.
  - Pestaña **Planilla Imputada**: medios de cobro desagregados (`Efectivo`, `Transferencia`, `Tarjeta de Crédito -10%`), filtros, totales por método y exportación CSV para Excel.
  - **Anulación de cobros con auditoría inmutable** (`anulaciones_cuotas` en `firestore.rules`): `cajero` solo anula cobranzas del día (hora local), `admin` cualquier recibo; reversión atómica (`writeBatch`), registro del usuario responsable y motivo, inclusión en Planilla Imputada y CSV con importe efectivo `$0` (sin sumar al total).
  - **Backup y Restauración de Firestore** (`/admin/backup`, permiso exclusivo `BACKUP_MANAGE`): exportación JSON lossless de `Timestamp` de las 10 colecciones, restauración merge no destructiva por lotes (400 docs) con vista previa, confirmación `RESTAURAR`, `createOnly` en `anulaciones_cuotas` y test guardia contra `firestore.rules`.
  - Regla en `.gitignore` para excluir archivos locales `backup-club-los-pinos-*.json`.
- **Estado de verificación:** `PASS` (`npm test` 16/16 archivos / 64/64 tests, `npm run build` OK, `firebase deploy` de `firestore.rules` y Hosting OK).

## Comprobantes PDF/Mail/WhatsApp con QR Verificable, Cobro FIFO, Confirmación Previa y Ajustes por Excepción

- **Resumen de contexto:** Cierre de `comprobantes-qr-cobro-fifo` y `ajuste-excepciones-cuotas`, junto con el despliegue en Blaze de la Cloud Function `sendMailOnCreate`.
- **Cambios principales:**
  - **Cobro FIFO obligatorio** (`cuotasCalculator.js`, `CuotaService.js`, `CajaDashboard.vue`): siempre se cobra o ajusta primero la cuota impaga más antigua.
  - **Modal de confirmación previa al cobro:** muestra todos los datos del pago (socio, período, tarifa, método editable con recálculo en vivo, cajero y total a recibir) antes de imputar.
  - **Comprobantes antifraude con QR único** (`comprobantes/{codigo}`, `ComprobanteService.js`, `comprobanteUtils.js`, `comprobantePdf.js`): número correlativo `REC-000001`, código único `CLP-YYYY-XXXXXXXXXXXX`, PDF descargable (`jspdf` + `qrcode`), envío por Mail (`comprobante_pago` + Cloud Function `sendMailOnCreate` activa en Blaze) y envío por WhatsApp (`wa.me` normalizado AR). Al anular un cobro, su comprobante cambia automáticamente a `anulado`.
  - **Programa Verificador (`/verificar` y `/verificar/:codigo`):** acceso restringido a `cajero` y `admin` (router + `firestore.rules`), con escáner QR por cámara (`jsqr`), ingreso manual y validación en vivo (`VÁLIDO` / `ANULADO` / `INVÁLIDO`).
  - **Ajustes / Condonaciones por Excepción (`AJUSTE`):** modal de confirmación con motivo obligatorio (mín. 10 chars), sin emisión de comprobante, auditoría inmutable en `ajustes_cuotas`, visibilidad en Planilla Imputada y CSV con `Importe Efectivo = $0` (no suma a caja), anulación según rol (`cajero` hoy / `admin` cualquiera).
  - **Backup y seguridad:** `comprobantes` y `ajustes_cuotas` agregados a `BACKUP_COLLECTIONS` (validados por el test guardia contra `firestore.rules`), y exclusión de `comprobante-REC-*.pdf` en `.gitignore`.
- **Estado de verificación:** `PASS` (`npm test` 18/18 archivos / 73/73 tests, `npm run build` OK, `firebase deploy` de `firestore.rules`, Hosting y `sendMailOnCreate` OK).

## Plan de Pago por Socio y Facturación Masiva Mensual

- **Resumen de contexto:** Cierre del cambio archivado `facturacion-masiva-mensual` para emitir cuotas mensuales de forma masiva e idempotente respetando el plan de pago de cada socio.
- **Cambios principales:**
  - Campo `planPago` en `Socio` (`EFECTIVO_TRANSFERENCIA` 10 cuotas Feb–Nov por defecto; `TARJETA_CREDITO` 12 cuotas Ene–Dic -10%), editable en `/admin/socios` y en `/caja`.
  - Migración atómica de impagas (`CuotaService.cambiarPlanPagoSocio`): al cambiar el plan de un socio, todas sus cuotas `pendiente` pasan automáticamente al nuevo plan/importe vigente sin alterar cuotas `pagada` ni `ajustada`.
  - Pestaña **Facturación Masiva** en `/caja` (`CajaDashboard.vue`, `planificarFacturacionMasiva`, `CuotaService.generarFacturacionMasiva`): selector Año/Mes y actividad, vista previa (dry-run) con desglose por tarifa y omitidos (ya emitidos, fuera de calendario Efectivo en Ene/Dic, exentos, inactivos), confirmación previa, escritura idempotente por lotes de 400 e historial inmutable en `facturaciones_mensuales`.
  - Seguridad y Backup: permiso acotado a `cajero` en `firestore.rules` para actualizar solo `['planPago', 'updatedAt']` en `socios`, reglas inmutables para `facturaciones_mensuales` e incorporación en `BACKUP_COLLECTIONS` (`createOnly: true`, validado por el test guardia).
- **Estado de verificación:** `PASS` (`npm test` 18/18 archivos / 75/75 tests, `npm run build` OK, `firebase deploy` de `firestore.rules` y Hosting OK).
