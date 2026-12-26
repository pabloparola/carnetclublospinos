<script setup>
import { onMounted, ref } from 'vue'
import { RouterLink } from 'vue-router'
import {
  AlertCircle,
  CheckCircle2,
  CreditCard,
  Database,
  Eye,
  EyeOff,
  KeyRound,
  Mail,
  PlugZap,
  RefreshCw,
  Save,
  ShieldCheck,
  Trash2,
  Users,
  Wallet
} from 'lucide-vue-next'
import { IntegracionesService } from '../services/IntegracionesService'

const loading = ref(true)
const errorMessage = ref('')

// Estado Mercado Pago
const mpStatus = ref(null)
const mpTokenInput = ref('')
const mpShowToken = ref(false)
const mpHabilitado = ref(true)
const mpBusy = ref(false)
const mpTesting = ref(false)
const mpFeedback = ref(null) // { ok: boolean, message: string }

// Estado Mail SMTP
const mailStatus = ref(null)
const mailUserInput = ref('')
const mailPassInput = ref('')
const mailShowPass = ref(false)
const mailRemitenteInput = ref('Club Los Pinos')
const mailHostInput = ref('smtp.gmail.com')
const mailPortInput = ref(465)
const mailHabilitado = ref(true)
const mailTestTo = ref('')
const mailBusy = ref(false)
const mailTesting = ref(false)
const mailFeedback = ref(null) // { ok: boolean, message: string }

function labelFuente(fuente) {
  if (fuente === 'web') return 'Configurado desde Panel Web'
  if (fuente === 'secret_manager') return 'Firebase Secret Manager'
  return 'Sin configurar'
}

async function loadIntegraciones() {
  loading.value = true
  errorMessage.value = ''
  try {
    const res = await IntegracionesService.getIntegraciones()
    mpStatus.value = res.mercadopago || null
    mpHabilitado.value = res.mercadopago?.habilitado !== false

    mailStatus.value = res.mail || null
    mailUserInput.value = res.mail?.gmailUser || ''
    mailRemitenteInput.value = res.mail?.remitenteNombre || 'Club Los Pinos'
    mailHostInput.value = res.mail?.smtpHost || 'smtp.gmail.com'
    mailPortInput.value = res.mail?.smtpPort || 465
    mailHabilitado.value = res.mail?.habilitado !== false
  } catch (err) {
    errorMessage.value = err.message || 'No se pudo cargar el estado de las integraciones.'
  } finally {
    loading.value = false
  }
}

async function onTestMercadoPago() {
  mpTesting.value = true
  mpFeedback.value = null
  try {
    const res = await IntegracionesService.testMercadoPago(mpTokenInput.value)
    mpFeedback.value = {
      ok: Boolean(res.ok),
      message: res.result?.message || (res.ok ? 'Conexión exitosa.' : 'Mercado Pago rechazó el token.')
    }
  } catch (err) {
    mpFeedback.value = {
      ok: false,
      message: err.message || 'No se pudo probar la conexión con Mercado Pago.'
    }
  } finally {
    mpTesting.value = false
  }
}

async function onSaveMercadoPago() {
  mpBusy.value = true
  mpFeedback.value = null
  try {
    const res = await IntegracionesService.saveMercadoPago({
      accessToken: mpTokenInput.value,
      habilitado: mpHabilitado.value,
      clearToken: false
    })
    mpStatus.value = res.mercadopago
    mpTokenInput.value = ''
    if (res.testResult) {
      mpFeedback.value = {
        ok: Boolean(res.testResult.ok),
        message: `Configuración guardada. ${res.testResult.message}`
      }
    } else {
      mpFeedback.value = {
        ok: true,
        message: 'Configuración de Mercado Pago guardada y activa en vivo.'
      }
    }
  } catch (err) {
    mpFeedback.value = {
      ok: false,
      message: err.message || 'No se pudo guardar la configuración de Mercado Pago.'
    }
  } finally {
    mpBusy.value = false
  }
}

async function onClearMercadoPago() {
  if (typeof window !== 'undefined' && !window.confirm('¿Quitar el MP_ACCESS_TOKEN configurado desde el panel web?')) {
    return
  }
  mpBusy.value = true
  mpFeedback.value = null
  try {
    const res = await IntegracionesService.saveMercadoPago({
      accessToken: '',
      habilitado: mpHabilitado.value,
      clearToken: true
    })
    mpStatus.value = res.mercadopago
    mpTokenInput.value = ''
    mpFeedback.value = {
      ok: true,
      message: 'Token web eliminado. Si existe uno en Secret Manager, pasará a usarse como respaldo.'
    }
  } catch (err) {
    mpFeedback.value = {
      ok: false,
      message: err.message || 'No se pudo eliminar el token.'
    }
  } finally {
    mpBusy.value = false
  }
}

