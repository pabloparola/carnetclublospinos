# Design: book-encuentros-partidos

- `src/services/auth/permissions.js`: agregar `PERMISSIONS.BOOK_MANAGE = 'book:manage'` a `ROLES.ADMIN`, `ROLES.ADMINISTRATIVO` y `ROLES.MANAGER` (acotado por `canManageSport(profile, deporte)`).
- `src/modules/book/utils/bookUtils.js`:
  - `MAX_BOOK_FOTOS = 3`, `MAX_BOOK_IMAGE_BYTES = 8 * 1024 * 1024`
  - `sortEncuentrosDesc(list)` (por `fecha` desc, desempate `createdAt` / `id`)
  - `getUltimosPorCategoria(list)` (toma el primero de cada `deporte::categoria` tras ordenar desc y devuelve la lista ordenada del más nuevo al más viejo junto con `totalEnCategoria`)
  - `validateExternalAlbumUrl(raw)` (vacío válido; si hay texto exige `http:` o `https:` válido)
  - `validateBookImageFile(file)` y `validateEncuentroPayload(payload)` (verifica `deporte`, `categoria`, `fecha`, `titulo`, `1..3` fotos)
  - `canManageBookSport(profile, deporte)` (delega a `hasPermission` + `canManageSport`)
  - `canViewBook(socio, profile)` (socio `estado === 'activo' && codigo` o rol staff)
- `src/modules/book/services/BookService.js`: `listEncuentros()`, `uploadFoto(encuentroId, file)`, `createEncuentro(...)`, `updateEncuentro(...)`, `deleteEncuentro(encuentro)` (limpia Storage).
- `src/modules/book/views/BookDashboard.vue`: Propuesta A (portada "Último por categoría", pestaña "Todos los encuentros", filtro deporte/categoría, drill-down por categoría, Lightbox con navegación prev/next, modal Crear/Editar con tope 3 fotos y vista previa).
- `firestore.rules` (`book_encuentros`), `storage.rules` (`/book/**`), `backupSerializer.js` (`book_encuentros`).
