<script setup>
import { computed, onMounted, ref, watch } from 'vue'
import { RouterLink } from 'vue-router'
import { onAuthStateChanged } from 'firebase/auth'
import {
  AlertCircle,
  BookOpen,
  Calendar,
  Camera,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  History,
  Lock,
  Pencil,
  Plus,
  RefreshCw,
  Search,
  Trash2,
  Upload,
  X
} from 'lucide-vue-next'
import { auth } from '@/firebase'
import { DEPORTES } from '@/services/auth/permissions'
import { useUserAccess } from '@/stores/user/useUserAccess'
import { SocioService } from '@/modules/carnet/services/SocioService'
import { getCategoriasDeporte } from '@/modules/manager/utils/categorizacion'
import { getLocalDateString } from '@/modules/caja/utils/cuotasCalculator'
import { BookService } from '../services/BookService'
import {
  MAX_BOOK_FOTOS,
  canManageBookForDeporte,
  canViewBook,
  filterEncuentros,
  formatFechaAR,
  getAllowedBookDeportes,
  getUltimosPorCategoria
} from '../utils/bookUtils'

const { profile, loadUserAccess } = useUserAccess()

const currentUser = ref(auth.currentUser)
const currentSocio = ref(null)
const loading = ref(true)
const errorMessage = ref('')
const successMessage = ref('')

const encuentros = ref([])
const viewMode = ref('destacados') // 'destacados' (último por deporte/categoría) | 'todos'
const filterDeporte = ref('')
const filterCategoria = ref('')
const searchQuery = ref('')

// Lightbox
const lightbox = ref(null) // { fotos: [], index: 0, titulo: '', subtitulo: '' }

// Modal Crear / Editar
const showModal = ref(false)
const editingId = ref(null)
const uploadingFotos = ref(false)
const savingForm = ref(false)
const modalError = ref('')
const removedStoragePaths = ref([])

const form = ref({
  deporte: 'RUGBY',
  categoria: '',
  fecha: getLocalDateString(),
  titulo: '',
  rival: '',
  resultado: '',
  resena: '',
  linkAlbumExterno: '',
  fotos: []
})

const hasBookAccess = computed(() => canViewBook(currentSocio.value, profile.value))
const allowedDeportesForPublish = computed(() => getAllowedBookDeportes(profile.value))
const canPublishAny = computed(() => allowedDeportesForPublish.value.length > 0)

const filterCategoriasOptions = computed(() => {
  if (filterDeporte.value) {
    return getCategoriasDeporte(filterDeporte.value)
  }
  const set = new Set()
  for (const e of encuentros.value) {
    if (e.categoria) set.add(e.categoria)
  }
  return Array.from(set)
})

const formCategoriasOptions = computed(() => getCategoriasDeporte(form.value.deporte))

const filteredTodos = computed(() =>
  filterEncuentros(encuentros.value, {
    deporte: filterDeporte.value,
    categoria: filterCategoria.value,
    search: searchQuery.value
  })
)

const destacadosPorCategoria = computed(() => {
  const ultimos = getUltimosPorCategoria(encuentros.value)
  return ultimos.filter((item) => {
    if (filterDeporte.value && item.deporte !== filterDeporte.value) return false
    if (filterCategoria.value && item.categoria !== filterCategoria.value) return false
    if (searchQuery.value.trim()) {
      const q = searchQuery.value.trim().toLowerCase()
      const hay = `${item.titulo} ${item.rival} ${item.categoria} ${item.deporte} ${item.resena}`.toLowerCase()
      if (!hay.includes(q)) return false
    }
    return true
  })
})

const visibleItems = computed(() =>
  viewMode.value === 'destacados' ? destacadosPorCategoria.value : filteredTodos.value
)

watch(filterDeporte, () => {
  if (filterCategoria.value && !filterCategoriasOptions.value.includes(filterCategoria.value)) {
    filterCategoria.value = ''
  }
})

