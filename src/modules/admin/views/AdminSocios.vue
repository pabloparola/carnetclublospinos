<script setup>
import { computed, onMounted, ref } from 'vue'
import { RouterLink } from 'vue-router'
import { onAuthStateChanged } from 'firebase/auth'
import { auth } from '@/firebase'
import {
  Users,
  CheckCircle2,
  XCircle,
  Camera,
  Search,
  Sparkles,
  AlertCircle,
  RefreshCw,
  Mail,
  Pencil,
  Trash2,
  UserMinus,
  UserPlus,
  ClipboardCheck,
  Wallet,
  ShieldCheck,
  Database,
  KeyRound,
  Image as ImageIcon,
  BookOpen,
  UsersRound,
  QrCode,
  X
} from 'lucide-vue-next'
import { AdminSocioService, INITIAL_SOCIO_NUMBER } from '../services/AdminSocioService'
import { ACTIVIDADES_PRINCIPALES, esColaborador } from '@/modules/carnet/constants/actividades'
import { METODOS_PAGO, normalizePlanPago } from '@/modules/caja/utils/cuotasCalculator'
import { PERMISSIONS } from '@/services/auth/permissions'
import { useUserAccess } from '@/stores/user/useUserAccess'

const { can, deportesAsignados, loadUserAccess } = useUserAccess()

const availableActividadesForCreate = computed(() => {
  if (can(PERMISSIONS.SOCIOS_MANAGE)) {
    return ACTIVIDADES_PRINCIPALES
  }
  const assigned = deportesAsignados.value.map((d) => String(d || '').toUpperCase())
  return ACTIVIDADES_PRINCIPALES.filter(
    (a) => a.codigo === 'COLABORADOR' || assigned.includes(a.codigo)
  )
})

const currentUser = ref(auth.currentUser)
const loading = ref(true)
const busyId = ref(null)
const errorMessage = ref('')
const successMessage = ref('')

const socios = ref([])
const siguienteNumero = ref(INITIAL_SOCIO_NUMBER)
const activeTab = ref('pendientes') // 'pendientes' | 'fotos' | 'activos' | 'todos'
const searchQuery = ref('')
const codigoInputs = ref({})
const showCreateModal = ref(false)
const createForm = ref({
  nombre: '',
  apellido: '',
  dni: '',
  nacimiento: '',
  mail: '',
  telefono: '',
  actividadId: '',
  codigo: '',
  estado: 'activo',
  password: ''
})

const editingSocio = ref(null)
const editForm = ref({
  nombre: '',
  apellido: '',
  dni: '',
  nacimiento: '',
  mail: '',
  telefono: '',
  actividadId: '',
  codigo: '',
  estado: 'pendiente_aprobacion'
})

const filteredSocios = computed(() => {
  const q = searchQuery.value.trim().toLowerCase()
  return socios.value
    .filter((s) => {
      if (activeTab.value === 'pendientes') return s.estado === 'pendiente_aprobacion'
      if (activeTab.value === 'fotos') return Boolean(s.foto && s.foto !== s.fotoAprobada)
      if (activeTab.value === 'activos') return s.estado === 'activo'
      if (activeTab.value === 'bajas') return s.estado === 'baja'
      return true
    })
    .filter((s) => {
      if (!q) return true
      const text = `${s.nombre} ${s.apellido} ${s.dni} ${s.mail} ${s.codigo}`.toLowerCase()
      return text.includes(q)
    })
})

const counts = computed(() => ({
  pendientes: socios.value.filter((s) => s.estado === 'pendiente_aprobacion').length,
  fotos: socios.value.filter((s) => Boolean(s.foto && s.foto !== s.fotoAprobada)).length,
  activos: socios.value.filter((s) => s.estado === 'activo').length,
  bajas: socios.value.filter((s) => s.estado === 'baja').length,
  todos: socios.value.length
}))

async function loadSocios() {
  loading.value = true
  errorMessage.value = ''
  try {
    if (!auth.currentUser) {
      socios.value = []
      return
    }
    const list = await AdminSocioService.listSocios()
    socios.value = list
    const nextNum = await AdminSocioService.getSiguienteNumero(list)
    siguienteNumero.value = nextNum
    for (const s of list) {
      if (!(s.id in codigoInputs.value) || !s.codigo) {
        codigoInputs.value[s.id] = s.codigo || String(nextNum)
      }
    }
  } catch (err) {
    errorMessage.value = err.message || 'No se pudieron cargar los socios.'
  } finally {
    loading.value = false
  }
}

