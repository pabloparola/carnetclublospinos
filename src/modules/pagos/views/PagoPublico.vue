<script setup>
import { computed, onMounted, ref, watch } from 'vue'
import { RouterLink, useRoute, useRouter } from 'vue-router'
import {
  AlertCircle,
  CheckCircle2,
  Clock,
  CreditCard,
  Download,
  RefreshCw,
  Search,
  ShieldCheck,
  UsersRound,
  XCircle
} from 'lucide-vue-next'
import { PagoOnlineService, normalizeDniInput } from '../services/PagoOnlineService'
import { formatARS } from '@/modules/caja/utils/cuotasCalculator'
import { downloadComprobantePdf } from '@/modules/caja/utils/comprobantePdf'

const route = useRoute()
const router = useRouter()

const dniInput = ref('')
const loading = ref(false)
const paying = ref(false)
const loadingIntento = ref(false)
const downloadingCodigo = ref('')
const errorMessage = ref('')

const consulta = ref(null) // { mpHabilitado, socio, cuotasPendientes, totalPendiente }
const selectedCount = ref(1)
const intentoResult = ref(null) // { intento, comprobantes }

const cuotasPendientes = computed(() => consulta.value?.cuotasPendientes || [])

const cuotasSeleccionadas = computed(() => {
  const count = Math.max(0, Math.min(selectedCount.value, cuotasPendientes.value.length))
  return cuotasPendientes.value.slice(0, count)
})

const totalSeleccionado = computed(() =>
  cuotasSeleccionadas.value.reduce((acc, c) => acc + Number(c.montoVigente || 0), 0)
)

function isCuotaSelected(index) {
  return index < selectedCount.value
}

function toggleCuotaFifo(index) {
  // Selección estricta FIFO consecutiva: elegir índice N selecciona 0..N;
  // volver a tocar la última seleccionada la deselecciona (manteniendo al menos 1 si existe).
  const targetCount = index + 1
  if (targetCount === selectedCount.value && targetCount > 1) {
    selectedCount.value = targetCount - 1
  } else {
    selectedCount.value = targetCount
  }
}

async function consultarPorDni(rawDni = null) {
  const clean = normalizeDniInput(rawDni !== null ? rawDni : dniInput.value)
  errorMessage.value = ''
  if (!clean) {
    errorMessage.value = 'Ingresá el DNI del socio (solo números) para consultar sus cuotas.'
    return
  }

  dniInput.value = clean
  loading.value = true
  consulta.value = null
  try {
    const res = await PagoOnlineService.consultarDeudaPublicaPorDni(clean)
    consulta.value = res
    selectedCount.value = res.cuotasPendientes?.length > 0 ? 1 : 0
    if (String(route.params?.dni || '') !== clean) {
      router.replace({ name: 'pago-publico-dni', params: { dni: clean }, query: route.query }).catch(() => {})
    }
  } catch (err) {
    errorMessage.value = err.message || 'No se pudo consultar la cuenta corriente.'
  } finally {
    loading.value = false
  }
}

async function consultarIntento(intentoId) {
  if (!intentoId) return
  loadingIntento.value = true
  try {
    const res = await PagoOnlineService.consultarIntentoPago(intentoId)
    intentoResult.value = res
    if (res.intento?.estado === 'APROBADO' && dniInput.value) {
      // Refrescar cuotas pendientes tras acreditación
      try {
        const refreshed = await PagoOnlineService.consultarDeudaPublicaPorDni(dniInput.value)
        consulta.value = refreshed
        selectedCount.value = refreshed.cuotasPendientes?.length > 0 ? 1 : 0
      } catch {
        // noop
      }
    }
  } catch (err) {
    errorMessage.value = err.message || 'No se pudo consultar el estado del pago.'
  } finally {
    loadingIntento.value = false
  }
}

async function onPagarMercadoPago() {
  if (!consulta.value || cuotasSeleccionadas.value.length === 0) return
  errorMessage.value = ''
  paying.value = true
  try {
    const res = await PagoOnlineService.crearPreferenciaMercadoPago({
      dni: consulta.value.socio?.dni || dniInput.value,
      cuotaIds: cuotasSeleccionadas.value.map((c) => c.id),
      origen: 'PUBLICO'
    })
    if (!res?.initPoint) {
      throw new Error('Mercado Pago no devolvió un enlace de checkout válido.')
    }
    window.location.assign(res.initPoint)
  } catch (err) {
    errorMessage.value = err.message || 'No se pudo iniciar el pago con Mercado Pago.'
  } finally {
    paying.value = false
  }
}

