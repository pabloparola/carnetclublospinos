<script setup>
import { ref } from 'vue'
import { RouterLink } from 'vue-router'
import { Moon, Sun } from 'lucide-vue-next'
import { RegistroSocioService } from '../services/RegistroSocioService'
import { ACTIVIDADES_PRINCIPALES, esColaborador } from '../constants/actividades'
import { useTheme } from '@/composables/useTheme'

const { isDark, toggleTheme } = useTheme()

const form = ref({
  nombre: '',
  apellido: '',
  dni: '',
  nacimiento: '',
  mail: '',
  password: '',
  passwordConfirm: '',
  telefono: '',
  actividadId: ''
})

const loading = ref(false)
const errorMessage = ref('')
const successMessage = ref('')

async function onSubmit() {
  errorMessage.value = ''
  successMessage.value = ''

  if (form.value.password !== form.value.passwordConfirm) {
    errorMessage.value = 'Las contraseñas no coinciden.'
    return
  }

  if (!form.value.nombre || !form.value.nombre.trim()) {
    errorMessage.value = 'El nombre es obligatorio.'
    return
  }

  try {
    loading.value = true

    await RegistroSocioService.registrarSocio({
      dni: form.value.dni,
      nombre: form.value.nombre,
      apellido: form.value.apellido,
      nacimiento: form.value.nacimiento,
      mail: form.value.mail,
      password: form.value.password,
      telefono: form.value.telefono,
      actividadId: form.value.actividadId
    })

    successMessage.value = 'Registro realizado con éxito. Revisá tu email para verificar la cuenta.'
    Object.assign(form.value, {
      nombre: '',
      apellido: '',
      dni: '',
      nacimiento: '',
      mail: '',
      password: '',
      passwordConfirm: '',
      telefono: '',
      actividadId: ''
    })
  } catch (err) {
    console.error(err)
    errorMessage.value = err.message || 'Ocurrió un error al registrar el socio.'
  } finally {
    loading.value = false
  }
}
</script>

<template>
  <section id="registro" class="registro-section">
    <div class="registro-container">
      <div class="registro-topbar">
        <button
          type="button"
          class="registro-theme-btn"
          :aria-label="isDark ? 'Cambiar a tema claro' : 'Cambiar a tema oscuro'"
          :title="isDark ? 'Cambiar a tema claro' : 'Cambiar a tema oscuro'"
          @click="toggleTheme"
        >
          <Sun v-if="isDark" :size="16" />
          <Moon v-else :size="16" />
          <span>{{ isDark ? 'Tema claro' : 'Tema oscuro' }}</span>
        </button>
      </div>
      <div class="registro-header">
        <div class="registro-logo-wrap">
          <img
            src="/images/logo-los-pinos.png"
            alt="Escudo Club Los Pinos"
            class="registro-logo"
          />
        </div>
        <p class="registro-label">Registro de Socios</p>
        <h2 class="registro-title">Hacete socio de Los Pinos</h2>
        <p class="registro-desc">
          Completá tus datos para iniciar el proceso de registro. Te vamos a pedir que verifiques tu email antes de activar tu carnet digital.
        </p>
      </div>

      <div class="registro-card">
        <form class="registro-form" @submit.prevent="onSubmit">
          <div class="registro-grid">
            <div class="registro-field">
              <label for="nombre" class="registro-label-sm">Nombre</label>
              <input
                id="nombre"
                v-model="form.nombre"
                type="text"
                required
                class="registro-input"
                placeholder="Ej: Juan"
              />
            </div>

            <div class="registro-field">
              <label for="apellido" class="registro-label-sm">Apellido</label>
              <input
                id="apellido"
                v-model="form.apellido"
                type="text"
                required
                class="registro-input"
                placeholder="Ej: Pérez"
              />
            </div>

            <div class="registro-field">
              <label for="dni" class="registro-label-sm">DNI</label>
              <input
                id="dni"
                v-model="form.dni"
                type="text"
                required
                class="registro-input"
                placeholder="Ej: 12345678"
              />
            </div>

            <div class="registro-field">
              <label for="nacimiento" class="registro-label-sm">Fecha de nacimiento</label>
              <input
                id="nacimiento"
                v-model="form.nacimiento"
                type="date"
                required
                class="registro-input"
              />
            </div>

            <div class="registro-field">
              <label for="mail" class="registro-label-sm">Email</label>
              <input
                id="mail"
                v-model="form.mail"
                type="email"
                required
                class="registro-input"
                placeholder="tuemail@ejemplo.com"
              />
            </div>

            <div class="registro-field">
              <label for="telefono" class="registro-label-sm">Teléfono</label>
              <input
                id="telefono"
                v-model="form.telefono"
                type="tel"
                class="registro-input"
                placeholder="Ej: 11-1234-5678"
              />
            </div>

            <div class="registro-field">
              <label for="actividad" class="registro-label-sm">Actividad principal</label>
              <select
                id="actividad"
                v-model="form.actividadId"
                required
                class="registro-input"
              >
                <option disabled value="">Seleccioná una opción</option>
                <option
                  v-for="act in ACTIVIDADES_PRINCIPALES"
                  :key="act.codigo"
                  :value="act.codigo"
                >
                  {{ act.nombre }}
                </option>
              </select>
              <p v-if="esColaborador(form.actividadId)" class="registro-hint">
                Actividad Colaborador: no habilita actividades deportivas y está exento de cuota.
              </p>
            </div>

            <div class="registro-field">
              <label for="password" class="registro-label-sm">Contraseña</label>
              <input
                id="password"
                v-model="form.password"
                type="password"
                required
                minlength="8"
                class="registro-input"
                placeholder="Mínimo 8 caracteres"
              />
            </div>

            <div class="registro-field">
              <label for="passwordConfirm" class="registro-label-sm">Repetir contraseña</label>
              <input
                id="passwordConfirm"
                v-model="form.passwordConfirm"
                type="password"
                required
                minlength="8"
                class="registro-input"
              />
            </div>
          </div>

          <p v-if="errorMessage" class="registro-message registro-error">
            {{ errorMessage }}
          </p>
          <p v-if="successMessage" class="registro-message registro-success">
            {{ successMessage }}
          </p>

          <button type="submit" class="registro-submit" :disabled="loading">
            {{ loading ? 'Registrando...' : 'Completar Registro' }}
          </button>

          <RouterLink to="/" class="registro-back">
            Volver a la página principal
          </RouterLink>
        </form>
      </div>
    </div>
  </section>
