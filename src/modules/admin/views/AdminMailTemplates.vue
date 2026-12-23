<script setup>
import { computed, onMounted, ref } from 'vue'
import { RouterLink } from 'vue-router'
import { Mail, RotateCcw, Save, Send, Eye, Code2, CheckCircle2, AlertCircle } from 'lucide-vue-next'
import {
  MailTemplateService,
  REGISTRO_SOCIO_TEMPLATE_ID,
  TEMPLATE_VARIABLES,
  renderTemplateString
} from '../services/MailTemplateService'
import { MailService } from '@/services/mail/MailService'

const loading = ref(true)
const saving = ref(false)
const sendingTest = ref(false)
const errorMessage = ref('')
const successMessage = ref('')

const activeField = ref('html') // 'subject' | 'html' | 'text'
const testEmail = ref('')

const form = ref({
  name: 'Bienvenida / Registración de Socio',
  enabled: true,
  subject: '',
  html: '',
  text: ''
})

const sampleVariables = computed(() => {
  const vars = {}
  for (const item of TEMPLATE_VARIABLES) {
    vars[item.key] = item.sample
  }
  return vars
})

const previewSubject = computed(() =>
  renderTemplateString(form.value.subject, sampleVariables.value, { escapeValues: false })
)

const previewHtml = computed(() =>
  renderTemplateString(form.value.html, sampleVariables.value, { escapeValues: true })
)

async function loadTemplate() {
  loading.value = true
  errorMessage.value = ''
  try {
    const tpl = await MailTemplateService.getTemplate(REGISTRO_SOCIO_TEMPLATE_ID)
    form.value = {
      name: tpl.name || 'Bienvenida / Registración de Socio',
      enabled: tpl.enabled !== false,
      subject: tpl.subject || '',
      html: tpl.html || '',
      text: tpl.text || ''
    }
  } catch (err) {
    errorMessage.value = err.message || 'No se pudo cargar el template.'
  } finally {
    loading.value = false
  }
}

function insertVariable(key) {
  const token = `{{${key}}}`
  form.value[activeField.value] = `${form.value[activeField.value] || ''}${token}`
}

async function onSave() {
  errorMessage.value = ''
  successMessage.value = ''
  saving.value = true
  try {
    await MailTemplateService.saveTemplate(REGISTRO_SOCIO_TEMPLATE_ID, form.value)
    successMessage.value = 'Template guardado correctamente en Firestore (mail_templates/registro_socio).'
  } catch (err) {
    errorMessage.value = err.message || 'No se pudo guardar el template.'
  } finally {
    saving.value = false
  }
}

async function onReset() {
  errorMessage.value = ''
  successMessage.value = ''
  const def = MailTemplateService.getDefault(REGISTRO_SOCIO_TEMPLATE_ID)
  form.value = {
    name: def.name,
    enabled: def.enabled,
    subject: def.subject,
    html: def.html,
    text: def.text
  }
  successMessage.value = 'Se cargaron los valores por defecto. Presioná "Guardar template" para persistirlos.'
}

async function onSendTest() {
  errorMessage.value = ''
  successMessage.value = ''
  if (!testEmail.value.trim()) {
    errorMessage.value = 'Ingresá un email de destino para enviar la prueba.'
    return
  }
  sendingTest.value = true
  try {
    await MailTemplateService.saveTemplate(REGISTRO_SOCIO_TEMPLATE_ID, form.value)
    await MailService.sendFromTemplate({
      to: testEmail.value.trim(),
      templateId: REGISTRO_SOCIO_TEMPLATE_ID,
      variables: sampleVariables.value,
      meta: { tipo: 'prueba_template' }
    })
    successMessage.value = `Correo de prueba encolado en Firestore (colección "mail") para ${testEmail.value.trim()}.`
  } catch (err) {
    errorMessage.value = err.message || 'No se pudo encolar el correo de prueba.'
  } finally {
    sendingTest.value = false
  }
}

onMounted(loadTemplate)
</script>

