# Design: ajuste-excepciones-cuotas

## Architecture Decisions
1. **Unificación semántica con `isCuotaCancelada(cuota)`:** Devuelve `true` para `estado === 'pagada' || estado === 'ajustada'`. Esto asegura que las cuotas ajustadas no generen deuda ni mora en el carnet digital (`/dashboard`), no bloqueen el cobro FIFO de cuotas posteriores y no sean sobrescritas al regenerar un plan anual.
2. **Doble registro atómico (`cuotas` + `ajustes_cuotas`):** El estado `ajustada` vive en `cuotas/{id}` para lecturas rápidas de cuenta corriente y planilla (`where('estado', 'in', ['pagada', 'ajustada'])`), mientras `ajustes_cuotas/{autoId}` preserva un log inmutable de auditoría (`allow update, delete: if false`) que sobrevive incluso si luego el ajuste se anula.
3. **Separación contable estricta en Planilla y CSV:** `buildResumenPlanillaImputada` trata `COBRO`, `AJUSTE` y `ANULACION` como tipos distintos; solo `COBRO` suma a `totalCobrado`, `totalCantidad` y `resumenPorMetodo`. `AJUSTE` y `ANULACION` exportan `Importe Efectivo = 0` en CSV.
4. **Cobertura de backup garantizada:** `ajustes_cuotas` se agrega a `BACKUP_COLLECTIONS` con `createOnly: true` para mantener la integridad de auditoría y aprobar el test guardia contra `firestore.rules`.
