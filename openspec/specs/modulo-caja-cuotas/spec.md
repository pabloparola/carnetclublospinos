# Spec: modulo-caja-cuotas

## Requirements & Scenarios

### 1. Cálculo de tarifas, descuentos y exención de Colaborador
- **Given:** Las tarifas vigentes de Enero 2026 (`Adherente $21.000`, `Infantil Rugby $15.000`, `Infantil Hockey $13.000 + $7.500 = $20.500`, `Cadete Hockey $22.500 + $13.500 = $36.000`, `Grupo Familiar $91.000`).
- **When:** Se calcula el importe en Efectivo/Transferencia vs. Tarjeta de Crédito.
- **Then:** Efectivo/Transferencia cobra 100% en 10 cuotas (Feb–Nov); Tarjeta de Crédito aplica 10% de descuento en 12 cuotas (Ene–Dic).
- **When:** El socio tiene actividad `COLABORADOR` (`cobraCuota === false`).
- **Then:** Queda exento de cuotas (`estadoCuenta: 'exento'`, monto `$0`) y no se permite generar cuotas para ese socio.

### 2. Regla de Oro — Actualización de cuotas adeudadas
- **Given:** Un socio tiene una cuota impaga emitida en un período/año anterior por `$10.000` bajo tarifa `RUGBY_INFANTIL`, y la tarifa vigente hoy es `$15.000`.
- **When:** Se consulta la deuda o se registra el pago de esa cuota.
- **Then:** El monto actualizado a cobrar se recalcula automáticamente al valor vigente (`$15.000` en efectivo o `$13.500` con tarjeta -10%).

### 3. Desglose de deuda en Cuenta Corriente y Semáforo en Carnet Digital (`/caja` y `/dashboard`)
- **Given:** Un socio activo tiene cuotas impagas (`estado !== 'pagada'`), cada una con período `YYYY-MM`.
- **When:** Se evalúa su cuenta corriente respecto a la fecha actual (`today`).
- **Then:** Cada cuota impaga se clasifica por meses de atraso en tres tramos independientes (sumados con monto actualizado según Regla de Oro):
  - **Deuda a vencer** (`a_vencer`): período del mes actual o futuro (`mesesAtraso <= 0`).
  - **Deuda vencida** (`vencida`): 1 a 2 meses de atraso (`1 <= mesesAtraso <= 2`).
  - **Deuda en mora** (`en_mora`): 3 o más meses de atraso (`mesesAtraso >= 3`).
- **When:** El cajero/admin consulta la cuenta corriente en `/caja`.
- **Then:** Se muestra el estado global y las 3 tarjetas de desglose (**Deuda a vencer**, **Deuda vencida (1-2 meses)** y **Deuda en mora (3+ meses)**), además de una etiqueta por tramo en cada cuota impaga.
- **When:** El socio visualiza su carnet en `/dashboard`.
- **Then:**
  - Si tiene deuda **en mora** (3+ meses, `estadoCuenta: 'en_mora'`), el carnet adopta estado rojo de alerta (`.carnet-card-mora`, badge **En mora**).
  - Si tiene deuda **vencida** de 1 a 2 meses sin mora (`estadoCuenta: 'vencida'`), el carnet adopta estado ámbar (`.carnet-card-vencida`, badge **Deuda vencida**).
  - Si está **al día**, solo tiene cuotas **a vencer**, o es `COLABORADOR` exento, el carnet se mantiene habilitado en verde, mostrando debajo el desglose de montos pendientes cuando corresponde.

### 4. Permisos en `/caja`
- **Given:** Un usuario con rol `cajero` accede a `/caja`.
- **Then:** Puede buscar socios, generar y cobrar cuotas, consultar y exportar la Planilla Imputada, y consultar tarifas vigentes (sin editarlas).
- **Given:** Un usuario con rol `admin` accede a `/caja`.
- **Then:** Además puede editar y precargar las tarifas vigentes.
- **Given:** Un usuario con rol `socio`, `manager` o `portero` intenta entrar a `/caja`.
- **Then:** El router bloquea el acceso y redirige a `/dashboard?denied=1`.

### 5. Planilla de Cuotas Imputadas y Métodos de Pago (`/caja`)
- **Given:** Existen cuotas cobradas (`estado === 'pagada'`) registradas con método de pago (`EFECTIVO`, `TRANSFERENCIA`, `TARJETA_CREDITO` o legado `EFECTIVO_TRANSFERENCIA`).
- **When:** El cajero o administrador abre la pestaña **Planilla Imputada** en `/caja`.
- **Then:** Visualiza:
  - Filtros por rango de fecha de pago (`desde`/`hasta`), período (`YYYY-MM`), método de pago y búsqueda por socio/DNI/N°.
  - Tarjetas de totales agrupados: **Total Imputado** y subtotales (cantidad y monto) por cada método de pago (`Efectivo`, `Transferencia`, `Tarjeta de Crédito (-10%)`).
  - Tabla detallada con fecha de pago, período, socio, tarifa, método de pago, monto original y monto imputado.
  - Botón **Exportar CSV (Excel)** que descarga el conjunto filtrado en UTF-8 con separador `;`.
