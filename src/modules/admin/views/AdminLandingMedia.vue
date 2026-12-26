<script setup>
import { onMounted, ref } from 'vue'
import { RouterLink } from 'vue-router'
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  ExternalLink,
  Image as ImageIcon,
  KeyRound,
  RefreshCw,
  RotateCcw,
  Trash2,
  Upload,
  Users
} from 'lucide-vue-next'
import { auth } from '@/firebase'
import { DEPORTES } from '@/services/auth/permissions'
import {
  DEFAULT_HERO_IMAGES,
  DEFAULT_SPORT_IMAGES,
  LandingMediaService
} from '@/modules/landing/services/LandingMediaService'

const loading = ref(true)
const uploadingKey = ref('') // 'hero' | 'RUGBY' | 'HOCKEY' | ''
const saving = ref(false)
const errorMessage = ref('')
const successMessage = ref('')

const heroImages = ref(DEFAULT_HERO_IMAGES.map((img) => ({ ...img })))
const deportesImages = ref({
  RUGBY: { ...DEFAULT_SPORT_IMAGES.RUGBY },
  HOCKEY: { ...DEFAULT_SPORT_IMAGES.HOCKEY }
})
const updatedByEmail = ref('')

function getCurrentAdmin() {
  const u = auth.currentUser
  return u ? { uid: u.uid, email: u.email || '' } : null
}

async function loadMedia() {
  loading.value = true
  errorMessage.value = ''
  try {
    const media = await LandingMediaService.getLandingMedia()
    heroImages.value = media.heroImages.map((img) => ({ ...img }))
    deportesImages.value = {
      RUGBY: { ...(media.deportes.RUGBY || DEFAULT_SPORT_IMAGES.RUGBY) },
      HOCKEY: { ...(media.deportes.HOCKEY || DEFAULT_SPORT_IMAGES.HOCKEY) }
    }
    updatedByEmail.value = media.updatedByEmail || ''
  } catch (err) {
    errorMessage.value = err.message || 'No se pudo cargar la configuración de fotos de la Landing.'
  } finally {
    loading.value = false
  }
}

async function persistChanges(message) {
  saving.value = true
  try {
    const saved = await LandingMediaService.saveLandingMedia({
      heroImages: heroImages.value,
      deportes: deportesImages.value,
      adminUser: getCurrentAdmin()
    })
    heroImages.value = saved.heroImages.map((img) => ({ ...img }))
    deportesImages.value = {
      RUGBY: { ...(saved.deportes.RUGBY || DEFAULT_SPORT_IMAGES.RUGBY) },
      HOCKEY: { ...(saved.deportes.HOCKEY || DEFAULT_SPORT_IMAGES.HOCKEY) }
    }
    updatedByEmail.value = saved.updatedByEmail || ''
    successMessage.value = message
  } finally {
    saving.value = false
  }
}

async function onUploadHeroFiles(event) {
  const files = Array.from(event.target?.files || [])
  if (files.length === 0) return

  errorMessage.value = ''
  successMessage.value = ''
  uploadingKey.value = 'hero'
  try {
    const uploaded = []
    for (const file of files) {
      const res = await LandingMediaService.uploadLandingImage('hero', file)
      uploaded.push({
        url: res.url,
        storagePath: res.storagePath,
        alt: 'Instalaciones Club Los Pinos',
        isDefault: false
      })
    }

    // Si solo estaba la foto por defecto, la reemplazamos por las nuevas fotos cargadas
    const onlyDefault =
      heroImages.value.length === 1 && heroImages.value[0]?.isDefault
    heroImages.value = onlyDefault ? uploaded : [...heroImages.value, ...uploaded]

    await persistChanges(
      uploaded.length === 1
        ? 'Foto de portada (Hero) actualizada correctamente.'
        : `${uploaded.length} fotos agregadas al Hero correctamente.`
    )
  } catch (err) {
    errorMessage.value = err.message || 'No se pudo subir la foto del Hero.'
  } finally {
    uploadingKey.value = ''
    if (event.target) event.target.value = ''
  }
}

