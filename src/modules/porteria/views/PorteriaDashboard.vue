<script setup>
import { computed, nextTick, onBeforeUnmount, onMounted, ref } from 'vue'
import { RouterLink } from 'vue-router'
import { onAuthStateChanged } from 'firebase/auth'
import jsQR from 'jsqr'
import {
  Camera,
  CameraOff,
  CheckCircle2,
  AlertTriangle,
  XCircle,
  QrCode,
  Search,
  RefreshCw,
  ShieldCheck,
  UserCheck,
  Users,
  Wallet,
  RotateCcw
} from 'lucide-vue-next'
import { auth } from '@/firebase'
import { PorteriaService } from '../services/PorteriaService'
import { getActividadMeta } from '@/modules/carnet/constants/actividades'
import { formatARS } from '@/modules/caja/utils/cuotasCalculator'
import { PERMISSIONS } from '@/services/auth/permissions'
import { useUserAccess } from '@/stores/user/useUserAccess'

const { can, loadUserAccess } = useUserAccess()

const currentUser = ref(auth.currentUser)
const manualQuery = ref('')
const validating = ref(false)
const registering = ref(false)
const loadingLog = ref(true)
const errorMessage = ref('')
const feedbackMessage = ref('')

const validacion = ref(null)
const yaRegistrado = ref(false)
const ingresosHoy = ref([])

// Escáner de cámara
const scanning = ref(false)
const cameraError = ref('')
const videoRef = ref(null)
const canvasRef = ref(null)
let mediaStream = null
let rafId = null

const resumenHoy = computed(() => {
  const total = ingresosHoy.value.length
  const habilitados = ingresosHoy.value.filter((i) => i.resultado === 'HABILITADO').length
  const conAviso = ingresosHoy.value.filter(
    (i) => i.resultado === 'AVISO_VENCIDA' || i.resultado === 'EN_MORA'
  ).length
  const denegados = ingresosHoy.value.filter((i) => i.resultado === 'DENEGADO').length
  return { total, habilitados, conAviso, denegados }
})

const estadoUi = computed(() => {
  const res = validacion.value?.acceso?.resultado
  if (res === 'HABILITADO') {
    return {
      cardClass: 'border-emerald-500 bg-emerald-50',
      badgeClass: 'bg-emerald-700 text-white',
      titleClass: 'text-emerald-950',
      icon: CheckCircle2
    }
  }
  if (res === 'AVISO_VENCIDA') {
    return {
      cardClass: 'border-amber-500 bg-amber-50',
      badgeClass: 'bg-amber-600 text-white',
      titleClass: 'text-amber-950',
      icon: AlertTriangle
    }
  }
  return {
    cardClass: 'border-red-500 bg-red-50',
    badgeClass: 'bg-red-700 text-white',
    titleClass: 'text-red-950',
    icon: XCircle
  }
})

function stopCamera() {
  scanning.value = false
  if (rafId !== null) {
    cancelAnimationFrame(rafId)
    rafId = null
  }
  if (mediaStream) {
    mediaStream.getTracks().forEach((track) => track.stop())
    mediaStream = null
  }
}

async function loadIngresosHoy() {
  loadingLog.value = true
  try {
    ingresosHoy.value = await PorteriaService.listIngresosDelDia()
  } catch (err) {
    errorMessage.value = err.message || 'No se pudo cargar el registro de ingresos del día.'
  } finally {
    loadingLog.value = false
  }
}

async function validarQrRaw(rawText) {
  errorMessage.value = ''
  feedbackMessage.value = ''
  validating.value = true
  yaRegistrado.value = false
  try {
    validacion.value = await PorteriaService.validarPorQr(rawText)
  } catch (err) {
    errorMessage.value = err.message || 'No se pudo validar el código QR.'
  } finally {
    validating.value = false
  }
}

async function onBuscarManual() {
  const q = manualQuery.value.trim()
  if (!q) {
    errorMessage.value = 'Ingresá un DNI, N° de socio o escaneá un QR.'
    return
  }
  errorMessage.value = ''
  feedbackMessage.value = ''
  validating.value = true
  yaRegistrado.value = false
  try {
    if (q.toUpperCase().startsWith('CLP1|')) {
      validacion.value = await PorteriaService.validarPorQr(q)
    } else {
      validacion.value = await PorteriaService.validarPorDocumentoOCodigo(q)
    }
  } catch (err) {
    errorMessage.value = err.message || 'No se pudo validar el socio.'
  } finally {
    validating.value = false
  }
}