async function onDownloadPdf(comp) {
  if (!comp) return
  downloadingCodigo.value = comp.codigo
  try {
    await downloadComprobantePdf(comp)
  } catch (err) {
    errorMessage.value = err.message || 'No se pudo generar el comprobante PDF.'
  } finally {
    downloadingCodigo.value = ''
  }
}

onMounted(async () => {
  const paramDni = normalizeDniInput(route.params?.dni || '')
  if (paramDni) {
    dniInput.value = paramDni
    await consultarPorDni(paramDni)
  }
  const intentoId = String(route.query?.intento || '').trim()
  if (intentoId) {
    await consultarIntento(intentoId)
  }
})

watch(
  () => route.params?.dni,
  (newDni) => {
    const clean = normalizeDniInput(newDni || '')
    if (clean && clean !== normalizeDniInput(consulta.value?.socio?.dni || '')) {
      consultarPorDni(clean)
    }
  }
)
</script>

<template>
  <section class="min-h-screen bg-slate-50 px-4 py-6 sm:px-6 lg:px-8">
    <div class="mx-auto max-w-2xl space-y-5">
      <!-- Header -->
      <header class="flex flex-col gap-3 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:flex-row sm:items-center sm:justify-between">
        <div class="flex items-center gap-3">
          <img
            src="/images/logo-los-pinos.png"
            alt="Club Los Pinos"
            class="h-12 w-12 shrink-0 object-contain"
          />
          <div>
            <p class="text-xs font-semibold uppercase tracking-wider text-emerald-800">
              Club Los Pinos • Pagos Online
            </p>
            <h1 class="text-xl font-bold text-slate-900">
              Pago de Cuotas con Mercado Pago
            </h1>
            <p class="text-xs text-slate-600">
              Consultá las cuotas pendientes por DNI y aboná sin iniciar sesión.
            </p>
          </div>
        </div>
        <RouterLink
          to="/ingreso"
          class="inline-flex items-center justify-center rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
        >
          Soy socio • Ingresar
        </RouterLink>
      </header>

      <!-- Estado de retorno tras pago -->
      <div
        v-if="intentoResult?.intento"
        data-testid="pago-intento-banner"
        class="rounded-2xl border-2 p-5 shadow-sm space-y-3"
        :class="{
          'border-emerald-500 bg-emerald-50': intentoResult.intento.estado === 'APROBADO',
          'border-amber-400 bg-amber-50': intentoResult.intento.estado === 'PENDIENTE',
          'border-red-400 bg-red-50': intentoResult.intento.estado === 'RECHAZADO' || intentoResult.intento.estado === 'ERROR'
        }"
      >
        <div class="flex flex-wrap items-start justify-between gap-2">
          <div class="flex items-start gap-2.5">
            <CheckCircle2
              v-if="intentoResult.intento.estado === 'APROBADO'"
              class="mt-0.5 h-5 w-5 shrink-0 text-emerald-700"
            />
            <Clock
              v-else-if="intentoResult.intento.estado === 'PENDIENTE'"
              class="mt-0.5 h-5 w-5 shrink-0 text-amber-700"
            />
            <XCircle v-else class="mt-0.5 h-5 w-5 shrink-0 text-red-700" />
            <div>
              <h2 class="text-sm font-extrabold uppercase text-slate-900">
                {{
                  intentoResult.intento.estado === 'APROBADO'
                    ? 'Pago acreditado correctamente'
                    : intentoResult.intento.estado === 'PENDIENTE'
                      ? 'Pago pendiente de confirmación'
                      : 'El pago no pudo completarse'
                }}
              </h2>
              <p class="text-xs text-slate-700">
                Intento {{ intentoResult.intento.intentoId }} • Total: {{ formatARS(intentoResult.intento.montoTotal) }}
                <span v-if="intentoResult.intento.mpPaymentId">
                  • Operación MP #{{ intentoResult.intento.mpPaymentId }}
                </span>
              </p>
            </div>
          </div>
          <button
            v-if="intentoResult.intento.estado === 'PENDIENTE'"
            type="button"
            :disabled="loadingIntento"
            class="inline-flex items-center gap-1 rounded-lg border border-amber-600 bg-white px-3 py-1.5 text-xs font-semibold text-amber-900 hover:bg-amber-100"
            @click="consultarIntento(intentoResult.intento.intentoId)"
          >
            <RefreshCw class="h-3.5 w-3.5" />
            {{ loadingIntento ? 'Actualizando...' : 'Actualizar estado' }}
          </button>
        </div>

        <div v-if="intentoResult.comprobantes?.length" class="space-y-2 pt-1">
          <p class="text-xs font-semibold text-emerald-900">
            Comprobantes oficiales emitidos:
          </p>
          <div
            v-for="comp in intentoResult.comprobantes"
            :key="comp.codigo"
            class="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-emerald-200 bg-white px-3.5 py-2.5 text-xs"
          >
            <div>
              <p class="font-bold text-slate-900">
                {{ comp.numeroRecibo }} — Período {{ comp.periodo }}
              </p>
              <p class="font-mono text-[11px] text-slate-600">
                Código QR: {{ comp.codigo }} • {{ formatARS(comp.montoPagado) }}
              </p>
            </div>
            <button
              type="button"
              data-testid="btn-download-comprobante-pdf"
              :disabled="downloadingCodigo === comp.codigo"
              class="inline-flex items-center gap-1.5 rounded-lg bg-emerald-800 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-900 disabled:opacity-50"
              @click="onDownloadPdf(comp)"
            >
              <Download class="h-3.5 w-3.5" />
              {{ downloadingCodigo === comp.codigo ? 'Generando...' : 'Descargar PDF' }}
            </button>
          </div>
        </div>
      </div>

      <!-- Buscador por DNI -->
      <div class="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm space-y-3">
        <form class="flex flex-col gap-2.5 sm:flex-row" @submit.prevent="consultarPorDni()">
          <div class="relative flex-1">
            <Search class="pointer-events-none absolute left-3 top-3 h-4 w-4 text-slate-400" />
            <input
              v-model="dniInput"
              type="text"
              inputmode="numeric"
              data-testid="pago-publico-dni-input"
              placeholder="Ingresá el DNI del socio (sin puntos)"
              class="w-full rounded-xl border border-slate-300 py-2.5 pl-9 pr-3 text-sm font-semibold text-slate-900 focus:border-emerald-700 focus:outline-none"
            />
          </div>
          <button
            type="submit"
            data-testid="pago-publico-buscar-btn"
            :disabled="loading"
            class="inline-flex items-center justify-center gap-1.5 rounded-xl bg-emerald-800 px-5 py-2.5 text-sm font-semibold text-white hover:bg-emerald-900 disabled:opacity-50"
          >
            <Search class="h-4 w-4" />
            {{ loading ? 'Consultando...' : 'Consultar cuotas' }}
          </button>
        </form>

        <div
          v-if="errorMessage"
          data-testid="pago-publico-error"
          class="flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs font-medium text-red-800"
        >
          <AlertCircle class="mt-0.5 h-4 w-4 shrink-0" />
          <span>{{ errorMessage }}</span>
        </div>
      </div>

      <!-- Resultado de consulta + selección FIFO -->
      <div
        v-if="consulta"
        data-testid="pago-publico-resultado"
        class="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm space-y-4"
      >
        <div class="flex flex-wrap items-start justify-between gap-3 border-b border-slate-100 pb-4">
          <div>
            <p class="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
              Cuenta Corriente
            </p>
            <h2 class="text-lg font-bold text-slate-900">
              {{ consulta.socio.apellido }}, {{ consulta.socio.nombre }}
            </h2>
            <p class="text-xs text-slate-600">
              N° Socio {{ consulta.socio.codigo || 'Pendiente' }} • DNI {{ consulta.socio.dni }}
            </p>
            <div
              v-if="consulta.socio.esGrupoFamiliar"
              class="mt-2 inline-flex items-center gap-1.5 rounded-lg bg-indigo-50 px-2.5 py-1 text-xs font-semibold text-indigo-900"
            >
              <UsersRound class="h-3.5 w-3.5" />
              <span v-if="consulta.socio.consultadoComoAsociado">
                Grupo Familiar — Cuotas unificadas del titular {{ consulta.socio.titularNombre }}
              </span>
              <span v-else>
                Grupo Familiar — Cuenta unificada
              </span>
            </div>
          </div>
          <div class="text-right">
            <p class="text-[11px] font-semibold uppercase text-slate-500">Saldo pendiente</p>
            <p class="text-xl font-extrabold text-slate-900">
              {{ formatARS(consulta.totalPendiente) }}
            </p>
          </div>
        </div>

        <div
          v-if="cuotasPendientes.length === 0"
          class="flex items-center gap-2.5 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm font-semibold text-emerald-900"
        >
          <CheckCircle2 class="h-5 w-5 shrink-0 text-emerald-700" />
          <span>¡Esta cuenta está al día! No hay cuotas pendientes de pago.</span>
        </div>

        <template v-else>
          <div
            v-if="!consulta.mpHabilitado"
            data-testid="mp-no-configurado-banner"
            class="rounded-xl border border-amber-300 bg-amber-50 px-4 py-3 text-xs font-medium text-amber-900"
          >
            <strong>Aviso:</strong> La pasarela de Mercado Pago todavía no fue activada por la tesorería del club. Podés ver tus cuotas actualizadas aquí y abonar en Caja hasta que se habilite.
          </div>

          <div class="flex flex-wrap items-center justify-between gap-2">
            <div>
              <p class="text-xs font-bold text-slate-800">
                Elegí cuántas cuotas abonar (siempre desde la más antigua)
              </p>
              <p class="text-[11px] text-slate-500">
                Los importes se actualizan automáticamente al valor vigente (Regla de Oro).
              </p>
            </div>
            <div class="flex gap-1.5">
              <button
                type="button"
                class="rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-50"
                @click="selectedCount = 1"
              >
                Solo 1ª cuota
              </button>
              <button
                v-if="cuotasPendientes.length > 1"
                type="button"
                data-testid="btn-seleccionar-todas"
                class="rounded-lg border border-emerald-700 bg-emerald-50 px-2.5 py-1 text-[11px] font-semibold text-emerald-900 hover:bg-emerald-100"
                @click="selectedCount = cuotasPendientes.length"
              >
                Todas ({{ cuotasPendientes.length }})
              </button>
            </div>
          </div>

          <div class="space-y-2">
            <button
              v-for="(cuota, idx) in cuotasPendientes"
              :key="cuota.id"
              type="button"
              :data-testid="`cuota-item-${cuota.id}`"
              class="flex w-full items-center justify-between gap-3 rounded-xl border p-3.5 text-left transition"
              :class="
                isCuotaSelected(idx)
                  ? 'border-emerald-600 bg-emerald-50/70 ring-1 ring-emerald-600'
                  : 'border-slate-200 bg-white hover:border-slate-300'
              "
              @click="toggleCuotaFifo(idx)"
            >
              <div class="flex items-center gap-3">
                <input
                  type="checkbox"
                  :checked="isCuotaSelected(idx)"
                  tabindex="-1"
                  class="h-4 w-4 rounded border-slate-300 text-emerald-700 pointer-events-none"
                  readonly
                />
                <div>
                  <p class="text-sm font-bold text-slate-900">
                    Período {{ cuota.periodo }}
                    <span
                      v-if="idx === 0"
                      class="ml-1.5 rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-bold text-emerald-900"
                    >
                      Más antigua
                    </span>
                  </p>
                  <p class="text-xs text-slate-600">
                    {{ cuota.tarifaNombre }}
                  </p>
                </div>
              </div>
              <div class="text-right">
                <p class="text-sm font-extrabold text-slate-900">
                  {{ formatARS(cuota.montoVigente) }}
                </p>
                <p
                  v-if="cuota.montoVigente !== cuota.montoOriginal && cuota.montoOriginal > 0"
                  class="text-[11px] text-slate-500 line-through"
                >
                  {{ formatARS(cuota.montoOriginal) }}
                </p>
              </div>
            </button>
          </div>

          <!-- Resumen y botón pagar -->
          <div class="flex flex-col gap-3 rounded-xl border border-slate-200 bg-slate-50 p-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <p class="text-xs font-semibold text-slate-600">
                {{ cuotasSeleccionadas.length }} cuota(s) seleccionada(s)
              </p>
              <p class="text-xl font-extrabold text-slate-900" data-testid="pago-publico-total">
                {{ formatARS(totalSeleccionado) }}
              </p>
            </div>
            <button
              type="button"
              data-testid="btn-pagar-mp"
              :disabled="paying || !consulta.mpHabilitado || cuotasSeleccionadas.length === 0"
              class="inline-flex items-center justify-center gap-2 rounded-xl bg-sky-600 px-5 py-3 text-sm font-bold text-white shadow-sm hover:bg-sky-700 disabled:cursor-not-allowed disabled:opacity-50"
              @click="onPagarMercadoPago"
            >
              <CreditCard class="h-4 w-4" />
              {{ paying ? 'Redirigiendo a Mercado Pago...' : 'Pagar con Mercado Pago' }}
            </button>
          </div>

          <p class="flex items-center justify-center gap-1.5 text-center text-[11px] text-slate-500">
            <ShieldCheck class="h-3.5 w-3.5 text-emerald-700" />
            Pago procesado por Mercado Pago Checkout Pro • Comprobante oficial con QR verificable.
          </p>
        </template>
      </div>
    </div>
  </section>
</template>
