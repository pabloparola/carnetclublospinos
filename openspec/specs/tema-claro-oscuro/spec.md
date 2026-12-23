# Spec: tema-claro-oscuro

## Requirements & Scenarios

### 1. Alternar tema en Landing y Registro
- **Given:** Un visitante se encuentra en `/` (Landing) o `/registro` (RegistroSocio).
- **When:** Hace clic en el botón selector de tema (Sol/Luna).
- **Then:** El tema cambia inmediatamente entre `'light'` y `'dark'`, actualizando las clases de `document.documentElement` y las variables CSS de la interfaz.

### 2. Persistencia de preferencia
- **Given:** El usuario seleccionó `'light'` o `'dark'`.
- **When:** Navega entre `/` y `/registro` o recarga la página.
- **Then:** El tema elegido se mantiene gracias a `localStorage` (`club_los_pinos_theme`), inicializándose antes del montaje de Vue en `src/main.js`.

### 3. Contraste y accesibilidad
- **When:** El tema activo es `'light'`.
- **Then:** Textos, títulos de navbar, cards, inputs y bordes mantienen contraste legible usando tokens CSS (`--foreground`, `--background`, `--card`, `--border`, `--muted-foreground`, `--primary`).
- **And:** El botón de cambio de tema posee `aria-label` descriptivo (`Cambiar a tema claro` / `Cambiar a tema oscuro`).
