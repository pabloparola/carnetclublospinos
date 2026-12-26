# Spec: landing-media-admin

## Requirements & Scenarios

### 1. Fotos dinámicas en la Landing (`/`)
- **Given:** Un visitante abre `/` sin iniciar sesión.
- **When:** Existe `config_landing/media` en Firestore con fotos personalizadas.
- **Then:** `HeroSection` muestra las fotos configuradas del Hero (rotando suavemente si hay 2 o más) y `SportsSection` muestra la foto personalizada de cada deporte (`RUGBY`, `HOCKEY`).
- **When:** No existe `config_landing/media` o no hay imágenes cargadas.
- **Then:** La Landing muestra las imágenes por defecto (`/images/club-hero.jpg`, `/images/rugby-hero.jpg`, `/images/hockey-hero.jpg`).

### 2. Gestión de fotos por el administrador (`/admin/landing`)
- **Given:** Un usuario con rol `admin` accede a `/admin/landing`.
- **When:** Sube una o más imágenes al Hero, las reordena, elimina alguna o cambia la foto de Rugby/Hockey.
- **Then:** El sistema valida que el archivo sea una imagen (`<= 8 MB`), la sube a Firebase Storage bajo `landing/...` y guarda la configuración actualizada en `config_landing/media`.
- **When:** Pulsa **Restaurar original**.
- **Then:** Restablece la imagen por defecto del Hero o del deporte seleccionado.

### 3. Control de acceso (RBAC) y Backup
- **Given:** Un usuario con rol `socio`, `cajero` o `administrativo` intenta acceder a `/admin/landing`.
- **Then:** El router bloquea el acceso y redirige a `/dashboard?denied=1`.
- **And:** `firestore.rules` solo permite escritura en `config_landing` a `admin`, `storage.rules` solo permite escritura en `/landing/**` a `admin`, y `config_landing` está registrada en `BACKUP_COLLECTIONS`.
