# Spec: backup-firestore-admin

## Requirements & Scenarios

### 1. Control de acceso exclusivo para Administrador
- **Given:** Un usuario con rol `admin` navega a `/admin/backup`.
- **Then:** El guard del router permite el acceso y se muestran los botones de acceso directo `Backup BD` en `/admin/socios` y `/admin/usuarios`.
- **Given:** Un usuario con rol `administrativo`, `cajero`, `manager`, `portero` o `socio` intenta acceder a `/admin/backup`.
- **Then:** El router bloquea el acceso y redirige a `/dashboard?denied=1`.

### 2. Exportación completa de Firestore a JSON
- **Given:** Un administrador pulsa **Descargar Backup completo (.json)** en `/admin/backup`.
- **When:** `BackupService.exportBackup()` lee las 10 colecciones (`socios`, `usuarios`, `dnis`, `contadores`, `tarifas`, `cuotas`, `anulaciones_cuotas`, `asistencias`, `mail_templates`, `actividades`).
- **Then:** Los valores `Timestamp` se serializan como `{ __type: 'timestamp', iso }` sin pérdida, se arma el payload con metadata (`version`, `exportedAt`, `exportedBy`, `counts`), se descarga `backup-club-los-pinos-YYYY-MM-DD_HHMM.json` y se muestra el resumen por colección en pantalla.

### 3. Validación y restauración segura desde JSON
- **Given:** El administrador selecciona un archivo `.json` inválido o sin estructura de backup reconocida.
- **Then:** Se muestran errores claros de validación y el botón de restauración permanece deshabilitado.
- **Given:** El administrador carga un archivo `.json` válido.
- **When:** Selecciona las colecciones a restaurar y escribe exactamente `RESTAURAR` en el campo de confirmación.
- **Then:** `BackupService.restoreBackup()` reconstruye los `Timestamp`, escribe en lotes (`writeBatch` de hasta 400 documentos) en modo `merge: true`, omite IDs ya existentes en `anulaciones_cuotas` (create-only para respetar inmutabilidad de auditoría) y muestra el resultado (`restaurados`, `omitidos`, `lotes`).
