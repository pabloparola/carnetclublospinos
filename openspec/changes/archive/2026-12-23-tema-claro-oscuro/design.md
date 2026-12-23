# Design: tema-claro-oscuro

## Architecture Decisions

- **Estado compartido (`src/composables/useTheme.js`):** Singleton reactivo (`ref`) en módulo para que `Navbar.vue`, `RegistroSocio.vue` y `main.js` compartan el mismo estado sin dependencias circulares.
- **Persistencia:** `localStorage` bajo la clave `club_los_pinos_theme` (`'light' | 'dark'`), con fallback a `prefers-color-scheme: light` y default `'dark'`.
- **Tokens CSS (`src/style.css`):**
  - `:root` y `:root.dark` conservan la paleta oscura actual del club.
  - `:root.light` sobrescribe las variables semánticas (`--background`, `--foreground`, `--card`, `--secondary`, `--muted`, `--muted-foreground`, `--primary`, `--border`, `--input`, `--ring`) con una paleta clara de alto contraste en tonos neutros y verde institucional.
- **Ajuste de contraste en `Navbar.vue`:** Reemplazar `color: #fff` de `.navbar-logo-title` por `color: var(--foreground)` para que sea legible en modo claro.