async function onRegistrarIngreso() {
  if (!validacion.value || yaRegistrado.value) return
  const op = currentUser.value || auth.currentUser
  if (!op?.uid) {
    errorMessage.value = 'No se detectó operador autenticado.'
    return
  }
  registering.value = true
  errorMessage.value = ''
  feedbackMessage.value = ''
  try {
    const saved = await PorteriaService.registrarIngreso({
      validacion: validacion.value,
      operador: {
        uid: op.uid,
        email: op.email || '',
        nombre: op.displayName || op.email || op.uid
      }
    })
    yaRegistrado.value = true
    ingresosHoy.value = [saved, ...ingresosHoy.value]
    feedbackMessage.value =
      validacion.value.acceso.resultado === 'HABILITADO' ||
      validacion.value.acceso.resultado === 'AVISO_VENCIDA'
        ? `Ingreso registrado (${saved.hora}) para ${saved.socioNombre}.`
        : `Control registrado (${saved.hora}) con resultado ${saved.resultado}.`
  } catch (err) {
    errorMessage.value = err.message || 'No se pudo registrar el acceso en Firestore.'
  } finally {
    registering.value = false
  }
}

function limpiarValidacion() {
  validacion.value = null
  yaRegistrado.value = false
  manualQuery.value = ''
  errorMessage.value = ''
  feedbackMessage.value = ''
}

function scanFrame() {
  if (!scanning.value) return
  const video = videoRef.value
  const canvas = canvasRef.value
  if (video && canvas && video.readyState === video.HAVE_ENOUGH_DATA) {
    canvas.width = video.videoWidth || 480
    canvas.height = video.videoHeight || 480
    const ctx = canvas.getContext('2d', { willReadFrequently: true })
    if (ctx) {
      ctx.drawImage(video, 0, 0, canvas.width, canvas.height)
      const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height)
      const qr = jsQR(imageData.data, imageData.width, imageData.height, {
        inversionAttempts: 'dontInvert'
      })
      if (qr?.data) {
        stopCamera()
        validarQrRaw(qr.data)
        return
      }
    }
  }
  rafId = requestAnimationFrame(scanFrame)
}

async function startCamera() {
  cameraError.value = ''
  errorMessage.value = ''
  stopCamera()

  if (!navigator.mediaDevices?.getUserMedia) {
    cameraError.value =
      'Este navegador no soporta cámara. Usá la búsqueda manual por DNI o N° de Socio.'
    return
  }

  try {
    mediaStream = await navigator.mediaDevices.getUserMedia({
      video: { facingMode: 'environment' }
    })
    scanning.value = true
    await nextTick()
    const video = videoRef.value
    if (video) {
      video.srcObject = mediaStream
      await video.play()
      rafId = requestAnimationFrame(scanFrame)
    }
  } catch {
    stopCamera()
    cameraError.value =
      'No se pudo abrir la cámara. Revisá los permisos o buscá por DNI / N° de Socio.'
  }
}

function badgeClassResultado(res) {
  if (res === 'HABILITADO') return 'bg-emerald-100 text-emerald-900'
  if (res === 'AVISO_VENCIDA') return 'bg-amber-100 text-amber-900'
  return 'bg-red-100 text-red-900'
}

onMounted(() => {
  onAuthStateChanged(auth, async (user) => {
    currentUser.value = user
    if (user) {
      await loadUserAccess(user)
      loadIngresosHoy()
    }
  })
})

onBeforeUnmount(stopCamera)
</script>

