# Proposal: Ajuste / Condonación de Cuotas por Excepción (`AJUSTE`)

## Intent

Permitir a `cajero` y `admin` dar por cancelada una cuota por motivos excepcionales (ej. accidente/recuperación del socio) sin sumar dinero a la caja, manteniendo estricto orden FIFO, confirmación obligatoria con motivo descriptivo no nulo, trazabilidad inmutable del usuario responsable y visibilidad clara como tipo `AJUSTE` en la Planilla Imputada.

## Scope

### In Scope
- **Estado `ajustada` + FIFO obligatorio:** helper puro `isCuotaCancelada(c)` (`pagada` o `ajustada`) usado en deuda del carnet, cuenta corriente y FIFO (`getProximaCuotaCobrable`). Tanto UI como `CuotaService.ajustarCuota()` exigen que la cuota a ajustar sea la más antigua impaga.
- **Confirmación y auditoría inmutable (`ajustes_cuotas`):**
  - Botón **Ajustar** en la cuota habilitada por FIFO que abre un modal de confirmación con resumen completo (socio, período, monto condonado de referencia, impacto `\$0` en caja y operador) exigiendo **motivo obligatorio no nulo** (mín. 10 caracteres).
  - `CuotaService.ajustarCuota()` ejecuta `writeBatch` atómico: marca `cuotas/{id}` como `estado: 'ajustada'` (`metodoPago: 'AJUSTE'`, `montoPagado: 0`, `montoCondonado`, `motivoAjuste`, `ajustadoPor*`) y crea registro inmutable en `ajustes_cuotas`. **No emite comprobante.**
- **Anulación de ajustes:** `puedeAnularCobro()` y `CuotaService.anularPago()` aceptan cuotas en estado `pagada` o `ajustada` con las mismas reglas por rol (`cajero` solo del día, `admin` cualquier fecha), revirtiendo a `pendiente` y registrando en `anulaciones_cuotas`.
- **Planilla Imputada y CSV:** incluye movimientos tipo **`AJUSTE`** sin sumar al `Total Imputado` ni a los subtotales por medio de pago (`Importe Efectivo = \$0`), mostrando usuario, motivo y monto de referencia condonado, tarjeta resumen de Ajustes y filtro `Solo Ajustes`.
- **Reglas Firestore y Backup:** reglas inmutables para `ajustes_cuotas` (`allow update, delete: if false`; `create` `admin` o `cajero` con `ajustadoPorUid == request.auth.uid`) e inclusión en `BACKUP_COLLECTIONS` (`createOnly: true`) cumpliendo el test guardia.
- **Tests unitarios y funcionales** (FIFO, deuda carnet, planilla/CSV sin suma de ajustes, modal con motivo obligatorio, anulación de ajuste).

### Out of Scope
- Emisión de comprobantes PDF/Mail/WhatsApp para ajustes (explicitamente excluido).
- Ajustes parciales o descuentos porcentuales sobre una cuota (siempre cancela la cuota completa en `\$0`).

## Approach

Extender `cuotasCalculator.js` con `isCuotaCancelada` y soporte de filas `AJUSTE` en `buildResumenPlanillaImputada`/`buildPlanillaImputadaCSV`; agregar `ajustarCuota()` y consulta `in: ['pagada', 'ajustada']` en `CuotaService.js`; agregar modal y badges en `CajaDashboard.vue`.

## Affected Areas

| Area | Impact | Description |
|------|--------|-------------|
| `src/modules/caja/utils/cuotasCalculator.js` | Modified | `isCuotaCancelada`, deuda/FIFO, tipo `AJUSTE` (sin sumar) en planilla y CSV, `puedeAnularCobro` para `ajustada`. |
| `src/modules/caja/services/CuotaService.js` | Modified | `ajustarCuota()` atómico (FIFO + `ajustes_cuotas`), lectura `pagada`/`ajustada`, anulación de ajustes. |
| `src/modules/caja/views/CajaDashboard.vue` | Modified | Botón + modal **Ajustar cuota** con motivo obligatorio, filas `AJUSTE` con usuario/motivo y filtro en Planilla Imputada. |
| `firestore.rules`, `backupSerializer.js` | Modified | Reglas inmutables `ajustes_cuotas` y alta en `BACKUP_COLLECTIONS` (`createOnly: true`). |
| `tests/unit/cuotasCalculator.spec.js`, `tests/functional/CajaDashboard.spec.js` | Modified | Cobertura completa de ajustes FIFO, no-suma en caja, motivo obligatorio y anulación. |

## Risks

| Risk | Likelihood | Mitigation |
|------|------------|------------|
| Ajustar sin justificación real | Med | Validación estricta de motivo no nulo (mín. 10 chars) en UI y servicio + auditoría inmutable con usuario y rol. |
| Que un ajuste sume accidentalmente al total de caja o bloquee el carnet | Low | `isCuotaCancelada` para deuda/carnet y exclusión explícita de `tipo === 'AJUSTE'` en sumatorias y CSV (`Importe Efectivo = 0`). |

## Rollback Plan

Revertir `firestore.rules`, `backupSerializer.js` y cambios en `src/modules/caja/`; cuotas existentes `pagada`/`pendiente` no se ven afectadas.

## Dependencies

- Ninguna nueva dependencia externa.

## Success Criteria

- [ ] Solo la cuota más antigua impaga (FIFO) puede ajustarse; no se emite comprobante.
- [ ] Modal exige motivo no nulo y muestra datos completos antes de confirmar; guarda registro inmutable en `ajustes_cuotas` con usuario responsable.
- [ ] Planilla Imputada y CSV muestran filas `AJUSTE` con motivo y usuario sin sumar al `Total Imputado` ni a medios de pago (`Importe Efectivo = 0`).
- [ ] La cuota ajustada cancela deuda en cuenta corriente/carnet y habilita cobrar la siguiente cuota FIFO; puede anularse según rol (`cajero` hoy / `admin` cualquiera).
- [ ] `npm test` (incluyendo test guardia `firestore.rules`), `npm run build` y deploy pasan sin errores.