async function onTestMail() {
  mailTesting.value = true
  mailFeedback.value = null
  try {
    const res = await IntegracionesService.testMail({
      gmailUser: mailUserInput.value,
      gmailAppPassword: mailPassInput.value,
      remitenteNombre: mailRemitenteInput.value,
      smtpHost: mailHostInput.value,
      smtpPort: Number(mailPortInput.value) || 465,
      testTo: mailTestTo.value
    })
    mailFeedback.value = {
      ok: Boolean(res.ok),
      message: res.message || (res.ok ? 'Conexión SMTP verificada.' : 'Falló la conexión SMTP.')
    }
  } catch (err) {
    mailFeedback.value = {
      ok: false,
      message: err.message || 'No se pudo probar la conexión SMTP.'
    }
  } finally {
    mailTesting.value = false
  }
}

async function onSaveMail() {
  mailBusy.value = true
  mailFeedback.value = null
  try {
    const res = await IntegracionesService.saveMail({
      gmailUser: mailUserInput.value,
      gmailAppPassword: mailPassInput.value,
      remitenteNombre: mailRemitenteInput.value,
      smtpHost: mailHostInput.value,
      smtpPort: Number(mailPortInput.value) || 465,
      habilitado: mailHabilitado.value,
      clearCredentials: false
    })
    mailStatus.value = res.mail
    mailPassInput.value = ''
    mailFeedback.value = {
      ok: true,
      message: 'Configuración de correo SMTP guardada y activa en vivo (sin redeploy).'
    }
  } catch (err) {
    mailFeedback.value = {
      ok: false,
      message: err.message || 'No se pudo guardar la configuración de correo.'
    }
  } finally {
    mailBusy.value = false
  }
}

async function onClearMail() {
  if (typeof window !== 'undefined' && !window.confirm('¿Quitar las credenciales de correo guardadas desde el panel web?')) {
    return
  }
  mailBusy.value = true
  mailFeedback.value = null
  try {
    const res = await IntegracionesService.saveMail({
      habilitado: mailHabilitado.value,
      clearCredentials: true
    })
    mailStatus.value = res.mail
    mailUserInput.value = res.mail?.gmailUser || ''
    mailPassInput.value = ''
    mailFeedback.value = {
      ok: true,
      message: 'Credenciales web eliminadas. Se usará el respaldo de Secret Manager si existe.'
    }
  } catch (err) {
    mailFeedback.value = {
      ok: false,
      message: err.message || 'No se pudieron eliminar las credenciales de correo.'
    }
  } finally {
    mailBusy.value = false
  }
}

onMounted(loadIntegraciones)
</script>