<template>
  <section class="min-h-screen bg-slate-50 px-4 py-6 sm:px-6 lg:px-8">
    <div class="mx-auto max-w-4xl space-y-5">
      <!-- Header -->
      <header class="flex flex-col gap-3 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:flex-row sm:items-center sm:justify-between">
        <div class="flex items-start gap-3">
          <div class="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-emerald-900 text-white">
            <ShieldCheck class="h-5 w-5" />
          </div>
          <div>
            <p class="text-xs font-semibold uppercase tracking-wider text-emerald-800">
              Control de Acceso • QR Dinámico
            </p>
            <h1 class="text-xl font-bold text-slate-900 sm:text-2xl">
              Portería Club Los Pinos
            </h1>
            <p class="text-sm text-slate-600">
              Escaneá el QR dinámico del carnet (válido 60s) o buscá por DNI / N° de socio.
            </p>
          </div>
        </div>
        <div class="flex flex-wrap gap-2">
          <RouterLink
            v-if="can(PERMISSIONS.SOCIOS_CREATE)"
            to="/admin/socios"
            class="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
          >
            <Users class="h-4 w-4" />
            Socios
          </RouterLink>
          <RouterLink
            v-if="can(PERMISSIONS.CUOTAS_MANAGE)"
            to="/caja"
            class="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
          >
            <Wallet class="h-4 w-4" />
            Caja
          </RouterLink>
          <RouterLink
            to="/dashboard"
            class="inline-flex items-center justify-center rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
          >
            Mi Carnet
          </RouterLink>
        </div>
      </header>

      <!-- Escáner + Búsqueda manual -->
      <div class="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <div class="flex flex-col gap-2.5 sm:flex-row">
          <button
            v-if="!scanning"
            type="button"
            data-testid="btn-open-camera"
            class="inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-800 px-5 py-3 text-sm font-bold text-white hover:bg-emerald-900"
            @click="startCamera"
          >
            <Camera class="h-5 w-5" />
            Escanear QR Carnet
          </button>
          <button
            v-else
            type="button"
            class="inline-flex items-center justify-center gap-2 rounded-xl border border-red-300 bg-red-50 px-5 py-3 text-sm font-bold text-red-800 hover:bg-red-100"
            @click="stopCamera"
          >
            <CameraOff class="h-5 w-5" />
            Detener cámara
          </button>

          <form class="flex flex-1 gap-2" @submit.prevent="onBuscarManual">
            <div class="relative flex-1">
              <QrCode class="pointer-events-none absolute left-3 top-3 h-4 w-4 text-slate-400" />
              <input
                v-model="manualQuery"
                type="text"
                data-testid="porteria-search-input"
                placeholder="DNI, N° de socio o lectura QR (CLP1|...)"
                class="w-full rounded-xl border border-slate-300 py-2.5 pl-9 pr-3 text-sm font-medium text-slate-900 focus:border-emerald-700 focus:outline-none"
              />
            </div>
            <button
              type="submit"
              data-testid="porteria-search-submit"
              :disabled="validating"
              class="inline-flex items-center justify-center gap-1.5 rounded-xl border border-emerald-800 bg-white px-4 py-2.5 text-sm font-semibold text-emerald-900 hover:bg-emerald-50 disabled:opacity-50"
            >
              <Search class="h-4 w-4" />
              {{ validating ? 'Validando...' : 'Validar' }}
            </button>
          </form>
        </div>

        <div
          v-if="cameraError"
          class="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs font-medium text-amber-900"
        >
          {{ cameraError }}
        </div>

        <div
          v-if="errorMessage"
          class="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs font-medium text-red-800"
        >
          {{ errorMessage }}
        </div>

        <div
          v-if="feedbackMessage"
          class="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-semibold text-emerald-900"
        >
          {{ feedbackMessage }}
        </div>

        <div v-if="scanning" class="space-y-2">
          <p class="text-xs font-semibold text-emerald-900">
            Apuntá la cámara al código QR dinámico del carnet del socio...
          </p>
          <div class="overflow-hidden rounded-xl border-2 border-emerald-700 bg-black">
            <video ref="videoRef" playsinline muted class="mx-auto max-h-80 w-full object-cover" />
          </div>
          <canvas ref="canvasRef" class="hidden" />
        </div>
      </div>

      <!-- Resultado de Validación (Semáforo) -->
      <div
        v-if="validacion"
        data-testid="porteria-result-card"
        class="rounded-2xl border-2 p-5 shadow-sm transition-colors"
        :class="estadoUi.cardClass"
      >
        <div class="flex flex-col gap-4 sm:flex-row sm:items-start">
          <!-- Foto Aprobada (NUNCA socio.foto) -->
          <div class="mx-auto h-36 w-36 shrink-0 overflow-hidden rounded-2xl border-2 border-white bg-slate-200 shadow sm:mx-0">
            <img
              v-if="validacion.socio?.fotoAprobada"
              :src="validacion.socio.fotoAprobada"
              alt="Foto aprobada del socio"
              data-testid="porteria-approved-photo"
              class="h-full w-full object-cover"
            />
            <div
              v-else
              data-testid="porteria-no-photo"
              class="flex h-full w-full items-center justify-center p-3 text-center text-xs font-semibold text-slate-500"
            >
              Sin foto aprobada
            </div>
          </div>

          <!-- Datos + Semáforo -->
          <div class="flex-1 space-y-3">
            <div class="flex flex-wrap items-center gap-2">
              <span
                class="inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-bold uppercase tracking-wide"
                :class="estadoUi.badgeClass"
              >
                <component :is="estadoUi.icon" class="h-4 w-4" />
                {{ validacion.acceso.resultado.replace('_', ' ') }}
              </span>
              <span class="rounded-full bg-white/80 px-2.5 py-0.5 text-xs font-semibold text-slate-700">
                {{ validacion.metodoValidacion === 'QR_DINAMICO' ? 'QR Dinámico' : 'Búsqueda Manual' }}
              </span>
              <span
                v-if="validacion.socio?.grupoFamiliarId"
                class="rounded-full bg-indigo-100 px-2.5 py-0.5 text-xs font-semibold text-indigo-900"
              >
                {{ validacion.socio.esTitularGrupoFamiliar ? 'Titular Grupo Familiar' : 'Asociado Grupo Familiar' }}
              </span>
            </div>

            <div>
              <h2 class="text-lg font-extrabold uppercase tracking-tight sm:text-xl" :class="estadoUi.titleClass">
                {{ validacion.acceso.titulo }}
              </h2>
              <p class="mt-0.5 text-sm text-slate-700">
                {{ validacion.acceso.detalle }}
              </p>
            </div>

            <div
              v-if="validacion.socio"
              class="grid grid-cols-2 gap-2 rounded-xl bg-white/80 p-3 text-xs sm:grid-cols-4"
            >
              <div>
                <p class="font-semibold uppercase text-slate-500">Socio</p>
                <p class="font-bold text-slate-900">
                  {{ validacion.socio.apellido }}, {{ validacion.socio.nombre }}
                </p>
              </div>
              <div>
                <p class="font-semibold uppercase text-slate-500">N° Socio</p>
                <p class="font-bold text-slate-900">
                  {{ validacion.socio.codigo || 'Sin asignar' }}
                </p>
              </div>
              <div>
                <p class="font-semibold uppercase text-slate-500">DNI</p>
                <p class="font-bold text-slate-900">
                  {{ validacion.socio.dni || '—' }}
                </p>
              </div>
              <div>
                <p class="font-semibold uppercase text-slate-500">Actividad</p>
                <p class="font-bold text-slate-900">
                  {{ getActividadMeta(validacion.socio.actividadId)?.nombre || validacion.socio.actividadId || '—' }}
                  <span v-if="validacion.socio.categoriaDeportiva" class="block text-[11px] font-medium text-slate-600">
                    {{ validacion.socio.categoriaDeportiva }}
                  </span>
                </p>
              </div>
            </div>

            <!-- Desglose de deuda si existe -->
            <div
              v-if="validacion.deudaSummary?.totalAdeudado > 0"
              class="flex flex-wrap gap-2 text-xs font-semibold"
            >
              <span
                v-if="validacion.deudaSummary.deudaEnMora > 0"
                class="rounded-lg bg-red-100 px-2.5 py-1 text-red-900"
              >
                En mora: {{ formatARS(validacion.deudaSummary.deudaEnMora) }}
              </span>
              <span
                v-if="validacion.deudaSummary.deudaVencida > 0"
                class="rounded-lg bg-amber-100 px-2.5 py-1 text-amber-900"
              >
                Vencida: {{ formatARS(validacion.deudaSummary.deudaVencida) }}
              </span>
              <span
                v-if="validacion.deudaSummary.deudaAVencer > 0"
                class="rounded-lg bg-slate-200 px-2.5 py-1 text-slate-800"
              >
                A vencer: {{ formatARS(validacion.deudaSummary.deudaAVencer) }}
              </span>
            </div>

            <div class="flex flex-wrap gap-2 pt-1">
              <button
                type="button"
                data-testid="btn-registrar-ingreso"
                :disabled="registering || yaRegistrado"
                class="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-4 py-2.5 text-sm font-bold text-white hover:bg-slate-800 disabled:opacity-50"
                @click="onRegistrarIngreso"
              >
                <UserCheck class="h-4 w-4" />
                {{
                  yaRegistrado
                    ? 'Acceso registrado'
                    : registering
                      ? 'Registrando...'
                      : validacion.acceso.resultado === 'DENEGADO' || validacion.acceso.resultado === 'EN_MORA'
                        ? 'Registrar control en bitácora'
                        : 'Registrar ingreso'
                }}
              </button>
              <button
                type="button"
                class="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50"
                @click="limpiarValidacion"
              >
                <RotateCcw class="h-4 w-4" />
                Limpiar
              </button>
            </div>
          </div>
        </div>
      </div>

      <!-- Ingresos del día -->
      <div class="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm space-y-4">
        <div class="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 class="text-base font-bold text-slate-900">
              Accesos registrados hoy ({{ resumenHoy.total }})
            </h2>
            <div class="mt-1 flex flex-wrap gap-2 text-xs font-semibold">
              <span class="rounded-full bg-emerald-100 px-2.5 py-0.5 text-emerald-900">
                Habilitados: {{ resumenHoy.habilitados }}
              </span>
              <span class="rounded-full bg-amber-100 px-2.5 py-0.5 text-amber-900">
                Aviso / Mora: {{ resumenHoy.conAviso }}
              </span>
              <span class="rounded-full bg-red-100 px-2.5 py-0.5 text-red-900">
                Denegados: {{ resumenHoy.denegados }}
              </span>
            </div>
          </div>
          <button
            type="button"
            class="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            @click="loadIngresosHoy"
          >
            <RefreshCw class="h-3.5 w-3.5" />
            Actualizar
          </button>
        </div>

        <p v-if="loadingLog" class="text-sm text-slate-500">
          Cargando accesos del día...
        </p>
        <p v-else-if="ingresosHoy.length === 0" class="text-sm text-slate-500">
          Todavía no se registraron ingresos en el día de hoy.
        </p>
        <div v-else class="overflow-x-auto">
          <table class="min-w-full divide-y divide-slate-200 text-left text-xs">
            <thead class="bg-slate-50 text-[11px] font-semibold uppercase text-slate-600">
              <tr>
                <th class="px-3 py-2">Hora</th>
                <th class="px-3 py-2">Socio</th>
                <th class="px-3 py-2">N° / DNI</th>
                <th class="px-3 py-2">Método</th>
                <th class="px-3 py-2">Estado</th>
                <th class="px-3 py-2">Operador</th>
              </tr>
            </thead>
            <tbody class="divide-y divide-slate-100 text-slate-800">
              <tr v-for="item in ingresosHoy" :key="item.id">
                <td class="whitespace-nowrap px-3 py-2 font-mono font-semibold">{{ item.hora }}</td>
                <td class="px-3 py-2 font-semibold">{{ item.socioNombre }}</td>
                <td class="whitespace-nowrap px-3 py-2 text-slate-600">
                  {{ item.socioCodigo ? `N° ${item.socioCodigo}` : '—' }}
                  <span v-if="item.socioDni"> • {{ item.socioDni }}</span>
                </td>
                <td class="whitespace-nowrap px-3 py-2">
                  {{ item.metodoValidacion === 'QR_DINAMICO' ? 'QR' : 'Manual' }}
                </td>
                <td class="whitespace-nowrap px-3 py-2">
                  <span
                    class="rounded-full px-2 py-0.5 text-[11px] font-bold"
                    :class="badgeClassResultado(item.resultado)"
                  >
                    {{ item.resultado.replace('_', ' ') }}
                  </span>
                </td>
                <td class="px-3 py-2 text-slate-600">{{ item.porteroNombre }}</td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>
    </div>
  </section>
</template>