async function onMoveHero(index, direction) {
  const target = index + direction
  if (target < 0 || target >= heroImages.value.length) return
  errorMessage.value = ''
  successMessage.value = ''
  const copy = [...heroImages.value]
  const [moved] = copy.splice(index, 1)
  copy.splice(target, 0, moved)
  heroImages.value = copy
  try {
    await persistChanges('Orden de fotos del Hero actualizado.')
  } catch (err) {
    errorMessage.value = err.message || 'No se pudo actualizar el orden.'
  }
}

async function onDeleteHero(index) {
  const item = heroImages.value[index]
  if (!item) return
  errorMessage.value = ''
  successMessage.value = ''
  try {
    const next = heroImages.value.filter((_, idx) => idx !== index)
    heroImages.value =
      next.length > 0 ? next : DEFAULT_HERO_IMAGES.map((img) => ({ ...img }))
    await persistChanges('Foto eliminada del Hero.')
    if (item.storagePath) {
      await LandingMediaService.deleteLandingStorageObject(item.storagePath)
    }
  } catch (err) {
    errorMessage.value = err.message || 'No se pudo eliminar la foto del Hero.'
  }
}

async function onRestoreHeroDefault() {
  errorMessage.value = ''
  successMessage.value = ''
  const oldPaths = heroImages.value.map((i) => i.storagePath).filter(Boolean)
  try {
    heroImages.value = DEFAULT_HERO_IMAGES.map((img) => ({ ...img }))
    await persistChanges('Foto original del Hero restaurada.')
    for (const p of oldPaths) {
      await LandingMediaService.deleteLandingStorageObject(p)
    }
  } catch (err) {
    errorMessage.value = err.message || 'No se pudo restaurar la foto original del Hero.'
  }
}

async function onUploadSportFile(sportCode, event) {
  const file = event.target?.files?.[0]
  if (!file) return
  errorMessage.value = ''
  successMessage.value = ''
  uploadingKey.value = sportCode
  const oldPath = deportesImages.value[sportCode]?.storagePath || ''
  try {
    const res = await LandingMediaService.uploadLandingImage(`deportes-${sportCode}`, file)
    deportesImages.value = {
      ...deportesImages.value,
      [sportCode]: {
        url: res.url,
        storagePath: res.storagePath,
        isDefault: false
      }
    }
    await persistChanges(`Foto de ${sportCode} actualizada correctamente.`)
    if (oldPath) {
      await LandingMediaService.deleteLandingStorageObject(oldPath)
    }
  } catch (err) {
    errorMessage.value = err.message || `No se pudo actualizar la foto de ${sportCode}.`
  } finally {
    uploadingKey.value = ''
    if (event.target) event.target.value = ''
  }
}

async function onRestoreSportDefault(sportCode) {
  errorMessage.value = ''
  successMessage.value = ''
  const oldPath = deportesImages.value[sportCode]?.storagePath || ''
  try {
    deportesImages.value = {
      ...deportesImages.value,
      [sportCode]: { ...(DEFAULT_SPORT_IMAGES[sportCode] || { url: '', storagePath: '', isDefault: true }) }
    }
    await persistChanges(`Foto original de ${sportCode} restaurada.`)
    if (oldPath) {
      await LandingMediaService.deleteLandingStorageObject(oldPath)
    }
  } catch (err) {
    errorMessage.value = err.message || `No se pudo restaurar la foto de ${sportCode}.`
  }
}

onMounted(loadMedia)
</script>