watch(
  () => form.value.deporte,
  (newDep) => {
    const cats = getCategoriasDeporte(newDep)
    if (!cats.includes(form.value.categoria)) {
      form.value.categoria = cats[0] || ''
    }
  }
)

function canManageItem(item) {
  return canManageBookForDeporte(profile.value, item?.deporte)
}

function verHistorialCategoria(item) {
  filterDeporte.value = item.deporte
  filterCategoria.value = item.categoria
  viewMode.value = 'todos'
}

function limpiarFiltros() {
  filterDeporte.value = ''
  filterCategoria.value = ''
  searchQuery.value = ''
}

function openLightbox(item, index = 0) {
  if (!item?.fotos?.length) return
  lightbox.value = {
    fotos: item.fotos,
    index,
    titulo: item.titulo,
    subtitulo: `${item.deporte} • ${item.categoria} • ${formatFechaAR(item.fecha)}`
  }
}

function closeLightbox() {
  lightbox.value = null
}

function stepLightbox(delta) {
  if (!lightbox.value) return
  const len = lightbox.value.fotos.length
  lightbox.value.index = (lightbox.value.index + delta + len) % len
}

function abrirNuevoModal() {
  modalError.value = ''
  errorMessage.value = ''
  successMessage.value = ''
  editingId.value = null
  removedStoragePaths.value = []
  const defaultDep = allowedDeportesForPublish.value[0]?.id || 'RUGBY'
  const cats = getCategoriasDeporte(defaultDep)
  form.value = {
    deporte: defaultDep,
    categoria: cats[0] || '',
    fecha: getLocalDateString(),
    titulo: '',
    rival: '',
    resultado: '',
    resena: '',
    linkAlbumExterno: '',
    fotos: []
  }
  showModal.value = true
}

function abrirEditarModal(item) {
  modalError.value = ''
  errorMessage.value = ''
  successMessage.value = ''
  editingId.value = item.id
  removedStoragePaths.value = []
  form.value = {
    deporte: item.deporte || 'RUGBY',
    categoria: item.categoria || '',
    fecha: item.fecha || getLocalDateString(),
    titulo: item.titulo || '',
    rival: item.rival || '',
    resultado: item.resultado || '',
    resena: item.resena || '',
    linkAlbumExterno: item.linkAlbumExterno || '',
    fotos: Array.isArray(item.fotos) ? item.fotos.map((f) => ({ ...f })) : []
  }
  showModal.value = true
}

function cerrarModal() {
  showModal.value = false
  editingId.value = null
  modalError.value = ''
}

async function onUploadFotosModal(event) {
  const files = Array.from(event.target?.files || [])
  if (files.length === 0) return
  modalError.value = ''

  const remaining = MAX_BOOK_FOTOS - form.value.fotos.length
  if (remaining <= 0) {
    modalError.value = `Ya alcanzaste el máximo de ${MAX_BOOK_FOTOS} fotos por encuentro.`
    if (event.target) event.target.value = ''
    return
  }

  if (files.length > remaining) {
    modalError.value = `Solo podés agregar ${remaining} foto(s) más (máximo ${MAX_BOOK_FOTOS} por partido).`
  }

  const toUpload = files.slice(0, remaining)
  uploadingFotos.value = true
  try {
    for (const file of toUpload) {
      const uploaded = await BookService.uploadFoto(form.value.deporte, file)
      form.value.fotos.push(uploaded)
    }
  } catch (err) {
    modalError.value = err.message || 'No se pudo subir la foto.'
  } finally {
    uploadingFotos.value = false
    if (event.target) event.target.value = ''
  }
}

function quitarFotoForm(index) {
  const target = form.value.fotos[index]
  if (!target) return
  form.value.fotos.splice(index, 1)
  if (target.storagePath) {
    if (editingId.value) {
      removedStoragePaths.value.push(target.storagePath)
    } else {
      BookService.deleteStoragePhotoQuietly(target.storagePath)
    }
  }
}