<template>
  <section class="min-h-screen bg-slate-50 px-4 py-6 sm:px-6 lg:px-8">
    <div class="mx-auto max-w-5xl space-y-5">
      <!-- Header -->
      <header class="flex flex-col gap-3 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:flex-row sm:items-center sm:justify-between">
        <div class="flex items-start gap-3">
          <div class="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-emerald-900 text-white">
            <KeyRound class="h-5 w-5" />
          </div>
          <div>
            <p class="text-xs font-semibold uppercase tracking-wider text-emerald-800">
              Administración • Credenciales
            </p>
            <h1 class="text-xl font-bold text-slate-900 sm:text-2xl">
              Integraciones: Mercado Pago y Correo
            </h1>
            <p class="text-sm text-slate-600">
              Configurá y probá en vivo las credenciales del club sin entrar a la terminal ni redesplegar.
            </p>
          </div>
        </div>
        <div class="flex flex-wrap gap-2">
          <button
            type="button"
            class="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
            @click="loadIntegraciones"
          >
            <RefreshCw class="h-4 w-4" />
            Actualizar
          </button>
          <RouterLink
            to="/caja"
            class="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
          >
            <Wallet class="h-4 w-4" />
            Caja
          </RouterLink>
          <RouterLink
            to="/admin/socios"
            class="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
          >
            <Users class="h-4 w-4" />
            Socios
          </RouterLink>
          <RouterLink
            to="/admin/backup"
            class="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
          >
            <Database class="h-4 w-4" />
            Backup
          </RouterLink>
        </div>
      </header>

      <!-- Aviso de seguridad -->
      <div class="flex items-start gap-2.5 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs text-emerald-950">
        <ShieldCheck class="mt-0.5 h-4 w-4 shrink-0 text-emerald-700" />
        <p>
          <strong>Seguridad activa:</strong> Las credenciales se guardan únicamente en el servidor (`config_secretos`, lectura/escritura bloqueada al navegador), nunca se devuelven en texto plano y están excluidas automáticamente de los archivos de Backup JSON.
        </p>
      </div>

      <div
        v-if="errorMessage"
        class="flex items-center gap-2 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800"
      >
        <AlertCircle class="h-4 w-4 shrink-0" />
        <span>{{ errorMessage }}</span>
      </div>

      <p v-if="loading" class="rounded-2xl border border-slate-200 bg-white p-6 text-sm text-slate-500">
        Cargando configuración de integraciones...
      </p>

      <div v-else class="grid grid-cols-1 gap-5 lg:grid-cols-2">
        <!-- CARD 1: MERCADO PAGO -->
        <div class="flex flex-col justify-between space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div class="space-y-4">
            <div class="flex items-start justify-between gap-2 border-b border-slate-100 pb-3">
              <div class="flex items-center gap-2.5">
                <div class="flex h-10 w-10 items-center justify-center rounded-xl bg-sky-100 text-sky-700">
                  <CreditCard class="h-5 w-5" />
                </div>
                <div>
                  <h2 class="text-base font-bold text-slate-900">Mercado Pago (Checkout Pro)</h2>
                  <p class="text-xs text-slate-500">{{ labelFuente(mpStatus?.fuente) }}</p>
                </div>
              </div>
              <span
                data-testid="mp-status-badge"
                class="rounded-full px-2.5 py-1 text-xs font-bold"
                :class="
                  mpStatus?.activo
                    ? 'bg-emerald-100 text-emerald-900'
                    : 'bg-amber-100 text-amber-900'
                "
              >
                {{ mpStatus?.activo ? 'Activo' : 'Inactivo' }}
              </span>
            </div>

            <div class="rounded-xl bg-slate-50 p-3 text-xs space-y-1">
              <p class="text-slate-600">
                Token actual:
                <code class="font-mono font-bold text-slate-900" data-testid="mp-masked-token">
                  {{ mpStatus?.tokenEnmascarado || 'Sin configurar' }}
                </code>
              </p>
              <p v-if="mpStatus?.modo && mpStatus.modo !== 'SIN_CONFIGURAR'" class="text-slate-600">
                Tipo: <strong>{{ mpStatus.modo }}</strong>
                <span v-if="mpStatus.mpUserId"> • User ID: <strong>{{ mpStatus.mpUserId }}</strong></span>
                <span v-if="mpStatus.isTestUser"> (Cuenta de prueba)</span>
              </p>
              <p v-if="mpStatus?.updatedByEmail" class="text-[11px] text-slate-500">
                Último cambio: {{ mpStatus.updatedByEmail }}
              </p>
            </div>

            <div class="space-y-3">
              <div>
                <label class="mb-1 block text-xs font-semibold text-slate-700">
                  MP_ACCESS_TOKEN (Access Token de Checkout Pro)
                </label>
                <div class="relative">
                  <input
                    v-model="mpTokenInput"
                    :type="mpShowToken ? 'text' : 'password'"
                    data-testid="input-mp-token"
                    placeholder="APP_USR-... (dejar vacío para mantener el actual)"
                    class="w-full rounded-xl border border-slate-300 py-2 pl-3 pr-10 font-mono text-xs text-slate-900 focus:border-sky-600 focus:outline-none"
                  />
                  <button
                    type="button"
                    class="absolute right-2.5 top-2 text-slate-500 hover:text-slate-800"
                    :aria-label="mpShowToken ? 'Ocultar token' : 'Mostrar token'"
                    @click="mpShowToken = !mpShowToken"
                  >
                    <EyeOff v-if="mpShowToken" class="h-4 w-4" />
                    <Eye v-else class="h-4 w-4" />
                  </button>
                </div>
              </div>

              <label class="flex items-center gap-2 text-xs font-semibold text-slate-800 cursor-pointer">
                <input
                  v-model="mpHabilitado"
                  type="checkbox"
                  data-testid="checkbox-mp-habilitado"
                  class="h-4 w-4 rounded border-slate-300 text-sky-600"
                />
                Habilitar pagos online con Mercado Pago en `/pagar/:dni` y `/dashboard`
              </label>
            </div>

            <div
              v-if="mpFeedback"
              data-testid="mp-feedback"
              class="flex items-start gap-2 rounded-xl border px-3.5 py-2.5 text-xs font-medium"
              :class="
                mpFeedback.ok
                  ? 'border-emerald-200 bg-emerald-50 text-emerald-900'
                  : 'border-red-200 bg-red-50 text-red-800'
              "
            >
              <CheckCircle2 v-if="mpFeedback.ok" class="mt-0.5 h-4 w-4 shrink-0" />
              <AlertCircle v-else class="mt-0.5 h-4 w-4 shrink-0" />
              <span>{{ mpFeedback.message }}</span>
            </div>
          </div>

          <div class="flex flex-wrap gap-2 pt-2">
            <button
              type="button"
              data-testid="btn-mp-test"
              :disabled="mpTesting || mpBusy"
              class="inline-flex items-center gap-1.5 rounded-xl border border-sky-600 bg-white px-3.5 py-2 text-xs font-semibold text-sky-800 hover:bg-sky-50 disabled:opacity-50"
              @click="onTestMercadoPago"
            >
              <PlugZap class="h-4 w-4" />
              {{ mpTesting ? 'Probando...' : 'Probar conexión' }}
            </button>
            <button
              type="button"
              data-testid="btn-mp-save"
              :disabled="mpBusy || mpTesting"
              class="inline-flex items-center gap-1.5 rounded-xl bg-sky-600 px-4 py-2 text-xs font-bold text-white hover:bg-sky-700 disabled:opacity-50"
              @click="onSaveMercadoPago"
            >
              <Save class="h-4 w-4" />
              {{ mpBusy ? 'Guardando...' : 'Guardar Mercado Pago' }}
            </button>
            <button
              v-if="mpStatus?.fuente === 'web'"
              type="button"
              :disabled="mpBusy"
              class="inline-flex items-center gap-1 rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs font-semibold text-red-700 hover:bg-red-100 disabled:opacity-50"
              @click="onClearMercadoPago"
            >
              <Trash2 class="h-3.5 w-3.5" />
              Quitar token web
            </button>
          </div>
        </div>

        <!-- CARD 2: CORREO SALIENTE (GMAIL SMTP) -->
        <div class="flex flex-col justify-between space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div class="space-y-4">
            <div class="flex items-start justify-between gap-2 border-b border-slate-100 pb-3">
              <div class="flex items-center gap-2.5">
                <div class="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-100 text-emerald-800">
                  <Mail class="h-5 w-5" />
                </div>
                <div>
                  <h2 class="text-base font-bold text-slate-900">Correo Saliente (SMTP / Gmail)</h2>
                  <p class="text-xs text-slate-500">{{ labelFuente(mailStatus?.fuente) }}</p>
                </div>
              </div>
              <span
                data-testid="mail-status-badge"
                class="rounded-full px-2.5 py-1 text-xs font-bold"
                :class="
                  mailStatus?.activo
                    ? 'bg-emerald-100 text-emerald-900'
                    : 'bg-amber-100 text-amber-900'
                "
              >
                {{ mailStatus?.activo ? 'Activo' : 'Inactivo' }}
              </span>
            </div>

            <div class="rounded-xl bg-slate-50 p-3 text-xs space-y-1">
              <p class="text-slate-600">
                Cuenta actual:
                <strong class="text-slate-900" data-testid="mail-current-user">
                  {{ mailStatus?.gmailUser || 'Sin configurar' }}
                </strong>
              </p>
              <p class="text-slate-600">
                App Password:
                <code class="font-mono font-bold text-slate-900" data-testid="mail-masked-pass">
                  {{ mailStatus?.passwordEnmascarado || 'Sin configurar' }}
                </code>
              </p>
              <p v-if="mailStatus?.updatedByEmail" class="text-[11px] text-slate-500">
                Último cambio: {{ mailStatus.updatedByEmail }}
              </p>
            </div>

            <div class="space-y-3">
              <div class="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                <div>
                  <label class="mb-1 block text-xs font-semibold text-slate-700">
                    Correo Gmail (GMAIL_USER)
                  </label>
                  <input
                    v-model="mailUserInput"
                    type="email"
                    data-testid="input-mail-user"
                    placeholder="clublospinos@gmail.com"
                    class="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs text-slate-900 focus:border-emerald-700 focus:outline-none"
                  />
                </div>
                <div>
                  <label class="mb-1 block text-xs font-semibold text-slate-700">
                    Nombre del remitente
                  </label>
                  <input
                    v-model="mailRemitenteInput"
                    type="text"
                    placeholder="Club Los Pinos"
                    class="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs text-slate-900 focus:border-emerald-700 focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label class="mb-1 block text-xs font-semibold text-slate-700">
                  Contraseña de aplicación (GMAIL_APP_PASSWORD)
                </label>
                <div class="relative">
                  <input
                    v-model="mailPassInput"
                    :type="mailShowPass ? 'text' : 'password'"
                    data-testid="input-mail-pass"
                    placeholder="Dejar vacío para mantener la contraseña actual"
                    class="w-full rounded-xl border border-slate-300 py-2 pl-3 pr-10 font-mono text-xs text-slate-900 focus:border-emerald-700 focus:outline-none"
                  />
                  <button
                    type="button"
                    class="absolute right-2.5 top-2 text-slate-500 hover:text-slate-800"
                    :aria-label="mailShowPass ? 'Ocultar contraseña' : 'Mostrar contraseña'"
                    @click="mailShowPass = !mailShowPass"
                  >
                    <EyeOff v-if="mailShowPass" class="h-4 w-4" />
                    <Eye v-else class="h-4 w-4" />
                  </button>
                </div>
              </div>

              <div class="grid grid-cols-3 gap-2.5">
                <div class="col-span-2">
                  <label class="mb-1 block text-xs font-semibold text-slate-700">Host SMTP</label>
                  <input
                    v-model="mailHostInput"
                    type="text"
                    class="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs text-slate-900"
                  />
                </div>
                <div>
                  <label class="mb-1 block text-xs font-semibold text-slate-700">Puerto</label>
                  <input
                    v-model.number="mailPortInput"
                    type="number"
                    class="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs text-slate-900"
                  />
                </div>
              </div>

              <div>
                <label class="mb-1 block text-xs font-semibold text-slate-700">
                  Enviar correo de prueba a (opcional)
                </label>
                <input
                  v-model="mailTestTo"
                  type="email"
                  data-testid="input-mail-test-to"
                  placeholder="tuemail@ejemplo.com (si se deja vacío solo verifica login SMTP)"
                  class="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs text-slate-900 focus:border-emerald-700 focus:outline-none"
                />
              </div>

              <label class="flex items-center gap-2 text-xs font-semibold text-slate-800 cursor-pointer">
                <input
                  v-model="mailHabilitado"
                  type="checkbox"
                  data-testid="checkbox-mail-habilitado"
                  class="h-4 w-4 rounded border-slate-300 text-emerald-700"
                />
                Habilitar envío automático de mails (alta, recuperación, comprobantes)
              </label>
            </div>

            <div
              v-if="mailFeedback"
              data-testid="mail-feedback"
              class="flex items-start gap-2 rounded-xl border px-3.5 py-2.5 text-xs font-medium"
              :class="
                mailFeedback.ok
                  ? 'border-emerald-200 bg-emerald-50 text-emerald-900'
                  : 'border-red-200 bg-red-50 text-red-800'
              "
            >
              <CheckCircle2 v-if="mailFeedback.ok" class="mt-0.5 h-4 w-4 shrink-0" />
              <AlertCircle v-else class="mt-0.5 h-4 w-4 shrink-0" />
              <span>{{ mailFeedback.message }}</span>
            </div>
          </div>

          <div class="flex flex-wrap gap-2 pt-2">
            <button
              type="button"
              data-testid="btn-mail-test"
              :disabled="mailTesting || mailBusy"
              class="inline-flex items-center gap-1.5 rounded-xl border border-emerald-700 bg-white px-3.5 py-2 text-xs font-semibold text-emerald-900 hover:bg-emerald-50 disabled:opacity-50"
              @click="onTestMail"
            >
              <PlugZap class="h-4 w-4" />
              {{ mailTesting ? 'Probando...' : 'Probar correo' }}
            </button>
            <button
              type="button"
              data-testid="btn-mail-save"
              :disabled="mailBusy || mailTesting"
              class="inline-flex items-center gap-1.5 rounded-xl bg-emerald-800 px-4 py-2 text-xs font-bold text-white hover:bg-emerald-900 disabled:opacity-50"
              @click="onSaveMail"
            >
              <Save class="h-4 w-4" />
              {{ mailBusy ? 'Guardando...' : 'Guardar Correo' }}
            </button>
            <button
              v-if="mailStatus?.fuente === 'web'"
              type="button"
              :disabled="mailBusy"
              class="inline-flex items-center gap-1 rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs font-semibold text-red-700 hover:bg-red-100 disabled:opacity-50"
              @click="onClearMail"
            >
              <Trash2 class="h-3.5 w-3.5" />
              Quitar correo web
            </button>
          </div>
        </div>
      </div>
    </div>
  </section>
</template>
