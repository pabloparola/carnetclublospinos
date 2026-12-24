# Spec: ajuste-excepciones-cuotas

## Requirements & Scenarios

### 1. Ajuste por excepción respetando orden FIFO
- **Given:** Un socio tiene cuotas impagas `2026-08` y `2026-09`.
- **When:** Un `cajero` o `admin` visualiza las cuotas en `/caja`.
- **Then:** Solo la cuota más antigua (`2026-08`) habilita los botones **Cobrar** y **Ajustar ($0)**; `2026-09` indica `Abonar primero 2026-08`.
- **When:** Se invoca `CuotaService.ajustarCuota()` intentando ajustar `2026-09` mientras `2026-08` sigue pendiente.
- **Then:** El servicio rechaza la operación indicando que debe regularizarse primero `2026-08`.

### 2. Confirmación previa, motivo obligatorio no nulo, sin comprobante y auditoría inmutable
- **Given:** Un `cajero` o `admin` pulsa **Ajustar ($0)** sobre la cuota impaga más antigua.
- **When:** Se abre el modal **Confirmar Ajuste de Cuota (Excepción $0)**.
- **Then:** Muestra socio, N°/DNI, período, tarifa, fecha, importe de referencia condonado, impacto `$0` en caja, usuario responsable y exige escribir un **motivo obligatorio** (mínimo 10 caracteres) antes de habilitar **Confirmar ajuste**.
- **When:** Se confirma el ajuste.
- **Then:** En un `writeBatch` atómico:
  1. `cuotas/{id}` pasa a `estado: 'ajustada'`, `metodoPago: 'AJUSTE'`, `montoPagado: 0`, `montoCondonado`, `motivoAjuste`, `ajustadoPor*`.
  2. Se crea un registro inmutable en `ajustes_cuotas` (`allow update, delete: if false` en `firestore.rules`).
  3. **No** se emite comprobante de pago (ni PDF, ni recibo correlativo, ni mail).
  4. La cuota deja de sumar deuda en cuenta corriente/carnet y habilita cobrar/ajustar la cuota siguiente por FIFO.

### 3. Visibilidad en Planilla Imputada, CSV y anulación de ajustes
- **Given:** Existen cobros vigentes, cuotas ajustadas y anulaciones.
- **When:** Se consulta **Planilla Imputada** o se exporta CSV.
- **Then:** Las cuotas ajustadas aparecen con tipo **`AJUSTE`**, motivo y usuario responsable, con **`Importe Efectivo = $0`** (sin sumar al `Total Imputado` ni a los subtotales por método de pago).
- **Given:** Se cometió un error al ajustar una cuota.
- **When:** Un `cajero` intenta anular un ajuste del día (o un `admin` un ajuste de cualquier fecha) ingresando un motivo.
- **Then:** La cuota vuelve a `pendiente` y la anulación queda registrada en `anulaciones_cuotas`.