async function onSubmitModal() {
  modalError.value = ''
  savingForm.value = true
  try {
    if (!canManageBookForDeporte(profile.value, form.value.deporte)) {
      throw new Error('No tenés permisos para publicar encuentros en ese deporte.')
    }

    if (editingId.value) {
      const updated = await BookService.updateEncuentro(
        editingId.value,
        form.value,
        removedStoragePaths.value
      )
      const idx = encuentros.value.findIndex((e) => e.id === editingId.value)
      if (idx !== -1) {
        encuentros.value[idx] = { ...encuentros.value[idx], ...updated }
      }
      successMessage.value = `Encuentro "${updated.titulo}" actualizado correctamente.`
    } else {
      const created = await BookService.createEncuentro({
        ...form.value,
        autor: {
          uid: currentUser.value?.uid || '',
          email: currentUser.value?.email || '',
          nombre:
            profile.value?.nombre ||
            currentUser.value?.displayName ||
            currentUser.value?.email ||
            'Club Los Pinos'
        }
      })
      encuentros.value = [created, ...encuentros.value]
      successMessage.value = `Encuentro "${created.titulo}" publicado en el Book.`
    }
    cerrarModal()
  } catch (err) {
    modalError.value = err.message || 'No se pudo guardar el encuentro.'
  } finally {
    savingForm.value = false
  }
}

async function onDeleteItem(item) {
  if (!canManageItem(item)) return
  if (
    typeof window !== 'undefined' &&
    !window.confirm(`¿Eliminar el encuentro "${item.titulo}" (${formatFechaAR(item.fecha)}) del Book?`)
  ) {
    return
  }
  errorMessage.value = ''
  successMessage.value = ''
  try {
    await BookService.deleteEncuentro(item)
    encuentros.value = encuentros.value.filter((e) => e.id !== item.id)
    successMessage.value = `Encuentro "${item.titulo}" eliminado.`
  } catch (err) {
    errorMessage.value = err.message || 'No se pudo eliminar el encuentro.'
  }
}

async function loadBook() {
  loading.value = true
  errorMessage.value = ''
  try {
    encuentros.value = await BookService.listEncuentros()
  } catch (err) {
    errorMessage.value = err.message || 'No se pudo cargar el Book de encuentros.'
  } finally {
    loading.value = false
  }
}

onMounted(() => {
  onAuthStateChanged(auth, async (user) => {
    currentUser.value = user
    if (!user) {
      loading.value = false
      return
    }
    try {
      await loadUserAccess(user)
      currentSocio.value = await SocioService.findByUid(user.uid)
      if (canViewBook(currentSocio.value, profile.value)) {
        await loadBook()
      } else {
        loading.value = false
      }
    } catch (err) {
      errorMessage.value = err.message || 'Error al cargar el Book.'
      loading.value = false
    }
  })
})
</script>

