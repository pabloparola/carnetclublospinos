<script setup>
import { computed, onMounted, ref, watch } from 'vue'
import { RouterLink } from 'vue-router'
import { auth } from '@/firebase'
import {
  ClipboardCheck,
  Users,
  Calendar,
  CheckCircle2,
  XCircle,
  AlertCircle,
  Save,
  RotateCcw,
  RefreshCw,
  UserPlus,
  BookOpen,
  Search
} from 'lucide-vue-next'
import { DEPORTES, PERMISSIONS } from '@/services/auth/permissions'
import { useUserAccess } from '@/stores/user/useUserAccess'
import {
  calcularCategoriaSugerida,
  extractBirthYear,
  formatLocalDate,
  getCategoriaEfectiva,
  getCategoriasDeporte,
  getMinAttendanceDate,
  isFechaAsistenciaValida,
  isSocioHabilitadoDeporte,
  MAX_DIAS_ATRAS_ASISTENCIA
} from '../utils/categorizacion'
import { ManagerDeporteService } from '../services/ManagerDeporteService'
import { AsistenciaService } from '../services/AsistenciaService'

const { can, canManageSport, loadUserAccess } = useUserAccess()

const activeTab = ref('asistencia') // 'asistencia' | 'categorias'
const loading = ref(true)
const savingAsistencia = ref(false)
const savingSocioId = ref(null)
const errorMessage = ref('')
const successMessage = ref('')

const allowedDeportes = computed(() =>
  DEPORTES.filter((d) => canManageSport(d.id))
)

const selectedDeporte = ref('')
const selectedCategoria = ref('')
const todayDate = formatLocalDate(new Date())
const minDate = getMinAttendanceDate(new Date())
const selectedFecha = ref(todayDate)
const searchQuery = ref('')

const socios = ref([])
const asistenciaMap = ref({}) // { [socioId]: boolean }
const editDrafts = ref({}) // { [socioId]: { categoria, habilitado } }

const categoriasDisponibles = computed(() => getCategoriasDeporte(selectedDeporte.value))
const fechaValida = computed(() => isFechaAsistenciaValida(selectedFecha.value))

const sociosEnCategoriaAsistencia = computed(() => {
  const q = searchQuery.value.trim().toLowerCase()
  return socios.value
    .filter((s) => isSocioHabilitadoDeporte(s))
    .filter((s) => getCategoriaEfectiva(s) === selectedCategoria.value)
    .filter((s) => {
      if (!q) return true
      const txt = `${s.apellido} ${s.nombre} ${s.dni} ${s.codigo}`.toLowerCase()
      return txt.includes(q)
    })
})

const sociosFiltradosCategorias = computed(() => {
  const q = searchQuery.value.trim().toLowerCase()
  return socios.value.filter((s) => {
    if (!q) return true
    const cat = getCategoriaEfectiva(s)
    const txt = `${s.apellido} ${s.nombre} ${s.dni} ${s.codigo} ${cat}`.toLowerCase()
    return txt.includes(q)
  })
})

const presentesCount = computed(() =>
  sociosEnCategoriaAsistencia.value.filter((s) => Boolean(asistenciaMap.value[s.id])).length
)

function getInitials(socio) {
  const a = String(socio?.apellido || '').trim()[0] || ''
  const n = String(socio?.nombre || '').trim()[0] || ''
  return `${a}${n}`.toUpperCase() || '?'
}

function initDrafts(list) {
  const next = {}
  for (const s of list) {
    next[s.id] = {
      categoria: getCategoriaEfectiva(s) || categoriasDisponibles.value[0] || '',
      habilitado: isSocioHabilitadoDeporte(s)
    }
  }
  editDrafts.value = next
}

async function loadSociosDeporte() {
  if (!selectedDeporte.value) {
    socios.value = []
    loading.value = false
    return
  }
  loading.value = true
  errorMessage.value = ''
  try {
    const list = await ManagerDeporteService.listSociosPorDeporte(selectedDeporte.value)
    socios.value = list
    initDrafts(list)

    const cats = getCategoriasDeporte(selectedDeporte.value)
    if (!selectedCategoria.value || !cats.includes(selectedCategoria.value)) {
      const firstWithPlayers = cats.find((c) =>
        list.some((s) => isSocioHabilitadoDeporte(s) && getCategoriaEfectiva(s) === c)
      )
      selectedCategoria.value = firstWithPlayers || cats[0] || ''
    }
    await loadAsistenciasFecha()
  } catch (err) {
    errorMessage.value = err.message || 'No se pudo cargar el padrón deportivo.'
  } finally {
    loading.value = false
  }
}

