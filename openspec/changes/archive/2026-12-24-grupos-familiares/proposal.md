# Proposal: Grupos Familiares y Facturación Centralizada en Titular

## Intent

Permitir armar y administrar grupos familiares compuestos por un socio principal (cabeza/titular) y socios asociados —donde cada integrante puede o no practicar deporte—, garantizando exclusividad de pertenencia (un socio pertenece como máximo a un grupo), facturación centralizada únicamente en el titular (`Base Grupo Familiar + adicionales deportivos`) y reflejo del estado de deuda familiar en el carnet de cada asociado.

## Scope

### In Scope
- **Permiso `GRUPOS_FAMILIARES_MANAGE`:** otorgado a `admin`, `administrativo` y `cajero`; ruta protegida `/admin/grupos-familiares` accesible desde `/admin/socios` y `/caja`.
- **Modelo y reglas de integridad (`grupos_familiares` + referencias en `socios`):**
  - Colección `grupos_familiares/{id}` (`nombre`, `titularSocioId`, `titularNombre`, `integrantesIds`, `integrantesUids`, `activo`) sincronizada atómicamente (`writeBatch`) con `socios/{id}` (`grupoFamiliarId`, `grupoFamiliarRol: 'titular' | 'asociado'`, `grupoFamiliarTitularId`).
  - Validación estricta (UI + servicio): ningún socio que pertenezca a un grupo familiar (titular o asociado) puede ser cabeza ni asociado de otro grupo; no se permite auto-asociación.
  - Cada integrante conserva su propia `actividadId` (con o sin deporte) y su asistencia individual en `/manager`.
- **Cálculo familiar y Facturación exclusiva en Titular (`cuotasCalculator.js` + `CuotaService.js` + `CajaDashboard.vue`):**
  - Importe familiar = `GRUPO_FAMILIAR.montoBase` (`\$91.000` editable en Tarifas) + suma de `montoAdicional` deportivo de cada integrante activo del grupo (titular + asociados), aplicando el `planPago` del titular (Efectivo Feb–Nov o Tarjeta Ene–Dic -10%).
  - En **Facturación Masiva** y **Cobranza individual**: los **asociados** nunca se facturan individualmente (se omiten en masiva como `"Cubierto por Grupo Familiar"` y en `/caja` muestran acceso directo a la cuenta del titular).
  - La cuota del titular guarda `detalleGrupoFamiliar` y `integrantesUids`, y la Regla de Oro actualiza su importe con las tarifas vigentes.
- **Carnet Digital (`/dashboard`) de asociados:** consulta cuotas donde `uid == user.uid` o `integrantesUids array-contains user.uid`, reflejando el estado de cuenta corriente familiar en el carnet de todos los integrantes.
- **Reglas Firestore y Backup:** `firestore.rules` para `grupos_familiares`, lectura de cuotas por `integrantesUids`, permiso acotado a `cajero` para actualizar campos de grupo en `socios`, y alta de `grupos_familiares` en `BACKUP_COLLECTIONS` (cumpliendo test guardia).
- **Tests unitarios, funcionales y RBAC.**

### Out of Scope
- Múltiples niveles jerárquicos (subgrupos dentro de grupos).
- Facturación dividida porcentualmente entre integrantes.

## Approach

Implementar reglas puras en `grupoFamiliarUtils.js` / `cuotasCalculator.js`, operaciones atómicas en `GrupoFamiliarService.js`, pantalla de gestión en `AdminGruposFamiliares.vue`, integración en `CuotaService.js`, `CajaDashboard.vue` y `SocioDashboard.vue`.

## Affected Areas

| Area | Impact | Description |
|------|--------|-------------|
| `src/services/auth/permissions.js`, `src/router/index.js` | Modified | Permiso `GRUPOS_FAMILIARES_MANAGE` (`admin`, `administrativo`, `cajero`) y ruta `/admin/grupos-familiares`. |
| `src/modules/admin/services/GrupoFamiliarService.js`, `views/AdminGruposFamiliares.vue` | New | CRUD atómico de grupos con validación de unicidad y vista previa de cuota familiar. |
| `src/modules/caja/utils/cuotasCalculator.js`, `services/CuotaService.js`, `views/CajaDashboard.vue` | Modified | Cálculo familiar (`Base + adicionales`), omisión de asociados y centralización en titular. |
| `src/modules/carnet/views/SocioDashboard.vue`, `models/Socio.js` | Modified | Campos de grupo en `Socio` y estado de cuenta familiar en carnet de asociados. |
| `firestore.rules`, `backupSerializer.js`, `AdminSocios.vue` | Modified | Reglas, backup (`grupos_familiares`) y botón de acceso directo. |
| `tests/` | New/Modified | Tests unitarios, funcionales y RBAC. |

## Risks

| Risk | Likelihood | Mitigation |
|------|------------|------------|
| Asignar el mismo socio a dos grupos por edición concurrente | Low | Revalidar pertenencia de titular y todos los asociados contra Firestore antes del `writeBatch`. |
| Un asociado intenta leer cuotas del titular sin permiso | Low | Guardar `integrantesUids` en las cuotas del grupo y habilitar `request.auth.uid in resource.data.integrantesUids` en `firestore.rules`. |

## Rollback Plan

Revertir `firestore.rules`, `router/index.js`, `backupSerializer.js` y módulos de grupos; los socios sin `grupoFamiliarId` siguen operando individualmente sin impacto.

## Dependencies

- Ninguna externa.

## Success Criteria

- [ ] Un socio asociado a un grupo no puede ser titular ni asociado de otro grupo (y viceversa).
- [ ] Facturación individual y masiva emiten únicamente al titular (`Base GRUPO_FAMILIAR + adicionales deportivos`) y omiten a los asociados.
- [ ] `admin`, `administrativo` y `cajero` pueden gestionar grupos desde `/admin/grupos-familiares`; otros roles son bloqueados.
- [ ] El carnet `/dashboard` de los asociados refleja el estado de cuenta corriente del grupo familiar.
- [ ] `npm test` (incluido test guardia `firestore.rules`), `npm run build` y deploy pasan sin errores.
