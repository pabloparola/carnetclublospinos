<script setup>
import { ref } from 'vue'
import { RouterLink } from 'vue-router'
import { Menu, Moon, Sun, X } from 'lucide-vue-next'
import { useTheme } from '@/composables/useTheme'

const mobileOpen = ref(false)
const { isDark, toggleTheme } = useTheme()

const navLinks = [
  { href: '#inicio', label: 'Inicio' },
  { href: '#deportes', label: 'Deportes' },
  { href: '#club', label: 'El Club' },
  { href: '#historia', label: 'Historia' },
  { href: '#beneficios', label: 'Beneficios' },
  { href: '#contacto', label: 'Contacto' },
]

function closeMobile() {
  mobileOpen.value = false
}
</script>

<template>
  <header class="navbar-header">
    <nav class="navbar-nav">
      <!-- Logo -->
      <a href="/" class="navbar-logo">
        <img
          src="/images/logo-los-pinos.png"
          alt="Club Los Pinos"
          class="navbar-logo-img"
        />
        <div class="navbar-logo-text">
          <p class="navbar-logo-title">Club Los Pinos</p>
          <p class="navbar-logo-subtitle">Rugby & Hockey</p>
        </div>
      </a>

      <!-- Desktop Nav -->
      <ul class="navbar-links">
        <li v-for="link in navLinks" :key="link.href">
          <a :href="link.href" class="navbar-link">
            {{ link.label }}
          </a>
        </li>
      </ul>

      <!-- Auth Buttons -->
      <div class="navbar-auth">
        <button
          type="button"
          class="navbar-theme-btn"
          :aria-label="isDark ? 'Cambiar a tema claro' : 'Cambiar a tema oscuro'"
          :title="isDark ? 'Tema claro' : 'Tema oscuro'"
          @click="toggleTheme"
        >
          <Sun v-if="isDark" :size="18" />
          <Moon v-else :size="18" />
        </button>
        <RouterLink to="/ingreso" class="navbar-btn-outline">Ingreso</RouterLink>
        <RouterLink to="/registro" class="navbar-btn-primary">Registro</RouterLink>
      </div>

      <!-- Mobile Toggle -->
      <div class="navbar-mobile-actions">
        <button
          type="button"
          class="navbar-theme-btn"
          :aria-label="isDark ? 'Cambiar a tema claro' : 'Cambiar a tema oscuro'"
          :title="isDark ? 'Tema claro' : 'Tema oscuro'"
          @click="toggleTheme"
        >
          <Sun v-if="isDark" :size="18" />
          <Moon v-else :size="18" />
        </button>
        <button
          type="button"
          class="navbar-mobile-toggle"
          :aria-label="mobileOpen ? 'Cerrar menu' : 'Abrir menu'"
          @click="mobileOpen = !mobileOpen"
        >
          <X v-if="mobileOpen" :size="20" />
          <Menu v-else :size="20" />
        </button>
      </div>
    </nav>

    <!-- Mobile Menu -->
    <div v-show="mobileOpen" class="navbar-mobile">
      <ul class="navbar-mobile-list">
        <li v-for="link in navLinks" :key="link.href">
          <a :href="link.href" class="navbar-mobile-link" @click="closeMobile">
            {{ link.label }}
          </a>
        </li>
        <li class="navbar-mobile-buttons">
          <RouterLink
            to="/ingreso"
            class="navbar-btn-outline navbar-btn-block"
            @click="closeMobile"
          >
            Ingreso
          </RouterLink>
          <RouterLink
            to="/registro"
            class="navbar-btn-primary navbar-btn-block"
            @click="closeMobile"
          >
            Registro
          </RouterLink>
        </li>
      </ul>
    </div>
  </header>
</template>

<style scoped>
.navbar-header {
  position: fixed;
  top: 0;
  left: 0;
  right: 0;
  z-index: 50;
  background-color: var(--background);
  border-bottom: 1px solid var(--border);
}

.navbar-nav {
  display: flex;
  align-items: center;
  justify-content: space-between;
  max-width: 80rem;
  margin-left: auto;
  margin-right: auto;
  padding: 0.375rem 1.5rem;
  min-height: 2.75rem;
}

.navbar-logo {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  text-decoration: none;
  color: inherit;
}

.navbar-logo-img {
  width: 2.5rem;
  height: 2.5rem;
  object-fit: contain;
}

.navbar-logo-text {
  display: none;
}
@media (min-width: 640px) {
  .navbar-logo-text {
    display: block;
  }
}