<template>
  <section class="min-h-screen bg-slate-50 px-4 py-6 sm:px-6 lg:px-8">
    <div class="mx-auto max-w-6xl space-y-5">
      <!-- Header -->
      <header class="flex flex-col gap-3 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:flex-row sm:items-center sm:justify-between">
        <div class="flex items-start gap-3">
          <div class="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-emerald-900 text-white">
            <BookOpen class="h-5 w-5" />
          </div>
          <div>
            <p class="text-xs font-semibold uppercase tracking-wider text-emerald-800">
              Exclusivo Socios • Club Los Pinos
            </p>
            <h1 class="text-xl font-bold text-slate-900 sm:text-2xl">
              Book de Encuentros y Partidos
            </h1>
            <p class="text-sm text-slate-600">
              Síntesis fotográfica de cada jornada (hasta {{ MAX_BOOK_FOTOS }} fotos por partido) con acceso directo al álbum completo.
            </p>
          </div>
        </div>
        <div class="flex flex-wrap gap-2">
          <button
            v-if="canPublishAny && hasBookAccess"
            type="button"
            data-testid="btn-nuevo-encuentro"
            class="inline-flex items-center gap-1.5 rounded-lg bg-emerald-800 px-3.5 py-2 text-sm font-semibold text-white hover:bg-emerald-900"
            @click="abrirNuevoModal"
          >
            <Plus class="h-4 w-4" />
            Nuevo encuentro
          </button>
          <button
            v-if="hasBookAccess"
            type="button"
            class="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
            @click="loadBook"
          >
            <RefreshCw class="h-4 w-4" />
            Actualizar
          </button>
          <RouterLink
            to="/dashboard"
            class="inline-flex items-center justify-center rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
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
        data-testid="book-success"
        class="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-900"
      >
        <CheckCircle2 class="h-4 w-4 shrink-0" />
        <span>{{ successMessage }}</span>
      </div>

      <p v-if="loading" class="rounded-2xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
        Cargando Book de encuentros...
      </p>

      <!-- Aviso acceso restringido para socios pendientes/baja -->
      <div
        v-else-if="!hasBookAccess"
        data-testid="book-restricted-notice"
        class="flex flex-col items-center gap-3 rounded-2xl border border-amber-200 bg-amber-50 p-8 text-center"
      >
        <Lock class="h-8 w-8 text-amber-700" />
        <h2 class="text-base font-bold text-amber-950">
          Sección exclusiva para socios activos del club
        </h2>
        <p class="max-w-md text-sm text-amber-900">
          Para cuidar la privacidad de los jugadores y menores, el Book fotográfico solo está habilitado para socios aprobados con número de socio activo.
        </p>
        <RouterLink
          to="/dashboard"
          class="rounded-lg bg-emerald-800 px-4 py-2 text-xs font-bold text-white hover:bg-emerald-900"
        >
          Volver a Mi Carnet
        </RouterLink>
      </div>

      <template v-else>
        <!-- Barra de modo de vista + filtros -->
        <div class="space-y-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
          <div class="flex flex-wrap items-center justify-between gap-3">
            <div class="inline-flex rounded-xl border border-slate-200 bg-slate-100 p-1">
              <button
                type="button"
                data-testid="tab-destacados"
                class="rounded-lg px-3.5 py-1.5 text-xs font-bold transition"
                :class="
                  viewMode === 'destacados'
                    ? 'bg-emerald-800 text-white shadow-sm'
                    : 'text-slate-700 hover:text-slate-900'
                "
                @click="viewMode = 'destacados'"
              >
                Último por categoría ({{ destacadosPorCategoria.length }})
              </button>
              <button
                type="button"
                data-testid="tab-todos"
                class="rounded-lg px-3.5 py-1.5 text-xs font-bold transition"
                :class="
                  viewMode === 'todos'
                    ? 'bg-emerald-800 text-white shadow-sm'
                    : 'text-slate-700 hover:text-slate-900'
                "
                @click="viewMode = 'todos'"
              >
                Todos los encuentros ({{ filteredTodos.length }})
              </button>
            </div>

            <div class="flex flex-wrap items-center gap-2">
              <div class="inline-flex gap-1">
                <button
                  type="button"
                  class="rounded-lg px-3 py-1.5 text-xs font-semibold transition"
                  :class="
                    filterDeporte === ''
                      ? 'bg-slate-900 text-white'
                      : 'border border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
                  "
                  @click="filterDeporte = ''"
                >
                  Todos
                </button>
                <button
                  v-for="dep in DEPORTES"
                  :key="dep.id"
                  type="button"
                  :data-testid="`filter-dep-${dep.id}`"
                  class="rounded-lg px-3 py-1.5 text-xs font-semibold transition"
                  :class="
                    filterDeporte === dep.id
                      ? 'bg-slate-900 text-white'
                      : 'border border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
                  "
                  @click="filterDeporte = dep.id"
                >
                  {{ dep.label }}
                </button>
              </div>

              <select
                v-model="filterCategoria"
                data-testid="filter-categoria"
                class="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-800"
              >
                <option value="">Todas las categorías</option>
                <option v-for="cat in filterCategoriasOptions" :key="cat" :value="cat">
                  {{ cat }}
                </option>
              </select>

              <div class="relative">
                <Search class="pointer-events-none absolute left-2.5 top-2 h-3.5 w-3.5 text-slate-400" />
                <input
                  v-model="searchQuery"
                  type="text"
                  placeholder="Buscar partido o rival..."
                  class="rounded-lg border border-slate-300 py-1.5 pl-8 pr-3 text-xs text-slate-900 focus:border-emerald-700 focus:outline-none"
                />
              </div>

              <button
                v-if="filterDeporte || filterCategoria || searchQuery"
                type="button"
                class="text-xs font-semibold text-emerald-800 underline"
                @click="limpiarFiltros"
              >
                Limpiar
              </button>
            </div>
          </div>
        </div>

        <!-- Estado vacío -->
        <div
          v-if="visibleItems.length === 0"
          class="rounded-2xl border border-slate-200 bg-white p-10 text-center space-y-2"
        >
          <Camera class="mx-auto h-8 w-8 text-slate-400" />
          <p class="text-sm font-semibold text-slate-700">
            Todavía no hay encuentros cargados para este filtro.
          </p>
          <p class="text-xs text-slate-500">
            Los managers y administradores pueden publicar hasta {{ MAX_BOOK_FOTOS }} fotos por partido con el enlace al álbum completo.
          </p>
        </div>

        <!-- Grilla de Encuentros -->
        <div v-else class="grid grid-cols-1 gap-5 md:grid-cols-2">
          <article
            v-for="item in visibleItems"
            :key="item.id"
            data-testid="book-card"
            class="flex flex-col justify-between overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm"
          >
            <div>
              <!-- Encabezado de tarjeta -->
              <div class="flex flex-wrap items-start justify-between gap-2 p-4 pb-3">
                <div class="space-y-1">
                  <div class="flex flex-wrap items-center gap-1.5">
                    <span
                      class="rounded-full px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-wide"
                      :class="
                        item.deporte === 'RUGBY'
                          ? 'bg-emerald-100 text-emerald-900'
                          : 'bg-sky-100 text-sky-900'
                      "
                    >
                      {{ item.deporte }} • {{ item.categoria }}
                    </span>
                    <span class="inline-flex items-center gap-1 text-xs font-semibold text-slate-500">
                      <Calendar class="h-3.5 w-3.5" />
                      {{ formatFechaAR(item.fecha) }}
                    </span>
                    <span
                      v-if="item.resultado"
                      class="rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-bold text-slate-800"
                    >
                      {{ item.resultado }}
                    </span>
                  </div>
                  <h2 class="text-base font-bold text-slate-900">
                    {{ item.titulo }}
                    <span v-if="item.rival" class="font-medium text-slate-600">
                      — vs. {{ item.rival }}
                    </span>
                  </h2>
                </div>

                <div v-if="canManageItem(item)" class="flex gap-1">
                  <button
                    type="button"
                    title="Editar encuentro"
                    class="rounded-lg border border-slate-200 p-1.5 text-slate-600 hover:bg-slate-100"
                    @click="abrirEditarModal(item)"
                  >
                    <Pencil class="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    title="Eliminar encuentro"
                    class="rounded-lg border border-red-200 p-1.5 text-red-600 hover:bg-red-50"
                    @click="onDeleteItem(item)"
                  >
                    <Trash2 class="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>

              <!-- Mosaico de 1, 2 o 3 fotos -->
              <div class="px-4">
                <div
                  v-if="item.fotos?.length === 1"
                  class="overflow-hidden rounded-xl bg-slate-100"
                >
                  <button
                    type="button"
                    class="block aspect-video w-full overflow-hidden"
                    @click="openLightbox(item, 0)"
                  >
                    <img
                      :src="item.fotos[0].url"
                      :alt="item.titulo"
                      class="h-full w-full object-cover transition hover:scale-105"
                    />
                  </button>
                </div>

                <div
                  v-else-if="item.fotos?.length === 2"
                  class="grid grid-cols-2 gap-1.5 overflow-hidden rounded-xl"
                >
                  <button
                    v-for="(foto, idx) in item.fotos"
                    :key="foto.url"
                    type="button"
                    class="block aspect-[4/3] w-full overflow-hidden bg-slate-100"
                    @click="openLightbox(item, idx)"
                  >
                    <img
                      :src="foto.url"
                      :alt="`${item.titulo} - Foto ${idx + 1}`"
                      class="h-full w-full object-cover transition hover:scale-105"
                    />
                  </button>
                </div>

                <div
                  v-else-if="item.fotos?.length >= 3"
                  class="grid h-60 grid-cols-3 grid-rows-2 gap-1.5 overflow-hidden rounded-xl"
                >
                  <button
                    type="button"
                    class="col-span-2 row-span-2 overflow-hidden bg-slate-100"
                    @click="openLightbox(item, 0)"
                  >
                    <img
                      :src="item.fotos[0].url"
                      :alt="`${item.titulo} - Foto 1`"
                      class="h-full w-full object-cover transition hover:scale-105"
                    />
                  </button>
                  <button
                    type="button"
                    class="overflow-hidden bg-slate-100"
                    @click="openLightbox(item, 1)"
                  >
                    <img
                      :src="item.fotos[1].url"
                      :alt="`${item.titulo} - Foto 2`"
                      class="h-full w-full object-cover transition hover:scale-105"
                    />
                  </button>
                  <button
                    type="button"
                    class="overflow-hidden bg-slate-100"
                    @click="openLightbox(item, 2)"
                  >
                    <img
                      :src="item.fotos[2].url"
                      :alt="`${item.titulo} - Foto 3`"
                      class="h-full w-full object-cover transition hover:scale-105"
                    />
                  </button>
                </div>
              </div>

              <p v-if="item.resena" class="px-4 pt-3 text-sm leading-relaxed text-slate-600">
                {{ item.resena }}
              </p>
            </div>

            <!-- Pie de tarjeta -->
            <div class="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 bg-slate-50/70 px-4 py-3">
              <div class="flex flex-wrap gap-2">
                <a
                  v-if="item.linkAlbumExterno"
                  :href="item.linkAlbumExterno"
                  target="_blank"
                  rel="noopener noreferrer"
                  data-testid="book-external-link"
                  class="inline-flex items-center gap-1.5 rounded-lg bg-emerald-800 px-3 py-1.5 text-xs font-bold text-white hover:bg-emerald-900"
                >
                  <ExternalLink class="h-3.5 w-3.5" />
                  Ver resto de las fotos
                </a>
                <button
                  v-if="viewMode === 'destacados'"
                  type="button"
                  data-testid="btn-ver-historial"
                  class="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100"
                  @click="verHistorialCategoria(item)"
                >
                  <History class="h-3.5 w-3.5" />
                  Ver historial ({{ item.totalEnCategoria || 1 }})
                </button>
              </div>
              <span class="text-[11px] text-slate-400">
                {{ item.fotos?.length || 0 }}/{{ MAX_BOOK_FOTOS }} fotos
              </span>
            </div>
          </article>
        </div>
      </template>
    </div>

    <!-- Modal Crear / Editar Encuentro -->
    <div
      v-if="showModal"
      class="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 overflow-y-auto"
    >
      <div class="my-auto w-full max-w-lg rounded-2xl border border-slate-200 bg-white p-5 shadow-xl space-y-4">
        <div class="flex items-center justify-between border-b border-slate-100 pb-3">
          <h2 class="text-base font-bold text-slate-900">
            {{ editingId ? 'Editar encuentro' : 'Nuevo encuentro en el Book' }}
          </h2>
          <button type="button" class="text-slate-500 hover:text-slate-800" @click="cerrarModal">
            <X class="h-5 w-5" />
          </button>
        </div>

        <div
          v-if="modalError"
          data-testid="book-modal-error"
          class="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-medium text-red-800"
        >
          {{ modalError }}
        </div>

        <form class="space-y-3" @submit.prevent="onSubmitModal">
          <div class="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div>
              <label class="mb-1 block text-xs font-semibold text-slate-700">Deporte</label>
              <select
                v-model="form.deporte"
                data-testid="input-book-deporte"
                class="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs font-semibold text-slate-900"
              >
                <option v-for="dep in allowedDeportesForPublish" :key="dep.id" :value="dep.id">
                  {{ dep.label }}
                </option>
              </select>
            </div>
            <div>
              <label class="mb-1 block text-xs font-semibold text-slate-700">Categoría</label>
              <select
                v-model="form.categoria"
                data-testid="input-book-categoria"
                class="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs font-semibold text-slate-900"
              >
                <option v-for="cat in formCategoriasOptions" :key="cat" :value="cat">
                  {{ cat }}
                </option>
              </select>
            </div>
            <div>
              <label class="mb-1 block text-xs font-semibold text-slate-700">Fecha</label>
              <input
                v-model="form.fecha"
                type="date"
                data-testid="input-book-fecha"
                required
                class="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs text-slate-900"
              />
            </div>
          </div>

          <div>
            <label class="mb-1 block text-xs font-semibold text-slate-700">
              Título del encuentro / partido *
            </label>
            <input
              v-model="form.titulo"
              type="text"
              data-testid="input-book-titulo"
              required
              placeholder="Ej.: Fecha 8 URBA en casa o Encuentro de Infantiles"
              class="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs text-slate-900"
            />
          </div>

          <div class="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label class="mb-1 block text-xs font-semibold text-slate-700">Rival (opcional)</label>
              <input
                v-model="form.rival"
                type="text"
                placeholder="Ej.: Club San Fernando"
                class="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs text-slate-900"
              />
            </div>
            <div>
              <label class="mb-1 block text-xs font-semibold text-slate-700">Resultado (opcional)</label>
              <input
                v-model="form.resultado"
                type="text"
                placeholder="Ej.: 24 - 18"
                class="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs text-slate-900"
              />
            </div>
          </div>

          <div>
            <label class="mb-1 block text-xs font-semibold text-slate-700">
              Síntesis / breve reseña (opcional)
            </label>
            <textarea
              v-model="form.resena"
              rows="2"
              placeholder="Resumen corto de la jornada..."
              class="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs text-slate-900"
            />
          </div>

          <div>
            <label class="mb-1 block text-xs font-semibold text-slate-700">
              Link para ver el resto de las fotos (opcional)
            </label>
            <input
              v-model="form.linkAlbumExterno"
              type="url"
              data-testid="input-book-link"
              placeholder="https://photos.app.goo.gl/... o Google Drive"
              class="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs text-slate-900"
            />
          </div>

          <!-- Carga de hasta 3 fotos -->
          <div class="space-y-2 rounded-xl border border-slate-200 bg-slate-50 p-3">
            <div class="flex items-center justify-between">
              <p class="text-xs font-bold text-slate-800">
                Fotos del encuentro ({{ form.fotos.length }} / {{ MAX_BOOK_FOTOS }})
              </p>
              <label
                v-if="form.fotos.length < MAX_BOOK_FOTOS"
                class="inline-flex cursor-pointer items-center gap-1 rounded-lg bg-emerald-800 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-900"
                :class="{ 'opacity-50 pointer-events-none': uploadingFotos }"
              >
                <Upload class="h-3.5 w-3.5" />
                <span>{{ uploadingFotos ? 'Subiendo...' : 'Subir foto(s)' }}</span>
                <input
                  type="file"
                  accept="image/*"
                  multiple
                  data-testid="input-book-fotos"
                  class="hidden"
                  :disabled="uploadingFotos"
                  @change="onUploadFotosModal"
                />
              </label>
              <span v-else class="text-[11px] font-semibold text-emerald-800">
                Máximo alcanzado ({{ MAX_BOOK_FOTOS }})
              </span>
            </div>

            <div v-if="form.fotos.length > 0" class="grid grid-cols-3 gap-2">
              <div
                v-for="(foto, idx) in form.fotos"
                :key="`${foto.url}-${idx}`"
                class="relative aspect-square overflow-hidden rounded-lg border border-slate-300 bg-white"
              >
                <img :src="foto.url" alt="Vista previa" class="h-full w-full object-cover" />
                <button
                  type="button"
                  class="absolute right-1 top-1 rounded-full bg-red-600 p-1 text-white hover:bg-red-700"
                  title="Quitar foto"
                  @click="quitarFotoForm(idx)"
                >
                  <X class="h-3 w-3" />
                </button>
              </div>
            </div>
            <p v-else class="text-[11px] text-slate-500">
              Cargá entre 1 y {{ MAX_BOOK_FOTOS }} fotos representativas (JPG/PNG/WebP, máx. 8 MB c/u).
            </p>
          </div>

          <div class="flex justify-end gap-2 pt-2">
            <button
              type="button"
              class="rounded-xl border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              @click="cerrarModal"
            >
              Cancelar
            </button>
            <button
              type="submit"
              data-testid="btn-book-submit"
              :disabled="savingForm || uploadingFotos"
              class="rounded-xl bg-emerald-800 px-4 py-2 text-xs font-bold text-white hover:bg-emerald-900 disabled:opacity-50"
            >
              {{ savingForm ? 'Guardando...' : editingId ? 'Guardar cambios' : 'Publicar encuentro' }}
            </button>
          </div>
        </form>
      </div>
    </div>

    <!-- Lightbox pantalla completa -->
    <div
      v-if="lightbox"
      data-testid="book-lightbox"
      class="fixed inset-0 z-50 flex flex-col items-center justify-center bg-black/90 p-4"
      @click.self="closeLightbox"
    >
      <div class="mb-3 flex w-full max-w-4xl items-center justify-between text-white">
        <div>
          <p class="text-sm font-bold">{{ lightbox.titulo }}</p>
          <p class="text-xs text-slate-300">
            {{ lightbox.subtitulo }} • Foto {{ lightbox.index + 1 }} de {{ lightbox.fotos.length }}
          </p>
        </div>
        <button
          type="button"
          class="rounded-full bg-white/10 p-2 text-white hover:bg-white/20"
          aria-label="Cerrar visor"
          @click="closeLightbox"
        >
          <X class="h-5 w-5" />
        </button>
      </div>
      <div class="relative flex w-full max-w-4xl items-center justify-center">
        <button
          v-if="lightbox.fotos.length > 1"
          type="button"
          class="absolute left-2 rounded-full bg-black/60 p-2 text-white hover:bg-black/80"
          aria-label="Foto anterior"
          @click="stepLightbox(-1)"
        >
          <ChevronLeft class="h-6 w-6" />
        </button>
        <img
          :src="lightbox.fotos[lightbox.index].url"
          :alt="lightbox.titulo"
          class="max-h-[78vh] w-auto rounded-xl object-contain"
        />
        <button
          v-if="lightbox.fotos.length > 1"
          type="button"
          class="absolute right-2 rounded-full bg-black/60 p-2 text-white hover:bg-black/80"
          aria-label="Foto siguiente"
          @click="stepLightbox(1)"
        >
          <ChevronRight class="h-6 w-6" />
        </button>
      </div>
    </div>
  </section>
</template>
