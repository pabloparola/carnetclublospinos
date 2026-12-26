# Spec: mercadopago-checkout-link-pago

## Requirements & Scenarios

### 1. Consulta pública por DNI (`/pagar` y `/pagar/:dni`)
- **Given:** Un papá/tutor (sin sesión en Firebase Auth) abre `/pagar/48123456` o ingresa el DNI en `/pagar`.
- **When:** El frontend invoca `GET /api/pagos/publico/48123456`.
- **Then:** El servidor responde únicamente datos mínimos no sensibles (nombre, apellido, N° de socio, indicador de Grupo Familiar y cuotas pendientes ordenadas de más vieja a más nueva con importe actualizado por Regla de Oro).
- **And:** Si el DNI pertenece a un asociado de un Grupo Familiar, se devuelven automáticamente las cuotas pendientes del titular del grupo.
- **And:** Si se excede el límite de consultas por IP/DNI, el servidor responde `429 Too Many Requests`.

### 2. Creación de Preference y validación FIFO en servidor (`POST /api/pagos/preference`)
- **Given:** El socio (desde `/dashboard`) o un tercero (desde `/pagar/:dni`) selecciona 1 o más cuotas pendientes.
- **When:** Envía `{ dni, cuotaIds, origen }` sin importes.
- **Then:** El servidor verifica que `cuotaIds` forme un **prefijo consecutivo desde la cuota impaga más antigua (FIFO)**; si falta una cuota más vieja o alguna ya fue pagada/ajustada, rechaza con `409 Conflict`.
- **And:** Recalcula el importe al valor lista vigente (Regla de Oro, sin descuento ni recargo), crea `pagos_intentos/{intentoId}` en estado `PENDIENTE`, llama a Mercado Pago Checkout Pro con `external_reference = clp1|<socioId>|<intentoId>` y devuelve `initPoint`.
- **And:** Si `MP_ACCESS_TOKEN` no está configurado, falla cerrado con `503 Service Unavailable`.

### 3. Webhook idempotente y acreditación atómica (`POST /api/pagos/webhook`)
- **Given:** Mercado Pago notifica un pago (`type=payment` / `data.id`).
- **When:** El webhook re-consulta el pago en la API de Mercado Pago (`GET /v1/payments/{id}`).
- **Then:** Si el pago está `approved`, coincide el `external_reference` y el monto coincide con el intento:
  - En una transacción atómica crea `pagos_mp_procesados/{paymentId}`, marca el intento `APROBADO`, marca las cuotas `pagada` con `metodoPago: 'MERCADO_PAGO'`, genera un comprobante oficial `REC-XXXXXX` con código `CLP-YYYY-XXXXXXXXXXXX` por cuota en `comprobantes/{codigo}` y encola un documento de mail en `mail/`.
- **When:** El mismo `paymentId` vuelve a llegar (replay de webhook).
- **Then:** La transacción detecta `pagos_mp_procesados/{paymentId}` existente y responde `200 OK` sin duplicar cobros, comprobantes ni mails.
- **When:** El pago llega con `status` rechazado/cancelado.
- **Then:** Actualiza `pagos_intentos/{intentoId}` a `RECHAZADO` sin modificar las cuotas pendientes.

### 4. Retorno, comprobante PDF y visibilidad en Caja
- **Given:** El pagador retorna desde Mercado Pago a `/pagar/:dni?intento=<id>` o `/dashboard?intento=<id>`.
- **When:** La vista consulta `GET /api/pagos/intento/<id>`.
- **Then:** Muestra el estado real desde Firestore (`PENDIENTE`, `APROBADO`, `RECHAZADO`) y, cuando está `APROBADO`, habilita la descarga del **comprobante PDF con QR antifraude** en el acto.
- **Given:** Un cajero o administrador abre `/caja` → **Planilla Imputada**.
- **Then:** Visualiza los cobros con método **Mercado Pago**, su subtotal separado y su columna correspondiente en la exportación CSV, además del botón para copiar/enviar por WhatsApp el link `/pagar/<dni>` del socio.
