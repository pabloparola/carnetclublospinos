<script setup>
import { computed, onMounted, ref } from 'vue'
import { RouterLink } from 'vue-router'
import { auth } from '@/firebase'
import {
  UsersRound,
  Plus,
  UserPlus,
  UserMinus,
  Trash2,
  Save,
  RefreshCw,
  Search,
  AlertCircle,
  CheckCircle2,
  Wallet,
  Users
} from 'lucide-vue-next'
import { PERMISSIONS } from '@/services/auth/permissions'
import { useUserAccess } from '@/stores/user/useUserAccess'
import { SocioService } from '@/modules/carnet/services/SocioService'
import { TarifaService } from '@/modules/caja/services/TarifaService'
import { GrupoFamiliarService } from '../services/GrupoFamiliarService'
import {
  calcularCuotaGrupoFamiliar,
  formatARS,
  getPlanPagoLabel,
  normalizePlanPago
} from '@/modules/caja/utils/cuotasCalculator'

const { can, loadUserAccess } = useUserAccess()

const loading = ref(true)
const saving = ref(false)
const errorMessage = ref('')
const successMessage = ref('')

const socios = ref([])
const grupos = ref([])
const tarifasMap = ref({})

const searchGrupo = ref('')
const searchAsociado = ref('')

// Formulario de creación/edición
const editingGrupoId = ref(null)
const formNombre = ref('')
const formTitularId = ref('')
const formAsociadosIds = ref([])

const sociosById = computed(() => {
  const map = new Map()
  for (const s of socios.value) {
    if (s?.id) map.set(s.id, s)
  }
  return map
})

const filteredGrupos = computed(() => {
  const q = searchGrupo.value.trim().toLowerCase()
  if (!q) return grupos.value
  return grupos.value.filter((g) => {
    const integrantesTxt = (g.integrantesIds || [])
      .map((id) => sociosById.value.get(id))
      .filter(Boolean)
      .map((s) => `${s.apellido} ${s.nombre} ${s.dni} ${s.codigo}`)
      .join(' ')
    return `${g.nombre} ${g.titularNombre} ${integrantesTxt}`.toLowerCase().includes(q)
  })
})

/**
 * Socios elegibles como cabeza (titular):
 * - No están rechazados ni dados de baja.
 * - No pertenecen a otro grupo familiar (y si editamos un grupo, solo el titular actual o socios libres).
 * - No están ya seleccionados en la lista de asociados del formulario actual.
 */
const candidatosTitular = computed(() => {
  const asocSet = new Set(formAsociadosIds.value)
  return socios.value
    .filter((s) => s.estado !== 'rechazado' && s.estado !== 'baja')
    .filter((s) => !asocSet.has(s.id))
    .filter((s) => {
      if (!s.grupoFamiliarId) return true
      return Boolean(
        editingGrupoId.value &&
          s.grupoFamiliarId === editingGrupoId.value &&
          s.grupoFamiliarRol === 'titular'
      )
    })
    .sort((a, b) =>
      `${a.apellido || ''} ${a.nombre || ''}`.localeCompare(`${b.apellido || ''} ${b.nombre || ''}`, 'es')
    )
})

/**
 * Socios elegibles para asociar al grupo:
 * - No están rechazados ni dados de baja.
 * - Distintos del titular elegido y no duplicados en formAsociadosIds.
 * - No pertenecen a ningún otro grupo familiar (ni como titular ni como asociado).
 */
const candidatosAsociado = computed(() => {
  const asocSet = new Set(formAsociadosIds.value)
  const q = searchAsociado.value.trim().toLowerCase()
  return socios.value
    .filter((s) => s.estado !== 'rechazado' && s.estado !== 'baja')
    .filter((s) => s.id !== formTitularId.value && !asocSet.has(s.id))
    .filter((s) => {
      if (!s.grupoFamiliarId) return true
      return Boolean(
        editingGrupoId.value &&
          s.grupoFamiliarId === editingGrupoId.value &&
          s.grupoFamiliarRol === 'asociado'
      )
    })
    .filter((s) => {
      if (!q) return true
      return `${s.apellido} ${s.nombre} ${s.dni} ${s.codigo} ${s.actividadId}`.toLowerCase().includes(q)
    })
    .sort((a, b) =>
      `${a.apellido || ''} ${a.nombre || ''}`.localeCompare(`${b.apellido || ''} ${b.nombre || ''}`, 'es')
    )
})

