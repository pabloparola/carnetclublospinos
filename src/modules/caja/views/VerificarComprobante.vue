<script setup>
import { nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { RouterLink, useRoute, useRouter } from 'vue-router'
import jsQR from 'jsqr'
import {
  QrCode,
  Search,
  Camera,
  CameraOff,
  CheckCircle2,
  XCircle,
  Ban,
  Download,
  Wallet,
  ShieldCheck
} from 'lucide-vue-next'
import { ComprobanteService } from '../services/ComprobanteService'
import { formatARS, getMetodoPagoLabel } from '../utils/cuotasCalculator'
import { extractCodigoFromScan } from '../utils/comprobanteUtils'
import { downloadComprobantePdf } from '../utils/comprobantePdf'

const route = useRoute()
const router = useRouter()

const codeInput = ref('')
const loading = ref(false)
const downloadingPdf = ref(false)
const verificationResult = ref(null) // { found, status: 'valido'|'anulado'|'not_found'|'invalid', codigo, comprobante }
const errorMessage = ref('')

// Estado de escáner de cámara
const scanning = ref(false)
const cameraError = ref('')
const videoRef = ref(null)
const canvasRef = ref(null)
let mediaStream = null
let rafId = null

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

async function verificarCodigo(raw = null) {
  const target = extractCodigoFromScan(raw !== null ? raw : codeInput.value)
  errorMessage.value = ''
  verificationResult.value = null

  if (!target) {
    errorMessage.value = 'Ingresá o escaneá un código de comprobante para verificar.'
    return
  }

  codeInput.value = target
  loading.value = true
  try {
    const res = await ComprobanteService.verifyByCodigo(target)
    verificationResult.value = res
    if (route.params.codigo !== target) {
      router.replace({ name: 'verificar-comprobante-codigo', params: { codigo: target } }).catch(() => {})
    }
  } catch (err) {
    errorMessage.value = err.message || 'No se pudo consultar el comprobante en Firestore.'
  } finally {
    loading.value = false
  }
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
        const extracted = extractCodigoFromScan(qr.data)
        if (extracted) {
          stopCamera()
          verificarCodigo(extracted)
          return
        }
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
    cameraError.value = 'Este navegador no soporta acceso a cámara. Ingresá el código manualmente.'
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
    cameraError.value = 'No se pudo abrir la cámara. Revisá los permisos del navegador o ingresá el código manualmente.'
  }
}

async function onDownloadPdf() {
  if (!verificationResult.value?.comprobante) return
  downloadingPdf.value = true
  try {
    await downloadComprobantePdf(verificationResult.value.comprobante)
  } catch (err) {
    errorMessage.value = err.message || 'No se pudo generar el PDF.'
  } finally {
    downloadingPdf.value = false
  }
}

onMounted(() => {
  if (route.params?.codigo) {
    verificarCodigo(String(route.params.codigo))
  }
})

watch(
  () => route.params?.codigo,
  (newCode) => {
    if (newCode && extractCodigoFromScan(String(newCode)) !== verificationResult.value?.codigo) {
      verificarCodigo(String(newCode))
    }
  }
)

onBeforeUnmount(stopCamera)
</script>

