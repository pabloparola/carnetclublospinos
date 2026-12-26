# Proposal: Gestión de Fotos de la Landing (Hero y Deportes) por Admin

## Intent

Permitir que un usuario con rol `admin` suba, cambie, reordene o restaure desde la web (`/admin/landing`) las fotos de portada (**Hero**, 1 fija o varias rotativas) y la foto de cada **deporte** (`Rugby`, `Hockey`) mostradas en la página principal (`/`), sin editar código ni redesplegar.

## Scope

### In Scope
- **Permiso RBAC:** `PERMISSIONS.LANDING_MEDIA_MANAGE` exclusivo para `admin`.
- **Persistencia y Storage:**
  - Colección `config_landing/media` en Firestore (`allow read: if true`, `allow write: if isAdmin()`) incluida en `BACKUP_COLLECTIONS`.
  - Regla `/landing/{allPaths=**}` en `storage.rules` (lectura pública, escritura/borrado solo `admin`, solo `image/*` hasta 8 MB).
- **Servicio `src/modules/landing/services/LandingMediaService.js`:** carga con caché local y fallbacks por defecto (`/images/club-hero.jpg`, `/images/rugby-hero.jpg`, `/images/hockey-hero.jpg`), subida/eliminación en Firebase Storage y guardado en Firestore.
- **Landing dinámica (`Landing.vue`, `HeroSection.vue`, `SportsSection.vue`):**
  - Hero con 1 foto fija o rotación automática suave cada 6s cuando el admin carga 2 o más fotos.
  - Tarjetas de deportes mostrando la foto personalizada de cada disciplina.
- **Panel Admin (`/admin/landing` — `AdminLandingMedia.vue`):** gestión visual de fotos del Hero (agregar, reordenar, eliminar, restaurar) y foto por cada deporte, con acceso desde `AdminSocios.vue`.
- **Tests unitarios, funcionales y RBAC.**

### Out of Scope
- Edición de textos institucionales, estadísticas o historia de la landing.

## Success Criteria
- [ ] El admin puede subir/cambiar/eliminar/restaurar fotos del Hero y de cada deporte desde `/admin/landing`.
- [ ] La Landing (`/`) refleja las fotos guardadas en tiempo real sin redeploy y cae limpiamente a las imágenes locales por defecto si no hay personalización.
- [ ] Solo `admin` accede a `/admin/landing`, escribe en `config_landing` y sube a `storage/landing/**`.
- [ ] `npm test`, `npm run build` y despliegue (`firestore:rules`, `storage`, `hosting`) pasan en verde.