const titularSeleccionado = computed(() => sociosById.value.get(formTitularId.value) || null)

const asociadosSeleccionados = computed(() =>
  formAsociadosIds.value.map((id) => sociosById.value.get(id)).filter(Boolean)
)

const simulacionCuota = computed(() => {
  if (!titularSeleccionado.value) return null
  const ef = calcularCuotaGrupoFamiliar({
    titular: titularSeleccionado.value,
    asociados: asociadosSeleccionados.value,
    tarifasMap: tarifasMap.value,
    metodoPago: 'EFECTIVO_TRANSFERENCIA'
  })
  const tc = calcularCuotaGrupoFamiliar({
    titular: titularSeleccionado.value,
    asociados: asociadosSeleccionados.value,
    tarifasMap: tarifasMap.value,
    metodoPago: 'TARJETA_CREDITO'
  })
  return {
    ...ef,
    totalEfectivo: ef.totalFinal,
    totalTarjeta: tc.totalFinal,
    planTitular: normalizePlanPago(titularSeleccionado.value.planPago)
  }
})

function calcularResumenGrupo(grupo) {
  const titular = sociosById.value.get(grupo.titularSocioId)
  if (!titular) return null
  const asociados = (grupo.asociadosIds || [])
    .map((id) => sociosById.value.get(id))
    .filter(Boolean)
  return calcularCuotaGrupoFamiliar({
    titular,
    asociados,
    tarifasMap: tarifasMap.value
  })
}

async function loadData() {
  loading.value = true
  errorMessage.value = ''
  try {
    const [sociosList, gruposList, tMap] = await Promise.all([
      SocioService.list(),
      GrupoFamiliarService.list(),
      TarifaService.getTarifasMap()
    ])
    socios.value = sociosList
    grupos.value = gruposList
    tarifasMap.value = tMap
  } catch (err) {
    errorMessage.value = err.message || 'No se pudieron cargar los grupos familiares.'
  } finally {
    loading.value = false
  }
}

function iniciarNuevoGrupo() {
  editingGrupoId.value = null
  formNombre.value = ''
  formTitularId.value = ''
  formAsociadosIds.value = []
  searchAsociado.value = ''
  errorMessage.value = ''
  successMessage.value = ''
}

function seleccionarGrupo(grupo) {
  editingGrupoId.value = grupo.id
  formNombre.value = grupo.nombre || ''
  formTitularId.value = grupo.titularSocioId || ''
  formAsociadosIds.value = Array.isArray(grupo.asociadosIds) ? [...grupo.asociadosIds] : []
  searchAsociado.value = ''
  errorMessage.value = ''
  successMessage.value = ''
}

function agregarAsociado(socioId) {
  if (!socioId || socioId === formTitularId.value) return
  if (!formAsociadosIds.value.includes(socioId)) {
    formAsociadosIds.value = [...formAsociadosIds.value, socioId]
  }
}

function quitarAsociado(socioId) {
  formAsociadosIds.value = formAsociadosIds.value.filter((id) => id !== socioId)
}

async function onGuardarGrupo() {
  errorMessage.value = ''
  successMessage.value = ''
  if (!formTitularId.value) {
    errorMessage.value = 'Debés seleccionar un socio principal (cabeza del grupo familiar).'
    return
  }

  saving.value = true
  try {
    const saved = await GrupoFamiliarService.saveGrupo({
      id: editingGrupoId.value,
      nombre: formNombre.value,
      titularSocioId: formTitularId.value,
      asociadosIds: formAsociadosIds.value
    })
    await loadData()
    const refreshed = grupos.value.find((g) => g.id === saved.id)
    if (refreshed) seleccionarGrupo(refreshed)
    successMessage.value = `Grupo familiar "${saved.nombre}" guardado correctamente (${saved.integrantesIds.length} integrante/s).`
  } catch (err) {
    errorMessage.value = err.message || 'No se pudo guardar el grupo familiar.'
  } finally {
    saving.value = false
  }
}