</template>

<style scoped>
.registro-section {
  font-family: 'Geist', system-ui, sans-serif;
  background-color: var(--background);
  padding-top: 6rem;
  padding-bottom: 6rem;
}

.registro-container {
  max-width: 80rem;
  margin-left: auto;
  margin-right: auto;
  padding-left: 1.5rem;
  padding-right: 1.5rem;
}

.registro-topbar {
  display: flex;
  justify-content: flex-end;
  margin-bottom: 0.75rem;
}

.registro-theme-btn {
  display: inline-flex;
  align-items: center;
  gap: 0.4rem;
  padding: 0.45rem 0.75rem;
  border-radius: 0.5rem;
  border: 1px solid var(--border);
  background-color: var(--card);
  color: var(--foreground);
  font-size: 0.8125rem;
  font-weight: 500;
  cursor: pointer;
  transition: background-color 0.2s, border-color 0.2s;
}

.registro-theme-btn:hover {
  background-color: var(--secondary);
}

.registro-header {
  max-width: 40rem;
  margin-left: auto;
  margin-right: auto;
  text-align: center;
}

.registro-logo-wrap {
  display: flex;
  justify-content: center;
  margin-bottom: 1rem;
}

.registro-logo {
  width: 4.5rem;
  height: 4.5rem;
  object-fit: contain;
}

.registro-label {
  font-size: 0.875rem;
  font-weight: 700;
  letter-spacing: 0.1em;
  text-transform: uppercase;
  color: var(--primary);
}

.registro-title {
  margin: 0.75rem 0 0;
  font-family: 'Geist', system-ui, sans-serif;
  font-size: 2rem;
  font-weight: 700;
  letter-spacing: -0.025em;
  text-transform: uppercase;
  color: var(--foreground);
}

@media (min-width: 768px) {
  .registro-title {
    font-size: 2.5rem;
  }
}

.registro-desc {
  margin: 1rem auto 0;
  max-width: 36rem;
  font-family: 'Inter', system-ui, sans-serif;
  font-size: 0.95rem;
  line-height: 1.7;
  color: var(--muted-foreground);
}

.registro-card {
  margin-top: 3rem;
  border-radius: 0.75rem;
  border: 1px solid var(--border);
  background-color: var(--card);
  padding: 2rem;
}

@media (min-width: 768px) {
  .registro-card {
    padding: 2.5rem;
  }
}

.registro-form {
  display: flex;
  flex-direction: column;
  gap: 1.5rem;
}

.registro-grid {
  display: grid;
  gap: 1.25rem 1.5rem;
}

@media (min-width: 768px) {
  .registro-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}

.registro-field {
  display: flex;
  flex-direction: column;
  gap: 0.4rem;
}

.registro-label-sm {
  font-family: 'Inter', system-ui, sans-serif;
  font-size: 0.8rem;
  font-weight: 600;
  letter-spacing: 0.08em;
  text-transform: uppercase;
  color: var(--muted-foreground);
}

.registro-input {
  width: 100%;
  border-radius: 0.375rem;
  border: 1px solid var(--border);
  background-color: var(--background);
  padding: 0.625rem 0.75rem;
  font-family: 'Inter', system-ui, sans-serif;
  font-size: 0.9rem;
  color: var(--foreground);
}

.registro-input::placeholder {
  color: oklch(0.6 0 0);
}

.registro-input:focus {
  outline: none;
  border-color: var(--primary);
  box-shadow: 0 0 0 1px color-mix(in srgb, var(--primary) 60%, transparent);
}

.registro-hint {
  margin: 0.25rem 0 0;
  font-family: 'Inter', system-ui, sans-serif;
  font-size: 0.75rem;
  color: var(--muted-foreground);
}

.registro-message {
  font-family: 'Inter', system-ui, sans-serif;
  font-size: 0.85rem;
}

.registro-error {
  color: var(--destructive);
}

.registro-success {
  color: var(--primary);
}

.registro-submit {
  margin-top: 0.5rem;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 100%;
  padding: 0.875rem 2rem;
  font-family: 'Inter', system-ui, sans-serif;
  font-size: 0.875rem;
  font-weight: 700;
  letter-spacing: 0.05em;
  text-transform: uppercase;
  color: var(--primary-foreground);
  background-color: var(--primary);
  border-radius: 0.375rem;
  border: none;
  cursor: pointer;
  transition: opacity 0.2s;
}

.registro-submit:hover:enabled {
  opacity: 0.9;
}

.registro-submit:disabled {
  opacity: 0.6;
  cursor: default;
}

.registro-back {
  margin-top: 1rem;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  font-family: 'Inter', system-ui, sans-serif;
  font-size: 0.8rem;
  font-weight: 500;
  letter-spacing: 0.05em;
  text-transform: uppercase;
  color: var(--muted-foreground);
  text-decoration: none;
}

.registro-back:hover {
  color: var(--primary);
}
</style>

