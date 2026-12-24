# Design: modulo-caja-cuotas

- **`src/modules/caja/utils/cuotasCalculator.js`:**
  - `METODOS_PAGO`, `DEFAULT_TARIFAS_2026`, `resolverTarifaCodigoSocio`, `calcularImporteTarifa`, `calcularMontoCuotaActualizado`, `evaluarEstadoDeudaSocio`, `buildCuotaDocId`, `formatARS`.
- **`src/modules/caja/services/TarifaService.js`:**
  - Colección `tarifas` (docId = `codigo` de tarifa, ej. `RUGBY_INFANTIL`). Fallback automático a `DEFAULT_TARIFAS_2026` si aún no se cargaron en Firestore, + `seedDefaultTarifas()` y `saveTarifa()`.
- **`src/modules/caja/services/CuotaService.js`:**
  - Colección `cuotas` con ID determinístico `{socioId}_{YYYY-MM}` y campos `{ socioId, uid, socioNombre, tarifaCodigo, periodo, anio, mes, montoOriginal, montoPagado, estado, metodoPago, fechaPago, cajeroUid, createdAt, updatedAt }`.
  - `generarCuotasSocio({ socio, anio, meses, metodoPago, tarifasMap })`: bloquea `COLABORADOR` (`cobraCuota === false`) y usa `writeBatch` con `merge: true` para no sobrescribir cuotas ya pagadas.
  - `registrarPago({ cuota, metodoPago, tarifasMap, cajeroUid })`: aplica Regla de Oro y actualiza la cuota a `estado: 'pagada'`.
- **`src/modules/caja/views/CajaDashboard.vue`:** ruta `/caja` protegida por `PERMISSIONS.CUOTAS_MANAGE`.
- **`SocioDashboard.vue`:** consulta `CuotaService.listByUid(currentUser.uid)` + `TarifaService.getTarifasMap()` y colorea el carnet si `deudaSummary.estadoCuenta === 'con_deuda'`.