async function loadAsistenciasFecha() {
  if (!selectedDeporte.value || !selectedCategoria.value || !selectedFecha.value) return
  try {
    const existing = await AsistenciaService.getAsistenciasPorFecha({
      deporte: selectedDeporte.value,
      categoria: selectedCategoria.value,
      fecha: selectedFecha.value
    })
    const nextMap = {}
    for (const s of sociosEnCategoriaAsistencia.value) {
      nextMap[s.id] = Boolean(existing[s.id])
    }
    asistenciaMap.value = nextMap
  } catch (err) {
    errorMessage.value = err.message || 'No se pudieron cargar las asistencias de la fecha.'
  }
}

function togglePresente(socioId) {
  asistenciaMap.value = {
    ...asistenciaMap.value,
    [socioId]: !asistenciaMap.value[socioId]
  }
}

function marcarTodos(valor) {
  const nextMap = { ...asistenciaMap.value }
  for (const s of sociosEnCategoriaAsistencia.value) {
    nextMap[s.id] = valor
  }
  asistenciaMap.value = nextMap
}

async function onGuardarAsistencia() {
  errorMessage.value = ''
  successMessage.value = ''
  if (!fechaValida.value) {
    errorMessage.value = `Solo se permite cargar o modificar asistencia hasta ${MAX_DIAS_ATRAS_ASISTENCIA} días atrás (sin fechas futuras).`
    return
  }
  const registros = sociosEnCategoriaAsistencia.value.map((s) => ({
    socioId: s.id,
    presente: Boolean(asistenciaMap.value[s.id])
  }))
  if (registros.length === 0) {
    errorMessage.value = 'No hay jugadores habilitados en esta categoría para tomar asistencia.'
    return
  }

  savingAsistencia.value = true
  try {
    const res = await AsistenciaService.guardarAsistencias({
      deporte: selectedDeporte.value,
      categoria: selectedCategoria.value,
      fecha: selectedFecha.value,
      registros,
      managerUid: auth.currentUser?.uid || ''
    })
    successMessage.value = `Asistencia guardada para ${res.categoria} (${res.fecha}): ${presentesCount.value}/${res.count} presentes.`
  } catch (err) {
    errorMessage.value = err.message || 'No se pudo guardar la asistencia.'
  } finally {
    savingAsistencia.value = false
  }
}

function aplicarSugerida(socio) {
  const sugerida = calcularCategoriaSugerida(socio.actividadId, socio.nacimiento)
  if (!sugerida) return
  editDrafts.value[socio.id] = {
    ...editDrafts.value[socio.id],
    categoria: sugerida
  }
}

async function onGuardarCategoria(socio) {
  errorMessage.value = ''
  successMessage.value = ''
  const draft = editDrafts.value[socio.id]
  if (!draft) return
  savingSocioId.value = socio.id
  try {
    const updated = await ManagerDeporteService.actualizarCategoriaYHabilitacion(socio, {
      categoria: draft.categoria,
      habilitado: draft.habilitado
    })
    const idx = socios.value.findIndex((x) => x.id === socio.id)
    if (idx !== -1) socios.value[idx] = updated
    successMessage.value = `${updated.apellido}, ${updated.nombre}: ${draft.habilitado ? `habilitado en ${draft.categoria}` : 'deshabilitado para deporte'}.`
    await loadAsistenciasFecha()
  } catch (err) {
    errorMessage.value = err.message || 'No se pudo actualizar la categoría del socio.'
  } finally {
    savingSocioId.value = null
  }
}

watch(selectedDeporte, () => {
  selectedCategoria.value = ''
  loadSociosDeporte()
})

watch([selectedCategoria, selectedFecha], () => {
  if (!loading.value) {
    loadAsistenciasFecha()
  }
})

onMounted(async () => {
  if (auth.currentUser) {
    await loadUserAccess(auth.currentUser)
  }
  if (allowedDeportes.value.length > 0) {
    selectedDeporte.value = allowedDeportes.value[0].id
  } else {
    loading.value = false
  }
})
</script>