async function sugerirCodigo(socio) {
  const nextNum = await AdminSocioService.getSiguienteNumero(socios.value)
  siguienteNumero.value = nextNum
  codigoInputs.value[socio.id] = String(nextNum)
}

async function onAprobar(socio) {
  errorMessage.value = ''
  successMessage.value = ''
  busyId.value = socio.id
  try {
    const codigo = codigoInputs.value[socio.id]
    const updated = await AdminSocioService.aprobarRegistro(socio.id, codigo)
    const idx = socios.value.findIndex((x) => x.id === socio.id)
    if (idx !== -1) socios.value[idx] = updated
    const nextNum = await AdminSocioService.getSiguienteNumero(socios.value)
    siguienteNumero.value = nextNum
    for (const s of socios.value) {
      if (!s.codigo && s.id !== socio.id) {
        codigoInputs.value[s.id] = String(nextNum)
      }
    }
    successMessage.value = `Socio ${updated.nombre} ${updated.apellido} aprobado con número ${updated.codigo}. Próximo sugerido: ${nextNum}.`
  } catch (err) {
    errorMessage.value = err.message || 'No se pudo aprobar el socio.'
  } finally {
    busyId.value = null
  }
}

async function onRechazar(socio) {
  const motivo = window.prompt(`Motivo del rechazo para ${socio.nombre} ${socio.apellido} (opcional):`, '')
  if (motivo === null) return
  errorMessage.value = ''
  successMessage.value = ''
  busyId.value = socio.id
  try {
    const updated = await AdminSocioService.rechazarRegistro(socio.id, motivo)
    const idx = socios.value.findIndex((x) => x.id === socio.id)
    if (idx !== -1) socios.value[idx] = updated
    successMessage.value = `Registración de ${updated.nombre} ${updated.apellido} marcada como rechazada.`
  } catch (err) {
    errorMessage.value = err.message || 'No se pudo rechazar la registración.'
  } finally {
    busyId.value = null
  }
}

async function onAprobarFoto(socio) {
  errorMessage.value = ''
  successMessage.value = ''
  busyId.value = socio.id
  try {
    const updated = await AdminSocioService.aprobarFoto(socio.id, socio.foto)
    const idx = socios.value.findIndex((x) => x.id === socio.id)
    if (idx !== -1) socios.value[idx] = updated
    successMessage.value = `Foto de carnet aprobada para ${updated.nombre} ${updated.apellido}.`
  } catch (err) {
    errorMessage.value = err.message || 'No se pudo aprobar la foto.'
  } finally {
    busyId.value = null
  }
}

async function onRechazarFoto(socio) {
  const motivo = window.prompt(`Motivo del rechazo de foto para ${socio.nombre} ${socio.apellido} (opcional):`, '')
  if (motivo === null) return
  errorMessage.value = ''
  successMessage.value = ''
  busyId.value = socio.id
  try {
    const updated = await AdminSocioService.rechazarFoto(socio.id, motivo)
    const idx = socios.value.findIndex((x) => x.id === socio.id)
    if (idx !== -1) socios.value[idx] = updated
    successMessage.value = `Foto rechazada para ${updated.nombre} ${updated.apellido}.`
  } catch (err) {
    errorMessage.value = err.message || 'No se pudo rechazar la foto.'
  } finally {
    busyId.value = null
  }
}

function abrirCreacion() {
  errorMessage.value = ''
  successMessage.value = ''
  const canActivate = can(PERMISSIONS.SOCIOS_MANAGE)
  const firstAct = availableActividadesForCreate.value[0]?.codigo || ''
  createForm.value = {
    nombre: '',
    apellido: '',
    dni: '',
    nacimiento: '',
    mail: '',
    telefono: '',
    actividadId: firstAct,
    planPago: 'EFECTIVO_TRANSFERENCIA',
    codigo: canActivate ? String(siguienteNumero.value) : '',
    estado: canActivate ? 'activo' : 'pendiente_aprobacion',
    password: ''
  }
  showCreateModal.value = true
}

function cerrarCreacion() {
  showCreateModal.value = false
}

async function onCrearSocio() {
  errorMessage.value = ''
  successMessage.value = ''
  busyId.value = '__create__'
  try {
    const created = await AdminSocioService.crearSocio(createForm.value)
    socios.value.unshift(created)
    const nextNum = await AdminSocioService.getSiguienteNumero(socios.value)
    siguienteNumero.value = nextNum
    codigoInputs.value[created.id] = created.codigo || String(nextNum)
    for (const s of socios.value) {
      if (!s.codigo && s.id !== created.id) {
        codigoInputs.value[s.id] = String(nextNum)
      }
    }
    successMessage.value = `Socio ${created.nombre} ${created.apellido} dado de alta correctamente${created.codigo ? ` con número ${created.codigo}` : ' (pendiente de aprobación)'}.`
    cerrarCreacion()
  } catch (err) {
    errorMessage.value = err.message || 'No se pudo dar de alta el socio.'
  } finally {
    busyId.value = null
  }
}

