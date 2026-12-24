# Spec: comprobantes-qr-cobro-fifo

## Requirements & Scenarios

### 1. Cobranza estricta de la más vieja a la más nueva (FIFO)
- **Given:** Un socio tiene cuotas impagas de períodos `2026-08`, `2026-09` y `2026-10`.
- **When:** El cajero visualiza la cuenta del socio en `/caja`.
- **Then:** Solo la cuota más antigua (`2026-08`) muestra el botón **Cobrar** habilitado; `2026-09` y `2026-10` indican `Abonar primero 2026-08`.
- **When:** Se invoca `CuotaService.registrarPago()` intentando cobrar `2026-10` mientras `2026-08` sigue impaga.
- **Then:** El servicio rechaza la operación con error explícito indicando que debe abonarse primero `2026-08`.

### 2. Confirmación previa y emisión de comprobante antifraude con QR único (PDF, Mail y WhatsApp)
- **Given:** Un cajero o administrador pulsa **Cobrar** sobre la cuota impaga más antigua.
- **When:** Se abre el modal **Confirmar Cobranza de Cuota**.
- **Then:** Muestra todos los datos del pago a recibir (socio, N°/DNI, actividad, período, estado de atraso, tarifa, fecha de imputación, monto original, selector editable de método de pago con recálculo en vivo, cajero y total a recibir) sin imputar hasta pulsar **Confirmar cobro**.
- **When:** Se confirma el pago.
- **Then:** En un flujo atómico se asigna `numeroRecibo` correlativo (`REC-000001`), se genera un `codigo` único criptográfico (`CLP-YYYY-XXXXXXXXXXXX`), se guarda `comprobantes/{codigo}` en Firestore con `estado: 'vigente'` y se vincula en `cuotas/{id}`.
- **And:** El cajero puede inmediatamente (y luego desde el historial / Planilla Imputada):
  - **Descargar PDF** con escudo del club, datos del pago y QR embebido apuntando a `/verificar/<codigo>`.
  - **Enviar por Mail** al socio mediante `MailService.sendComprobantePagoEmail()` usando plantilla editable `comprobante_pago`.
  - **Enviar por WhatsApp** (`wa.me`) con teléfono del socio normalizado (AR) y detalle del recibo + código.

### 3. Sincronización con anulación de cobro
- **Given:** Un cobro con comprobante emitido `CLP-2026-ABC123456789` es anulado por un `cajero` (del día) o `admin`.
- **When:** Se confirma la anulación.
- **Then:** El mismo `writeBatch` revierte la cuota a `pendiente` (limpiando `comprobanteCodigo`/`numeroRecibo`), crea el registro en `anulaciones_cuotas` y actualiza `comprobantes/{codigo}` a `estado: 'anulado'` con fecha, usuario y motivo.

### 4. Programa Verificador de Comprobantes (`/verificar` y `/verificar/:codigo`)
- **Given:** Un usuario con rol `cajero` o `admin` accede a `/verificar` o abre `/verificar/<codigo>` al escanear el QR.
- **Then:** Puede verificar mediante URL directa, escaneo por cámara (`jsqr`) o ingreso manual del código, viendo el resultado contrastado contra Firestore:
  - **COMPROBANTE VÁLIDO** (verde) con todos los datos reales cobrados.
  - **COMPROBANTE ANULADO** (rojo/ámbar) con fecha, usuario y motivo de anulación.
  - **COMPROBANTE INVÁLIDO / INEXISTENTE** (rojo) si el código no existe.
- **Given:** Un usuario con rol `socio`, `manager`, `administrativo` o `portero` intenta acceder a `/verificar` o leer `comprobantes`.
- **Then:** El router redirige a `/dashboard?denied=1` y `firestore.rules` bloquea la lectura.

### 5. Cobertura en Backup Firestore
- **Given:** `comprobantes` se declara en `firestore.rules`.
- **Then:** `comprobantes` se incluye en `BACKUP_COLLECTIONS` y el test guardia `firestore.rules` ↔ `BACKUP_COLLECTIONS` pasa en verde.