.navbar-logo-text {
  display: flex;
  flex-direction: column;
  gap: 0.05rem;
}

.navbar-logo-title {
  font-family: 'Geist', system-ui, sans-serif;
  font-size: 1rem;
  font-weight: 700;
  letter-spacing: 0.08em;
  text-transform: uppercase;
  color: var(--foreground);
  line-height: 1.15;
  margin: 0;
}

.navbar-logo-subtitle {
  font-family: 'Inter', system-ui, sans-serif;
  font-size: 0.6875rem;
  font-weight: 500;
  letter-spacing: 0.12em;
  text-transform: uppercase;
  color: var(--muted-foreground);
  line-height: 1.15;
  margin: 0;
}

.navbar-links {
  display: none;
  align-items: center;
  gap: 1.75rem;
  list-style: none;
  margin: 0;
  padding: 0;
}
@media (min-width: 1024px) {
  .navbar-links {
    display: flex;
  }
}

.navbar-link {
  font-family: 'Inter', system-ui, sans-serif;
  font-size: 0.8125rem;
  font-weight: 500;
  letter-spacing: 0.06em;
  text-transform: uppercase;
  color: var(--muted-foreground);
  text-decoration: none;
  transition: color 0.2s;
}
.navbar-link:hover {
  color: var(--primary);
}

.navbar-auth {
  display: none;
  align-items: center;
  gap: 0.5rem;
}
@media (min-width: 1024px) {
  .navbar-auth {
    display: flex;
  }
}

.navbar-btn-outline {
  display: inline-block;
  padding: 0.3125rem 0.875rem;
  font-family: 'Inter', system-ui, sans-serif;
  font-size: 0.8125rem;
  font-weight: 600;
  letter-spacing: 0.06em;
  text-transform: uppercase;
  color: var(--primary);
  text-decoration: none;
  background-color: transparent;
  border: 1px solid var(--primary);
  border-radius: 0.25rem;
  transition: background-color 0.2s, color 0.2s;
}
.navbar-btn-outline:hover {
  background-color: var(--primary);
  color: var(--primary-foreground);
}

.navbar-btn-primary {
  display: inline-block;
  padding: 0.3125rem 0.875rem;
  font-family: 'Inter', system-ui, sans-serif;
  font-size: 0.8125rem;
  font-weight: 600;
  letter-spacing: 0.06em;
  text-transform: uppercase;
  color: #fff;
  text-decoration: none;
  background-color: var(--primary);
  border: none;
  border-radius: 0.25rem;
  transition: opacity 0.2s;
}
.navbar-btn-primary:hover {
  opacity: 0.9;
}

.navbar-mobile-toggle {
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 0.25rem;
  min-width: 2rem;
  min-height: 2rem;
  background: none;
  border: none;
  color: var(--foreground);
  cursor: pointer;
}

.navbar-mobile-actions {
  display: flex;
  align-items: center;
  gap: 0.35rem;
}

@media (min-width: 1024px) {
  .navbar-mobile-actions {
    display: none;
  }
}

.navbar-theme-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  padding: 0.4rem;
  border-radius: 0.375rem;
  border: 1px solid var(--border);
  background-color: transparent;
  color: var(--foreground);
  cursor: pointer;
  transition: background-color 0.2s, border-color 0.2s;
}

.navbar-theme-btn:hover {
  background-color: var(--secondary);
}

.navbar-mobile {
  border-top: 1px solid var(--border);
  background-color: var(--background);
}
@media (min-width: 1024px) {
  .navbar-mobile {
    display: none;
  }
}

.navbar-mobile-list {
  display: flex;
  flex-direction: column;
  list-style: none;
  margin: 0;
  padding: 0.75rem 1.5rem;
}

.navbar-mobile-link {
  display: block;
  padding: 0.5rem 0;
  font-family: 'Inter', system-ui, sans-serif;
  font-size: 0.8125rem;
  font-weight: 500;
  letter-spacing: 0.06em;
  text-transform: uppercase;
  color: var(--muted-foreground);
  text-decoration: none;
  transition: color 0.2s;
}
.navbar-mobile-link:hover {
  color: var(--primary);
}

.navbar-mobile-buttons {
  margin-top: 0.75rem;
  display: flex;
  flex-direction: column;
  gap: 0.5rem;
}

.navbar-btn-block {
  text-align: center;
  padding: 0.4375rem 0.875rem;
  font-size: 0.8125rem;
}
</style>