<template>
  <section class="min-h-screen bg-slate-50 px-4 py-6 sm:px-6 lg:px-8">
    <div class="mx-auto max-w-5xl space-y-5">
      <header class="flex flex-col gap-3 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:flex-row sm:items-center sm:justify-between">
        <div class="flex items-start gap-3">
          <div class="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-emerald-900 text-white">
            <ClipboardCheck class="h-5 w-5" />
          </div>
          <div>
            <p class="text-xs font-semibold uppercase tracking-wider text-emerald-800">
              Managers y Entrenadores
            </p>
            <h1 class="text-xl font-bold text-slate-900 sm:text-2xl">
              Asistencia y Categorías Deportivas
            </h1>
            <p class="text-sm text-slate-600">
              Armá tus equipos ajustando categorías manualmente y tomá asistencia rápida (hasta {{ MAX_DIAS_ATRAS_ASISTENCIA }} días atrás).
            </p>
          </div>
        </div>
        <div class="flex flex-wrap gap-2">
          <button
            type="button"
            class="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
            @click="loadSociosDeporte"
          >
            <RefreshCw class="h-4 w-4" />
            Actualizar
          </button>
          <RouterLink
            v-if="can(PERMISSIONS.BOOK_MANAGE)"
            to="/book"
            class="inline-flex items-center gap-1.5 rounded-lg border border-emerald-300 bg-emerald-50 px-3 py-2 text-sm font-semibold text-emerald-900 hover:bg-emerald-100"
          >
            <BookOpen class="h-4 w-4" />
            Book
          </RouterLink>
          <RouterLink
            v-if="can(PERMISSIONS.SOCIOS_CREATE)"
            to="/admin/socios"
            class="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
          >
            <UserPlus class="h-4 w-4" />
            Alta / Socios
          </RouterLink>
          <RouterLink
            to="/dashboard"
            class="inline-flex items-center justify-center rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
          >
            Mi Carnet
          </RouterLink>
        </div>
      </header>

      <div
        v-if="allowedDeportes.length === 0 && !loading"
        class="flex items-center gap-2 rounded-xl border border-amber-200 bg-amber-50 px-4 py-4 text-sm text-amber-900"
      >
        <AlertCircle class="h-5 w-5 shrink-0" />
        <span>No tenés deportes asignados en tu perfil de Manager. Pedile a un Administrador que te asigne Rugby o Hockey en <strong>Usuarios y Roles</strong>.</span>
      </div>

      <template v-else>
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

        <!-- Barra de Deporte y Pestañas -->
        <div class="flex flex-col gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:flex-row sm:items-center sm:justify-between">
          <div class="flex flex-wrap items-center gap-2">
            <button
              v-for="dep in allowedDeportes"
              :key="dep.id"
              type="button"
              class="rounded-lg px-3.5 py-2 text-sm font-semibold transition"
              :class="
                selectedDeporte === dep.id
                  ? 'bg-emerald-800 text-white'
                  : 'border border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
              "
              @click="selectedDeporte = dep.id"
            >
              {{ dep.label }}
            </button>
          </div>

          <div class="flex gap-2">
            <button
              type="button"
              class="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg px-3.5 py-2 text-sm font-semibold transition sm:flex-initial"
              :class="
                activeTab === 'asistencia'
                  ? 'bg-slate-900 text-white'
                  : 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
              "
              @click="activeTab = 'asistencia'"
            >
              <Calendar class="h-4 w-4" />
              Asistencia
            </button>
            <button
              type="button"
              class="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg px-3.5 py-2 text-sm font-semibold transition sm:flex-initial"
              :class="
                activeTab === 'categorias'
                  ? 'bg-slate-900 text-white'
                  : 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
              "
              @click="activeTab = 'categorias'"
            >
              <Users class="h-4 w-4" />
              Categorías y Equipos
            </button>
          </div>
        </div>

        <div v-if="loading" class="rounded-2xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
          Cargando jugadores de {{ selectedDeporte }}...
        </div>

        <!-- PESTAÑA 1: TOMA DE ASISTENCIA -->
        <div v-else-if="activeTab === 'asistencia'" class="space-y-4">
          <div class="grid grid-cols-1 gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:grid-cols-3">
            <div>
              <label for="asist-cat" class="mb-1 block text-xs font-semibold text-slate-700">Categoría</label>
              <select
                id="asist-cat"
                v-model="selectedCategoria"
                class="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-emerald-700 focus:outline-none"
              >
                <option v-for="cat in categoriasDisponibles" :key="cat" :value="cat">
                  {{ cat }}
                </option>
              </select>
            </div>
            <div>
              <label for="asist-fecha" class="mb-1 block text-xs font-semibold text-slate-700">
                Fecha (últimos {{ MAX_DIAS_ATRAS_ASISTENCIA }} días)
              </label>
              <input
                id="asist-fecha"
                v-model="selectedFecha"
                type="date"
                :min="minDate"
                :max="todayDate"
                class="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-emerald-700 focus:outline-none"
              />
            </div>
            <div>
              <label for="asist-search" class="mb-1 block text-xs font-semibold text-slate-700">Buscar jugador</label>
              <div class="relative">
                <Search class="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
                <input
                  id="asist-search"
                  v-model="searchQuery"
                  type="text"
                  placeholder="Apellido, nombre o DNI..."
                  class="w-full rounded-lg border border-slate-300 py-2 pl-9 pr-3 text-sm text-slate-900 focus:border-emerald-700 focus:outline-none"
                />
              </div>
            </div>
          </div>

          <div
            v-if="!fechaValida"
            class="flex items-center gap-2 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs font-medium text-amber-900"
          >
            <AlertCircle class="h-4 w-4 shrink-0" />
            <span>La fecha seleccionada está fuera del rango permitido ({{ minDate }} a {{ todayDate }}).</span>
          </div>

          <div class="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 bg-white px-4 py-3">
            <p class="text-sm font-semibold text-slate-800">
              Presentes: <span class="text-emerald-700">{{ presentesCount }}</span> / {{ sociosEnCategoriaAsistencia.length }}
            </p>
            <div class="flex flex-wrap gap-2">
              <button
                type="button"
                class="rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
                @click="marcarTodos(true)"
              >
                Todos presentes
              </button>
              <button
                type="button"
                class="rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
                @click="marcarTodos(false)"
              >
                Limpiar
              </button>
              <button
                type="button"
                :disabled="savingAsistencia || !fechaValida || sociosEnCategoriaAsistencia.length === 0"
                class="inline-flex items-center gap-1.5 rounded-lg bg-emerald-800 px-4 py-1.5 text-xs font-semibold text-white hover:bg-emerald-900 disabled:opacity-50"
                @click="onGuardarAsistencia"
              >
                <Save class="h-4 w-4" />
                {{ savingAsistencia ? 'Guardando...' : 'Guardar asistencia' }}
              </button>
            </div>
          </div>

          <div
            v-if="sociosEnCategoriaAsistencia.length === 0"
            class="rounded-2xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500"
          >
            No hay jugadores habilitados en <strong>{{ selectedCategoria }}</strong> ({{ selectedDeporte }}). Podés reasignar o habilitar jugadores en la pestaña <strong>Categorías y Equipos</strong>.
          </div>

          <div v-else class="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            <button
              v-for="socio in sociosEnCategoriaAsistencia"
              :key="socio.id"
              type="button"
              class="flex items-center justify-between gap-3 rounded-2xl border p-3.5 text-left transition"
              :class="
                asistenciaMap[socio.id]
                  ? 'border-emerald-500 bg-emerald-50/70 shadow-sm'
                  : 'border-slate-200 bg-white hover:bg-slate-50'
              "
              @click="togglePresente(socio.id)"
            >
              <div class="flex items-center gap-3">
                <div class="flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-slate-200 bg-slate-100">
                  <img
                    v-if="socio.fotoAprobada"
                    :src="socio.fotoAprobada"
                    :alt="`${socio.apellido} ${socio.nombre}`"
                    class="h-full w-full object-cover"
                  />
                  <span v-else class="text-sm font-bold text-slate-600">
                    {{ getInitials(socio) }}
                  </span>
                </div>
                <div>
                  <p class="text-sm font-bold text-slate-900">
                    {{ socio.apellido }}, {{ socio.nombre }}
                  </p>
                  <p class="text-xs text-slate-500">
                    N° {{ socio.codigo || 'Pend.' }} • DNI {{ socio.dni || '—' }}
                  </p>
                </div>
              </div>

              <span
                class="inline-flex shrink-0 items-center gap-1 rounded-full px-3 py-1 text-xs font-semibold"
                :class="
                  asistenciaMap[socio.id]
                    ? 'bg-emerald-700 text-white'
                    : 'bg-slate-100 text-slate-600'
                "
              >
                <CheckCircle2 v-if="asistenciaMap[socio.id]" class="h-3.5 w-3.5" />
                <XCircle v-else class="h-3.5 w-3.5" />
                {{ asistenciaMap[socio.id] ? 'Presente' : 'Ausente' }}
              </span>
            </button>
          </div>
        </div>

        <!-- PESTAÑA 2: CATEGORÍAS Y EQUIPOS -->
        <div v-else class="space-y-4">
          <div class="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
            <div class="relative w-full sm:w-80">
              <Search class="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
              <input
                v-model="searchQuery"
                type="text"
                placeholder="Buscar jugador por apellido, nombre, DNI o categoría..."
                class="w-full rounded-lg border border-slate-300 py-2 pl-9 pr-3 text-sm text-slate-900 focus:border-emerald-700 focus:outline-none"
              />
            </div>
          </div>

          <div
            v-if="sociosFiltradosCategorias.length === 0"
            class="rounded-2xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500"
          >
            No hay socios deportivos registrados en {{ selectedDeporte }} (recordá que Colaboradores no participan en deportes).
          </div>

          <div v-else class="grid grid-cols-1 gap-3 md:grid-cols-2">
            <article
              v-for="socio in sociosFiltradosCategorias"
              :key="socio.id"
              class="flex flex-col justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm"
            >
              <div class="flex items-start gap-3">
                <div class="flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-slate-200 bg-slate-100">
                  <img
                    v-if="socio.fotoAprobada"
                    :src="socio.fotoAprobada"
                    :alt="`${socio.apellido} ${socio.nombre}`"
                    class="h-full w-full object-cover"
                  />
                  <span v-else class="text-sm font-bold text-slate-600">
                    {{ getInitials(socio) }}
                  </span>
                </div>
                <div class="min-w-0 flex-1">
                  <p class="truncate text-sm font-bold text-slate-900">
                    {{ socio.apellido }}, {{ socio.nombre }}
                  </p>
                  <p class="text-xs text-slate-500">
                    Nac.: {{ extractBirthYear(socio.nacimiento) || 'Sin fecha' }} • Sugerida:
                    <strong class="text-emerald-800">
                      {{ calcularCategoriaSugerida(socio.actividadId, socio.nacimiento) || 'Sin calcular' }}
                    </strong>
                  </p>
                </div>
              </div>

              <div v-if="editDrafts[socio.id]" class="space-y-2.5 border-t border-slate-100 pt-3">
                <div class="flex gap-2">
                  <select
                    v-model="editDrafts[socio.id].categoria"
                    class="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-sm text-slate-900 focus:border-emerald-700 focus:outline-none"
                  >
                    <option v-for="cat in categoriasDisponibles" :key="cat" :value="cat">
                      {{ cat }}
                    </option>
                  </select>
                  <button
                    type="button"
                    class="inline-flex shrink-0 items-center gap-1 rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
                    title="Restaurar categoría sugerida por nacimiento"
                    @click="aplicarSugerida(socio)"
                  >
                    <RotateCcw class="h-3.5 w-3.5" />
                    Sugerida
                  </button>
                </div>

                <div class="flex items-center justify-between gap-2">
                  <label class="inline-flex cursor-pointer items-center gap-2 text-xs font-medium text-slate-800">
                    <input
                      v-model="editDrafts[socio.id].habilitado"
                      type="checkbox"
                      class="h-4 w-4 rounded border-slate-300 text-emerald-700"
                    />
                    Habilitado en el equipo
                  </label>

                  <button
                    type="button"
                    :disabled="savingSocioId === socio.id"
                    class="inline-flex items-center gap-1.5 rounded-lg bg-emerald-800 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-emerald-900 disabled:opacity-50"
                    @click="onGuardarCategoria(socio)"
                  >
                    <Save class="h-3.5 w-3.5" />
                    {{ savingSocioId === socio.id ? 'Guardando...' : 'Guardar' }}
                  </button>
                </div>
              </div>
            </article>
          </div>
        </div>
      </template>
    </div>
  </section>
</template>
