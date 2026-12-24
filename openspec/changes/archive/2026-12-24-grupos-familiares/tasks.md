# Tasks: grupos-familiares

- [x] Agregar permiso `GRUPOS_FAMILIARES_MANAGE` (`admin`, `administrativo`, `cajero`) en `src/services/auth/permissions.js` y campos de grupo en `src/modules/carnet/models/Socio.js`.
- [x] Implementar validación de exclusividad, `calcularCuotaGrupoFamiliar`, Regla de Oro familiar y soporte de grupos en `planificarFacturacionMasiva` en `src/modules/caja/utils/cuotasCalculator.js`.
- [x] Crear `src/modules/admin/services/GrupoFamiliarService.js` y actualizar `CuotaService.js` (bloqueo de emisión individual a asociados, cuota familiar con `detalleGrupoFamiliar` e `integrantesUids`, `listByUid` combinado).
- [x] Actualizar `firestore.rules` (`grupos_familiares`, `integrantesUids` en `cuotas`, campos de grupo para `cajero` en `socios`) e incluir `grupos_familiares` en `BACKUP_COLLECTIONS` (`backupSerializer.js`).
- [x] Crear vista `src/modules/admin/views/AdminGruposFamiliares.vue`, registrar `/admin/grupos-familiares` en `src/router/index.js` e integrar accesos y comportamiento familiar en `AdminSocios.vue`, `CajaDashboard.vue` y `SocioDashboard.vue`.
- [x] Agregar tests unitarios, funcionales y RBAC (exclusividad, cálculo Base + adicionales, Facturación Masiva omitiendo asociados, vista `/admin/grupos-familiares` y guard del router).
- [x] Ejecutar `npm test`, `npm run build` y desplegar `firestore:rules` + `hosting`.