async function onDisolverGrupo() {
  if (!editingGrupoId.value) return
  const ok = window.confirm(
    `¿Seguro que querés disolver el grupo "${formNombre.value}"? Todos sus integrantes quedarán liberados para facturación individual.`
  )
  if (!ok) return

  errorMessage.value = ''
  successMessage.value = ''
  saving.value = true
  try {
    await GrupoFamiliarService.disolverGrupo(editingGrupoId.value)
    iniciarNuevoGrupo()
    await loadData()
    successMessage.value = 'Grupo familiar disuelto. Todos los integrantes fueron liberados.'
  } catch (err) {
    errorMessage.value = err.message || 'No se pudo disolver el grupo familiar.'
  } finally {
    saving.value = false
  }
}

onMounted(async () => {
  if (auth.currentUser) {
    await loadUserAccess(auth.currentUser)
  }
  await loadData()
})
</script>

<template>
  <section class="min-h-screen bg-slate-50 px-4 py-6 sm:px-6 lg:px-8">
    <div class="mx-auto max-w-6xl space-y-5">
      <header class="flex flex-col gap-3 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:flex-row sm:items-center sm:justify-between">
        <div class="flex items-start gap-3">
          <div class="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-emerald-900 text-white">
            <UsersRound class="h-5 w-5" />
          </div>
          <div>
            <p class="text-xs font-semibold uppercase tracking-wider text-emerald-800">
              Socios • Facturación Familiar
            </p>
            <h1 class="text-xl font-bold text-slate-900 sm:text-2xl">
              Grupos Familiares
            </h1>
            <p class="text-sm text-slate-600">
              Vinculá un socio principal (cabeza) con sus socios asociados. Cada integrante conserva su actividad y la facturación se centraliza solo en el titular.
            </p>
          </div>
        </div>
        <div class="flex flex-wrap gap-2">
          <button
            type="button"
            class="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
            @click="loadData"
          >
            <RefreshCw class="h-4 w-4" />
            Actualizar
          </button>
          <RouterLink
            v-if="can(PERMISSIONS.CUOTAS_MANAGE)"
            to="/caja"
            class="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
          >
            <Wallet class="h-4 w-4" />
            Caja
          </RouterLink>
          <RouterLink
            v-if="can(PERMISSIONS.SOCIOS_CREATE)"
            to="/admin/socios"
            class="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
          >
            <Users class="h-4 w-4" />
            Socios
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
        Cargando grupos familiares y socios...
      </div>

      <div v-else class="grid grid-cols-1 gap-5 lg:grid-cols-12">
        <!-- Lista de grupos existentes -->
        <div class="space-y-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm lg:col-span-5">
          <div class="flex items-center justify-between gap-2">
            <h2 class="text-sm font-bold text-slate-900">
              Grupos armados ({{ grupos.length }})
            </h2>
            <button
              type="button"
              class="inline-flex items-center gap-1 rounded-lg bg-emerald-800 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-900"
              @click="iniciarNuevoGrupo"
            >
              <Plus class="h-3.5 w-3.5" />
              Nuevo grupo
            </button>
          </div>

          <div class="relative">
            <Search class="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
            <input
              v-model="searchGrupo"
              type="text"
              placeholder="Buscar por familia, titular o DNI..."
              class="w-full rounded-lg border border-slate-300 py-2 pl-9 pr-3 text-xs text-slate-900 focus:border-emerald-700 focus:outline-none"
            />
          </div>

          <div v-if="filteredGrupos.length === 0" class="rounded-xl border border-slate-200 p-6 text-center text-xs text-slate-500">
            Todavía no hay grupos familiares registrados.
          </div>

          <div v-else class="max-h-[60vh] space-y-2 overflow-y-auto pr-1">
            <button
              v-for="g in filteredGrupos"
              :key="g.id"
              type="button"
              class="w-full rounded-xl border p-3 text-left transition"
              :class="
                editingGrupoId === g.id
                  ? 'border-emerald-600 bg-emerald-50'
                  : 'border-slate-200 bg-white hover:bg-slate-50'
              "
              @click="seleccionarGrupo(g)"
            >
              <div class="flex items-center justify-between gap-2">
                <p class="truncate text-sm font-bold text-slate-900">{{ g.nombre }}</p>
                <span class="shrink-0 rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-semibold text-emerald-900">
                  {{ (g.integrantesIds || []).length }} int.
                </span>
              </div>
              <p class="mt-0.5 text-xs text-slate-600">
                Titular: <strong>{{ g.titularNombre }}</strong> (N° {{ g.titularCodigo || '—' }})
              </p>
              <p v-if="calcularResumenGrupo(g)" class="mt-1 text-[11px] font-semibold text-emerald-800">
                Cuota vigente: {{ formatARS(calcularResumenGrupo(g).totalFinal) }}
                <span class="font-normal text-slate-500">
                  (Base {{ formatARS(calcularResumenGrupo(g).baseGrupo) }} + Adic. {{ formatARS(calcularResumenGrupo(g).totalAdicionales) }})
                </span>
              </p>
            </button>
          </div>
        </div>

        <!-- Formulario de creación / edición -->
        <div class="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm lg:col-span-7">
          <div class="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
            <div>
              <h2 class="text-base font-bold text-slate-900">
                {{ editingGrupoId ? `Editando: ${formNombre || 'Grupo Familiar'}` : 'Nuevo Grupo Familiar' }}
              </h2>
              <p class="text-xs text-slate-500">
                Regla de exclusividad: un socio que ya integra un grupo familiar no puede ser titular ni asociado de otro.
              </p>
            </div>
            <button
              v-if="editingGrupoId"
              type="button"
              :disabled="saving"
              class="inline-flex items-center gap-1 rounded-lg border border-red-200 bg-red-50 px-3 py-1.5 text-xs font-semibold text-red-700 hover:bg-red-100 disabled:opacity-50"
              @click="onDisolverGrupo"
            >
              <Trash2 class="h-3.5 w-3.5" />
              Disolver grupo
            </button>
          </div>

          <div class="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label class="mb-1 block text-xs font-semibold text-slate-700">
                Nombre del grupo (opcional)
              </label>
              <input
                v-model="formNombre"
                type="text"
                placeholder="Ej.: FAMILIA PAROLA"
                class="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs uppercase text-slate-900 focus:border-emerald-700 focus:outline-none"
              />
            </div>
            <div>
              <label class="mb-1 block text-xs font-semibold text-slate-700">
                Socio principal (Cabeza / Titular) *
              </label>
              <select
                v-model="formTitularId"
                class="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-900 focus:border-emerald-700 focus:outline-none"
              >
                <option value="">Seleccioná socio titular (solo socios libres)</option>
                <option v-for="s in candidatosTitular" :key="s.id" :value="s.id">
                  {{ s.apellido }}, {{ s.nombre }} — DNI {{ s.dni }} ({{ s.actividadId || 'Sin act.' }})
                </option>
              </select>
            </div>
          </div>

          <!-- Asociados actuales -->
          <div class="space-y-2">
            <p class="text-xs font-bold uppercase tracking-wide text-slate-600">
              Socios asociados al grupo ({{ asociadosSeleccionados.length }})
            </p>
            <div
              v-if="asociadosSeleccionados.length === 0"
              class="rounded-xl border border-dashed border-slate-300 p-4 text-center text-xs text-slate-500"
            >
              Agregá los socios integrantes desde la lista de socios disponibles debajo.
            </div>
            <div v-else class="space-y-1.5">
              <div
                v-for="asoc in asociadosSeleccionados"
                :key="asoc.id"
                class="flex items-center justify-between gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs"
              >
                <div>
                  <p class="font-bold text-slate-900">
                    {{ asoc.apellido }}, {{ asoc.nombre }}
                    <span class="ml-1 rounded-full bg-sky-100 px-2 py-0.5 text-[10px] font-semibold text-sky-900">
                      {{ asoc.actividadId || 'Sin actividad' }}
                    </span>
                  </p>
                  <p class="text-[11px] text-slate-500">
                    N° {{ asoc.codigo || 'Pend.' }} • DNI {{ asoc.dni }} • Estado: {{ asoc.estado }}
                  </p>
                </div>
                <button
                  type="button"
                  class="inline-flex items-center gap-1 rounded-lg border border-red-200 bg-white px-2.5 py-1 text-[11px] font-semibold text-red-700 hover:bg-red-50"
                  @click="quitarAsociado(asoc.id)"
                >
                  <UserMinus class="h-3.5 w-3.5" />
                  Quitar
                </button>
              </div>
            </div>
          </div>

          <!-- Agregar socios disponibles -->
          <div class="space-y-2 rounded-xl border border-slate-200 bg-slate-50/70 p-3.5">
            <p class="text-xs font-bold text-slate-800">Agregar socio disponible al grupo</p>
            <input
              v-model="searchAsociado"
              type="text"
              placeholder="Buscar socio libre por apellido, DNI o N°..."
              class="w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs text-slate-900"
            />
            <div class="max-h-40 space-y-1 overflow-y-auto pr-1">
              <div
                v-for="cand in candidatosAsociado.slice(0, 20)"
                :key="cand.id"
                class="flex items-center justify-between gap-2 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs"
              >
                <div class="min-w-0">
                  <p class="truncate font-semibold text-slate-900">
                    {{ cand.apellido }}, {{ cand.nombre }}
                  </p>
                  <p class="text-[11px] text-slate-500">
                    N° {{ cand.codigo || 'Pend.' }} • DNI {{ cand.dni }} • {{ cand.actividadId || 'Sin act.' }}
                  </p>
                </div>
                <button
                  type="button"
                  class="inline-flex shrink-0 items-center gap-1 rounded-lg border border-emerald-700 bg-emerald-50 px-2.5 py-1 text-[11px] font-semibold text-emerald-900 hover:bg-emerald-100"
                  @click="agregarAsociado(cand.id)"
                >
                  <UserPlus class="h-3.5 w-3.5" />
                  Asociar
                </button>
              </div>
              <p v-if="candidatosAsociado.length === 0" class="py-2 text-center text-[11px] text-slate-500">
                No hay otros socios libres disponibles.
              </p>
            </div>
          </div>

          <!-- Simulación de cuota familiar -->
          <div
            v-if="simulacionCuota"
            class="space-y-2 rounded-xl border border-emerald-200 bg-emerald-50/60 p-4 text-xs"
          >
            <div class="flex flex-wrap items-center justify-between gap-2">
              <p class="font-bold uppercase tracking-wide text-emerald-900">
                Cálculo de Cuota Familiar (se factura solo al titular)
              </p>
              <span class="rounded-full bg-white px-2.5 py-0.5 text-[11px] font-semibold text-emerald-900 border border-emerald-200">
                Plan del titular: {{ getPlanPagoLabel(simulacionCuota.planTitular) }}
              </span>
            </div>
            <div class="space-y-1 text-slate-700">
              <p>
                <strong>Base Grupo Familiar:</strong> {{ formatARS(simulacionCuota.baseGrupo) }}
              </p>
              <div v-for="det in simulacionCuota.detalleGrupoFamiliar" :key="det.socioId" class="flex justify-between text-[11px]">
                <span>
                  • {{ det.socioNombre }} ({{ det.rol === 'titular' ? 'Titular' : 'Asociado' }} — {{ det.tarifaNombre }})
                </span>
                <span class="font-semibold">
                  {{ det.adicional > 0 ? `+ ${formatARS(det.adicional)}` : '$ 0 (sin adicional)' }}
                </span>
              </div>
            </div>
            <div class="flex flex-wrap items-center justify-between gap-2 border-t border-emerald-200 pt-2">
              <p class="text-sm font-extrabold text-emerald-950">
                Efectivo/Transf.: {{ formatARS(simulacionCuota.totalEfectivo) }}
              </p>
              <p class="text-xs font-bold text-emerald-800">
                Tarjeta (-10%): {{ formatARS(simulacionCuota.totalTarjeta) }}
              </p>
            </div>
          </div>

          <div class="flex justify-end gap-2 pt-2">
            <button
              type="button"
              class="rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              @click="iniciarNuevoGrupo"
            >
              Limpiar
            </button>
            <button
              type="button"
              :disabled="saving || !formTitularId"
              class="inline-flex items-center gap-1.5 rounded-xl bg-emerald-800 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-900 disabled:opacity-50"
              @click="onGuardarGrupo"
            >
              <Save class="h-4 w-4" />
              {{ saving ? 'Guardando...' : 'Guardar Grupo Familiar' }}
            </button>
          </div>
        </div>
      </div>
    </div>
  </section>
</template>
