# Proposal: modulo-caja-cuotas

## Intent

Implementar el **Módulo de Caja, Tarifas y Cuotas (`/caja`)** para que `cajero` y `admin` puedan administrar el esquema de tarifas vigentes, generar y cobrar cuotas de socios aplicando automáticamente la **Regla de Oro** (actualización de cuotas adeudadas al valor de la tarifa vigente a la fecha de pago) y reflejar el **estado de deuda en el color y badge del Carnet Digital (`/dashboard`)**, respetando la exención total de cuota para `COLABORADOR`.

## Scope

### In Scope
- **Motor puro de cálculo de tarifas y deuda (`src/modules/caja/utils/cuotasCalculator.js`):**
  - Determina la clave de tarifa aplicable según `actividadId` + categoría deportiva (`ADHERENTE`, `ACTIVO`, `RUGBY_INFANTIL`, `RUGBY_JUVENIL`, `RUGBY_MAYOR`, `HOCKEY_INFANTIL`, `HOCKEY_CADETE`, `HOCKEY_MAYOR`, `GRUPO_FAMILIAR`).
  - Excluye automáticamente a `COLABORADOR` (`cobraCuota === false`, monto `$0`, nunca genera deuda).
  - Calcula importe según método de pago:
    - `EFECTIVO_TRANSFERENCIA`: 10 cuotas anuales (Febrero–Noviembre), valor tarifa base + adicional.
    - `TARJETA_CREDITO`: 12 cuotas anuales (Enero–Diciembre) con **10% de descuento**.
  - **Regla de Oro (`calcularMontoActualizado`):** toda cuota impaga (`estado !== 'pagada'`) recalcula su monto a pagar al valor de la **tarifa vigente actual** (y si es de un año anterior o período previo, refleja el monto original vs. el actualizado a fecha de pago).
  - Clasifica estado de cuenta del socio (`al_dia`, `con_deuda`, `exento`).
- **Servicios de Firestore:**
  - `src/modules/caja/services/TarifaService.js`: CRUD de `tarifas` en Firestore con precarga/inicialización de las tarifas base de Enero 2026 (`agents.md`) y respaldo local por defecto.
  - `src/modules/caja/services/CuotaService.js`: listar cuotas por socio (`socioId` / `uid`), generar cuotas de un período/año (con ID determinístico `{socioId}_{periodo}` evitando duplicados y omitiendo `COLABORADOR`), registrar pago (`estado: 'pagada'`, `fechaPago`, `metodoPago`, `montoPagado`, `cajeroUid`) aplicando la Regla de Oro, y calcular resumen de deuda para el carnet.
- **Vista `/caja` (`src/modules/caja/views/CajaDashboard.vue`):**
  - Protegida por `PERMISSIONS.CUOTAS_MANAGE` (`cajero` y `admin`), con acceso directo desde `/dashboard` y `/admin/socios`.
  - **Pestaña 1 — Cobranza y Cuotas:** buscador de socios (excluyendo o marcando claramente `COLABORADOR` como exento), generación de cuota mensual o plan anual (10 cuotas Efectivo/Transferencia o 12 cuotas Tarjeta -10%), listado de cuotas con monto original y **monto actualizado a hoy**, botón **Registrar pago** (eligiendo método de pago) y resumen de deuda total.
  - **Pestaña 2 — Tarifas Vigentes:** tabla de tarifas (base + adicional + total efectivo + total tarjeta -10%); editable solo para `admin` (`PERMISSIONS.TARIFAS_MANAGE`), con botón *"Cargar tarifas base 2026"*, y solo lectura para `cajero`.
- **Integración en Carnet Digital (`SocioDashboard.vue`):**
  - Consulta las cuotas del socio autenticado (`CuotaService.listByUid(uid)`).
  - Si tiene deuda pendiente (`estado === 'con_deuda'`), cambia visualmente el borde/badge del carnet a estado de deuda (ámbar/rojo: *"Carnet con deuda pendiente"*) y muestra un resumen de las cuotas adeudadas con su valor actualizado; si está al día (o es `COLABORADOR` exento), muestra el estado verde normal.
- **Tests unitarios y funcionales en Vitest (`npm test`):**
  - `tests/unit/cuotasCalculator.spec.js`: tarifas Rugby/Hockey/Adherente/Grupo Familiar, descuento 10% tarjeta, exención de `COLABORADOR`, y **Regla de Oro** (cuota adeudada de año anterior actualizada al valor vigente).
  - `tests/functional/CajaDashboard.spec.js` y actualización de `SocioDashboard.spec.js` y `RouterAuthGuard.spec.js`.

### Out of Scope
- Integración con pasarelas de pago online (MercadoPago / Stripe) o emisión de factura fiscal AFIP/ARCA.
- Escáner QR de Portería (`/porteria`, próximo cambio SDD).

## Approach

1. Centralizar toda la matemática financiera y reglas de tarifas/descuentos/actualización de deuda en funciones puras (`cuotasCalculator.js`) con 100% de cobertura unitaria.
2. Guardar cuotas en la colección `cuotas` con campo `uid` del socio (para que la regla existente `resource.data.uid == request.auth.uid` en `firestore.rules` permita al socio leer únicamente sus propias cuotas sin abrir datos ajenos) e ID determinístico `{socioId}_{YYYY-MM}` para impedir cobros/generaciones duplicadas.
3. En `/dashboard`, evaluar la deuda sin bloquear la carga del carnet si aún no tiene cuotas emitidas (un socio sin cuotas impagas figura `Al día`).
