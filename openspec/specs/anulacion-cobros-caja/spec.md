# Spec: anulacion-cobros-caja

## Requirements & Scenarios

### 1. Permisos de anulación por rol y fecha
- **Given:** Un usuario con rol `cajero` (sin rol `admin`) visualiza una cuota cobrada hoy (`fechaPago === hoy` en hora local `YYYY-MM-DD`).
- **When:** Solicita anular el cobro ingresando un motivo válido.
- **Then:** El sistema permite la anulación.
- **Given:** El mismo `cajero` visualiza una cuota cobrada en un día anterior (`fechaPago !== hoy`).
- **When:** Intenta anularla.
- **Then:** El botón de anulación no está habilitado y el servicio rechaza la operación informando que solo un administrador puede anular cobros de días anteriores.
- **Given:** Un usuario con rol `admin` visualiza cualquier cuota cobrada (de hoy o de fechas anteriores).
- **When:** Solicita anularla con un motivo válido.
- **Then:** El sistema permite la anulación sin restricción de fecha.

### 2. Reversión atómica y registro inmutable de auditoría
- **Given:** Una cuota en estado `pagada` es anulada por un usuario autorizado con motivo obligatorio.
- **When:** Se confirma la anulación.
- **Then:** En un `writeBatch` atómico:
  1. `cuotas/{id}` vuelve a `estado: 'pendiente'`, `montoPagado: 0`, `fechaPago: ''`, `cajeroUid: ''`.
  2. Se crea un documento inmutable en `anulaciones_cuotas` con `cuotaId`, datos del socio, período, tarifa, método de pago, `montoAnulado`, `fechaPagoOriginal`, `fechaAnulacion`, `motivo`, y la identidad del usuario que realizó la anulación (`anuladoPorUid`, `anuladoPorEmail`, `anuladoPorNombre`, `anuladoPorRol`).
- **And:** Las reglas de Firestore impiden modificar o eliminar documentos de `anulaciones_cuotas`.

### 3. Planilla Imputada y exportación CSV con anulaciones sin sumar al importe
- **Given:** Existen cuotas cobradas vigentes y anulaciones registradas en `anulaciones_cuotas`.
- **When:** El usuario consulta la pestaña **Planilla Imputada** en `/caja` o exporta el CSV.
- **Then:**
  - Las anulaciones aparecen listadas junto a los cobros (con filtro `Todos` / `Cobros` / `Anulaciones`), claramente marcadas como `ANULADA`, mostrando el usuario que realizó la anulación y el motivo.
  - Las anulaciones **NO suman** al `Total Imputado` ni a los subtotales por método de pago (`Efectivo`, `Transferencia`, `Tarjeta de Crédito`).
  - El CSV exporta la columna `Tipo` (`COBRO` / `ANULACION`), `Importe Efectivo` (`0` para anulaciones), `Monto Referencia`, `Anulado Por` y `Motivo Anulación`.
