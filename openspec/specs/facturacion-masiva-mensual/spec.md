# Spec: facturacion-masiva-mensual

## Requirements & Scenarios

### 1. Campo `planPago` en Socio y migración automática de impagas
- **Given:** Un socio registrado tiene `planPago` (`EFECTIVO_TRANSFERENCIA` por defecto o `TARJETA_CREDITO`).
- **When:** Un `cajero` o `admin` cambia el `planPago` del socio de `EFECTIVO_TRANSFERENCIA` a `TARJETA_CREDITO` (o viceversa).
- **Then:** En un `writeBatch` atómico se actualiza `socios/{id}.planPago` y **todas las cuotas en estado `pendiente`** de ese socio pasan al nuevo `metodoPago` recalculando su `montoOriginal` con la tarifa vigente y el descuento correspondiente (-10% en Tarjeta).
- **And:** Las cuotas ya `pagada` o `ajustada` permanecen intactas.

### 2. Calendario por plan y planificación de Facturación Masiva Mensual
- **Given:** Se selecciona un período `YYYY-MM` en la pestaña **Facturación Masiva** de `/caja`.
- **When:** Se calcula la vista previa (`planificarFacturacionMasiva`).
- **Then:**
  - Si el mes es **Enero (`01`) o Diciembre (`12`)**, solo se incluyen socios `estado === 'activo'`, no exentos/Colaboradores, cuyo `planPago === 'TARJETA_CREDITO'` y que no tengan cuota previa ese período. Los de `EFECTIVO_TRANSFERENCIA` se listan en **Fuera de calendario**.
  - Si el mes es **Febrero a Noviembre (`02`–`11`)**, se incluyen todos los socios `estado === 'activo'`, no exentos/Colaboradores, sin cuota previa ese período, respetando el `planPago` e importe de cada socio.
  - Socios `COLABORADOR`, `pendiente_aprobacion`, `baja`, `rechazado` y quienes ya tienen cuota en ese período se excluyen automáticamente y se contabilizan en la vista previa.

### 3. Emisión idempotente por lotes y registro de auditoría
- **Given:** El `cajero` o `admin` revisa la vista previa y confirma la emisión de `N` cuotas para `YYYY-MM`.
- **When:** Se ejecuta `CuotaService.generarFacturacionMasiva()`.
- **Then:** Se escriben solo las cuotas faltantes en lotes de hasta 400 documentos (ID determinístico `${socioId}_${YYYY-MM}`, sin duplicar existentes) y se guarda un registro inmutable en `facturaciones_mensuales` con período, fecha, operador, emitidas, omitidas y monto total proyectado.
- **And:** `facturaciones_mensuales` se cubre en `firestore.rules` (inmutable) y en `BACKUP_COLLECTIONS` (`createOnly: true`).
