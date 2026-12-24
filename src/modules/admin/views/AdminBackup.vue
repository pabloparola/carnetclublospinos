<script setup>
import { computed, onMounted, ref } from 'vue'
import { RouterLink } from 'vue-router'
import { auth } from '@/firebase'
import {
  Database,
  Download,
  Upload,
  CheckCircle2,
  AlertCircle,
  AlertTriangle,
  Users,
  ShieldCheck,
  FileJson
} from 'lucide-vue-next'
import { useUserAccess } from '@/stores/user/useUserAccess'
import { BackupService } from '../services/BackupService'
import {
  BACKUP_COLLECTIONS,
  buildBackupFilename,
  validateBackupPayload
} from '../utils/backupSerializer'

const { profile, loadUserAccess } = useUserAccess()

const exporting = ref(false)
const restoring = ref(false)
const progressText = ref('')
const errorMessage = ref('')
const successMessage = ref('')

const lastExport = ref(null)

// Estado de restauración
const uploadedFileName = ref('')
const validationErrors = ref([])
const parsedBackup = ref(null)
const parsedSummary = ref(null)
const selectedCollections = ref([])
const confirmText = ref('')
const lastRestoreResult = ref(null)

const selectedDocsCount = computed(() => {
  if (!parsedSummary.value) return 0
  const selectedSet = new Set(selectedCollections.value)
  return parsedSummary.value.collections
    .filter((c) => selectedSet.has(c.name))
    .reduce((acc, c) => acc + c.count, 0)
})

const canExecuteRestore = computed(
  () =>
    !restoring.value &&
    !exporting.value &&
    Boolean(parsedBackup.value) &&
    selectedCollections.value.length > 0 &&
    confirmText.value.trim().toUpperCase() === 'RESTAURAR'
)

async function onExportBackup() {
  errorMessage.value = ''
  successMessage.value = ''
  exporting.value = true
  progressText.value = 'Iniciando exportación de colecciones...'

  try {
    const exportedBy = {
      uid: auth.currentUser?.uid || profile?.value?.uid || '',
      email: auth.currentUser?.email || profile?.value?.mail || '',
      nombre: profile?.value?.nombre || auth.currentUser?.displayName || ''
    }

    const payload = await BackupService.exportBackup({
      exportedBy,
      onProgress: ({ step, total, label }) => {
        progressText.value = `Leyendo ${label} (${step}/${total})...`
      }
    })

    const filename = buildBackupFilename(new Date())
    const jsonString = JSON.stringify(payload, null, 2)
    const blob = new Blob([jsonString], { type: 'application/json;charset=utf-8;' })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.setAttribute('download', filename)
    document.body.appendChild(link)
    link.click()
    document.body.removeChild(link)
    URL.revokeObjectURL(url)

    lastExport.value = {
      filename,
      exportedAt: payload.metadata.exportedAt,
      totalDocs: payload.metadata.totalDocs,
      counts: payload.metadata.counts
    }
    successMessage.value = `Backup generado y descargado: ${filename} (${payload.metadata.totalDocs} documentos en ${BACKUP_COLLECTIONS.length} colecciones).`
  } catch (err) {
    errorMessage.value = err.message || 'No se pudo generar el backup de la base de datos.'
  } finally {
    exporting.value = false
    progressText.value = ''
  }
}

function resetRestoreState() {
  uploadedFileName.value = ''
  validationErrors.value = []
  parsedBackup.value = null
  parsedSummary.value = null
  selectedCollections.value = []
  confirmText.value = ''
  lastRestoreResult.value = null
}

async function onSelectBackupFile(event) {
  errorMessage.value = ''
  successMessage.value = ''
  lastRestoreResult.value = null
  validationErrors.value = []
  parsedBackup.value = null
  parsedSummary.value = null
  selectedCollections.value = []
  confirmText.value = ''

  const file = event.target?.files?.[0]
  if (!file) {
    uploadedFileName.value = ''
    return
  }

  uploadedFileName.value = file.name
  try {
    const text = await file.text()
    const raw = JSON.parse(text)
    const result = validateBackupPayload(raw)
    if (!result.valid) {
      validationErrors.value = result.errors
      return
    }
    parsedBackup.value = result.payload
    parsedSummary.value = result.summary
    selectedCollections.value = result.summary.collections
      .filter((c) => c.count > 0)
      .map((c) => c.name)
  } catch {
    validationErrors.value = ['No se pudo leer el archivo JSON. Verificá que sea un backup válido sin daños.']
  } finally {
    if (event.target) event.target.value = ''
  }
}

function toggleAllCollections(selectAll) {
  if (!parsedSummary.value) return
  selectedCollections.value = selectAll
    ? parsedSummary.value.collections.map((c) => c.name)
    : []
}