<template>
  <section class="min-h-screen bg-slate-50 px-4 py-6 sm:px-6 lg:px-8">
    <div class="mx-auto max-w-5xl space-y-5">
      <!-- Header -->
      <header class="flex flex-col gap-3 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:flex-row sm:items-center sm:justify-between">
        <div class="flex items-start gap-3">
          <div class="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-emerald-900 text-white">
            <ImageIcon class="h-5 w-5" />
          </div>
          <div>
            <p class="text-xs font-semibold uppercase tracking-wider text-emerald-800">
              Administración • Página de Inicio
            </p>
            <h1 class="text-xl font-bold text-slate-900 sm:text-2xl">
              Fotos de la Landing (Hero y Deportes)
            </h1>
            <p class="text-sm text-slate-600">
              Subí o reemplazá las fotos de portada (1 fija o varias rotativas) y la foto de cada deporte en vivo.
            </p>
          </div>
        </div>
        <div class="flex flex-wrap gap-2">
          <RouterLink
            to="/"
            class="inline-flex items-center gap-1.5 rounded-lg bg-emerald-800 px-3 py-2 text-sm font-semibold text-white hover:bg-emerald-900"
          >
            <ExternalLink class="h-4 w-4" />
            Ver Landing
          </RouterLink>
          <button
            type="button"
            class="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
            @click="loadMedia"
          >
            <RefreshCw class="h-4 w-4" />
            Actualizar
          </button>
          <RouterLink
            to="/admin/socios"
            class="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
          >
            <Users class="h-4 w-4" />
            Socios
          </RouterLink>
          <RouterLink
            to="/admin/integraciones"
            class="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
          >
            <KeyRound class="h-4 w-4" />
            Integraciones
          </RouterLink>
        </div>
      </header>

      <div
        v-if="errorMessage"
        data-testid="landing-media-error"
        class="flex items-center gap-2 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800"
      >
        <AlertCircle class="h-4 w-4 shrink-0" />
        <span>{{ errorMessage }}</span>
      </div>

      <div
        v-if="successMessage"
        data-testid="landing-media-success"
        class="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-900"
      >
        <CheckCircle2 class="h-4 w-4 shrink-0" />
        <span>{{ successMessage }}</span>
      </div>

      <p v-if="loading" class="rounded-2xl border border-slate-200 bg-white p-6 text-sm text-slate-500">
        Cargando fotos de la Landing...
      </p>

      <template v-else>
        <!-- SECCIÓN 1: FOTOS DEL HERO -->
        <div class="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div class="flex flex-wrap items-start justify-between gap-3 border-b border-slate-100 pb-4">
            <div>
              <h2 class="text-base font-bold text-slate-900">
                Fotos de Portada — Hero ({{ heroImages.length }})
              </h2>
              <p class="text-xs text-slate-600">
                Si cargás 1 foto se muestra fija; si cargás 2 o más rotan automáticamente cada 6 segundos. Máx. 8 MB por imagen (JPG/PNG/WebP).
              </p>
              <p v-if="updatedByEmail" class="mt-1 text-[11px] text-slate-400">
                Última actualización por {{ updatedByEmail }}
              </p>
            </div>
            <div class="flex flex-wrap gap-2">
              <label
                class="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-emerald-800 px-3.5 py-2 text-xs font-bold text-white hover:bg-emerald-900"
                :class="{ 'opacity-50 pointer-events-none': uploadingKey === 'hero' || saving }"
              >
                <Upload class="h-4 w-4" />
                <span>{{ uploadingKey === 'hero' ? 'Subiendo...' : 'Agregar foto(s) al Hero' }}</span>
                <input
                  type="file"
                  accept="image/*"
                  multiple
                  data-testid="input-hero-upload"
                  class="hidden"
                  :disabled="uploadingKey === 'hero' || saving"
                  @change="onUploadHeroFiles"
                />
              </label>
              <button
                type="button"
                data-testid="btn-hero-restore"
                :disabled="saving || Boolean(uploadingKey)"
                class="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
                @click="onRestoreHeroDefault"
              >
                <RotateCcw class="h-3.5 w-3.5" />
                Restaurar original
              </button>
            </div>
          </div>

          <div class="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <div
              v-for="(img, idx) in heroImages"
              :key="`${img.url}-${idx}`"
              data-testid="hero-media-card"
              class="overflow-hidden rounded-xl border border-slate-200 bg-slate-50"
            >
              <div class="relative aspect-video bg-slate-200">
                <img
                  :src="img.url"
                  :alt="img.alt"
                  class="h-full w-full object-cover"
                />
                <span class="absolute left-2 top-2 rounded-full bg-slate-900/75 px-2.5 py-0.5 text-[11px] font-bold text-white">
                  {{ img.isDefault ? 'Original' : `Foto #${idx + 1}` }}
                </span>
              </div>
              <div class="flex items-center justify-between gap-2 p-2.5">
                <div class="flex gap-1">
                  <button
                    type="button"
                    :disabled="idx === 0 || saving"
                    title="Mover a la izquierda"
                    class="rounded-lg border border-slate-300 bg-white p-1.5 text-slate-700 hover:bg-slate-100 disabled:opacity-40"
                    @click="onMoveHero(idx, -1)"
                  >
                    <ArrowLeft class="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    :disabled="idx === heroImages.length - 1 || saving"
                    title="Mover a la derecha"
                    class="rounded-lg border border-slate-300 bg-white p-1.5 text-slate-700 hover:bg-slate-100 disabled:opacity-40"
                    @click="onMoveHero(idx, 1)"
                  >
                    <ArrowRight class="h-3.5 w-3.5" />
                  </button>
                </div>
                <button
                  v-if="!img.isDefault"
                  type="button"
                  :data-testid="`btn-hero-delete-${idx}`"
                  :disabled="saving"
                  class="inline-flex items-center gap-1 rounded-lg border border-red-200 bg-red-50 px-2.5 py-1 text-xs font-semibold text-red-700 hover:bg-red-100 disabled:opacity-50"
                  @click="onDeleteHero(idx)"
                >
                  <Trash2 class="h-3.5 w-3.5" />
                  Quitar
                </button>
              </div>
            </div>
          </div>
        </div>

        <!-- SECCIÓN 2: FOTOS DE CADA DEPORTE -->
        <div class="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div class="border-b border-slate-100 pb-3">
            <h2 class="text-base font-bold text-slate-900">
              Fotos de cada Deporte
            </h2>
            <p class="text-xs text-slate-600">
              Elegí la foto destacada de cada disciplina en la sección "Nuestras Disciplinas" de la Landing.
            </p>
          </div>

          <div class="grid grid-cols-1 gap-5 md:grid-cols-2">
            <div
              v-for="dep in DEPORTES"
              :key="dep.id"
              :data-testid="`sport-media-card-${dep.id}`"
              class="overflow-hidden rounded-xl border border-slate-200 bg-slate-50"
            >
              <div class="relative aspect-video bg-slate-200">
                <img
                  :src="deportesImages[dep.id]?.url"
                  :alt="`Foto de ${dep.label}`"
                  :data-testid="`sport-preview-${dep.id}`"
                  class="h-full w-full object-cover"
                />
                <span class="absolute left-3 top-3 rounded-full bg-slate-900/75 px-3 py-1 text-xs font-bold uppercase text-white">
                  {{ dep.label }}
                </span>
                <span
                  v-if="deportesImages[dep.id]?.isDefault"
                  class="absolute right-3 top-3 rounded-full bg-white/90 px-2.5 py-0.5 text-[11px] font-semibold text-slate-700"
                >
                  Original
                </span>
              </div>
              <div class="flex flex-wrap items-center justify-between gap-2 p-3.5">
                <label
                  class="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-emerald-800 px-3.5 py-2 text-xs font-bold text-white hover:bg-emerald-900"
                  :class="{ 'opacity-50 pointer-events-none': uploadingKey === dep.id || saving }"
                >
                  <Upload class="h-4 w-4" />
                  <span>{{ uploadingKey === dep.id ? 'Subiendo...' : `Cambiar foto de ${dep.label}` }}</span>
                  <input
                    type="file"
                    accept="image/*"
                    :data-testid="`input-sport-upload-${dep.id}`"
                    class="hidden"
                    :disabled="uploadingKey === dep.id || saving"
                    @change="(e) => onUploadSportFile(dep.id, e)"
                  />
                </label>
                <button
                  v-if="!deportesImages[dep.id]?.isDefault"
                  type="button"
                  :data-testid="`btn-sport-restore-${dep.id}`"
                  :disabled="saving || Boolean(uploadingKey)"
                  class="inline-flex items-center gap-1 rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
                  @click="onRestoreSportDefault(dep.id)"
                >
                  <RotateCcw class="h-3.5 w-3.5" />
                  Restaurar original
                </button>
              </div>
            </div>
          </div>
        </div>
      </template>
    </div>
  </section>
</template>