<template>
  <section class="min-h-screen bg-slate-50 px-4 py-6 sm:px-6 lg:px-8">
    <div class="mx-auto max-w-6xl space-y-6">
      <header class="flex flex-col gap-3 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:flex-row sm:items-center sm:justify-between">
        <div class="flex items-start gap-3">
          <div class="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-emerald-900 text-white">
            <Mail class="h-5 w-5" />
          </div>
          <div>
            <p class="text-xs font-semibold uppercase tracking-wider text-emerald-800">
              Administración • Correos
            </p>
            <h1 class="text-xl font-bold text-slate-900 sm:text-2xl">
              Template de Mail de Registración
            </h1>
            <p class="text-sm text-slate-600">
              Personalizá el asunto y contenido del correo que se encola en Firestore (<code class="rounded bg-slate-100 px-1 py-0.5 text-xs">mail</code>) al registrar un nuevo socio.
            </p>
          </div>
        </div>
        <div class="flex flex-wrap gap-2">
          <RouterLink
            to="/admin/socios"
            class="inline-flex items-center justify-center rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
          >
            Aprobar Socios
          </RouterLink>
          <RouterLink
            to="/registro"
            class="inline-flex items-center justify-center rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
          >
            Ir a Registro
          </RouterLink>
          <RouterLink
            to="/dashboard"
            class="inline-flex items-center justify-center rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
          >
            Panel
          </RouterLink>
        </div>
      </header>

      <div
        v-if="errorMessage"
        class="flex items-center gap-2 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800"
      >
        <AlertCircle class="h-4 w-4 shrink-0" />
        <span>{{ errorMessage }}</span>
      </div>

      <div
        v-if="successMessage"
        class="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-900"
      >
        <CheckCircle2 class="h-4 w-4 shrink-0" />
        <span>{{ successMessage }}</span>
      </div>

      <div v-if="loading" class="rounded-2xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
        Cargando template desde Firestore...
      </div>

      <div v-else class="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <!-- Editor -->
        <div class="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm lg:col-span-7">
          <div class="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
            <label class="inline-flex cursor-pointer items-center gap-2.5 text-sm font-medium text-slate-800">
              <input
                v-model="form.enabled"
                type="checkbox"
                class="h-4 w-4 rounded border-slate-300 text-emerald-700 focus:ring-emerald-600"
              />
              Enviar correo automáticamente al registrarse
            </label>
            <button
              type="button"
              class="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
              @click="onReset"
            >
              <RotateCcw class="h-3.5 w-3.5" />
              Restaurar defecto
            </button>
          </div>

          <div>
            <p class="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-500">
              Variables disponibles (click para insertar en {{ activeField }})
            </p>
            <div class="flex flex-wrap gap-1.5">
              <button
                v-for="v in TEMPLATE_VARIABLES"
                :key="v.key"
                type="button"
                class="rounded-md border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-xs font-medium text-emerald-900 hover:bg-emerald-100"
                :title="`${v.label} (ej: ${v.sample})`"
                @click="insertVariable(v.key)"
              >
                <span v-text="`{{${v.key}}}`" />
              </button>
            </div>
          </div>

          <div class="space-y-1.5">
            <label for="tpl-subject" class="block text-sm font-medium text-slate-800">Asunto</label>
            <input
              id="tpl-subject"
              v-model="form.subject"
              type="text"
              class="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-emerald-700 focus:outline-none focus:ring-1 focus:ring-emerald-700"
              @focus="activeField = 'subject'"
            />
          </div>

          <div class="space-y-1.5">
            <label for="tpl-html" class="flex items-center gap-1.5 text-sm font-medium text-slate-800">
              <Code2 class="h-4 w-4 text-slate-500" />
              Cuerpo HTML
            </label>
            <textarea
              id="tpl-html"
              v-model="form.html"
              rows="12"
              class="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-xs text-slate-900 focus:border-emerald-700 focus:outline-none focus:ring-1 focus:ring-emerald-700"
              @focus="activeField = 'html'"
            />
          </div>

          <div class="space-y-1.5">
            <label for="tpl-text" class="block text-sm font-medium text-slate-800">Cuerpo Texto Plano (respaldo)</label>
            <textarea
              id="tpl-text"
              v-model="form.text"
              rows="6"
              class="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-xs text-slate-900 focus:border-emerald-700 focus:outline-none focus:ring-1 focus:ring-emerald-700"
              @focus="activeField = 'text'"
            />
          </div>

          <div class="flex flex-col gap-3 border-t border-slate-100 pt-4 sm:flex-row sm:items-center sm:justify-between">
            <button
              type="button"
              :disabled="saving"
              class="inline-flex items-center justify-center gap-2 rounded-lg bg-emerald-800 px-4 py-2.5 text-sm font-semibold text-white hover:bg-emerald-900 disabled:opacity-60"
              @click="onSave"
            >
              <Save class="h-4 w-4" />
              {{ saving ? 'Guardando...' : 'Guardar template' }}
            </button>

            <div class="flex flex-1 flex-col gap-2 sm:max-w-sm sm:flex-row">
              <input
                v-model="testEmail"
                type="email"
                placeholder="email-prueba@ejemplo.com"
                class="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-emerald-700 focus:outline-none"
              />
              <button
                type="button"
                :disabled="sendingTest"
                class="inline-flex shrink-0 items-center justify-center gap-1.5 rounded-lg border border-emerald-800 px-3.5 py-2 text-sm font-medium text-emerald-900 hover:bg-emerald-50 disabled:opacity-60"
                @click="onSendTest"
              >
                <Send class="h-4 w-4" />
                {{ sendingTest ? 'Enviando...' : 'Probar' }}
              </button>
            </div>
          </div>
        </div>

        <!-- Vista previa -->
        <div class="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm lg:col-span-5">
          <div class="flex items-center gap-2 border-b border-slate-100 pb-3">
            <Eye class="h-4 w-4 text-emerald-800" />
            <h2 class="text-base font-semibold text-slate-900">Vista previa en vivo (datos de ejemplo)</h2>
          </div>

          <div class="rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm">
            <span class="font-semibold text-slate-600">Asunto: </span>
            <span class="text-slate-900">{{ previewSubject }}</span>
          </div>

          <div class="overflow-auto rounded-xl border border-slate-200 bg-white p-3" v-html="previewHtml" />
        </div>
      </div>
    </div>
  </section>
</template>
