# Proposal: tema-claro-oscuro

## Intent

Permitir que los visitantes y aspirantes a socios puedan alternar entre **tema claro** y **tema oscuro** en la pantalla principal (`Landing.vue`) y en la pantalla de registración (`RegistroSocio.vue`), mejorando la legibilidad en distintos entornos de luz (especialmente en dispositivos móviles al aire libre en el club) y manteniendo coherencia visual con las variables CSS existentes en `src/style.css`.

## Scope

### In Scope
- Composable/estado reactivo de tema (`useTheme`) con persistencia en `localStorage` (`club_los_pinos_theme`) y detección inicial de preferencia del sistema (`prefers-color-scheme`), aplicando la clase correspondiente sobre `document.documentElement`.
- Definición completa de tokens de color para modo claro y modo oscuro en `src/style.css` (`--background`, `--foreground`, `--card`, `--card-foreground`, `--muted`, `--muted-foreground`, `--border`, `--input`, `--primary`, etc.) manteniendo la identidad verde del Club Los Pinos.
- Botón selector de tema (Sol / Luna con etiqueta accesible) en `src/modules/landing/components/Navbar.vue` (visible en desktop y menú móvil).
- Botón selector de tema en `src/modules/carnet/views/RegistroSocio.vue` (y ajuste de colores hardcodeados si los hubiera para que respondan a los tokens).
- Verificación visual y de contraste en ambos modos (`light` y `dark`) y compilación de producción (`npm run build`).

### Out of Scope
- Rediseño estructural o cambio de layout en las secciones de la Landing o del formulario de Registro.
- Selector de tema en las vistas administrativas (`/admin/socios`, `/admin/templates-mail`) o en el dashboard del socio (`/dashboard`), aunque compartirán los tokens base si se reutilizan.

## Approach

1. **Tokens CSS (`src/style.css`):** Aprovechar que `RegistroSocio.vue` y las secciones de Landing ya consumen variables CSS (`var(--background)`, `var(--foreground)`, `var(--card)`, `var(--muted-foreground)`, `var(--border)`, `var(--primary)`). Definir el set de variables para modo claro (`:root` / `.light`) y mantener la paleta oscura actual bajo `.dark` (o viceversa, preservando el tema oscuro como default si no hay preferencia guardada).
2. **Estado y Persistencia (`src/composables/useTheme.js`):** Centralizar `theme` (`'dark' | 'light'`), `toggleTheme()` y `initTheme()` para sincronizar `document.documentElement.classList` y `localStorage`, evitando duplicar lógica entre `Navbar.vue` y `RegistroSocio.vue`.
3. **Controles UI:** Agregar un botón compacto accesible (`aria-label`, íconos `Sun` / `Moon` de `lucide-vue-next`) en `Navbar.vue` y en la cabecera de `RegistroSocio.vue`.

## Risks & Considerations
- Algunos componentes de la Landing (`HeroSection`, `ClubSection`, `HistoriaSection`, `SportsSection`, `ContactSection`, `Footer`, `Navbar`) podrían tener colores hex/rgba hardcodeados en `<style scoped>` que necesiten migrarse a variables CSS para verse bien en modo claro.
- En `HeroSection` (si usa imagen de fondo con texto blanco), el overlay debe mantener contraste suficiente independientemente del tema activo.
