# Spec: cierre-registro-ingreso

## Requirements & Scenarios

### 1. Validación de DNI único
- **Given:** Existe un socio registrado con DNI `22387265` (registrado en `dnis/22387265`).
- **When:** Otro aspirante intenta registrarse con DNI `22.387.265` o `22387265`.
- **Then:** El sistema normaliza el DNI a dígitos (`22387265`), detecta que ya existe y rechaza el registro con un mensaje claro **sin** crear usuario en Firebase Auth ni documento en `socios`.

### 2. Rollback de Auth si falla Firestore
- **Given:** `createUserWithEmailAndPassword` tiene éxito al registrar un socio nuevo.
- **When:** `SocioService.create` falla por error de red o permisos.
- **Then:** El servicio invoca `deleteUser(user)` para limpiar la cuenta huérfana en Firebase Auth y propaga el error.

### 3. Sincronización de `mailVerificado`, reenvío y motivos de rechazo
- **Given:** Un socio verificó su correo en Firebase Auth (`emailVerified === true`) pero su documento `socios` tiene `mailVerificado: false`.
- **When:** Abre `/dashboard`.
- **Then:** `SocioDashboard.vue` actualiza automáticamente `mailVerificado: true` en Firestore.
- **Given:** Un socio aún no verificó su correo (`emailVerified === false` y `mailVerificado === false`).
- **When:** Abre `/dashboard` y hace clic en *"Reenviar correo de verificación"*.
- **Then:** Se invoca `sendEmailVerification` y se muestra confirmación.
- **Given:** Un socio tiene `estado === 'rechazado'` o `motivoRechazoFoto` cargado.
- **When:** Abre `/dashboard`.
- **Then:** Visualiza el motivo del rechazo de solicitud o de foto de manera clara.

### 4. Recuperación de contraseña
- **Given:** Un socio está en `/ingreso` e introduce su email.
- **When:** Hace clic en *"¿Olvidaste tu contraseña?"*.
- **Then:** Se invoca `sendPasswordResetEmail(auth, mail)` y se muestra mensaje de confirmación.
