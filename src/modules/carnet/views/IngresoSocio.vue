<script setup>
import { ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { auth } from '@/firebase'
import { sendPasswordResetEmail, signInWithEmailAndPassword } from 'firebase/auth'

const route = useRoute()
const router = useRouter()

const form = ref({
  mail: '',
  password: ''
})

const loading = ref(false)
const sendingReset = ref(false)
const errorMessage = ref('')
const resetMessage = ref('')

async function onSubmit() {
  errorMessage.value = ''
  resetMessage.value = ''

  if (!form.value.mail || !form.value.password) {
    errorMessage.value = 'Ingresá tu email y contraseña.'
    return
  }

  try {
    loading.value = true
    await signInWithEmailAndPassword(auth, form.value.mail, form.value.password)
    const rawRedirect = route.query.redirect
    const target =
      typeof rawRedirect === 'string' && rawRedirect.startsWith('/') && !rawRedirect.startsWith('//')
        ? rawRedirect
        : '/dashboard'
    await router.push(target)
  } catch (err) {
    console.error(err)
    if (err.code === 'auth/invalid-credential' || err.code === 'auth/wrong-password') {
      errorMessage.value = 'Email o contraseña incorrectos.'
    } else if (err.code === 'auth/user-not-found') {
      errorMessage.value = 'No encontramos un usuario con ese email.'
    } else {
      errorMessage.value = 'No se pudo iniciar sesión. Intentá nuevamente.'
    }
  } finally {
    loading.value = false
  }
}

async function onResetPassword() {
  errorMessage.value = ''
  resetMessage.value = ''
  const mail = form.value.mail.trim()
  if (!mail) {
    errorMessage.value = 'Ingresá tu email arriba para enviarte el enlace de recuperación.'
    return
  }
  try {
    sendingReset.value = true
    await sendPasswordResetEmail(auth, mail)
    resetMessage.value = `Te enviamos un enlace para restablecer tu contraseña a ${mail}. Revisá tu casilla (y spam).`
  } catch (err) {
    console.error(err)
    if (err.code === 'auth/invalid-email') {
      errorMessage.value = 'El formato del email no es válido.'
    } else if (err.code === 'auth/user-not-found') {
      errorMessage.value = 'No encontramos un usuario con ese email.'
    } else {
      errorMessage.value = 'No se pudo enviar el correo de recuperación. Intentá nuevamente.'
    }
  } finally {
    sendingReset.value = false
  }
}
</script>

<template>
  <section class="ingreso-section">
    <div class="ingreso-container">
      <div class="ingreso-header">
        <div class="ingreso-logo-wrap">
          <img
            src="/images/logo-los-pinos.png"
            alt="Escudo Club Los Pinos"
            class="ingreso-logo"
          />
        </div>
        <p class="ingreso-label">Ingreso de Socios</p>
        <h2 class="ingreso-title">Accedé a tu carnet digital</h2>
        <p class="ingreso-desc">
          Iniciá sesión con el email y la contraseña que usaste en el registro para ver tu carnet y tu estado como socio.
        </p>
      </div>

      <div class="ingreso-card">
        <form class="ingreso-form" @submit.prevent="onSubmit">
          <div class="ingreso-field">
            <label for="mail" class="ingreso-label-sm">Email</label>
            <input
              id="mail"
              v-model="form.mail"
              type="email"
              required
              class="ingreso-input"
              placeholder="tuemail@ejemplo.com"
            />
          </div>

          <div class="ingreso-field">
            <label for="password" class="ingreso-label-sm">Contraseña</label>
            <input
              id="password"
              v-model="form.password"
              type="password"
              required
              minlength="8"
              class="ingreso-input"
              placeholder="Tu contraseña"
            />
          </div>

          <p v-if="errorMessage" class="ingreso-message ingreso-error">
            {{ errorMessage }}
          </p>
          <p v-if="resetMessage" class="ingreso-message ingreso-success">
            {{ resetMessage }}
          </p>

          <button type="submit" class="ingreso-submit" :disabled="loading">
            {{ loading ? 'Ingresando...' : 'Ingresar' }}
          </button>

          <button
            type="button"
            class="ingreso-reset-btn"
            :disabled="sendingReset"
            @click="onResetPassword"
          >
            {{ sendingReset ? 'Enviando enlace...' : '¿Olvidaste tu contraseña?' }}
          </button>

          <router-link to="/registro" class="ingreso-back">
            ¿Todavía no sos socio? Registrate acá
          </router-link>
        </form>
      </div>
    </div>
  </section>
</template>

<style scoped>
.ingreso-section {
  font-family: 'Geist', system-ui, sans-serif;
  background-color: var(--background);
  padding-top: 6rem;
  padding-bottom: 6rem;
}

.ingreso-container {
  max-width: 80rem;
  margin-left: auto;
  margin-right: auto;
  padding-left: 1.5rem;
  padding-right: 1.5rem;
}

.ingreso-header {
  max-width: 32rem;
  margin-left: auto;
  margin-right: auto;
  text-align: center;
}

.ingreso-logo-wrap {
  display: flex;
  justify-content: center;
  margin-bottom: 1rem;
}

.ingreso-logo {
  width: 4.5rem;
  height: 4.5rem;
  object-fit: contain;
}

.ingreso-label {
  font-size: 0.875rem;
  font-weight: 700;
  letter-spacing: 0.1em;
  text-transform: uppercase;
  color: var(--primary);
}

.ingreso-title {
  margin: 0.75rem 0 0;
  font-family: 'Geist', system-ui, sans-serif;
  font-size: 2rem;
  font-weight: 700;
  letter-spacing: -0.025em;
  text-transform: uppercase;
  color: var(--foreground);
}

@media (min-width: 768px) {
  .ingreso-title {
    font-size: 2.3rem;
  }
}

.ingreso-desc {
  margin: 1rem auto 0;
  max-width: 30rem;
  font-family: 'Inter', system-ui, sans-serif;
  font-size: 0.95rem;
  line-height: 1.7;
  color: var(--muted-foreground);
}

.ingreso-card {
  margin-top: 3rem;
  max-width: 28rem;
  margin-left: auto;
  margin-right: auto;
  border-radius: 0.75rem;
  border: 1px solid var(--border);
  background-color: var(--card);
  padding: 2rem;
}

.ingreso-form {
  display: flex;
  flex-direction: column;
  gap: 1.25rem;
}

.ingreso-field {
  display: flex;
  flex-direction: column;
  gap: 0.4rem;
}

.ingreso-label-sm {
  font-family: 'Inter', system-ui, sans-serif;
  font-size: 0.8rem;
  font-weight: 600;
  letter-spacing: 0.08em;
  text-transform: uppercase;
  color: var(--muted-foreground);
}

.ingreso-input {
  width: 100%;
  border-radius: 0.375rem;
  border: 1px solid var(--border);
  background-color: var(--background);
  padding: 0.625rem 0.75rem;
  font-family: 'Inter', system-ui, sans-serif;
  font-size: 0.9rem;
  color: var(--foreground);
}

.ingreso-input::placeholder {
  color: oklch(0.6 0 0);
}

.ingreso-input:focus {
  outline: none;
  border-color: var(--primary);
  box-shadow: 0 0 0 1px color-mix(in srgb, var(--primary) 60%, transparent);
}

.ingreso-message {
  font-family: 'Inter', system-ui, sans-serif;
  font-size: 0.85rem;
}

.ingreso-error {
  color: var(--destructive);
}

.ingreso-success {
  color: var(--primary);
}

.ingreso-reset-btn {
  width: 100%;
  background: none;
  border: none;
  padding: 0.25rem;
  font-family: 'Inter', system-ui, sans-serif;
  font-size: 0.85rem;
  font-weight: 500;
  color: var(--primary);
  cursor: pointer;
  text-decoration: underline;
}

.ingreso-reset-btn:disabled {
  opacity: 0.6;
  cursor: not-allowed;
}

.ingreso-submit {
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

.ingreso-submit:hover:enabled {
  opacity: 0.9;
}

.ingreso-submit:disabled {
  opacity: 0.6;
  cursor: default;
}

.ingreso-back {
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

.ingreso-back:hover {
  color: var(--primary);
}
</style>

