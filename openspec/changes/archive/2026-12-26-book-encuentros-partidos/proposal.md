# Proposal: Book de Encuentros y Partidos para Socios (`/book`)

## Intent

Ofrecer a los socios del club un álbum privado de encuentros y partidos que sintetice cada jornada con hasta **3 fotos** y un enlace externo al álbum completo, ordenado del más nuevo al más viejo, con portada destacando el encuentro más reciente de cada Deporte/Categoría (**Propuesta A**).

## Scope

### In Scope
- **Ruta privada `/book` (`BookDashboard.vue`):**
  - **Vista Portada ("Último por categoría"):** muestra la tarjeta del encuentro más reciente de cada Deporte/Categoría (mosaico de 1 a 3 fotos, fecha, título, rival/resultado/reseña opcionales, botón **Ver resto de las fotos ↗** y **Ver historial →**).
  - **Vista "Todos los encuentros" y filtro por Deporte/Categoría:** línea de tiempo ordenada **del más nuevo al más viejo** (`fecha` descendente) con visor **Lightbox** a pantalla completa.
  - **Gestión móvil/desktop (`+ Nuevo encuentro`, editar, borrar):** límite estricto de **máximo 3 fotos por encuentro** (`image/*`, ≤ 8 MB) y validación de URL externa (`https://` o `http://`).
- **Acceso y RBAC:**
  - Lectura exclusiva para **socios activos aprobados** (con `estado === 'activo'` y `codigo`) y personal con rol staff; usuarios pendientes/baja ven aviso sin acceder a fotos.
  - Permiso `PERMISSIONS.BOOK_MANAGE` otorgado a `admin`, `administrativo` y `manager` (el `manager` acotado a su(s) deporte(s) asignado(s) vía `canManageSport`).
  - Acceso directo **Book / Fotos** en `SocioDashboard.vue`, `ManagerDashboard.vue` y `AdminSocios.vue`.
- **Seguridad y Backup:**
  - `firestore.rules`: colección `book_encuentros` (lectura autenticada; escritura `admin`/`administrativo`/`manager`).
  - `storage.rules`: `/book/{encuentroId}/{allPaths=**}` (lectura autenticada; escritura/borrado roles autorizados, `image/*`, `< 8 MB`).
  - `backupSerializer.js`: registro de `book_encuentros` en `BACKUP_COLLECTIONS`.
- **Tests unitarios, funcionales y RBAC.**

### Out of Scope
- Comentarios públicos, likes o subida libre por cualquier socio sin moderación.
- Alojamiento de galerías completas de decenas de fotos dentro de Firebase Storage (se resuelve con el link externo).

## Approach

Implementar módulo autocontenido `src/modules/book/` reutilizando `CATEGORIAS_POR_DEPORTE` (`categorizacion.js`) y `canManageSport` (`permissions.js`), con utilidades puras en `bookUtils.js` para orden cronológico descendente, agrupación "más nuevo por deporte/categoría" y validación de tope de 3 fotos + URL externa.

## Affected Areas

| Area | Impact | Description |
|------|--------|-------------|
| `src/modules/book/` (`utils/bookUtils.js`, `services/BookService.js`, `views/BookDashboard.vue`) | New | Motor de agrupación/validación, CRUD Firestore+Storage y UI Propuesta A con Lightbox. |
| `src/services/auth/permissions.js`, `src/router/index.js` | Modified | Permiso `BOOK_MANAGE` y ruta `/book` (`requiresAuth: true`). |
| `SocioDashboard.vue`, `ManagerDashboard.vue`, `AdminSocios.vue` | Modified | Botón de acceso directo a `/book`. |
| `firestore.rules`, `storage.rules`, `backupSerializer.js` | Modified | Reglas privadas para `book_encuentros` y `/book/**`, alta en `BACKUP_COLLECTIONS`. |
| `tests/` | New/Modified | Unitarios `bookUtils.spec.js`, funcionales `BookDashboard.spec.js` y RBAC. |

## Risks

| Risk | Likelihood | Mitigation |
|------|------------|------------|
| Exposición pública de fotos de menores | Med | Bloqueo anónimo en router, `firestore.rules` y `storage.rules` (`request.auth != null`) + chequeo de socio activo en UI. |
| Enlaces externos maliciosos (`javascript:...`) | Low | Sanitización estricta permitiendo solo esquemas `http://` y `https://`. |

## Rollback Plan

Revertir `firestore.rules`, `storage.rules`, `backupSerializer.js`, `router/index.js`, `permissions.js` y accesos en vistas; eliminar `src/modules/book/`.

## Dependencies

- Firebase Firestore + Firebase Storage ya configurados.

## Success Criteria

- [ ] `/book` es inaccesible sin sesión y muestra en portada el encuentro más nuevo de cada Deporte/Categoría.
- [ ] Cada encuentro admite como máximo 3 fotos, link externo validado (`https://`) y se ordena del más nuevo al más viejo.
- [ ] `admin`, `administrativo` y `manager` (en su deporte) pueden crear, editar y borrar encuentros; `socio` solo visualiza.
- [ ] `npm test` (incluido guard `firestore.rules` ↔ backup), `npm run build` y deploy pasan en verde.
