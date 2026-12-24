# Design: backup-firestore-admin

## Architecture Decisions
1. **Capa pura `backupSerializer.js`:** Aísla la lista blanca `BACKUP_COLLECTIONS` (10 colecciones), la serialización/deserialización recursiva de `Timestamp` (`__type: 'timestamp'`), la validación estricta del JSON y el particionado en chunks de 400 operaciones (por debajo del límite de 500 de Firestore `writeBatch`).
2. **Inmutabilidad de `anulaciones_cuotas` durante restauración:**
   - `BackupService.restoreBackup` marca `anulaciones_cuotas` como `createOnly: true`: consulta los IDs existentes antes de escribir y solo inserta los faltantes.
   - En `firestore.rules`, `anulaciones_cuotas` mantiene `allow update, delete: if false` y ajusta `allow create` a `isAdmin() || (hasRole('cajero') && request.resource.data.anuladoPorUid == request.auth.uid)` para que un `admin` pueda recuperar anulaciones históricas realizadas por cajeros sin perder el `anuladoPorUid` original.
3. **Seguridad UX de restauración:** Vista previa detallada por colección, checkboxes granulares, advertencia explícita de alcance (no respalda contraseñas de Firebase Auth ni binarios de Storage) y confirmación tipada (`RESTAURAR`).