async function onRestoreBackup() {
  if (!canExecuteRestore.value) return
  errorMessage.value = ''
  successMessage.value = ''
  restoring.value = true
  progressText.value = 'Preparando lotes de restauración...'

  try {
    const res = await BackupService.restoreBackup({
      payload: parsedBackup.value,
      selectedCollections: selectedCollections.value,
      onProgress: ({ batchIndex, totalBatches }) => {
        progressText.value = `Escribiendo lote ${batchIndex} de ${totalBatches}...`
      }
    })
    lastRestoreResult.value = res
    confirmText.value = ''
    successMessage.value = `Restauración completada: ${res.restoredCount} documento(s) escrito(s) en ${res.batchesCommitted} lote(s)${res.skippedExisting > 0 ? ` (${res.skippedExisting} registro(s) de auditoría ya existentes omitidos)` : ''}.`
  } catch (err) {
    errorMessage.value = err.message || 'Ocurrió un error durante la restauración.'
  } finally {
    restoring.value = false
    progressText.value = ''
  }
}

onMounted(async () => {
  if (auth.currentUser) {
    await loadUserAccess(auth.currentUser)
  }
})
</script>

<template>
  <section class="min-h-screen bg-slate-50 px-4 py-6 sm:px-6 lg:px-8">
    <div class="mx-auto max-w-5xl space-y-6">
      <header class="flex flex-col gap-3 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:flex-row sm:items-center sm:justify-between">
        <div class="flex items-start gap-3">
          <div class="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-emerald-900 text-white">
            <Database class="h-5 w-5" />
          </div>
          <div>
            <p class="text-xs font-semibold uppercase tracking-wider text-emerald-800">
              Administración • Respaldo de Datos
            </p>
            <h1 class="text-xl font-bold text-slate-900 sm:text-2xl">
              Backup y Restauración de Firestore
            </h1>
            <p class="text-sm text-slate-600">
              Exportá una copia completa de la base de datos en JSON o restaurá colecciones de forma controlada (solo administradores).
            </p>
          </div>
        </div>
        <div class="flex flex-wrap gap-2">
          <RouterLink
            to="/admin/socios"
            class="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
          >
            <Users class="h-4 w-4" />
            Socios
          </RouterLink>
          <RouterLink
            to="/admin/usuarios"
            class="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
          >
            <ShieldCheck class="h-4 w-4" />
            Usuarios y Roles
          </RouterLink>
          <RouterLink
            to="/dashboard"
            class="inline-flex items-center justify-center rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
          >
            Mi Carnet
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

      <div
        v-if="progressText"
        class="rounded-xl border border-sky-200 bg-sky-50 px-4 py-3 text-xs font-semibold text-sky-900"
      >
        {{ progressText }}
      </div>

      <!-- SECCIÓN 1: EXPORTAR BACKUP -->
      <div class="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <div class="flex flex-col gap-3 border-b border-slate-100 pb-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 class="text-base font-bold text-slate-900">1. Exportar Backup Completo (JSON)</h2>
            <p class="text-xs text-slate-600">
              Descarga todas las colecciones de Firestore preservando fechas/timestamps. Guardá el archivo en un lugar seguro (ej. Google Drive del club).
            </p>
          </div>
          <button
            type="button"
            :disabled="exporting || restoring"
            class="inline-flex shrink-0 items-center justify-center gap-2 rounded-xl bg-emerald-800 px-4 py-2.5 text-sm font-semibold text-white hover:bg-emerald-900 disabled:opacity-50"
            @click="onExportBackup"
          >
            <Download class="h-4 w-4" />
            {{ exporting ? 'Generando backup...' : 'Descargar Backup completo (.json)' }}
          </button>
        </div>

        <div class="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-5">
          <div
            v-for="col in BACKUP_COLLECTIONS"
            :key="col.name"
            class="rounded-xl border border-slate-200 bg-slate-50/70 p-3"
          >
            <p class="text-xs font-bold text-slate-900">{{ col.label }}</p>
            <p class="text-[11px] text-slate-500">{{ col.name }}</p>
            <p v-if="lastExport" class="mt-1 text-xs font-semibold text-emerald-800">
              {{ lastExport.counts[col.name] ?? 0 }} doc(s)
            </p>
          </div>
        </div>

        <p class="text-[11px] text-slate-500">
          Alcance: respalda toda la base Firestore (incluidas URLs de fotos). No exporta contraseñas de Firebase Auth ni archivos binarios de Storage.
        </p>
      </div>

      <!-- SECCIÓN 2: RESTAURAR DESDE BACKUP -->
      <div class="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <div class="border-b border-slate-100 pb-4">
          <h2 class="text-base font-bold text-slate-900">2. Restaurar desde Archivo Backup (.json)</h2>
          <p class="text-xs text-slate-600">
            Modo <strong>merge no destructivo</strong>: actualiza/crea los documentos del archivo sin borrar otros documentos existentes. En <code>anulaciones_cuotas</code> solo agrega faltantes para preservar la inmutabilidad de auditoría.
          </p>
        </div>

        <div class="flex flex-wrap items-center gap-3">
          <label class="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-50">
            <FileJson class="h-4 w-4 text-emerald-800" />
            Seleccionar archivo .json
            <input
              type="file"
              accept=".json,application/json"
              class="sr-only"
              :disabled="restoring || exporting"
              @change="onSelectBackupFile"
            />
          </label>
          <span v-if="uploadedFileName" class="text-xs font-medium text-slate-700">
            Archivo: <strong>{{ uploadedFileName }}</strong>
          </span>
          <button
            v-if="uploadedFileName"
            type="button"
            class="text-xs font-semibold text-slate-500 underline hover:text-slate-800"
            @click="resetRestoreState"
          >
            Limpiar selección
          </button>
        </div>

        <div
          v-if="validationErrors.length > 0"
          class="space-y-1 rounded-xl border border-red-200 bg-red-50 p-3.5 text-xs text-red-800"
        >
          <p class="font-bold">El archivo no superó la validación:</p>
          <ul class="list-disc pl-5 space-y-0.5">
            <li v-for="(err, idx) in validationErrors" :key="idx">{{ err }}</li>
          </ul>
        </div>

        <div v-if="parsedSummary" class="space-y-4 rounded-xl border border-amber-200 bg-amber-50/40 p-4">
          <div class="flex flex-wrap items-start justify-between gap-2">
            <div>
              <p class="text-xs font-bold uppercase tracking-wide text-amber-900">
                Vista Previa del Backup
              </p>
              <p class="text-xs text-slate-700">
                Exportado: <strong>{{ parsedSummary.exportedAt || '—' }}</strong> •
                Total: <strong>{{ parsedSummary.totalDocs }}</strong> documento(s)
                <span v-if="parsedSummary.exportedBy?.email">
                  • Por: <strong>{{ parsedSummary.exportedBy.email }}</strong>
                </span>
              </p>
            </div>
            <div class="flex gap-2">
              <button
                type="button"
                class="rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-50"
                @click="toggleAllCollections(true)"
              >
                Seleccionar todas
              </button>
              <button
                type="button"
                class="rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-50"
                @click="toggleAllCollections(false)"
              >
                Ninguna
              </button>
            </div>
          </div>

          <div class="grid grid-cols-1 gap-2 sm:grid-cols-2">
            <label
              v-for="col in parsedSummary.collections"
              :key="col.name"
              class="flex cursor-pointer items-start gap-2.5 rounded-xl border bg-white p-3 transition"
              :class="
                selectedCollections.includes(col.name)
                  ? 'border-emerald-600 bg-emerald-50/40'
                  : 'border-slate-200'
              "
            >
              <input
                v-model="selectedCollections"
                type="checkbox"
                :value="col.name"
                class="mt-0.5 h-4 w-4 rounded border-slate-300 text-emerald-700"
              />
              <div class="min-w-0 flex-1">
                <div class="flex items-center justify-between gap-2">
                  <span class="text-xs font-bold text-slate-900">{{ col.label }}</span>
                  <span class="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-semibold text-slate-700">
                    {{ col.count }} doc(s)
                  </span>
                </div>
                <p class="text-[11px] text-slate-500">{{ col.name }}</p>
                <p v-if="col.createOnly" class="text-[10px] font-medium text-amber-800">
                  Solo inserta faltantes (auditoría inmutable)
                </p>
              </div>
            </label>
          </div>

          <div class="space-y-3 rounded-xl border border-amber-300 bg-white p-4">
            <div class="flex items-start gap-2 text-xs text-amber-900">
              <AlertTriangle class="mt-0.5 h-4 w-4 shrink-0" />
              <p>
                Se restaurarán <strong>{{ selectedDocsCount }} documento(s)</strong> en
                <strong>{{ selectedCollections.length }} colección(es)</strong>. Para confirmar, escribí
                <strong>RESTAURAR</strong> debajo.
              </p>
            </div>
            <div class="flex flex-col gap-2 sm:flex-row sm:items-center">
              <input
                v-model="confirmText"
                type="text"
                placeholder="Escribí RESTAURAR para habilitar"
                class="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs font-semibold uppercase tracking-wider text-slate-900 sm:max-w-xs"
              />
              <button
                type="button"
                :disabled="!canExecuteRestore"
                class="inline-flex items-center justify-center gap-2 rounded-xl bg-amber-700 px-4 py-2 text-xs font-semibold text-white hover:bg-amber-800 disabled:opacity-50"
                @click="onRestoreBackup"
              >
                <Upload class="h-4 w-4" />
                {{ restoring ? 'Restaurando...' : 'Restaurar colecciones seleccionadas' }}
              </button>
            </div>
          </div>
        </div>

        <div
          v-if="lastRestoreResult"
          class="rounded-xl border border-emerald-200 bg-emerald-50/60 p-4 text-xs text-emerald-950 space-y-2"
        >
          <p class="font-bold">Resultado de la restauración:</p>
          <div class="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
            <div
              v-for="(st, colName) in lastRestoreResult.statsByCollection"
              :key="colName"
              class="flex items-center justify-between rounded-lg bg-white px-3 py-1.5 border border-emerald-100"
            >
              <span class="font-semibold">{{ st.label }}</span>
              <span>
                {{ st.restored }} escrito(s)
                <template v-if="st.skipped > 0"> • {{ st.skipped }} omitido(s)</template>
              </span>
            </div>
          </div>
        </div>
      </div>
    </div>
  </section>
</template>
