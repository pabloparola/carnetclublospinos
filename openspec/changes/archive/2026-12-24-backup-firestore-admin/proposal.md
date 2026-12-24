# Proposal: Backup y Restauración de Firestore desde la App Web

## Intent

Permitir a los administradores (`admin`) generar copias de seguridad descargables en JSON de toda la base Firestore y restaurarlas de forma segura desde la propia aplicación web, 100% compatible con el plan gratuito Spark (sin Cloud Functions ni GCP Managed Export).

## Scope

### In Scope
- Permiso exclusivo `BACKUP_MANAGE` para rol `admin` y ruta protegida `/admin/backup` (con acceso directo desde `/admin/socios` y `/admin/usuarios`).
- **Exportación (Backup JSON):** lectura de las 10 colecciones (`socios`, `usuarios`, `dnis`, `contadores`, `tarifas`, `cuotas`, `anulaciones_cuotas`, `asistencias`, `mail_templates`, `actividades`), serialización lossless de `Timestamp` (`__type: 'timestamp'`), metadata (`version`, `exportedAt`, `exportedBy`, `counts`) y descarga `backup-club-los-pinos-YYYY-MM-DD_HHMM.json`.
- **Restauración segura desde JSON:** validación estricta del archivo + whitelist de colecciones, vista previa de conteos por colección, selección granular de colecciones a restaurar, confirmación escrita (`RESTAURAR`), y escritura por lotes (`writeBatch` de hasta 400 docs) reconstruyendo `Timestamp`.
- Preservación de inmutabilidad en `anulaciones_cuotas`: en restauración solo crea registros faltantes (omite IDs ya existentes) para respetar `firestore.rules`.
- Tests unitarios (serialización/deserialización, validación, chunking) y funcionales (vista `/admin/backup` + guard RBAC).

### Out of Scope
- Respaldo automático programado (cron/Cloud Scheduler) — requiere plan Blaze.
- Exportación/restauración de contraseñas de Firebase Auth o binarios de Firebase Storage (solo se respaldan sus URLs en Firestore).
- Borrado masivo previo de colecciones al restaurar (la restauración usa merge no destructivo).

## Approach

Separar lógica pura (serialización de `Timestamp`, validación de esquema y armado de lotes) en `src/modules/admin/utils/backupSerializer.js`, operaciones Firestore en `BackupService.js` y la pantalla móvil/desktop en `AdminBackup.vue`.

## Affected Areas

| Area | Impact | Description |
|------|--------|-------------|
| `src/services/auth/permissions.js` | Modified | Agregar `PERMISSIONS.BACKUP_MANAGE` (solo `admin`). |
| `src/modules/admin/utils/backupSerializer.js` | New | Serialización/deserialización de `Timestamp`, validación y chunking (400 docs). |
| `src/modules/admin/services/BackupService.js` | New | `exportBackup()` y `restoreBackup()` con manejo seguro de `anulaciones_cuotas`. |
| `src/modules/admin/views/AdminBackup.vue` | New | Panel `/admin/backup` con descarga JSON, vista previa, selección por colección y confirmación `RESTAURAR`. |
| `src/router/index.js`, `AdminSocios.vue`, `AdminUsuarios.vue` | Modified | Registrar ruta `/admin/backup` y botón de acceso solo para `admin`. |
| `tests/unit/backupSerializer.spec.js`, `tests/functional/AdminBackup.spec.js`, `RouterAuthGuard.spec.js` | New/Modified | Cobertura unitaria, funcional y RBAC. |

## Risks

| Risk | Likelihood | Mitigation |
|------|------------|------------|
| Restaurar un archivo corrupto o sobrescribir datos por accidente | Med | Validación estricta, vista previa por colección, selección granular, confirmación `RESTAURAR` y `merge: true`. |
| Superar el límite de 500 operaciones por `writeBatch` en Firestore | Low | Particionado automático en lotes de 400 documentos. |
| Error de permisos al restaurar `anulaciones_cuotas` ya existentes | Med | Consultar IDs existentes de `anulaciones_cuotas` y solo insertar faltantes. |

## Rollback Plan

Eliminar ruta `/admin/backup`, `AdminBackup.vue`, `BackupService.js`, `backupSerializer.js` y `BACKUP_MANAGE`; no modifica reglas de Firestore ni colecciones existentes.

## Dependencies

- Ninguna externa (usa el SDK de Firestore ya instalado).

## Success Criteria

- [ ] Solo `admin` accede a `/admin/backup`; cualquier otro rol es redirigido a `/dashboard?denied=1`.
- [ ] Exportar genera un JSON válido con todas las colecciones y preserva fechas/timestamps.
- [ ] Restaurar valida el JSON, muestra vista previa, exige escribir `RESTAURAR` y aplica lotes <= 400 sin romper `anulaciones_cuotas`.
- [ ] `npm test`, `npm run build` y deploy en Firebase Hosting pasan sin errores.