function abrirEdicion(socio) {
  editingSocio.value = socio
  editForm.value = {
    nombre: socio.nombre || '',
    apellido: socio.apellido || '',
    dni: socio.dni || '',
    nacimiento: socio.nacimiento || '',
    mail: socio.mail || '',
    telefono: socio.telefono || '',
    actividadId: socio.actividadId || '',
    planPago: normalizePlanPago(socio.planPago),
    codigo: socio.codigo || '',
    estado: socio.estado || 'pendiente_aprobacion'
  }
}

function cerrarEdicion() {
  editingSocio.value = null
}

async function onGuardarEdicion() {
  if (!editingSocio.value) return
  errorMessage.value = ''
  successMessage.value = ''
  busyId.value = editingSocio.value.id
  try {
    const updated = await AdminSocioService.actualizarSocio(editingSocio.value.id, editForm.value)
    const idx = socios.value.findIndex((x) => x.id === updated.id)
    if (idx !== -1) socios.value[idx] = updated
    codigoInputs.value[updated.id] = updated.codigo || String(siguienteNumero.value)
    siguienteNumero.value = await AdminSocioService.getSiguienteNumero(socios.value)
    successMessage.value = `Datos de ${updated.nombre} ${updated.apellido} actualizados correctamente.`
    cerrarEdicion()
  } catch (err) {
    errorMessage.value = err.message || 'No se pudieron guardar los cambios.'
  } finally {
    busyId.value = null
  }
}

async function onDarDeBaja(socio) {
  const motivo = window.prompt(
    `Motivo de la baja de ${socio.nombre} ${socio.apellido} (conserva el historial):`,
    ''
  )
  if (motivo === null) return
  errorMessage.value = ''
  successMessage.value = ''
  busyId.value = socio.id
  try {
    const updated = await AdminSocioService.darDeBajaSocio(socio.id, motivo)
    const idx = socios.value.findIndex((x) => x.id === socio.id)
    if (idx !== -1) socios.value[idx] = updated
    successMessage.value = `Socio ${updated.nombre} ${updated.apellido} dado de baja (baja lógica).`
  } catch (err) {
    errorMessage.value = err.message || 'No se pudo dar de baja al socio.'
  } finally {
    busyId.value = null
  }
}

async function onEliminarSocio(socio) {
  const confirmado = window.confirm(
    `¿Seguro que querés eliminar al socio ${socio.nombre} ${socio.apellido} (DNI ${socio.dni || '—'})? Esta acción no se puede deshacer.`
  )
  if (!confirmado) return
  errorMessage.value = ''
  successMessage.value = ''
  busyId.value = socio.id
  try {
    await AdminSocioService.eliminarSocio(socio.id)
    socios.value = socios.value.filter((x) => x.id !== socio.id)
    delete codigoInputs.value[socio.id]
    siguienteNumero.value = await AdminSocioService.getSiguienteNumero(socios.value)
    successMessage.value = `Socio ${socio.nombre} ${socio.apellido} eliminado.`
  } catch (err) {
    errorMessage.value = err.message || 'No se pudo eliminar el socio.'
  } finally {
    busyId.value = null
  }
}

onMounted(() => {
  onAuthStateChanged(auth, async (user) => {
    currentUser.value = user
    if (user) {
      await loadUserAccess(user)
    }
    loadSocios()
  })
})
</script>