<template>
  <section class="min-h-screen bg-slate-50 px-4 py-6 sm:px-6 lg:px-8">
    <div class="mx-auto max-w-3xl space-y-5">
      <header class="flex flex-col gap-3 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:flex-row sm:items-center sm:justify-between">
        <div class="flex items-start gap-3">
          <div class="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-emerald-900 text-white">
            <ShieldCheck class="h-5 w-5" />
          </div>
          <div>
            <p class="text-xs font-semibold uppercase tracking-wider text-emerald-800">
              Tesorería • Control Antifraude
            </p>
            <h1 class="text-xl font-bold text-slate-900 sm:text-2xl">
              Verificador de Comprobantes
            </h1>
            <p class="text-sm text-slate-600">
              Escaneá el QR del recibo o ingresá el código único para validar su autenticidad y estado vigente (solo cajeros y administradores).
            </p>
          </div>
        </div>
        <div class="flex flex-wrap gap-2">
          <RouterLink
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

      <!-- Formulario de búsqueda manual + cámara QR -->
      <div class="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <form class="flex flex-col gap-2.5 sm:flex-row" @submit.prevent="verificarCodigo()">
          <div class="relative flex-1">
            <QrCode class="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
            <input
              v-model="codeInput"
              type="text"
              placeholder="Ej.: CLP-2026-K7M9P2X4B8Q3 o pegá el enlace QR"
              class="w-full rounded-xl border border-slate-300 py-2 pl-9 pr-3 text-sm font-semibold uppercase text-slate-900 focus:border-emerald-700 focus:outline-none"
            />
          </div>
          <div class="flex gap-2">
            <button
              type="submit"
              :disabled="loading"
              class="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-emerald-800 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-900 disabled:opacity-50 sm:flex-none"
            >
              <Search class="h-4 w-4" />
              {{ loading ? 'Verificando...' : 'Verificar' }}
            </button>
            <button
              v-if="!scanning"
              type="button"
              class="inline-flex items-center justify-center gap-1.5 rounded-xl border border-emerald-800 bg-white px-3.5 py-2 text-sm font-semibold text-emerald-900 hover:bg-emerald-50"
              @click="startCamera"
            >
              <Camera class="h-4 w-4" />
              Escanear QR
            </button>
            <button
              v-else
              type="button"
              class="inline-flex items-center justify-center gap-1.5 rounded-xl border border-red-300 bg-red-50 px-3.5 py-2 text-sm font-semibold text-red-800 hover:bg-red-100"
              @click="stopCamera"
            >
              <CameraOff class="h-4 w-4" />
              Detener cámara
            </button>
          </div>
        </form>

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

        <div v-if="scanning" class="space-y-2">
          <p class="text-xs font-semibold text-emerald-900">
            Apuntá la cámara al código QR del comprobante...
          </p>
          <div class="overflow-hidden rounded-xl border-2 border-emerald-700 bg-black">
            <video ref="videoRef" playsinline muted class="mx-auto max-h-80 w-full object-cover" />
          </div>
          <canvas ref="canvasRef" class="hidden" />
        </div>
      </div>

      <!-- Resultado de verificación -->
      <div
        v-if="verificationResult"
        class="rounded-2xl border-2 p-5 shadow-sm space-y-4"
        :class="{
          'border-emerald-600 bg-emerald-50/70': verificationResult.status === 'valido',
          'border-red-600 bg-red-50/80': verificationResult.status === 'anulado' || verificationResult.status === 'not_found' || verificationResult.status === 'invalid'
        }"
      >
        <!-- VÁLIDO -->
        <template v-if="verificationResult.status === 'valido'">
          <div class="flex flex-wrap items-center justify-between gap-3">
            <div class="flex items-center gap-3">
              <div class="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-emerald-600 text-white">
                <CheckCircle2 class="h-7 w-7" />
              </div>
              <div>
                <p class="text-xs font-bold uppercase tracking-wider text-emerald-800">
                  Autenticidad confirmada en Firestore
                </p>
                <h2 class="text-xl font-extrabold text-emerald-950">
                  COMPROBANTE VÁLIDO
                </h2>
              </div>
            </div>
            <button
              type="button"
              :disabled="downloadingPdf"
              class="inline-flex items-center gap-1.5 rounded-xl bg-emerald-800 px-3.5 py-2 text-xs font-semibold text-white hover:bg-emerald-900 disabled:opacity-50"
              @click="onDownloadPdf"
            >
              <Download class="h-4 w-4" />
              {{ downloadingPdf ? 'Generando...' : 'Descargar PDF oficial' }}
            </button>
          </div>
        </template>

        <!-- ANULADO -->
        <template v-else-if="verificationResult.status === 'anulado'">
          <div class="flex items-center gap-3">
            <div class="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-red-600 text-white">
              <Ban class="h-7 w-7" />
            </div>
            <div>
              <p class="text-xs font-bold uppercase tracking-wider text-red-800">
                Cobranza revertida en Tesorería
              </p>
              <h2 class="text-xl font-extrabold text-red-950">
                COMPROBANTE ANULADO — SIN VALIDEZ
              </h2>
            </div>
          </div>
          <div class="rounded-xl border border-red-200 bg-white p-3.5 text-xs text-red-900 space-y-1">
            <p><strong>Fecha de anulación:</strong> {{ verificationResult.comprobante.anuladoFecha || '—' }}</p>
            <p>
              <strong>Anulado por:</strong>
              {{ verificationResult.comprobante.anuladoPorNombre || verificationResult.comprobante.anuladoPorEmail || '—' }}
            </p>
            <p><strong>Motivo:</strong> {{ verificationResult.comprobante.anuladoMotivo || '—' }}</p>
          </div>
        </template>

        <!-- INVÁLIDO / INEXISTENTE -->
        <template v-else>
          <div class="flex items-center gap-3">
            <div class="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-red-600 text-white">
              <XCircle class="h-7 w-7" />
            </div>
            <div>
              <p class="text-xs font-bold uppercase tracking-wider text-red-800">
                Alerta Antifraude
              </p>
              <h2 class="text-xl font-extrabold text-red-950">
                COMPROBANTE INVÁLIDO O INEXISTENTE
              </h2>
              <p class="text-xs text-red-800 mt-0.5">
                El código <strong>{{ verificationResult.codigo }}</strong> no corresponde a ningún recibo emitido por el sistema.
              </p>
            </div>
          </div>
        </template>

        <!-- Detalle real almacenado en Firestore -->
        <div
          v-if="verificationResult.comprobante"
          class="grid grid-cols-1 gap-2.5 rounded-xl border border-slate-200 bg-white p-4 text-xs sm:grid-cols-2"
        >
          <div>
            <p class="text-[11px] font-semibold uppercase text-slate-500">N° de Recibo</p>
            <p class="font-bold text-slate-900">{{ verificationResult.comprobante.numeroRecibo || '—' }}</p>
          </div>
          <div>
            <p class="text-[11px] font-semibold uppercase text-slate-500">Código Único</p>
            <p class="font-mono font-bold text-emerald-900">{{ verificationResult.comprobante.codigo }}</p>
          </div>
          <div>
            <p class="text-[11px] font-semibold uppercase text-slate-500">Socio</p>
            <p class="font-bold text-slate-900">{{ verificationResult.comprobante.socioNombre || '—' }}</p>
            <p class="text-[11px] text-slate-500">
              N° {{ verificationResult.comprobante.socioCodigo || '—' }} • DNI {{ verificationResult.comprobante.socioDni || '—' }}
            </p>
          </div>
          <div>
            <p class="text-[11px] font-semibold uppercase text-slate-500">Período / Tarifa</p>
            <p class="font-bold text-slate-900">{{ verificationResult.comprobante.periodo }}</p>
            <p class="text-[11px] text-slate-500">{{ verificationResult.comprobante.tarifaNombre || verificationResult.comprobante.tarifaCodigo }}</p>
          </div>
          <div>
            <p class="text-[11px] font-semibold uppercase text-slate-500">Importe Real Imputado</p>
            <p
              class="text-base font-extrabold"
              :class="verificationResult.status === 'anulado' ? 'text-red-700 line-through' : 'text-emerald-900'"
            >
              {{ formatARS(verificationResult.comprobante.montoPagado) }}
            </p>
          </div>
          <div>
            <p class="text-[11px] font-semibold uppercase text-slate-500">Fecha y Método de Pago</p>
            <p class="font-bold text-slate-900">
              {{ verificationResult.comprobante.fechaPago || '—' }} • {{ getMetodoPagoLabel(verificationResult.comprobante.metodoPago) }}
            </p>
            <p class="text-[11px] text-slate-500">
              Cobrado por: {{ verificationResult.comprobante.cajeroNombre || verificationResult.comprobante.cajeroUid || 'Tesorería' }}
            </p>
          </div>
        </div>
      </div>
    </div>
  </section>
</template>