<template>
  <section class="min-h-screen bg-slate-50 px-4 py-6 sm:px-6 lg:px-8">
    <div class="mx-auto max-w-6xl space-y-6">
      <header class="flex flex-col gap-3 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:flex-row sm:items-center sm:justify-between">
        <div class="flex items-start gap-3">
          <div class="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-emerald-900 text-white">
            <Users class="h-5 w-5" />
          </div>
          <div>
            <p class="text-xs font-semibold uppercase tracking-wider text-emerald-800">
              Administración • Socios
            </p>
            <h1 class="text-xl font-bold text-slate-900 sm:text-2xl">
              Aprobación de Socios y Fotos
            </h1>
            <p class="text-sm text-slate-600">
              Asigná el número único de socio (desde {{ INITIAL_SOCIO_NUMBER }}) para habilitar el carnet digital y revisá las fotos cargadas.
            </p>
          </div>
        </div>
        <div class="flex flex-wrap items-center gap-2">
          <span class="rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-xs font-semibold text-emerald-900">
            Próximo N°: {{ siguienteNumero }}
          </span>
          <button
            v-if="can(PERMISSIONS.SOCIOS_CREATE)"
            type="button"
            class="inline-flex items-center gap-1.5 rounded-lg bg-emerald-800 px-3.5 py-2 text-sm font-semibold text-white hover:bg-emerald-900"
            @click="abrirCreacion"
          >
            <UserPlus class="h-4 w-4" />
            Nuevo Socio
          </button>
          <button
            type="button"
            class="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
            @click="loadSocios"
          >
            <RefreshCw class="h-4 w-4" />
            Actualizar
          </button>
          <RouterLink
            v-if="can(PERMISSIONS.BOOK_MANAGE)"
            to="/book"
            class="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
          >
            <BookOpen class="h-4 w-4" />
            Book
          </RouterLink>
          <RouterLink
            v-if="can(PERMISSIONS.CARNET_VALIDATE)"
            to="/porteria"
            class="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
          >
            <QrCode class="h-4 w-4" />
            Portería
          </RouterLink>
          <RouterLink
            v-if="can(PERMISSIONS.CUOTAS_MANAGE)"
            to="/caja"
            class="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
          >
            <Wallet class="h-4 w-4" />
            Caja
          </RouterLink>
          <RouterLink
            v-if="can(PERMISSIONS.ASISTENCIA_MANAGE)"
            to="/manager"
            class="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
          >
            <ClipboardCheck class="h-4 w-4" />
            Managers
          </RouterLink>
          <RouterLink
            v-if="can(PERMISSIONS.GRUPOS_FAMILIARES_MANAGE)"
            to="/admin/grupos-familiares"
            class="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
          >
            <UsersRound class="h-4 w-4" />
            Grupos Familiares
          </RouterLink>
          <RouterLink
            v-if="can(PERMISSIONS.ROLES_MANAGE)"
            to="/admin/usuarios"
            class="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
          >
            <ShieldCheck class="h-4 w-4" />
            Usuarios y Roles
          </RouterLink>
          <RouterLink
            v-if="can(PERMISSIONS.BACKUP_MANAGE)"
            to="/admin/backup"
            class="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
          >
            <Database class="h-4 w-4" />
            Backup BD
          </RouterLink>
          <RouterLink
            v-if="can(PERMISSIONS.INTEGRACIONES_MANAGE)"
            to="/admin/integraciones"
            class="inline-flex items-center gap-1.5 rounded-lg border border-sky-300 bg-sky-50 px-3.5 py-2 text-sm font-semibold text-sky-900 hover:bg-sky-100"
          >
            <KeyRound class="h-4 w-4" />
            Integraciones
          </RouterLink>
          <RouterLink
            v-if="can(PERMISSIONS.LANDING_MEDIA_MANAGE)"
            to="/admin/landing"
            class="inline-flex items-center gap-1.5 rounded-lg border border-emerald-300 bg-emerald-50 px-3.5 py-2 text-sm font-semibold text-emerald-900 hover:bg-emerald-100"
          >
            <ImageIcon class="h-4 w-4" />
            Fotos Landing
          </RouterLink>
          <RouterLink
            v-if="can(PERMISSIONS.MAIL_TEMPLATES_MANAGE)"
            to="/admin/templates-mail"
            class="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
          >
            <Mail class="h-4 w-4" />
            Templates Mail
          </RouterLink>
          <RouterLink
            to="/dashboard"
            class="inline-flex items-center justify-center rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
          >
            Mi Panel
          </RouterLink>
        </div>
      </header>

      <div
        v-if="!currentUser"
        class="flex flex-col gap-3 rounded-2xl border border-amber-200 bg-amber-50 p-5 text-sm text-amber-900 sm:flex-row sm:items-center sm:justify-between"
      >
        <div class="flex items-center gap-2">
          <AlertCircle class="h-5 w-5 shrink-0" />
          <span>Tenés que iniciar sesión para consultar y aprobar socios en Firestore.</span>
        </div>
        <RouterLink
          to="/ingreso"
          class="inline-flex shrink-0 items-center justify-center rounded-lg bg-amber-900 px-4 py-2 text-sm font-semibold text-white hover:bg-amber-950"
        >
          Ir a Ingreso
        </RouterLink>
      </div>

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

      <div v-if="currentUser" class="space-y-4">
        <!-- Filtros y búsqueda -->
        <div class="flex flex-col gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:flex-row sm:items-center sm:justify-between">
          <div class="flex flex-wrap gap-2">
            <button
              v-for="tab in [
                { id: 'pendientes', label: `Pendientes (${counts.pendientes})` },
                { id: 'fotos', label: `Fotos (${counts.fotos})` },
                { id: 'activos', label: `Activos (${counts.activos})` },
                { id: 'bajas', label: `Bajas (${counts.bajas})` },
                { id: 'todos', label: `Todos (${counts.todos})` }
              ]"
              :key="tab.id"
              type="button"
              class="rounded-lg px-3 py-1.5 text-sm font-medium transition"
              :class="
                activeTab === tab.id
                  ? 'bg-emerald-800 text-white'
                  : 'border border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
              "
              @click="activeTab = tab.id"
            >
              {{ tab.label }}
            </button>
          </div>

          <div class="relative w-full sm:w-72">
            <Search class="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
            <input
              v-model="searchQuery"
              type="text"
              placeholder="Buscar por nombre, DNI, mail o código..."
              class="w-full rounded-lg border border-slate-300 py-2 pl-9 pr-3 text-sm text-slate-900 focus:border-emerald-700 focus:outline-none"
            />
          </div>
        </div>

        <div v-if="loading" class="rounded-2xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
          Cargando socios desde Firestore...
        </div>

        <div
          v-else-if="filteredSocios.length === 0"
          class="rounded-2xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500"
        >
          No hay socios para mostrar en esta vista.
        </div>

        <div v-else class="grid grid-cols-1 gap-4 md:grid-cols-2">
          <article
            v-for="socio in filteredSocios"
            :key="socio.id"
            class="flex flex-col justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"
          >
            <div class="space-y-2">
              <div class="flex items-start justify-between gap-2">
                <div>
                  <h2 class="text-base font-bold text-slate-900">
                    {{ socio.nombre }} {{ socio.apellido }}
                  </h2>
                  <p class="text-xs text-slate-500">
                    DNI {{ socio.dni || '—' }} • {{ socio.mail }}
                  </p>
                  <span
                    class="mt-1 inline-block rounded-full px-2 py-0.5 text-[10px] font-semibold"
                    :class="socio.mailVerificado ? 'bg-emerald-50 text-emerald-800 border border-emerald-200' : 'bg-amber-50 text-amber-800 border border-amber-200'"
                  >
                    {{ socio.mailVerificado ? 'Mail verificado' : 'Mail sin verificar' }}
                  </span>
                </div>
                <span
                  class="rounded-full px-2.5 py-0.5 text-xs font-semibold"
                  :class="{
                    'bg-amber-100 text-amber-900': socio.estado === 'pendiente_aprobacion',
                    'bg-emerald-100 text-emerald-900': socio.estado === 'activo',
                    'bg-slate-200 text-slate-700': socio.estado === 'baja',
                    'bg-red-100 text-red-900': socio.estado === 'rechazado'
                  }"
                >
                  {{ socio.estado }}
                </span>
              </div>

              <div class="grid grid-cols-2 gap-2 rounded-xl bg-slate-50 p-3 text-xs text-slate-700">
                <div>
                  <span class="font-semibold">Actividad:</span>
                  {{ socio.actividadId || 'Sin especificar' }}
                  <span
                    v-if="esColaborador(socio.actividadId) || socio.cobraCuota === false"
                    class="ml-1 inline-block rounded bg-indigo-100 px-1.5 py-0.5 text-[10px] font-semibold text-indigo-800"
                  >
                    Sin deporte • Sin cuota
                  </span>
                </div>
                <div><span class="font-semibold">Código:</span> {{ socio.codigo || 'Sin asignar' }}</div>
                <div><span class="font-semibold">Teléfono:</span> {{ socio.telefono || '—' }}</div>
                <div><span class="font-semibold">Nacimiento:</span> {{ socio.nacimiento || '—' }}</div>
              </div>
            </div>

            <!-- Revisión de foto pendiente -->
            <div
              v-if="can(PERMISSIONS.SOCIOS_APPROVE_PHOTO) && socio.foto && socio.foto !== socio.fotoAprobada"
              class="space-y-2 rounded-xl border border-sky-200 bg-sky-50 p-3"
            >
              <div class="flex items-center gap-2 text-xs font-semibold text-sky-900">
                <Camera class="h-4 w-4" />
                Foto pendiente de aprobación
              </div>
              <div class="flex items-center gap-3">
                <img
                  :src="socio.foto"
                  alt="Foto pendiente"
                  class="h-16 w-16 rounded-lg border border-sky-200 object-cover"
                />
                <div class="flex flex-wrap gap-2">
                  <button
                    type="button"
                    :disabled="busyId === socio.id"
                    class="inline-flex items-center gap-1 rounded-lg bg-sky-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-sky-800 disabled:opacity-60"
                    @click="onAprobarFoto(socio)"
                  >
                    <CheckCircle2 class="h-3.5 w-3.5" />
                    Aprobar foto
                  </button>
                  <button
                    type="button"
                    :disabled="busyId === socio.id"
                    class="inline-flex items-center gap-1 rounded-lg border border-red-300 bg-white px-3 py-1.5 text-xs font-semibold text-red-700 hover:bg-red-50 disabled:opacity-60"
                    @click="onRechazarFoto(socio)"
                  >
                    <XCircle class="h-3.5 w-3.5" />
                    Rechazar foto
                  </button>
                </div>
              </div>
            </div>

            <!-- Aprobación de registración -->
            <div v-if="can(PERMISSIONS.SOCIOS_MANAGE)" class="space-y-2 border-t border-slate-100 pt-3">
              <label class="block text-xs font-semibold text-slate-700">
                Número de socio
              </label>
              <div class="flex gap-2">
                <input
                  v-model="codigoInputs[socio.id]"
                  type="text"
                  :placeholder="`Ej: ${siguienteNumero}`"
                  class="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-sm text-slate-900 focus:border-emerald-700 focus:outline-none"
                />
                <button
                  type="button"
                  class="inline-flex shrink-0 items-center gap-1 rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
                  title="Sugerir siguiente número de socio"
                  @click="sugerirCodigo(socio)"
                >
                  <Sparkles class="h-3.5 w-3.5" />
                  Sugerir
                </button>
              </div>
              <div class="flex flex-wrap gap-2 pt-1">
                <button
                  type="button"
                  :disabled="busyId === socio.id"
                  class="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg bg-emerald-800 px-3 py-2 text-xs font-semibold text-white hover:bg-emerald-900 disabled:opacity-60"
                  @click="onAprobar(socio)"
                >
                  <CheckCircle2 class="h-4 w-4" />
                  {{ socio.estado === 'activo' ? 'Actualizar código' : 'Aprobar socio' }}
                </button>
                <button
                  v-if="socio.estado !== 'rechazado'"
                  type="button"
                  :disabled="busyId === socio.id"
                  class="inline-flex items-center justify-center gap-1 rounded-lg border border-red-300 bg-white px-3 py-2 text-xs font-semibold text-red-700 hover:bg-red-50 disabled:opacity-60"
                  @click="onRechazar(socio)"
                >
                  <XCircle class="h-4 w-4" />
                  Rechazar
                </button>
                <button
                  type="button"
                  :disabled="busyId === socio.id"
                  class="inline-flex items-center justify-center gap-1 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-60"
                  title="Editar socio"
                  @click="abrirEdicion(socio)"
                >
                  <Pencil class="h-3.5 w-3.5" />
                  Editar
                </button>
                <button
                  v-if="can(PERMISSIONS.SOCIOS_BAJA) && socio.estado !== 'baja'"
                  type="button"
                  :disabled="busyId === socio.id"
                  class="inline-flex items-center justify-center gap-1 rounded-lg border border-amber-300 bg-white px-3 py-2 text-xs font-semibold text-amber-800 hover:bg-amber-50 disabled:opacity-60"
                  title="Baja lógica (conserva historial)"
                  @click="onDarDeBaja(socio)"
                >
                  <UserMinus class="h-3.5 w-3.5" />
                  Dar de baja
                </button>
                <button
                  v-if="can(PERMISSIONS.SOCIOS_DELETE)"
                  type="button"
                  :disabled="busyId === socio.id"
                  class="inline-flex items-center justify-center gap-1 rounded-lg border border-red-300 bg-white px-3 py-2 text-xs font-semibold text-red-700 hover:bg-red-50 disabled:opacity-60"
                  title="Eliminar definitivamente (solo admin)"
                  @click="onEliminarSocio(socio)"
                >
                  <Trash2 class="h-3.5 w-3.5" />
                  Eliminar
                </button>
              </div>
            </div>
          </article>
        </div>
      </div>

      <!-- Modal de alta de nuevo socio -->
      <div
        v-if="showCreateModal"
        class="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4"
      >
        <div class="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-2xl border border-slate-200 bg-white p-6 shadow-xl">
          <div class="mb-4 flex items-center justify-between border-b border-slate-100 pb-3">
            <h2 class="text-lg font-bold text-slate-900">
              Dar de alta nuevo socio
            </h2>
            <button
              type="button"
              class="rounded-lg p-1 text-slate-500 hover:bg-slate-100"
              @click="cerrarCreacion"
            >
              <X class="h-5 w-5" />
            </button>
          </div>

          <form class="space-y-3" @submit.prevent="onCrearSocio">
            <div class="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label class="mb-1 block text-xs font-semibold text-slate-700">Nombre *</label>
                <input
                  v-model="createForm.nombre"
                  type="text"
                  required
                  class="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-emerald-700 focus:outline-none"
                />
              </div>
              <div>
                <label class="mb-1 block text-xs font-semibold text-slate-700">Apellido *</label>
                <input
                  v-model="createForm.apellido"
                  type="text"
                  required
                  class="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-emerald-700 focus:outline-none"
                />
              </div>
              <div>
                <label class="mb-1 block text-xs font-semibold text-slate-700">DNI *</label>
                <input
                  v-model="createForm.dni"
                  type="text"
                  required
                  class="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-emerald-700 focus:outline-none"
                />
              </div>
              <div>
                <label class="mb-1 block text-xs font-semibold text-slate-700">Nacimiento</label>
                <input
                  v-model="createForm.nacimiento"
                  type="date"
                  class="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-emerald-700 focus:outline-none"
                />
              </div>
              <div>
                <label class="mb-1 block text-xs font-semibold text-slate-700">Email</label>
                <input
                  v-model="createForm.mail"
                  type="email"
                  placeholder="socio@ejemplo.com"
                  class="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-emerald-700 focus:outline-none"
                />
              </div>
              <div>
                <label class="mb-1 block text-xs font-semibold text-slate-700">Teléfono</label>
                <input
                  v-model="createForm.telefono"
                  type="text"
                  class="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-emerald-700 focus:outline-none"
                />
              </div>
              <div>
                <label class="mb-1 block text-xs font-semibold text-slate-700">Actividad principal *</label>
                <select
                  v-model="createForm.actividadId"
                  required
                  class="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-emerald-700 focus:outline-none"
                >
                  <option disabled value="">Seleccioná una opción</option>
                  <option
                    v-for="act in availableActividadesForCreate"
                    :key="act.codigo"
                    :value="act.codigo"
                  >
                    {{ act.nombre }}
                  </option>
                </select>
                <p v-if="esColaborador(createForm.actividadId)" class="mt-1 text-[11px] font-medium text-indigo-700">
                  Colaborador: no habilitado para deportes • Exento de cuota.
                </p>
              </div>
              <div>
                <label class="mb-1 block text-xs font-semibold text-slate-700">Plan de pago habitual</label>
                <select
                  v-model="createForm.planPago"
                  class="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-emerald-700 focus:outline-none"
                >
                  <option v-for="m in Object.values(METODOS_PAGO)" :key="m.id" :value="m.id">
                    {{ m.label }}
                  </option>
                </select>
              </div>
              <div>
                <label class="mb-1 block text-xs font-semibold text-slate-700">Estado inicial</label>
                <select
                  v-model="createForm.estado"
                  :disabled="!can(PERMISSIONS.SOCIOS_MANAGE)"
                  class="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-emerald-700 focus:outline-none disabled:bg-slate-100"
                >
                  <option value="pendiente_aprobacion">pendiente_aprobacion</option>
                  <option v-if="can(PERMISSIONS.SOCIOS_MANAGE)" value="activo">activo</option>
                </select>
              </div>
              <div v-if="can(PERMISSIONS.SOCIOS_MANAGE)">
                <label class="mb-1 block text-xs font-semibold text-slate-700">Número de socio</label>
                <input
                  v-model="createForm.codigo"
                  type="text"
                  :placeholder="`Ej: ${siguienteNumero}`"
                  class="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-emerald-700 focus:outline-none"
                />
              </div>
              <div>
                <label class="mb-1 block text-xs font-semibold text-slate-700">Contraseña de acceso (opcional)</label>
                <input
                  v-model="createForm.password"
                  type="password"
                  minlength="6"
                  placeholder="Opcional (mín. 6 car.)"
                  class="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-emerald-700 focus:outline-none"
                />
              </div>
            </div>

            <div class="flex justify-end gap-2 border-t border-slate-100 pt-4">
              <button
                type="button"
                class="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
                @click="cerrarCreacion"
              >
                Cancelar
              </button>
              <button
                type="submit"
                :disabled="busyId === '__create__'"
                class="rounded-lg bg-emerald-800 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-900 disabled:opacity-60"
              >
                {{ busyId === '__create__' ? 'Creando...' : 'Crear socio' }}
              </button>
            </div>
          </form>
        </div>
      </div>

      <!-- Modal de edición de socio -->
      <div
        v-if="editingSocio"
        class="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4"
      >
        <div class="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-2xl border border-slate-200 bg-white p-6 shadow-xl">
          <div class="mb-4 flex items-center justify-between border-b border-slate-100 pb-3">
            <h2 class="text-lg font-bold text-slate-900">
              Editar socio
            </h2>
            <button
              type="button"
              class="rounded-lg p-1 text-slate-500 hover:bg-slate-100"
              @click="cerrarEdicion"
            >
              <X class="h-5 w-5" />
            </button>
          </div>

          <form class="space-y-3" @submit.prevent="onGuardarEdicion">
            <div class="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label class="mb-1 block text-xs font-semibold text-slate-700">Nombre *</label>
                <input
                  v-model="editForm.nombre"
                  type="text"
                  required
                  class="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-emerald-700 focus:outline-none"
                />
              </div>
              <div>
                <label class="mb-1 block text-xs font-semibold text-slate-700">Apellido</label>
                <input
                  v-model="editForm.apellido"
                  type="text"
                  class="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-emerald-700 focus:outline-none"
                />
              </div>
              <div>
                <label class="mb-1 block text-xs font-semibold text-slate-700">DNI</label>
                <input
                  v-model="editForm.dni"
                  type="text"
                  class="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-emerald-700 focus:outline-none"
                />
              </div>
              <div>
                <label class="mb-1 block text-xs font-semibold text-slate-700">Nacimiento</label>
                <input
                  v-model="editForm.nacimiento"
                  type="date"
                  class="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-emerald-700 focus:outline-none"
                />
              </div>
              <div>
                <label class="mb-1 block text-xs font-semibold text-slate-700">Email</label>
                <input
                  v-model="editForm.mail"
                  type="email"
                  class="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-emerald-700 focus:outline-none"
                />
              </div>
              <div>
                <label class="mb-1 block text-xs font-semibold text-slate-700">Teléfono</label>
                <input
                  v-model="editForm.telefono"
                  type="text"
                  class="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-emerald-700 focus:outline-none"
                />
              </div>
              <div>
                <label class="mb-1 block text-xs font-semibold text-slate-700">Actividad</label>
                <select
                  v-model="editForm.actividadId"
                  class="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-emerald-700 focus:outline-none"
                >
                  <option value="">Sin especificar</option>
                  <option
                    v-for="act in ACTIVIDADES_PRINCIPALES"
                    :key="act.codigo"
                    :value="act.codigo"
                  >
                    {{ act.nombre }}
                  </option>
                </select>
                <p v-if="esColaborador(editForm.actividadId)" class="mt-1 text-[11px] text-indigo-700">
                  No habilitado para deportes • Exento de cuota.
                </p>
              </div>
              <div>
                <label class="mb-1 block text-xs font-semibold text-slate-700">Número de socio</label>
                <input
                  v-model="editForm.codigo"
                  type="text"
                  class="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-emerald-700 focus:outline-none"
                />
              </div>
            </div>

            <div class="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label class="mb-1 block text-xs font-semibold text-slate-700">Plan de pago habitual</label>
                <select
                  v-model="editForm.planPago"
                  class="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-emerald-700 focus:outline-none"
                >
                  <option v-for="m in Object.values(METODOS_PAGO)" :key="m.id" :value="m.id">
                    {{ m.label }}
                  </option>
                </select>
                <p class="mt-1 text-[11px] text-slate-500">
                  Si cambiás el plan, todas las cuotas impagas del socio pasan automáticamente al nuevo plan.
                </p>
              </div>
              <div>
                <label class="mb-1 block text-xs font-semibold text-slate-700">Estado</label>
                <select
                  v-model="editForm.estado"
                  class="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-emerald-700 focus:outline-none"
                >
                  <option value="pendiente_aprobacion">pendiente_aprobacion</option>
                  <option value="activo">activo</option>
                  <option value="baja">baja</option>
                  <option value="rechazado">rechazado</option>
                </select>
              </div>
            </div>

            <div class="flex justify-end gap-2 border-t border-slate-100 pt-4">
              <button
                type="button"
                class="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
                @click="cerrarEdicion"
              >
                Cancelar
              </button>
              <button
                type="submit"
                :disabled="busyId === editingSocio.id"
                class="rounded-lg bg-emerald-800 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-900 disabled:opacity-60"
              >
                {{ busyId === editingSocio.id ? 'Guardando...' : 'Guardar cambios' }}
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  </section>
</template>
