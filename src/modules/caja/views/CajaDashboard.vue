<script setup>
import { computed, onMounted, ref } from 'vue'
import { RouterLink } from 'vue-router'
import QrcodeVue from 'qrcode.vue'
import { auth } from '@/firebase'
import {
  Wallet,
  Receipt,
  CreditCard,
  FileSpreadsheet,
  Download,
  Search,
  CheckCircle2,
  AlertCircle,
  RefreshCw,
  Save,
  Sparkles,
  Users,
  PlusCircle,
  Ban,
  QrCode,
  FileText,
  Mail,
  MessageCircle,
  Link2,
  KeyRound,
  SlidersHorizontal,
  Layers,
  UsersRound,
  X
} from 'lucide-vue-next'
import { PERMISSIONS } from '@/services/auth/permissions'
import { useUserAccess } from '@/stores/user/useUserAccess'
import { ACTIVIDADES_PRINCIPALES } from '@/modules/carnet/constants/actividades'
import { SocioService } from '@/modules/carnet/services/SocioService'
import { MailService } from '@/services/mail/MailService'
import { TarifaService } from '../services/TarifaService'
import { CuotaService } from '../services/CuotaService'
import {
  buildPublicPagoUrl,
  buildWhatsAppPagoLink
} from '@/modules/pagos/services/PagoOnlineService'
import {
  MESES_NOMBRES,
  METODOS_PAGO,
  METODOS_COBRO,
  buildPlanillaImputadaCSV,
  buildResumenPlanillaImputada,
  calcularCuotaGrupoFamiliar,
  calcularImporteTarifa,
  calcularMontoCuotaActualizado,
  clasificarCuotaImpaga,
  esIntegranteAsociadoGrupo,
  esProximaCuotaCobrable,
  esTitularGrupoFamiliar,
  evaluarEstadoDeudaSocio,
  formatARS,
  getLocalDateString,
  getMetodoPagoLabel,
  getPlanPagoLabel,
  getProximaCuotaCobrable,
  isSocioExentoCuota,
  normalizePlanPago,
  planificarFacturacionMasiva,
  puedeAnularCobro,
  resolverTarifaCodigoSocio
} from '../utils/cuotasCalculator'
import { buildVerificacionUrl, buildWhatsAppReceiptUrl } from '../utils/comprobanteUtils'
import { downloadComprobantePdf } from '../utils/comprobantePdf'

const { can, roles, profile, loadUserAccess } = useUserAccess()

const activeTab = ref('cobranza') // 'cobranza' | 'facturacion' | 'planilla' | 'tarifas'
const loading = ref(true)
const loadingCuotas = ref(false)
const loadingPlanilla = ref(false)
const loadingFacturacion = ref(false)
const runningFacturacion = ref(false)
const facturacionProgress = ref('')
const busyAction = ref(false)
const errorMessage = ref('')
const successMessage = ref('')

const socios = ref([])
const tarifas = ref([])
const tarifasMap = ref({})
const searchQuery = ref('')
const selectedSocio = ref(null)
const socioPlanInput = ref('EFECTIVO_TRANSFERENCIA')
const cuotasSocio = ref([])
const cuotasPagadas = ref([])
const anulaciones = ref([])

// Estado de Facturación Masiva Mensual
const factAnio = ref(new Date().getFullYear())
const factMes = ref(String(new Date().getMonth() + 1).padStart(2, '0'))
const factActividad = ref('')
const cuotasPeriodoPreview = ref([])
const facturacionesHistorial = ref([])
const confirmFacturacionModal = ref(false)

const anularTarget = ref(null)
const anularMotivo = ref('')

const cobrarTarget = ref(null)
const ajustarTarget = ref(null)
const ajustarMotivo = ref('')

const comprobanteModal = ref(null)
const downloadingPdf = ref(false)
const sendingMail = ref(false)
const comprobanteFeedback = ref('')
const comprobanteError = ref('')

const planillaFiltros = ref({
  fechaDesde: '',
  fechaHasta: '',
  periodo: '',
  metodoPago: '',
  tipo: '',
  search: ''
})

const genAnio = ref(new Date().getFullYear())
const genMetodoPago = ref('EFECTIVO_TRANSFERENCIA')
const genTarifaOverride = ref('')
const cobroMetodoPago = ref('EFECTIVO')

const filteredSocios = computed(() => {
  const q = searchQuery.value.trim().toLowerCase()
  return socios.value
    .filter((s) => s.estado !== 'rechazado')
    .filter((s) => {
      if (!q) return true
      const txt = `${s.apellido} ${s.nombre} ${s.dni} ${s.codigo} ${s.mail}`.toLowerCase()
      return txt.includes(q)
    })
    .sort((a, b) =>
      `${a.apellido || ''} ${a.nombre || ''}`.localeCompare(`${b.apellido || ''} ${b.nombre || ''}`, 'es')
    )
})

const selectedTarifaSugerida = computed(() =>
  selectedSocio.value ? resolverTarifaCodigoSocio(selectedSocio.value, genAnio.value) : null
)

const selectedDeuda = computed(() =>
  selectedSocio.value
    ? evaluarEstadoDeudaSocio(selectedSocio.value, cuotasSocio.value, tarifasMap.value)
    : {
        estadoCuenta: 'al_dia',
        cuotasAdeudadas: [],
        cuotasAVencer: [],
        cuotasVencidas: [],
        cuotasEnMora: [],
        deudaAVencer: 0,
        deudaVencida: 0,
        deudaEnMora: 0,
        totalAdeudado: 0,
        tieneDeudaExigible: false
      }
)

const proximaCuotaCobrable = computed(() => getProximaCuotaCobrable(cuotasSocio.value))

const cajeroDisplayName = computed(
  () =>
    profile?.value?.nombre ||
    auth.currentUser?.displayName ||
    auth.currentUser?.email ||
    auth.currentUser?.uid ||
    'Tesorería'
)

const cobrarTargetMonto = computed(() =>
  cobrarTarget.value
    ? calcularMontoCuotaActualizado(cobrarTarget.value, tarifasMap.value, cobroMetodoPago.value)
    : 0
)

const ajustarTargetMontoRef = computed(() =>
  ajustarTarget.value
    ? calcularMontoCuotaActualizado(ajustarTarget.value, tarifasMap.value, 'EFECTIVO')
    : 0
)

const cuotasConMonto = computed(() =>
  cuotasSocio.value.map((c) => {
    const { categoriaDeuda, mesesAtraso } = clasificarCuotaImpaga(c)
    return {
      ...c,
      categoriaDeuda,
      mesesAtraso,
      esCobrableFIFO: esProximaCuotaCobrable(c, cuotasSocio.value),
      montoActualizado: calcularMontoCuotaActualizado(c, tarifasMap.value, cobroMetodoPago.value)
    }
  })
)

const sociosById = computed(() => {
  const map = new Map()
  for (const s of socios.value) {
    if (s?.id) map.set(s.id, s)
  }
  return map
})

const cuotasPagadasEnriquecidas = computed(() =>
  cuotasPagadas.value.map((c) => {
    const s = sociosById.value.get(c.socioId)
    return {
      ...c,
      socioNombre: c.socioNombre || (s ? `${s.apellido || ''}, ${s.nombre || ''}`.trim() : '—'),
      socioDni: c.socioDni || s?.dni || '',
      socioCodigo: c.socioCodigo || s?.codigo || ''
    }
  })
)

const anulacionesEnriquecidas = computed(() =>
  anulaciones.value.map((a) => {
    const s = sociosById.value.get(a.socioId)
    return {
      ...a,
      socioNombre: a.socioNombre || (s ? `${s.apellido || ''}, ${s.nombre || ''}`.trim() : '—'),
      socioDni: a.socioDni || s?.dni || '',
      socioCodigo: a.socioCodigo || s?.codigo || ''
    }
  })
)

const planillaResumen = computed(() =>
  buildResumenPlanillaImputada(
    cuotasPagadasEnriquecidas.value,
    planillaFiltros.value,
    anulacionesEnriquecidas.value
  )
)

const periodosPlanilla = computed(() => {
  const set = new Set()
  for (const c of cuotasPagadas.value) {
    if (c?.periodo) set.add(c.periodo)
  }
  for (const a of anulaciones.value) {
    if (a?.periodo) set.add(a.periodo)
  }
  return Array.from(set).sort((a, b) => b.localeCompare(a))
})

const facturacionPreview = computed(() =>
  planificarFacturacionMasiva({
    socios: socios.value,
    cuotasDelPeriodo: cuotasPeriodoPreview.value,
    tarifasMap: tarifasMap.value,
    anio: Number(factAnio.value),
    mes: factMes.value,
    actividadFiltro: factActividad.value
  })
)

const selectedSocioPlanActual = computed(() =>
  normalizePlanPago(selectedSocio.value?.planPago)
)

const selectedSocioAsociadosGrupo = computed(() => {
  if (!selectedSocio.value || !esTitularGrupoFamiliar(selectedSocio.value)) return []
  return socios.value.filter(
    (s) =>
      s.grupoFamiliarId === selectedSocio.value.grupoFamiliarId &&
      s.grupoFamiliarRol === 'asociado'
  )
})

const selectedSocioTitularGrupo = computed(() => {
  if (!selectedSocio.value || !esIntegranteAsociadoGrupo(selectedSocio.value)) return null
  return sociosById.value.get(selectedSocio.value.grupoFamiliarTitularId) || null
})

const selectedSocioWhatsAppPagoUrl = computed(() =>
  selectedSocio.value?.dni
    ? buildWhatsAppPagoLink(selectedSocio.value, selectedDeuda.value.totalAdeudado)
    : ''
)

async function onCopiarLinkPagoSocio() {
  if (!selectedSocio.value?.dni) return
  const url = buildPublicPagoUrl(selectedSocio.value.dni)
  try {
    if (navigator?.clipboard?.writeText) {
      await navigator.clipboard.writeText(url)
    }
    successMessage.value = `Link permanente de pago copiado: ${url}`
  } catch {
    successMessage.value = `Link permanente de pago: ${url}`
  }
}

const selectedGrupoCuotaPreview = computed(() => {
  if (!selectedSocio.value || !esTitularGrupoFamiliar(selectedSocio.value)) return null
  return calcularCuotaGrupoFamiliar({
    titular: selectedSocio.value,
    asociados: selectedSocioAsociadosGrupo.value,
    tarifasMap: tarifasMap.value,
    anioReferencia: Number(genAnio.value),
    metodoPago: genMetodoPago.value
  })
})

async function loadFacturacionPreview() {
  loadingFacturacion.value = true
  errorMessage.value = ''
  try {
    const periodo = `${Number(factAnio.value)}-${String(factMes.value).padStart(2, '0')}`
    const [cuotasMes, historial] = await Promise.all([
      CuotaService.listByPeriodo(periodo),
      CuotaService.listFacturaciones()
    ])
    cuotasPeriodoPreview.value = cuotasMes
    facturacionesHistorial.value = historial
  } catch (err) {
    errorMessage.value = err.message || 'No se pudo cargar la vista previa de facturación masiva.'
  } finally {
    loadingFacturacion.value = false
  }
}

async function ejecutarFacturacionMasiva() {
  errorMessage.value = ''
  successMessage.value = ''
  runningFacturacion.value = true
  facturacionProgress.value = 'Emitiendo cuotas del período...'
  try {
    const operador = {
      uid: auth.currentUser?.uid || profile?.value?.uid || '',
      email: auth.currentUser?.email || profile?.value?.mail || '',
      nombre: cajeroDisplayName.value
    }
    const res = await CuotaService.generarFacturacionMasiva({
      socios: socios.value,
      anio: Number(factAnio.value),
      mes: factMes.value,
      actividadFiltro: factActividad.value,
      tarifasMap: tarifasMap.value,
      operador,
      userRoles: roles?.value || [],
      onProgress: ({ batchIndex, totalBatches }) => {
        facturacionProgress.value = `Escribiendo lote ${batchIndex} de ${totalBatches}...`
      }
    })
    confirmFacturacionModal.value = false
    await loadFacturacionPreview()
    if (selectedSocio.value) {
      cuotasSocio.value = await CuotaService.listBySocioId(selectedSocio.value.id)
    }
    successMessage.value =
      res.createdCount > 0
        ? `Facturación masiva ${res.periodo} completada: ${res.createdCount} cuota(s) emitida(s) (${formatARS(res.totalMontoProyectado)} proyectado) • ${res.skippedCount} omitida(s).`
        : `No había cuotas nuevas para emitir en el período ${res.periodo}.`
  } catch (err) {
    errorMessage.value = err.message || 'No se pudo ejecutar la facturación masiva.'
  } finally {
    runningFacturacion.value = false
    facturacionProgress.value = ''
  }
}

async function onCambiarPlanSocio() {
  if (!selectedSocio.value) return
  errorMessage.value = ''
  successMessage.value = ''
  busyAction.value = true
  try {
    const res = await CuotaService.cambiarPlanPagoSocio({
      socio: selectedSocio.value,
      nuevoPlanPago: socioPlanInput.value,
      tarifasMap: tarifasMap.value
    })
    selectedSocio.value = res.socioActualizado
    const sIdx = socios.value.findIndex((s) => s.id === res.socioActualizado.id)
    if (sIdx !== -1) socios.value[sIdx] = res.socioActualizado
    cuotasSocio.value = res.cuotasActualizadas
    genMetodoPago.value = res.socioActualizado.planPago
    cobroMetodoPago.value =
      res.socioActualizado.planPago === 'TARJETA_CREDITO' ? 'TARJETA_CREDITO' : 'EFECTIVO'
    successMessage.value = `Plan de pago actualizado a ${getPlanPagoLabel(res.socioActualizado.planPago)}. Se actualizaron ${res.cantidadActualizadas} cuota(s) impaga(s) al nuevo plan.`
  } catch (err) {
    errorMessage.value = err.message || 'No se pudo cambiar el plan de pago del socio.'
  } finally {
    busyAction.value = false
  }
}

function puedeAnular(cuota) {
  return puedeAnularCobro(cuota, roles?.value || [], getLocalDateString())
}

function abrirModalAnular(cuota) {
  errorMessage.value = ''
  successMessage.value = ''
  anularTarget.value = cuota
  anularMotivo.value = ''
}

function cerrarModalAnular() {
  anularTarget.value = null
  anularMotivo.value = ''
}

async function confirmarAnulacion() {
  if (!anularTarget.value) return
  errorMessage.value = ''
  successMessage.value = ''
  busyAction.value = true
  try {
    const operador = {
      uid: auth.currentUser?.uid || profile?.value?.uid || '',
      email: auth.currentUser?.email || profile?.value?.mail || '',
      nombre:
        profile?.value?.nombre ||
        auth.currentUser?.displayName ||
        auth.currentUser?.email ||
        auth.currentUser?.uid ||
        ''
    }
    const { cuotaRevertida, anulacion } = await CuotaService.anularPago({
      cuota: anularTarget.value,
      motivo: anularMotivo.value,
      operador,
      userRoles: roles?.value || [],
      todayStr: getLocalDateString()
    })

    const idx = cuotasSocio.value.findIndex((c) => c.id === cuotaRevertida.id)
    if (idx !== -1) cuotasSocio.value[idx] = cuotaRevertida
    cuotasPagadas.value = cuotasPagadas.value.filter((c) => c.id !== cuotaRevertida.id)
    anulaciones.value = [anulacion, ...anulaciones.value]

    successMessage.value = `Cobro anulado para período ${cuotaRevertida.periodo} (${formatARS(anulacion.montoAnulado)}). La cuota volvió a estado pendiente y quedó registrada en auditoría.`
    cerrarModalAnular()
  } catch (err) {
    errorMessage.value = err.message || 'No se pudo anular el cobro.'
  } finally {
    busyAction.value = false
  }
}

async function loadPlanilla() {
  loadingPlanilla.value = true
  try {
    const [pagadasList, anulacionesList] = await Promise.all([
      CuotaService.listPagadas(),
      CuotaService.listAnulaciones()
    ])
    cuotasPagadas.value = pagadasList
    anulaciones.value = anulacionesList
  } catch (err) {
    errorMessage.value = err.message || 'No se pudo cargar la planilla de cuotas imputadas.'
  } finally {
    loadingPlanilla.value = false
  }
}

function limpiarFiltrosPlanilla() {
  planillaFiltros.value = {
    fechaDesde: '',
    fechaHasta: '',
    periodo: '',
    metodoPago: '',
    tipo: '',
    search: ''
  }
}

function exportarPlanillaCSV() {
  const csv = buildPlanillaImputadaCSV(planillaResumen.value.rows)
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  const today = getLocalDateString()
  link.href = url
  link.setAttribute('download', `planilla-cuotas-imputadas-${today}.csv`)
  document.body.appendChild(link)
  link.click()
  document.body.removeChild(link)
  URL.revokeObjectURL(url)
}

async function loadInitial() {
  loading.value = true
  errorMessage.value = ''
  try {
    const [sociosList, tarifasList, pagadasList, anulacionesList] = await Promise.all([
      SocioService.list(),
      TarifaService.list(),
      CuotaService.listPagadas(),
      CuotaService.listAnulaciones()
    ])
    socios.value = sociosList
    tarifas.value = tarifasList.map((t) => ({ ...t }))
    const map = {}
    for (const t of tarifasList) map[t.codigo] = { ...t }
    tarifasMap.value = map
    cuotasPagadas.value = pagadasList
    anulaciones.value = anulacionesList
  } catch (err) {
    errorMessage.value = err.message || 'No se pudieron cargar los datos de caja.'
  } finally {
    loading.value = false
  }
}

async function selectSocio(socio) {
  selectedSocio.value = socio
  const planActual = normalizePlanPago(socio?.planPago)
  socioPlanInput.value = planActual
  genMetodoPago.value = planActual
  cobroMetodoPago.value = planActual === 'TARJETA_CREDITO' ? 'TARJETA_CREDITO' : 'EFECTIVO'
  genTarifaOverride.value = esTitularGrupoFamiliar(socio)
    ? 'GRUPO_FAMILIAR'
    : resolverTarifaCodigoSocio(socio, genAnio.value) || ''
  errorMessage.value = ''
  successMessage.value = ''
  loadingCuotas.value = true
  try {
    cuotasSocio.value = await CuotaService.listBySocioId(socio.id)
  } catch (err) {
    errorMessage.value = err.message || 'No se pudieron cargar las cuotas del socio.'
  } finally {
    loadingCuotas.value = false
  }
}

async function onGenerarCuotas(soloMesActual = false) {
  if (!selectedSocio.value) return
  errorMessage.value = ''
  successMessage.value = ''
  busyAction.value = true
  try {
    const meses = soloMesActual ? [String(new Date().getMonth() + 1).padStart(2, '0')] : null
    const res = await CuotaService.generarCuotasSocio({
      socio: selectedSocio.value,
      anio: Number(genAnio.value),
      meses,
      metodoPago: genMetodoPago.value,
      tarifaCodigoOverride: genTarifaOverride.value || null,
      tarifasMap: tarifasMap.value,
      asociadosGrupo: selectedSocioAsociadosGrupo.value
    })
    cuotasSocio.value = await CuotaService.listBySocioId(selectedSocio.value.id)
    successMessage.value = `Se emitieron/actualizaron ${res.createdCount} cuota(s) (${res.tarifaCodigo} • ${formatARS(res.montoOriginal)}).`
  } catch (err) {
    errorMessage.value = err.message || 'No se pudieron generar las cuotas.'
  } finally {
    busyAction.value = false
  }
}

function buildComprobanteFromCuota(cuota) {
  if (!cuota) return null
  if (cuota.comprobante?.codigo) return cuota.comprobante
  if (!cuota.comprobanteCodigo) return null
  const socio = sociosById.value.get(cuota.socioId) || selectedSocio.value
  return {
    codigo: cuota.comprobanteCodigo,
    numeroRecibo: cuota.numeroRecibo || '',
    cuotaId: cuota.id,
    socioId: cuota.socioId || socio?.id || '',
    socioNombre:
      cuota.socioNombre || (socio ? `${socio.apellido || ''}, ${socio.nombre || ''}`.trim() : '—'),
    socioCodigo: cuota.socioCodigo || socio?.codigo || '',
    socioDni: cuota.socioDni || socio?.dni || '',
    socioMail: cuota.socioMail || socio?.mail || '',
    socioTelefono: cuota.socioTelefono || socio?.telefono || '',
    periodo: cuota.periodo || '',
    tarifaCodigo: cuota.tarifaCodigo || '',
    tarifaNombre: cuota.tarifaNombre || cuota.tarifaCodigo || '',
    metodoPago: cuota.metodoPago || '',
    montoOriginal: Number(cuota.montoOriginal ?? 0),
    montoPagado: Number(cuota.montoPagado ?? cuota.montoOriginal ?? 0),
    fechaPago: cuota.fechaPago || '',
    cajeroUid: cuota.cajeroUid || '',
    cajeroNombre: cuota.cajeroNombre || cuota.cajeroUid || '',
    estado: 'vigente'
  }
}

function abrirModalComprobante(cuotaOrComp) {
  const comp = cuotaOrComp?.codigo ? cuotaOrComp : buildComprobanteFromCuota(cuotaOrComp)
  if (!comp) return
  comprobanteFeedback.value = ''
  comprobanteError.value = ''
  comprobanteModal.value = comp
}

function cerrarModalComprobante() {
  comprobanteModal.value = null
  comprobanteFeedback.value = ''
  comprobanteError.value = ''
}

async function onDescargarComprobantePdf(comp) {
  if (!comp) return
  comprobanteError.value = ''
  comprobanteFeedback.value = ''
  downloadingPdf.value = true
  try {
    const filename = await downloadComprobantePdf(comp)
    comprobanteFeedback.value = `PDF descargado: ${filename}`
  } catch (err) {
    comprobanteError.value = err.message || 'No se pudo generar el PDF del comprobante.'
  } finally {
    downloadingPdf.value = false
  }
}

async function onEnviarComprobanteMail(comp) {
  if (!comp) return
  comprobanteError.value = ''
  comprobanteFeedback.value = ''
  sendingMail.value = true
  try {
    const res = await MailService.sendComprobantePagoEmail(comp, comp.socioMail)
    if (res?.skipped) {
      comprobanteError.value = 'La plantilla de mail de comprobantes está deshabilitada.'
    } else {
      comprobanteFeedback.value = `Comprobante enviado por mail a ${comp.socioMail}.`
    }
  } catch (err) {
    comprobanteError.value = err.message || 'No se pudo enviar el comprobante por mail.'
  } finally {
    sendingMail.value = false
  }
}

function onEnviarComprobanteWhatsApp(comp) {
  if (!comp) return
  const url = buildWhatsAppReceiptUrl(comp, comp.socioTelefono)
  window.open(url, '_blank', 'noopener,noreferrer')
}

function abrirModalCobro(cuota) {
  errorMessage.value = ''
  successMessage.value = ''
  cobrarTarget.value = cuota
}

function cerrarModalCobro() {
  cobrarTarget.value = null
}

function abrirModalAjuste(cuota) {
  errorMessage.value = ''
  successMessage.value = ''
  ajustarTarget.value = cuota
  ajustarMotivo.value = ''
}

function cerrarModalAjuste() {
  ajustarTarget.value = null
  ajustarMotivo.value = ''
}

async function confirmarAjusteCuota() {
  if (!ajustarTarget.value) return
  const cuota = ajustarTarget.value
  errorMessage.value = ''
  successMessage.value = ''
  busyAction.value = true
  try {
    const operador = {
      uid: auth.currentUser?.uid || profile?.value?.uid || '',
      email: auth.currentUser?.email || profile?.value?.mail || '',
      nombre: cajeroDisplayName.value
    }
    const { cuotaAjustada } = await CuotaService.ajustarCuota({
      cuota,
      motivo: ajustarMotivo.value,
      operador,
      userRoles: roles?.value || [],
      tarifasMap: tarifasMap.value,
      socio: selectedSocio.value,
      cuotasSocio: cuotasSocio.value,
      todayStr: getLocalDateString()
    })
    const idx = cuotasSocio.value.findIndex((c) => c.id === cuota.id)
    if (idx !== -1) cuotasSocio.value[idx] = cuotaAjustada
    const pIdx = cuotasPagadas.value.findIndex((c) => c.id === cuotaAjustada.id)
    if (pIdx !== -1) {
      cuotasPagadas.value[pIdx] = cuotaAjustada
    } else {
      cuotasPagadas.value = [cuotaAjustada, ...cuotasPagadas.value]
    }
    cerrarModalAjuste()
    successMessage.value = `Ajuste registrado para período ${cuotaAjustada.periodo} ($0 a caja). Quedó auditado con motivo y usuario responsable.`
  } catch (err) {
    errorMessage.value = err.message || 'No se pudo registrar el ajuste de la cuota.'
  } finally {
    busyAction.value = false
  }
}

async function confirmarCobroCuota() {
  if (!cobrarTarget.value) return
  const cuota = cobrarTarget.value
  errorMessage.value = ''
  successMessage.value = ''
  busyAction.value = true
  try {
    const paid = await CuotaService.registrarPago({
      cuota,
      metodoPago: cobroMetodoPago.value,
      tarifasMap: tarifasMap.value,
      cajeroUid: auth.currentUser?.uid || '',
      cajeroNombre: cajeroDisplayName.value,
      socio: selectedSocio.value,
      cuotasSocio: cuotasSocio.value
    })
    const idx = cuotasSocio.value.findIndex((c) => c.id === cuota.id)
    if (idx !== -1) cuotasSocio.value[idx] = paid
    const pIdx = cuotasPagadas.value.findIndex((c) => c.id === paid.id)
    if (pIdx !== -1) {
      cuotasPagadas.value[pIdx] = paid
    } else {
      cuotasPagadas.value = [paid, ...cuotasPagadas.value]
    }
    cerrarModalCobro()
    successMessage.value = `Pago registrado para período ${paid.periodo}: ${formatARS(paid.montoPagado)} (${getMetodoPagoLabel(paid.metodoPago)})${paid.numeroRecibo ? ` • Recibo ${paid.numeroRecibo}` : ''}.`
    if (paid.comprobante?.codigo || paid.comprobanteCodigo) {
      abrirModalComprobante(paid)
    }
  } catch (err) {
    errorMessage.value = err.message || 'No se pudo registrar el pago.'
  } finally {
    busyAction.value = false
  }
}

async function onGuardarTarifa(tarifa) {
  errorMessage.value = ''
  successMessage.value = ''
  busyAction.value = true
  try {
    const saved = await TarifaService.saveTarifa(tarifa)
    tarifasMap.value = {
      ...tarifasMap.value,
      [saved.codigo]: { ...saved }
    }
    successMessage.value = `Tarifa "${saved.nombre}" actualizada a ${formatARS(saved.montoBase + saved.montoAdicional)}.`
  } catch (err) {
    errorMessage.value = err.message || 'No se pudo guardar la tarifa.'
  } finally {
    busyAction.value = false
  }
}

async function onSeedTarifas() {
  errorMessage.value = ''
  successMessage.value = ''
  busyAction.value = true
  try {
    const list = await TarifaService.seedDefaultTarifas()
    tarifas.value = list.map((t) => ({ ...t }))
    const map = {}
    for (const t of list) map[t.codigo] = { ...t }
    tarifasMap.value = map
    successMessage.value = 'Tarifas base Enero 2026 cargadas en Firestore.'
  } catch (err) {
    errorMessage.value = err.message || 'No se pudieron inicializar las tarifas base.'
  } finally {
    busyAction.value = false
  }
}

onMounted(async () => {
  if (auth.currentUser) {
    await loadUserAccess(auth.currentUser)
  }
  await loadInitial()
})
</script>

<template>
  <section class="min-h-screen bg-slate-50 px-4 py-6 sm:px-6 lg:px-8">
    <div class="mx-auto max-w-6xl space-y-5">
      <header class="flex flex-col gap-3 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:flex-row sm:items-center sm:justify-between">
        <div class="flex items-start gap-3">
          <div class="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-emerald-900 text-white">
            <Wallet class="h-5 w-5" />
          </div>
          <div>
            <p class="text-xs font-semibold uppercase tracking-wider text-emerald-800">
              Tesorería • Cobranzas
            </p>
            <h1 class="text-xl font-bold text-slate-900 sm:text-2xl">
              Caja, Tarifas y Cuotas
            </h1>
            <p class="text-sm text-slate-600">
              Regla de Oro activa: las cuotas impagas se actualizan automáticamente al valor de la tarifa vigente a la fecha de pago.
            </p>
          </div>
        </div>
        <div class="flex flex-wrap gap-2">
          <button
            type="button"
            class="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
            @click="loadInitial"
          >
            <RefreshCw class="h-4 w-4" />
            Actualizar
          </button>
          <RouterLink
            to="/verificar"
            class="inline-flex items-center gap-1.5 rounded-lg border border-emerald-700 bg-emerald-50 px-3 py-2 text-sm font-semibold text-emerald-900 hover:bg-emerald-100"
          >
            <QrCode class="h-4 w-4" />
            Verificar QR
          </RouterLink>
          <RouterLink
            v-if="can(PERMISSIONS.GRUPOS_FAMILIARES_MANAGE)"
            to="/admin/grupos-familiares"
            class="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
          >
            <UsersRound class="h-4 w-4" />
            Grupos Familiares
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
            v-if="can(PERMISSIONS.INTEGRACIONES_MANAGE)"
            to="/admin/integraciones"
            class="inline-flex items-center gap-1.5 rounded-lg border border-sky-300 bg-sky-50 px-3 py-2 text-sm font-semibold text-sky-900 hover:bg-sky-100"
          >
            <KeyRound class="h-4 w-4" />
            Integraciones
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

      <!-- Pestañas -->
      <div class="flex flex-wrap gap-2 rounded-2xl border border-slate-200 bg-white p-3 shadow-sm">
        <button
          type="button"
          class="inline-flex items-center gap-1.5 rounded-lg px-4 py-2 text-sm font-semibold transition"
          :class="
            activeTab === 'cobranza'
              ? 'bg-emerald-800 text-white'
              : 'border border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
          "
          @click="activeTab = 'cobranza'"
        >
          <Receipt class="h-4 w-4" />
          Cobranza y Cuotas
        </button>
        <button
          type="button"
          class="inline-flex items-center gap-1.5 rounded-lg px-4 py-2 text-sm font-semibold transition"
          :class="
            activeTab === 'facturacion'
              ? 'bg-emerald-800 text-white'
              : 'border border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
          "
          @click="activeTab = 'facturacion'; loadFacturacionPreview()"
        >
          <Layers class="h-4 w-4" />
          Facturación Masiva
        </button>
        <button
          type="button"
          class="inline-flex items-center gap-1.5 rounded-lg px-4 py-2 text-sm font-semibold transition"
          :class="
            activeTab === 'planilla'
              ? 'bg-emerald-800 text-white'
              : 'border border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
          "
          @click="activeTab = 'planilla'; loadPlanilla()"
        >
          <FileSpreadsheet class="h-4 w-4" />
          Planilla Imputada
        </button>
        <button
          type="button"
          class="inline-flex items-center gap-1.5 rounded-lg px-4 py-2 text-sm font-semibold transition"
          :class="
            activeTab === 'tarifas'
              ? 'bg-emerald-800 text-white'
              : 'border border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
          "
          @click="activeTab = 'tarifas'"
        >
          <CreditCard class="h-4 w-4" />
          Tarifas Vigentes
        </button>
      </div>

      <div v-if="loading" class="rounded-2xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
        Cargando datos de caja...
      </div>

      <!-- PESTAÑA 1: COBRANZA Y CUOTAS -->
      <div v-else-if="activeTab === 'cobranza'" class="grid grid-cols-1 gap-5 lg:grid-cols-12">
        <!-- Lista de socios -->
        <div class="space-y-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm lg:col-span-4">
          <div class="relative">
            <Search class="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
            <input
              v-model="searchQuery"
              type="text"
              placeholder="Buscar socio por apellido, DNI o N°..."
              class="w-full rounded-lg border border-slate-300 py-2 pl-9 pr-3 text-sm text-slate-900 focus:border-emerald-700 focus:outline-none"
            />
          </div>

          <div class="max-h-[62vh] space-y-1.5 overflow-y-auto pr-1">
            <button
              v-for="s in filteredSocios"
              :key="s.id"
              type="button"
              class="flex w-full items-center justify-between gap-2 rounded-xl border p-3 text-left transition"
              :class="
                selectedSocio?.id === s.id
                  ? 'border-emerald-600 bg-emerald-50'
                  : 'border-slate-200 bg-white hover:bg-slate-50'
              "
              @click="selectSocio(s)"
            >
              <div class="min-w-0">
                <p class="truncate text-sm font-bold text-slate-900">
                  {{ s.apellido }}, {{ s.nombre }}
                </p>
                <p class="text-xs text-slate-500">
                  N° {{ s.codigo || 'Pend.' }} • DNI {{ s.dni || '—' }} • {{ s.actividadId || '—' }}
                </p>
              </div>
              <span
                v-if="esTitularGrupoFamiliar(s)"
                class="shrink-0 rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-semibold text-emerald-900"
              >
                Titular GF
              </span>
              <span
                v-else-if="esIntegranteAsociadoGrupo(s)"
                class="shrink-0 rounded-full bg-sky-100 px-2 py-0.5 text-[10px] font-semibold text-sky-900"
              >
                Asociado GF
              </span>
              <span
                v-else-if="isSocioExentoCuota(s)"
                class="shrink-0 rounded-full bg-indigo-100 px-2 py-0.5 text-[10px] font-semibold text-indigo-800"
              >
                Exento
              </span>
            </button>
          </div>
        </div>

        <!-- Detalle de cuenta del socio -->
        <div class="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm lg:col-span-8">
          <div v-if="!selectedSocio" class="py-12 text-center text-sm text-slate-500">
            Seleccioná un socio de la lista para ver sus cuotas, emitir períodos o registrar pagos.
          </div>

          <template v-else>
            <div class="flex flex-wrap items-start justify-between gap-3 border-b border-slate-100 pb-4">
              <div>
                <h2 class="text-lg font-bold text-slate-900">
                  {{ selectedSocio.apellido }}, {{ selectedSocio.nombre }}
                </h2>
                <p class="text-xs text-slate-500">
                  N° {{ selectedSocio.codigo || 'Sin asignar' }} • DNI {{ selectedSocio.dni }} • {{ selectedSocio.actividadId }}
                </p>
              </div>
              <div class="flex flex-col items-end gap-2">
                <span
                  class="inline-block rounded-full px-3 py-1 text-xs font-semibold"
                  :class="{
                    'bg-indigo-100 text-indigo-800': selectedDeuda.estadoCuenta === 'exento',
                    'bg-emerald-100 text-emerald-900': selectedDeuda.estadoCuenta === 'al_dia' || selectedDeuda.estadoCuenta === 'a_vencer',
                    'bg-amber-100 text-amber-900': selectedDeuda.estadoCuenta === 'vencida',
                    'bg-red-100 text-red-900': selectedDeuda.estadoCuenta === 'en_mora'
                  }"
                >
                  {{
                    selectedDeuda.estadoCuenta === 'exento'
                      ? 'Colaborador • Exento de cuota'
                      : selectedDeuda.estadoCuenta === 'al_dia'
                        ? 'Al día'
                        : selectedDeuda.estadoCuenta === 'a_vencer'
                          ? 'Al día (con cuotas a vencer)'
                          : selectedDeuda.estadoCuenta === 'vencida'
                            ? 'Con deuda vencida'
                            : 'En mora (3+ meses de atraso)'
                  }}
                </span>
                <div v-if="selectedSocio.dni" class="flex flex-wrap justify-end gap-1.5">
                  <button
                    type="button"
                    data-testid="btn-caja-copiar-link-pago"
                    class="inline-flex items-center gap-1 rounded-lg border border-sky-300 bg-sky-50 px-2.5 py-1 text-[11px] font-semibold text-sky-900 hover:bg-sky-100"
                    @click="onCopiarLinkPagoSocio"
                  >
                    <Link2 class="h-3.5 w-3.5" />
                    Copiar link pago
                  </button>
                  <a
                    :href="selectedSocioWhatsAppPagoUrl"
                    target="_blank"
                    rel="noopener noreferrer"
                    class="inline-flex items-center gap-1 rounded-lg border border-emerald-300 bg-emerald-50 px-2.5 py-1 text-[11px] font-semibold text-emerald-900 hover:bg-emerald-100"
                  >
                    <MessageCircle class="h-3.5 w-3.5" />
                    WhatsApp pago
                  </a>
                </div>
              </div>
            </div>

            <!-- Plan de pago habitual del socio -->
            <div
              v-if="!esIntegranteAsociadoGrupo(selectedSocio) && (!isSocioExentoCuota(selectedSocio) || esTitularGrupoFamiliar(selectedSocio))"
              class="flex flex-col gap-2 rounded-xl border border-slate-200 bg-slate-50 p-3 sm:flex-row sm:items-center sm:justify-between"
            >
              <div>
                <p class="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                  Plan de pago habitual del socio
                </p>
                <p class="text-xs text-slate-600">
                  Define la facturación masiva mensual. Si cambiás el plan, todas las cuotas impagas pasan al nuevo plan.
                </p>
              </div>
              <div class="flex flex-wrap items-center gap-2">
                <select
                  v-model="socioPlanInput"
                  class="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-900"
                >
                  <option v-for="m in Object.values(METODOS_PAGO)" :key="m.id" :value="m.id">
                    {{ m.label }}
                  </option>
                </select>
                <button
                  v-if="socioPlanInput !== selectedSocioPlanActual"
                  type="button"
                  :disabled="busyAction"
                  class="inline-flex items-center gap-1 rounded-lg bg-emerald-800 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-900 disabled:opacity-50"
                  @click="onCambiarPlanSocio"
                >
                  Cambiar plan y migrar impagas
                </button>
              </div>
            </div>

            <!-- Desglose de cuenta corriente -->
            <div
              v-if="!esIntegranteAsociadoGrupo(selectedSocio) && (!isSocioExentoCuota(selectedSocio) || esTitularGrupoFamiliar(selectedSocio))"
              class="grid grid-cols-1 gap-2.5 sm:grid-cols-3"
            >
              <div class="rounded-xl border border-slate-200 bg-slate-50 p-3">
                <p class="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                  Deuda a vencer
                </p>
                <p class="mt-1 text-base font-bold text-slate-900">
                  {{ formatARS(selectedDeuda.deudaAVencer) }}
                </p>
                <p class="text-[11px] text-slate-500">
                  {{ selectedDeuda.cuotasAVencer.length }} cuota(s)
                </p>
              </div>
              <div class="rounded-xl border border-amber-200 bg-amber-50/70 p-3">
                <p class="text-[11px] font-semibold uppercase tracking-wide text-amber-800">
                  Deuda vencida (1-2 meses)
                </p>
                <p class="mt-1 text-base font-bold text-amber-900">
                  {{ formatARS(selectedDeuda.deudaVencida) }}
                </p>
                <p class="text-[11px] text-amber-700">
                  {{ selectedDeuda.cuotasVencidas.length }} cuota(s)
                </p>
              </div>
              <div class="rounded-xl border border-red-200 bg-red-50/70 p-3">
                <p class="text-[11px] font-semibold uppercase tracking-wide text-red-800">
                  Deuda en mora (3+ meses)
                </p>
                <p class="mt-1 text-base font-bold text-red-900">
                  {{ formatARS(selectedDeuda.deudaEnMora) }}
                </p>
                <p class="text-[11px] text-red-700">
                  {{ selectedDeuda.cuotasEnMora.length }} cuota(s)
                </p>
              </div>
            </div>

            <!-- Banner para socio ASOCIADO a un Grupo Familiar -->
            <div
              v-if="esIntegranteAsociadoGrupo(selectedSocio)"
              class="flex flex-col gap-3 rounded-xl border border-sky-200 bg-sky-50 p-4 text-sm text-sky-950 sm:flex-row sm:items-center sm:justify-between"
            >
              <div>
                <p class="font-bold">Integrante asociado de Grupo Familiar</p>
                <p class="text-xs text-sky-900">
                  Este socio no se factura individualmente. Toda la cobranza familiar se centraliza en el titular:
                  <strong>{{ selectedSocioTitularGrupo ? `${selectedSocioTitularGrupo.apellido}, ${selectedSocioTitularGrupo.nombre}` : 'Socio principal' }}</strong>.
                </p>
              </div>
              <button
                v-if="selectedSocioTitularGrupo"
                type="button"
                class="shrink-0 rounded-lg bg-sky-800 px-3.5 py-2 text-xs font-semibold text-white hover:bg-sky-900"
                @click="selectSocio(selectedSocioTitularGrupo)"
              >
                Ir a cuenta del Titular
              </button>
            </div>

            <div
              v-else-if="!esTitularGrupoFamiliar(selectedSocio) && isSocioExentoCuota(selectedSocio)"
              class="rounded-xl border border-indigo-200 bg-indigo-50 p-4 text-sm text-indigo-900"
            >
              Este socio tiene actividad <strong>Colaborador</strong> (`cobraCuota = false`): está exento de cuota y no genera deuda.
            </div>

            <template v-else>
              <!-- Detalle si es titular de Grupo Familiar -->
              <div
                v-if="selectedGrupoCuotaPreview"
                class="rounded-xl border border-emerald-200 bg-emerald-50/70 p-3.5 text-xs text-emerald-950 space-y-1"
              >
                <p class="font-bold">
                  Titular de Grupo Familiar ({{ selectedGrupoCuotaPreview.integrantesIds.length }} integrante/s) — Cuota mensual estimada: {{ formatARS(selectedGrupoCuotaPreview.totalFinal) }}
                </p>
                <p class="text-[11px] text-emerald-900">
                  Base {{ formatARS(selectedGrupoCuotaPreview.baseGrupo) }} + Adicionales deportivos {{ formatARS(selectedGrupoCuotaPreview.totalAdicionales) }}:
                  {{ selectedGrupoCuotaPreview.detalleGrupoFamiliar.map((d) => `${d.socioNombre} (${d.tarifaNombre}${d.adicional > 0 ? ` +${formatARS(d.adicional)}` : ''})`).join(' • ') }}
                </p>
              </div>

              <!-- Emisión de cuotas -->
              <div class="space-y-3 rounded-xl border border-slate-200 bg-slate-50 p-4">
                <p class="text-xs font-semibold uppercase tracking-wide text-slate-600">
                  Emitir cuotas
                </p>
                <div class="grid grid-cols-1 gap-3 sm:grid-cols-3">
                  <div>
                    <label class="mb-1 block text-xs font-semibold text-slate-700">Tarifa</label>
                    <select
                      v-model="genTarifaOverride"
                      class="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-900"
                    >
                      <option v-for="t in tarifas" :key="t.codigo" :value="t.codigo">
                        {{ t.nombre }} ({{ formatARS(t.montoBase + t.montoAdicional) }})
                      </option>
                    </select>
                    <p v-if="selectedTarifaSugerida" class="mt-0.5 text-[10px] text-slate-500">
                      Sugerida: {{ selectedTarifaSugerida }}
                    </p>
                  </div>
                  <div>
                    <label class="mb-1 block text-xs font-semibold text-slate-700">Año</label>
                    <input
                      v-model.number="genAnio"
                      type="number"
                      min="2020"
                      max="2035"
                      class="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-900"
                    />
                  </div>
                  <div>
                    <label class="mb-1 block text-xs font-semibold text-slate-700">Plan / Método</label>
                    <select
                      v-model="genMetodoPago"
                      class="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-900"
                    >
                      <option v-for="m in Object.values(METODOS_PAGO)" :key="m.id" :value="m.id">
                        {{ m.label }}
                      </option>
                    </select>
                  </div>
                </div>
                <div class="flex flex-wrap gap-2">
                  <button
                    type="button"
                    :disabled="busyAction"
                    class="inline-flex items-center gap-1.5 rounded-lg bg-emerald-800 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-emerald-900 disabled:opacity-50"
                    @click="onGenerarCuotas(false)"
                  >
                    <PlusCircle class="h-3.5 w-3.5" />
                    Generar plan anual ({{ METODOS_PAGO[genMetodoPago]?.cantidadCuotas }} cuotas)
                  </button>
                  <button
                    type="button"
                    :disabled="busyAction"
                    class="inline-flex items-center gap-1.5 rounded-lg border border-emerald-800 bg-white px-3.5 py-1.5 text-xs font-semibold text-emerald-900 hover:bg-emerald-50 disabled:opacity-50"
                    @click="onGenerarCuotas(true)"
                  >
                    Emitir mes actual
                  </button>
                </div>
              </div>

              <!-- Método de cobro -->
              <div class="flex flex-wrap items-center justify-between gap-2">
                <h3 class="text-sm font-bold text-slate-900">
                  Cuotas del socio ({{ cuotasConMonto.length }})
                </h3>
                <div class="flex items-center gap-2">
                  <label class="text-xs font-semibold text-slate-600">Cobrar con:</label>
                  <select
                    v-model="cobroMetodoPago"
                    class="rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-xs text-slate-900"
                  >
                    <option v-for="m in Object.values(METODOS_COBRO)" :key="m.id" :value="m.id">
                      {{ m.label }}
                    </option>
                  </select>
                </div>
              </div>

              <div
                v-if="proximaCuotaCobrable && selectedDeuda.cuotasAdeudadas.length > 1"
                class="rounded-xl border border-sky-200 bg-sky-50 px-3.5 py-2 text-xs text-sky-900"
              >
                <strong>Orden cronológico obligatorio (FIFO):</strong> siempre se cobra o ajusta primero la cuota más antigua impaga
                (<strong>{{ proximaCuotaCobrable.periodo }}</strong>).
              </div>

              <div v-if="loadingCuotas" class="py-6 text-center text-xs text-slate-500">
                Cargando cuotas...
              </div>
              <div v-else-if="cuotasConMonto.length === 0" class="rounded-xl border border-slate-200 p-6 text-center text-xs text-slate-500">
                Este socio aún no tiene cuotas emitidas.
              </div>
              <div v-else class="space-y-2">
                <div
                  v-for="cuota in cuotasConMonto"
                  :key="cuota.id"
                  class="flex flex-col gap-2 rounded-xl border border-slate-200 p-3 sm:flex-row sm:items-center sm:justify-between"
                  :class="{
                    'bg-emerald-50/40': cuota.estado === 'pagada',
                    'bg-indigo-50/40 border-indigo-200': cuota.estado === 'ajustada',
                    'bg-white': cuota.estado !== 'pagada' && cuota.estado !== 'ajustada'
                  }"
                >
                  <div>
                    <p class="text-sm font-bold text-slate-900">
                      Período {{ cuota.periodo }}
                      <span class="ml-1 text-xs font-normal text-slate-500">({{ cuota.tarifaNombre || cuota.tarifaCodigo }})</span>
                      <span
                        v-if="cuota.estado !== 'pagada' && cuota.estado !== 'ajustada'"
                        class="ml-1.5 inline-block rounded-full px-2 py-0.5 text-[10px] font-semibold"
                        :class="{
                          'bg-slate-100 text-slate-700': cuota.categoriaDeuda === 'a_vencer',
                          'bg-amber-100 text-amber-900': cuota.categoriaDeuda === 'vencida',
                          'bg-red-100 text-red-900': cuota.categoriaDeuda === 'en_mora'
                        }"
                      >
                        {{
                          cuota.categoriaDeuda === 'a_vencer'
                            ? 'A vencer'
                            : cuota.categoriaDeuda === 'vencida'
                              ? `Vencida (${cuota.mesesAtraso}m)`
                              : `En mora (${cuota.mesesAtraso}m)`
                        }}
                      </span>
                    </p>
                    <p class="text-xs text-slate-600">
                      <template v-if="cuota.estado === 'pagada'">
                        Pagada el {{ cuota.fechaPago }} • {{ formatARS(cuota.montoPagado) }} •
                        <span class="font-medium text-emerald-800">{{ getMetodoPagoLabel(cuota.metodoPago) }}</span>
                      </template>
                      <template v-else-if="cuota.estado === 'ajustada'">
                        Ajustada el {{ cuota.fechaAjuste || cuota.fechaPago }} •
                        <strong class="text-indigo-900">$0 a caja</strong>
                        (Ref.: {{ formatARS(cuota.montoCondonado ?? cuota.montoOriginal) }}) •
                        Por: {{ cuota.ajustadoPorNombre || cuota.cajeroNombre || 'Tesorería' }}
                        <span v-if="cuota.motivoAjuste" class="block text-[11px] text-indigo-800">
                          Motivo: {{ cuota.motivoAjuste }}
                        </span>
                      </template>
                      <template v-else>
                        Original: {{ formatARS(cuota.montoOriginal) }} •
                        <strong class="text-slate-900">A pagar hoy: {{ formatARS(cuota.montoActualizado) }}</strong>
                      </template>
                    </p>
                  </div>
                  <div class="flex flex-wrap items-center gap-2">
                    <template v-if="cuota.estado === 'pagada' || cuota.estado === 'ajustada'">
                      <span
                        v-if="cuota.estado === 'pagada'"
                        class="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-3 py-1 text-xs font-semibold text-emerald-900"
                      >
                        <CheckCircle2 class="h-3.5 w-3.5" />
                        Pagada
                      </span>
                      <span
                        v-else
                        class="inline-flex items-center gap-1 rounded-full bg-indigo-100 px-3 py-1 text-xs font-semibold text-indigo-900"
                      >
                        <SlidersHorizontal class="h-3.5 w-3.5" />
                        Ajustada ($0)
                      </span>
                      <button
                        v-if="cuota.estado === 'pagada' && (cuota.comprobanteCodigo || cuota.comprobante?.codigo)"
                        type="button"
                        class="inline-flex items-center gap-1 rounded-lg border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-emerald-900 hover:bg-emerald-100"
                        @click="abrirModalComprobante(cuota)"
                      >
                        <FileText class="h-3.5 w-3.5" />
                        Comprobante
                      </button>
                      <button
                        v-if="puedeAnular(cuota)"
                        type="button"
                        :disabled="busyAction"
                        class="inline-flex items-center gap-1 rounded-lg border border-red-200 bg-red-50 px-2.5 py-1 text-xs font-semibold text-red-700 hover:bg-red-100 disabled:opacity-50"
                        @click="abrirModalAnular(cuota)"
                      >
                        <Ban class="h-3.5 w-3.5" />
                        Anular
                      </button>
                      <span
                        v-else
                        title="Un cajero solo puede anular operaciones del día. Registros anteriores requieren un administrador."
                        class="text-[11px] text-slate-400"
                      >
                        Solo admin (&gt; hoy)
                      </span>
                    </template>
                    <template v-else-if="cuota.esCobrableFIFO">
                      <button
                        type="button"
                        :disabled="busyAction"
                        class="inline-flex items-center gap-1.5 rounded-lg bg-emerald-800 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-emerald-900 disabled:opacity-50"
                        @click="abrirModalCobro(cuota)"
                      >
                        Cobrar {{ formatARS(cuota.montoActualizado) }}
                      </button>
                      <button
                        type="button"
                        :disabled="busyAction"
                        class="inline-flex items-center gap-1 rounded-lg border border-indigo-300 bg-indigo-50 px-3 py-1.5 text-xs font-semibold text-indigo-900 hover:bg-indigo-100 disabled:opacity-50"
                        @click="abrirModalAjuste(cuota)"
                      >
                        <SlidersHorizontal class="h-3.5 w-3.5" />
                        Ajustar ($0)
                      </button>
                    </template>
                    <span
                      v-else
                      title="Debe cobrarse primero la cuota más antigua impaga (regla FIFO)."
                      class="inline-flex items-center rounded-lg border border-slate-200 bg-slate-100 px-3 py-1.5 text-[11px] font-semibold text-slate-500"
                    >
                      Abonar primero {{ proximaCuotaCobrable?.periodo }}
                    </span>
                  </div>
                </div>
              </div>
            </template>
          </template>
        </div>
      </div>

      <!-- PESTAÑA 2: FACTURACIÓN MASIVA MENSUAL -->
      <div v-else-if="activeTab === 'facturacion'" class="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <div class="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-3">
          <div>
            <h2 class="text-base font-bold text-slate-900">Facturación Masiva Mensual</h2>
            <p class="text-xs text-slate-500">
              Generá las cuotas del mes para todos los socios activos según su plan de pago (100% idempotente: no duplica cuotas ya emitidas).
            </p>
          </div>
          <button
            type="button"
            :disabled="loadingFacturacion || runningFacturacion"
            class="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
            @click="loadFacturacionPreview"
          >
            <RefreshCw class="h-3.5 w-3.5" />
            Actualizar vista previa
          </button>
        </div>

        <!-- Selector de período -->
        <div class="grid grid-cols-1 gap-3 rounded-xl border border-slate-200 bg-slate-50 p-4 sm:grid-cols-4">
          <div>
            <label class="mb-1 block text-xs font-semibold text-slate-700">Año</label>
            <input
              v-model.number="factAnio"
              type="number"
              min="2020"
              max="2035"
              class="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-900"
              @change="loadFacturacionPreview"
            />
          </div>
          <div>
            <label class="mb-1 block text-xs font-semibold text-slate-700">Mes a facturar</label>
            <select
              v-model="factMes"
              class="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-900"
              @change="loadFacturacionPreview"
            >
              <option v-for="m in MESES_NOMBRES" :key="m.value" :value="m.value">
                {{ m.value }} — {{ m.label }}
              </option>
            </select>
          </div>
          <div>
            <label class="mb-1 block text-xs font-semibold text-slate-700">Actividad (opcional)</label>
            <select
              v-model="factActividad"
              class="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-900"
            >
              <option value="">Todas las actividades</option>
              <option v-for="act in ACTIVIDADES_PRINCIPALES" :key="act.codigo" :value="act.codigo">
                {{ act.nombre }}
              </option>
            </select>
          </div>
          <div class="flex items-end">
            <button
              type="button"
              :disabled="loadingFacturacion || runningFacturacion || facturacionPreview.aEmitir.length === 0"
              class="inline-flex w-full items-center justify-center gap-1.5 rounded-xl bg-emerald-800 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-900 disabled:opacity-50"
              @click="confirmFacturacionModal = true"
            >
              <Layers class="h-4 w-4" />
              Emitir {{ facturacionPreview.aEmitir.length }} cuota(s) de {{ facturacionPreview.periodo }}
            </button>
          </div>
        </div>

        <div
          v-if="facturacionPreview.esMesSoloTarjeta"
          class="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-950"
        >
          <strong>Calendario de Enero / Diciembre:</strong> en este mes solo se facturan los socios activos con plan
          <strong>Tarjeta de Crédito (12 cuotas • -10%)</strong>. Los socios con plan Efectivo/Transferencia (10 cuotas Feb–Nov) se omiten automáticamente.
        </div>

        <div
          v-if="facturacionProgress"
          class="rounded-xl border border-sky-200 bg-sky-50 px-4 py-2.5 text-xs font-semibold text-sky-900"
        >
          {{ facturacionProgress }}
        </div>

        <!-- Tarjetas resumen Vista Previa -->
        <div class="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <div class="rounded-xl border border-emerald-200 bg-emerald-50 p-3.5">
            <p class="text-[11px] font-semibold uppercase tracking-wide text-emerald-800">
              A emitir ahora ({{ facturacionPreview.periodo }})
            </p>
            <p class="mt-1 text-lg font-bold text-emerald-950">
              {{ facturacionPreview.aEmitir.length }} socio(s)
            </p>
            <p class="text-xs font-semibold text-emerald-800">
              Proyectado: {{ formatARS(facturacionPreview.totalMontoProyectado) }}
            </p>
          </div>
          <div class="rounded-xl border border-slate-200 bg-white p-3.5">
            <p class="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
              Ya emitidas (omitidas)
            </p>
            <p class="mt-1 text-lg font-bold text-slate-900">
              {{ facturacionPreview.yaEmitidos.length }}
            </p>
            <p class="text-[11px] text-slate-500">Sin duplicar cuotas existentes</p>
          </div>
          <div class="rounded-xl border border-amber-200 bg-amber-50/50 p-3.5">
            <p class="text-[11px] font-semibold uppercase tracking-wide text-amber-800">
              Fuera de calendario
            </p>
            <p class="mt-1 text-lg font-bold text-amber-950">
              {{ facturacionPreview.fueraCalendario.length }}
            </p>
            <p class="text-[11px] text-amber-800">Plan Efectivo (Feb–Nov)</p>
          </div>
          <div class="rounded-xl border border-slate-200 bg-slate-50 p-3.5">
            <p class="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
              Omitidos (GF / Exentos / Inact.)
            </p>
            <p class="mt-1 text-lg font-bold text-slate-900">
              {{ facturacionPreview.cubiertosPorGrupo.length + facturacionPreview.exentos.length + facturacionPreview.inactivos.length }}
            </p>
            <p class="text-[11px] text-slate-500">
              {{ facturacionPreview.cubiertosPorGrupo.length }} Asoc. GF • {{ facturacionPreview.exentos.length }} Colab. • {{ facturacionPreview.inactivos.length }} Inact.
            </p>
          </div>
        </div>

        <!-- Desglose por tarifa -->
        <div v-if="facturacionPreview.resumenPorTarifa.length > 0" class="flex flex-wrap gap-2">
          <span
            v-for="t in facturacionPreview.resumenPorTarifa"
            :key="t.codigo"
            class="rounded-full border border-slate-200 bg-slate-50 px-3 py-1 text-xs font-medium text-slate-700"
          >
            <strong>{{ t.nombre }}:</strong> {{ t.cantidad }} ({{ formatARS(t.total) }})
          </span>
        </div>

        <!-- Tabla de vista previa -->
        <div v-if="loadingFacturacion" class="py-6 text-center text-xs text-slate-500">
          Calculando vista previa del período {{ facturacionPreview.periodo }}...
        </div>
        <div
          v-else-if="facturacionPreview.aEmitir.length === 0"
          class="rounded-xl border border-slate-200 p-6 text-center text-xs text-slate-500"
        >
          No hay socios pendientes de emisión para el período <strong>{{ facturacionPreview.periodo }}</strong>.
        </div>
        <div v-else class="max-h-72 overflow-auto rounded-xl border border-slate-200">
          <table class="min-w-full divide-y divide-slate-200 text-left text-xs">
            <thead class="sticky top-0 bg-slate-50 text-[11px] font-semibold uppercase tracking-wide text-slate-600">
              <tr>
                <th class="px-3.5 py-2">Socio</th>
                <th class="px-3.5 py-2">Actividad</th>
                <th class="px-3.5 py-2">Plan de Pago</th>
                <th class="px-3.5 py-2">Tarifa Calculada</th>
                <th class="px-3.5 py-2 text-right">Importe</th>
              </tr>
            </thead>
            <tbody class="divide-y divide-slate-100 bg-white">
              <tr v-for="item in facturacionPreview.aEmitir" :key="item.docId">
                <td class="px-3.5 py-2">
                  <p class="font-semibold text-slate-900">{{ item.socioNombre }}</p>
                  <p class="text-[11px] text-slate-500">N° {{ item.socioCodigo || '—' }} • DNI {{ item.socioDni || '—' }}</p>
                </td>
                <td class="px-3.5 py-2 text-slate-700">{{ item.actividadId }}</td>
                <td class="px-3.5 py-2">
                  <span
                    class="inline-block rounded-full px-2 py-0.5 text-[10px] font-semibold"
                    :class="
                      item.planPago === 'TARJETA_CREDITO'
                        ? 'bg-violet-100 text-violet-900'
                        : 'bg-emerald-100 text-emerald-900'
                    "
                  >
                    {{ item.planPago === 'TARJETA_CREDITO' ? 'Tarjeta (-10%)' : 'Efectivo / Transf.' }}
                  </span>
                </td>
                <td class="px-3.5 py-2 text-slate-700">{{ item.tarifaNombre }}</td>
                <td class="px-3.5 py-2 text-right font-bold text-slate-900">{{ formatARS(item.montoOriginal) }}</td>
              </tr>
            </tbody>
          </table>
        </div>

        <!-- Historial de corridas de facturación masiva -->
        <div class="space-y-2 border-t border-slate-100 pt-4">
          <h3 class="text-sm font-bold text-slate-900">
            Historial de Facturaciones Masivas ({{ facturacionesHistorial.length }})
          </h3>
          <div
            v-if="facturacionesHistorial.length === 0"
            class="rounded-xl border border-slate-200 p-4 text-center text-xs text-slate-500"
          >
            Todavía no se registraron corridas de facturación masiva.
          </div>
          <div v-else class="overflow-x-auto rounded-xl border border-slate-200">
            <table class="min-w-full divide-y divide-slate-200 text-left text-xs">
              <thead class="bg-slate-50 text-[11px] font-semibold uppercase tracking-wide text-slate-600">
                <tr>
                  <th class="px-3 py-2">Fecha</th>
                  <th class="px-3 py-2">Período</th>
                  <th class="px-3 py-2">Actividad</th>
                  <th class="px-3 py-2">Responsable</th>
                  <th class="px-3 py-2 text-right">Emitidas</th>
                  <th class="px-3 py-2 text-right">Proyectado</th>
                </tr>
              </thead>
              <tbody class="divide-y divide-slate-100 bg-white">
                <tr v-for="f in facturacionesHistorial" :key="f.id">
                  <td class="whitespace-nowrap px-3 py-2 font-medium text-slate-900">{{ f.fechaEjecucion }}</td>
                  <td class="whitespace-nowrap px-3 py-2 font-bold text-emerald-900">{{ f.periodo }}</td>
                  <td class="px-3 py-2 text-slate-600">{{ f.actividadFiltro || 'TODAS' }}</td>
                  <td class="px-3 py-2 text-slate-700">{{ f.operadorNombre }} ({{ f.operadorRol }})</td>
                  <td class="px-3 py-2 text-right font-semibold text-slate-900">{{ f.emitidasCount }}</td>
                  <td class="px-3 py-2 text-right font-bold text-slate-900">{{ formatARS(f.totalMontoProyectado) }}</td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      </div>

      <!-- PESTAÑA 3: PLANILLA DE CUOTAS IMPUTADAS Y MÉTODOS DE PAGO -->
      <div v-else-if="activeTab === 'planilla'" class="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <div class="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-3">
          <div>
            <h2 class="text-base font-bold text-slate-900">Planilla de Cuotas Imputadas y Métodos de Pago</h2>
            <p class="text-xs text-slate-500">
              Rendición de cobranzas imputadas con totales agrupados por medio de pago y exportación a Excel (CSV).
            </p>
          </div>
          <div class="flex flex-wrap gap-2">
            <button
              type="button"
              class="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              @click="limpiarFiltrosPlanilla"
            >
              Limpiar filtros
            </button>
            <button
              type="button"
              :disabled="planillaResumen.rows.length === 0"
              class="inline-flex items-center gap-1.5 rounded-lg bg-emerald-800 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-emerald-900 disabled:opacity-50"
              @click="exportarPlanillaCSV"
            >
              <Download class="h-3.5 w-3.5" />
              Exportar CSV (Excel)
            </button>
          </div>
        </div>

        <!-- Filtros -->
        <div class="grid grid-cols-1 gap-3 rounded-xl border border-slate-200 bg-slate-50 p-3.5 sm:grid-cols-2 lg:grid-cols-6">
          <div>
            <label class="mb-1 block text-[11px] font-semibold text-slate-600">Fecha desde</label>
            <input
              v-model="planillaFiltros.fechaDesde"
              type="date"
              class="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-900"
            />
          </div>
          <div>
            <label class="mb-1 block text-[11px] font-semibold text-slate-600">Fecha hasta</label>
            <input
              v-model="planillaFiltros.fechaHasta"
              type="date"
              class="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-900"
            />
          </div>
          <div>
            <label class="mb-1 block text-[11px] font-semibold text-slate-600">Tipo movimiento</label>
            <select
              v-model="planillaFiltros.tipo"
              class="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-900"
            >
              <option value="">Todos (Cobros + Ajustes + Anulaciones)</option>
              <option value="COBRO">Solo Cobros vigentes</option>
              <option value="AJUSTE">Solo Ajustes (sin importe)</option>
              <option value="ANULACION">Solo Registro de Anulaciones</option>
            </select>
          </div>
          <div>
            <label class="mb-1 block text-[11px] font-semibold text-slate-600">Período cuota</label>
            <select
              v-model="planillaFiltros.periodo"
              class="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-900"
            >
              <option value="">Todos los períodos</option>
              <option v-for="p in periodosPlanilla" :key="p" :value="p">{{ p }}</option>
            </select>
          </div>
          <div>
            <label class="mb-1 block text-[11px] font-semibold text-slate-600">Método de pago</label>
            <select
              v-model="planillaFiltros.metodoPago"
              class="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-900"
            >
              <option value="">Todos los métodos</option>
              <option v-for="m in Object.values(METODOS_COBRO)" :key="m.id" :value="m.id">
                {{ m.label }}
              </option>
              <option value="AJUSTE">Ajuste / Excepción ($0)</option>
              <option value="EFECTIVO_TRANSFERENCIA">Efectivo / Transferencia (legado)</option>
            </select>
          </div>
          <div>
            <label class="mb-1 block text-[11px] font-semibold text-slate-600">Buscar socio / usuario / motivo</label>
            <input
              v-model="planillaFiltros.search"
              type="text"
              placeholder="Apellido, DNI, usuario..."
              class="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-900"
            />
          </div>
        </div>

        <!-- Totales por método de pago -->
        <div class="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <div class="rounded-xl border border-emerald-200 bg-emerald-50 p-3.5">
            <p class="text-[11px] font-semibold uppercase tracking-wide text-emerald-800">
              Total Imputado
            </p>
            <p class="mt-1 text-lg font-bold text-emerald-950">
              {{ formatARS(planillaResumen.totalCobrado) }}
            </p>
            <p class="text-[11px] text-emerald-700">
              {{ planillaResumen.totalCantidad }} cuota(s) cobrada(s)
            </p>
          </div>
          <div
            v-for="item in planillaResumen.resumenPorMetodo"
            :key="item.id"
            class="rounded-xl border border-slate-200 bg-white p-3.5"
          >
            <p class="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
              {{ item.label }}
            </p>
            <p class="mt-1 text-lg font-bold text-slate-900">
              {{ formatARS(item.total) }}
            </p>
            <p class="text-[11px] text-slate-500">
              {{ item.cantidad }} cuota(s)
            </p>
          </div>
          <div class="rounded-xl border border-indigo-200 bg-indigo-50/70 p-3.5">
            <p class="text-[11px] font-semibold uppercase tracking-wide text-indigo-800">
              Ajustes (no suman)
            </p>
            <p class="mt-1 text-lg font-bold text-indigo-950">
              {{ planillaResumen.totalAjustes }}
            </p>
            <p class="text-[11px] text-indigo-700">
              Ref. condonada: <span class="line-through">{{ formatARS(planillaResumen.montoAjustadoInformativo) }}</span>
            </p>
          </div>
          <div class="rounded-xl border border-red-200 bg-red-50/70 p-3.5">
            <p class="text-[11px] font-semibold uppercase tracking-wide text-red-800">
              Anulaciones (no suman)
            </p>
            <p class="mt-1 text-lg font-bold text-red-900">
              {{ planillaResumen.totalAnulaciones }}
            </p>
            <p class="text-[11px] text-red-700">
              Ref. anulada: <span class="line-through">{{ formatARS(planillaResumen.montoAnuladoInformativo) }}</span>
            </p>
          </div>
        </div>

        <!-- Tabla de cuotas imputadas y anulaciones -->
        <div v-if="loadingPlanilla" class="py-8 text-center text-xs text-slate-500">
          Cargando planilla de cuotas imputadas...
        </div>
        <div
          v-else-if="planillaResumen.rows.length === 0"
          class="rounded-xl border border-slate-200 p-8 text-center text-xs text-slate-500"
        >
          No hay movimientos que coincidan con los filtros seleccionados.
        </div>
        <div v-else class="overflow-x-auto rounded-xl border border-slate-200">
          <table class="min-w-full divide-y divide-slate-200 text-left text-xs">
            <thead class="bg-slate-50 text-[11px] font-semibold uppercase tracking-wide text-slate-600">
              <tr>
                <th class="px-3.5 py-2.5">Tipo</th>
                <th class="px-3.5 py-2.5">Fecha</th>
                <th class="px-3.5 py-2.5">Período</th>
                <th class="px-3.5 py-2.5">Socio</th>
                <th class="px-3.5 py-2.5">Tarifa</th>
                <th class="px-3.5 py-2.5">Método de Pago</th>
                <th class="px-3.5 py-2.5 text-right">Imputado</th>
                <th class="px-3.5 py-2.5">Auditoría / Acción</th>
              </tr>
            </thead>
            <tbody class="divide-y divide-slate-100 bg-white">
              <tr
                v-for="row in planillaResumen.rows"
                :key="row.rowKey || row.id"
                :class="{
                  'bg-red-50/50 hover:bg-red-50': row.tipo === 'ANULACION',
                  'bg-indigo-50/40 hover:bg-indigo-50/70': row.tipo === 'AJUSTE',
                  'hover:bg-slate-50/70': row.tipo === 'COBRO'
                }"
              >
                <td class="whitespace-nowrap px-3.5 py-2.5">
                  <span
                    v-if="row.tipo === 'ANULACION'"
                    class="inline-flex items-center gap-1 rounded-full bg-red-100 px-2.5 py-0.5 text-[10px] font-bold uppercase text-red-900"
                  >
                    <Ban class="h-3 w-3" />
                    Anulada
                  </span>
                  <span
                    v-else-if="row.tipo === 'AJUSTE'"
                    class="inline-flex items-center gap-1 rounded-full bg-indigo-100 px-2.5 py-0.5 text-[10px] font-bold uppercase text-indigo-900"
                  >
                    <SlidersHorizontal class="h-3 w-3" />
                    Ajuste
                  </span>
                  <span
                    v-else
                    class="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2.5 py-0.5 text-[10px] font-bold uppercase text-emerald-900"
                  >
                    Cobro
                  </span>
                </td>
                <td class="whitespace-nowrap px-3.5 py-2.5 font-medium text-slate-900">
                  <p>{{ row.fechaMovimiento || '—' }}</p>
                  <p v-if="row.tipo === 'ANULACION' && row.fechaPagoOriginal" class="text-[10px] text-slate-500">
                    Cobro orig.: {{ row.fechaPagoOriginal }}
                  </p>
                </td>
                <td class="whitespace-nowrap px-3.5 py-2.5 font-semibold text-slate-700">
                  {{ row.periodo }}
                </td>
                <td class="px-3.5 py-2.5">
                  <p class="font-semibold text-slate-900">{{ row.socioNombre }}</p>
                  <p class="text-[11px] text-slate-500">
                    N° {{ row.socioCodigo || '—' }} • DNI {{ row.socioDni || '—' }}
                  </p>
                </td>
                <td class="px-3.5 py-2.5 text-slate-700">
                  {{ row.tarifaNombre || row.tarifaCodigo }}
                </td>
                <td class="whitespace-nowrap px-3.5 py-2.5">
                  <span
                    class="inline-block rounded-full px-2.5 py-0.5 text-[11px] font-semibold"
                    :class="{
                      'bg-emerald-100 text-emerald-900': row.metodoPago === 'EFECTIVO',
                      'bg-sky-100 text-sky-900': row.metodoPago === 'TRANSFERENCIA',
                      'bg-violet-100 text-violet-900': row.metodoPago === 'TARJETA_CREDITO',
                      'bg-indigo-100 text-indigo-900': row.metodoPago === 'AJUSTE',
                      'bg-slate-100 text-slate-700': !['EFECTIVO', 'TRANSFERENCIA', 'TARJETA_CREDITO', 'AJUSTE'].includes(row.metodoPago)
                    }"
                  >
                    {{ getMetodoPagoLabel(row.metodoPago) }}
                  </span>
                </td>
                <td class="whitespace-nowrap px-3.5 py-2.5 text-right">
                  <template v-if="row.tipo === 'ANULACION'">
                    <p class="font-semibold text-red-700 line-through">
                      {{ formatARS(row.montoReferencia) }}
                    </p>
                    <p class="text-[10px] font-semibold text-red-600">No suma ($0)</p>
                  </template>
                  <template v-else-if="row.tipo === 'AJUSTE'">
                    <p class="font-semibold text-indigo-800 line-through">
                      {{ formatARS(row.montoReferencia) }}
                    </p>
                    <p class="text-[10px] font-semibold text-indigo-700">Ajuste • No suma ($0)</p>
                  </template>
                  <template v-else>
                    <p class="font-bold text-slate-900">{{ formatARS(row.montoEfectivo) }}</p>
                  </template>
                </td>
                <td class="px-3.5 py-2.5">
                  <template v-if="row.tipo === 'ANULACION'">
                    <p class="text-[11px] font-semibold text-red-900">
                      Anulado por: {{ row.anuladoPorNombre || row.anuladoPorEmail || row.anuladoPorUid }}
                      <span v-if="row.anuladoPorRol" class="uppercase text-red-700">({{ row.anuladoPorRol }})</span>
                    </p>
                    <p v-if="row.anuladoPorEmail && row.anuladoPorNombre && row.anuladoPorNombre !== row.anuladoPorEmail" class="text-[10px] text-slate-500">
                      {{ row.anuladoPorEmail }}
                    </p>
                    <p class="text-[11px] text-slate-700">Motivo: {{ row.motivo }}</p>
                  </template>
                  <template v-else-if="row.tipo === 'AJUSTE'">
                    <p class="text-[11px] font-semibold text-indigo-950">
                      Ajustado por: {{ row.ajustadoPorNombre || row.ajustadoPorEmail || row.ajustadoPorUid }}
                      <span v-if="row.ajustadoPorRol" class="uppercase text-indigo-700">({{ row.ajustadoPorRol }})</span>
                    </p>
                    <p class="text-[11px] text-slate-700">Motivo: {{ row.motivoAjuste || row.motivo }}</p>
                    <div class="mt-1">
                      <button
                        v-if="puedeAnular(row)"
                        type="button"
                        :disabled="busyAction"
                        class="inline-flex items-center gap-1 rounded-lg border border-red-200 bg-red-50 px-2 py-0.5 text-[10px] font-semibold text-red-700 hover:bg-red-100 disabled:opacity-50"
                        @click="abrirModalAnular(row)"
                      >
                        <Ban class="h-3 w-3" />
                        Anular ajuste
                      </button>
                      <span v-else class="text-[10px] text-slate-400">Solo admin (&gt; hoy)</span>
                    </div>
                  </template>
                  <template v-else>
                    <div class="flex flex-wrap items-center gap-1.5">
                      <button
                        v-if="row.comprobanteCodigo || row.comprobante?.codigo"
                        type="button"
                        class="inline-flex items-center gap-1 rounded-lg border border-emerald-200 bg-emerald-50 px-2 py-1 text-[11px] font-semibold text-emerald-900 hover:bg-emerald-100"
                        @click="abrirModalComprobante(row)"
                      >
                        <FileText class="h-3 w-3" />
                        {{ row.numeroRecibo || 'Recibo' }}
                      </button>
                      <button
                        v-if="puedeAnular(row)"
                        type="button"
                        :disabled="busyAction"
                        class="inline-flex items-center gap-1 rounded-lg border border-red-200 bg-red-50 px-2.5 py-1 text-[11px] font-semibold text-red-700 hover:bg-red-100 disabled:opacity-50"
                        @click="abrirModalAnular(row)"
                      >
                        <Ban class="h-3 w-3" />
                        Anular
                      </button>
                      <span
                        v-else
                        title="Solo un administrador puede anular recibos de días anteriores."
                        class="text-[11px] text-slate-400"
                      >
                        Solo admin (&gt; hoy)
                      </span>
                    </div>
                  </template>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>

      <!-- PESTAÑA 3: TARIFAS VIGENTES -->
      <div v-else class="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <div class="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
          <div>
            <h2 class="text-base font-bold text-slate-900">Esquema de Tarifas Vigentes</h2>
            <p class="text-xs text-slate-500">
              Efectivo/Transferencia: 10 cuotas (Feb–Nov). Tarjeta de Crédito: 12 cuotas con 10% de descuento.
            </p>
          </div>
          <button
            v-if="can(PERMISSIONS.TARIFAS_MANAGE)"
            type="button"
            :disabled="busyAction"
            class="inline-flex items-center gap-1.5 rounded-lg border border-emerald-800 px-3 py-1.5 text-xs font-semibold text-emerald-900 hover:bg-emerald-50 disabled:opacity-50"
            @click="onSeedTarifas"
          >
            <Sparkles class="h-3.5 w-3.5" />
            Cargar tarifas base 2026
          </button>
        </div>

        <div class="grid grid-cols-1 gap-3 md:grid-cols-2">
          <div
            v-for="t in tarifas"
            :key="t.codigo"
            class="space-y-2 rounded-xl border border-slate-200 p-4"
          >
            <div class="flex items-center justify-between gap-2">
              <div>
                <p class="text-sm font-bold text-slate-900">{{ t.nombre }}</p>
                <p class="text-[11px] text-slate-500">{{ t.codigo }}</p>
              </div>
              <div class="text-right text-xs">
                <p class="font-bold text-slate-900">
                  Efectivo: {{ formatARS(calcularImporteTarifa(t, 'EFECTIVO_TRANSFERENCIA')) }}
                </p>
                <p class="text-emerald-800">
                  Tarjeta (-10%): {{ formatARS(calcularImporteTarifa(t, 'TARJETA_CREDITO')) }}
                </p>
              </div>
            </div>

            <div class="grid grid-cols-2 gap-2">
              <div>
                <label class="mb-0.5 block text-[11px] font-semibold text-slate-600">Base ($)</label>
                <input
                  v-model.number="t.montoBase"
                  type="number"
                  min="0"
                  :disabled="!can(PERMISSIONS.TARIFAS_MANAGE)"
                  class="w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs text-slate-900 disabled:bg-slate-100"
                />
              </div>
              <div>
                <label class="mb-0.5 block text-[11px] font-semibold text-slate-600">Adicional ($)</label>
                <input
                  v-model.number="t.montoAdicional"
                  type="number"
                  min="0"
                  :disabled="!can(PERMISSIONS.TARIFAS_MANAGE)"
                  class="w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs text-slate-900 disabled:bg-slate-100"
                />
              </div>
            </div>

            <div v-if="can(PERMISSIONS.TARIFAS_MANAGE)" class="flex justify-end pt-1">
              <button
                type="button"
                :disabled="busyAction"
                class="inline-flex items-center gap-1 rounded-lg bg-emerald-800 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-900 disabled:opacity-50"
                @click="onGuardarTarifa(t)"
              >
                <Save class="h-3.5 w-3.5" />
                Guardar tarifa
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>

    <!-- Modal de confirmación de Facturación Masiva -->
    <div
      v-if="confirmFacturacionModal"
      class="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4"
    >
      <div class="w-full max-w-md space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-xl">
        <div class="flex items-start gap-3">
          <div class="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-100 text-emerald-800">
            <Layers class="h-5 w-5" />
          </div>
          <div>
            <h3 class="text-base font-bold text-slate-900">
              Confirmar Facturación Masiva {{ facturacionPreview.periodo }}
            </h3>
            <p class="text-xs text-slate-600">
              Se generarán las cuotas pendientes únicamente para los socios habilitados que aún no tienen este período emitido.
            </p>
          </div>
        </div>

        <div class="space-y-1 rounded-xl border border-slate-200 bg-slate-50 p-3.5 text-xs text-slate-700">
          <p><strong>Período:</strong> {{ facturacionPreview.periodo }}</p>
          <p><strong>Cuotas a emitir:</strong> {{ facturacionPreview.aEmitir.length }}</p>
          <p>
            <strong>Plan Efectivo/Transf.:</strong> {{ facturacionPreview.resumenPorPlan.EFECTIVO_TRANSFERENCIA.cantidad }} •
            <strong>Plan Tarjeta (-10%):</strong> {{ facturacionPreview.resumenPorPlan.TARJETA_CREDITO.cantidad }}
          </p>
          <p><strong>Total proyectado:</strong> <strong class="text-emerald-900">{{ formatARS(facturacionPreview.totalMontoProyectado) }}</strong></p>
          <p><strong>Responsable:</strong> {{ cajeroDisplayName }}</p>
        </div>

        <div class="flex justify-end gap-2 pt-1">
          <button
            type="button"
            :disabled="runningFacturacion"
            class="rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            @click="confirmFacturacionModal = false"
          >
            Cancelar
          </button>
          <button
            type="button"
            :disabled="runningFacturacion"
            class="inline-flex items-center gap-1.5 rounded-lg bg-emerald-800 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-900 disabled:opacity-50"
            @click="ejecutarFacturacionMasiva"
          >
            <Layers class="h-3.5 w-3.5" />
            {{ runningFacturacion ? 'Emitiendo...' : `Confirmar y emitir (${facturacionPreview.aEmitir.length})` }}
          </button>
        </div>
      </div>
    </div>

    <!-- Modal de confirmación de cobro (revisión completa antes de imputar) -->
    <div
      v-if="cobrarTarget"
      class="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4"
    >
      <div class="w-full max-w-md space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-xl">
        <div class="flex items-start justify-between gap-3">
          <div class="flex items-start gap-3">
            <div class="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-100 text-emerald-800">
              <Wallet class="h-5 w-5" />
            </div>
            <div>
              <h3 class="text-base font-bold text-slate-900">Confirmar Cobranza de Cuota</h3>
              <p class="text-xs text-slate-600">
                Verificá todos los datos del pago antes de imputar y emitir el comprobante oficial.
              </p>
            </div>
          </div>
          <button
            type="button"
            class="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
            @click="cerrarModalCobro"
          >
            <X class="h-4 w-4" />
          </button>
        </div>

        <div class="space-y-1.5 rounded-xl border border-slate-200 bg-slate-50 p-3.5 text-xs text-slate-700">
          <p>
            <strong>Socio:</strong>
            {{ selectedSocio?.apellido }}, {{ selectedSocio?.nombre }}
          </p>
          <p>
            <strong>N° de Socio / DNI:</strong>
            N° {{ selectedSocio?.codigo || 'Sin asignar' }} • DNI {{ selectedSocio?.dni || '—' }}
          </p>
          <p>
            <strong>Actividad:</strong>
            {{ selectedSocio?.actividadId || '—' }}
          </p>
          <hr class="my-1.5 border-slate-200" />
          <p>
            <strong>Período a cobrar:</strong>
            {{ cobrarTarget.periodo }}
            <span class="text-slate-500">
              ({{
                cobrarTarget.categoriaDeuda === 'a_vencer'
                  ? 'A vencer'
                  : cobrarTarget.categoriaDeuda === 'vencida'
                    ? `Vencida ${cobrarTarget.mesesAtraso}m`
                    : `En mora ${cobrarTarget.mesesAtraso}m`
              }})
            </span>
          </p>
          <p>
            <strong>Concepto / Tarifa:</strong>
            {{ cobrarTarget.tarifaNombre || cobrarTarget.tarifaCodigo }}
          </p>
          <p>
            <strong>Fecha de imputación:</strong>
            {{ getLocalDateString() }}
          </p>
          <p>
            <strong>Importe original emitido:</strong>
            {{ formatARS(cobrarTarget.montoOriginal) }}
          </p>
          <p>
            <strong>Cajero:</strong>
            {{ cajeroDisplayName }}
          </p>
        </div>

        <div>
          <label class="mb-1 block text-xs font-semibold text-slate-700">
            Método de pago recibido
          </label>
          <select
            v-model="cobroMetodoPago"
            class="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-900 focus:border-emerald-700 focus:outline-none"
          >
            <option v-for="m in Object.values(METODOS_COBRO)" :key="m.id" :value="m.id">
              {{ m.label }}
            </option>
          </select>
        </div>

        <div class="flex items-center justify-between rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3">
          <div>
            <p class="text-[11px] font-semibold uppercase tracking-wide text-emerald-800">
              Total a recibir
            </p>
            <p v-if="cobroMetodoPago === 'TARJETA_CREDITO'" class="text-[11px] text-emerald-700">
              Incluye 10% de descuento por Tarjeta
            </p>
            <p v-else-if="cobrarTargetMonto !== Number(cobrarTarget.montoOriginal || 0)" class="text-[11px] text-emerald-700">
              Actualizado a tarifa vigente (Regla de Oro)
            </p>
          </div>
          <p class="text-xl font-extrabold text-emerald-950">
            {{ formatARS(cobrarTargetMonto) }}
          </p>
        </div>

        <div class="flex justify-end gap-2 pt-1">
          <button
            type="button"
            :disabled="busyAction"
            class="rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            @click="cerrarModalCobro"
          >
            Cancelar
          </button>
          <button
            type="button"
            :disabled="busyAction"
            class="inline-flex items-center gap-1.5 rounded-lg bg-emerald-800 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-900 disabled:opacity-50"
            @click="confirmarCobroCuota"
          >
            <CheckCircle2 class="h-3.5 w-3.5" />
            {{ busyAction ? 'Imputando...' : `Confirmar cobro (${formatARS(cobrarTargetMonto)})` }}
          </button>
        </div>
      </div>
    </div>

    <!-- Modal de confirmación de ajuste / excepción ($0 a caja, sin comprobante) -->
    <div
      v-if="ajustarTarget"
      class="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4"
    >
      <div class="w-full max-w-md space-y-4 rounded-2xl border border-indigo-200 bg-white p-5 shadow-xl">
        <div class="flex items-start justify-between gap-3">
          <div class="flex items-start gap-3">
            <div class="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-indigo-100 text-indigo-800">
              <SlidersHorizontal class="h-5 w-5" />
            </div>
            <div>
              <h3 class="text-base font-bold text-slate-900">Confirmar Ajuste de Cuota (Excepción)</h3>
              <p class="text-xs text-slate-600">
                La cuota se dará por cancelada en <strong>$0 (no suma a caja)</strong> y <strong>no emitirá comprobante</strong>. Quedará auditada con tu usuario y motivo.
              </p>
            </div>
          </div>
          <button
            type="button"
            class="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
            @click="cerrarModalAjuste"
          >
            <X class="h-4 w-4" />
          </button>
        </div>

        <div class="space-y-1.5 rounded-xl border border-slate-200 bg-slate-50 p-3.5 text-xs text-slate-700">
          <p><strong>Socio:</strong> {{ selectedSocio?.apellido }}, {{ selectedSocio?.nombre }}</p>
          <p><strong>N° de Socio / DNI:</strong> N° {{ selectedSocio?.codigo || 'Sin asignar' }} • DNI {{ selectedSocio?.dni || '—' }}</p>
          <p><strong>Período a ajustar:</strong> {{ ajustarTarget.periodo }} ({{ ajustarTarget.tarifaNombre || ajustarTarget.tarifaCodigo }})</p>
          <p><strong>Fecha del ajuste:</strong> {{ getLocalDateString() }}</p>
          <p><strong>Monto condonado (referencia):</strong> <span class="line-through">{{ formatARS(ajustarTargetMontoRef) }}</span></p>
          <p><strong>Impacto en caja:</strong> <strong class="text-indigo-900">$0 (no suma)</strong></p>
          <p><strong>Responsable del ajuste:</strong> {{ cajeroDisplayName }}</p>
        </div>

        <div>
          <label class="mb-1 block text-xs font-semibold text-slate-700">
            Descripción del motivo de la excepción (obligatorio, mín. 10 caracteres)
          </label>
          <textarea
            v-model="ajustarMotivo"
            rows="3"
            placeholder="Ej.: Socio accidentado en partido, comisión directiva aprueba bonificación por recuperación médica"
            class="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs text-slate-900 focus:border-indigo-600 focus:outline-none"
          />
          <p class="mt-1 text-[11px] text-slate-500">
            Caracteres ingresados: {{ ajustarMotivo.trim().length }} / 10 mínimo
          </p>
        </div>

        <div class="flex justify-end gap-2 pt-1">
          <button
            type="button"
            :disabled="busyAction"
            class="rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            @click="cerrarModalAjuste"
          >
            Cancelar
          </button>
          <button
            type="button"
            :disabled="busyAction || ajustarMotivo.trim().length < 10"
            class="inline-flex items-center gap-1.5 rounded-lg bg-indigo-700 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-800 disabled:opacity-50"
            @click="confirmarAjusteCuota"
          >
            <SlidersHorizontal class="h-3.5 w-3.5" />
            {{ busyAction ? 'Registrando...' : 'Confirmar ajuste ($0)' }}
          </button>
        </div>
      </div>
    </div>

    <!-- Modal de comprobante emitido (PDF / Mail / WhatsApp / QR Verificación) -->
    <div
      v-if="comprobanteModal"
      class="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4"
    >
      <div class="w-full max-w-lg space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-xl">
        <div class="flex items-start justify-between gap-3">
          <div class="flex items-start gap-3">
            <div class="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-100 text-emerald-800">
              <FileText class="h-5 w-5" />
            </div>
            <div>
              <h3 class="text-base font-bold text-slate-900">
                Comprobante Oficial {{ comprobanteModal.numeroRecibo || '' }}
              </h3>
              <p class="text-xs text-slate-600">
                Código antifraude: <strong class="font-mono text-emerald-900">{{ comprobanteModal.codigo }}</strong>
              </p>
            </div>
          </div>
          <button
            type="button"
            class="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
            @click="cerrarModalComprobante"
          >
            <X class="h-4 w-4" />
          </button>
        </div>

        <div class="flex flex-col items-center gap-4 rounded-xl border border-slate-200 bg-slate-50 p-4 sm:flex-row">
          <div class="shrink-0 rounded-xl border border-slate-200 bg-white p-2.5">
            <QrcodeVue :value="buildVerificacionUrl(comprobanteModal.codigo)" :size="112" level="M" />
          </div>
          <div class="flex-1 space-y-1 text-xs text-slate-700">
            <p><strong>Socio:</strong> {{ comprobanteModal.socioNombre }} (N° {{ comprobanteModal.socioCodigo || '—' }})</p>
            <p><strong>Período:</strong> {{ comprobanteModal.periodo }} • {{ comprobanteModal.tarifaNombre || comprobanteModal.tarifaCodigo }}</p>
            <p><strong>Fecha y método:</strong> {{ comprobanteModal.fechaPago }} • {{ getMetodoPagoLabel(comprobanteModal.metodoPago) }}</p>
            <p class="text-sm font-extrabold text-emerald-900">
              Importe abonado: {{ formatARS(comprobanteModal.montoPagado) }}
            </p>
          </div>
        </div>

        <div
          v-if="comprobanteError"
          class="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-800"
        >
          {{ comprobanteError }}
        </div>
        <div
          v-if="comprobanteFeedback"
          class="rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs text-emerald-900"
        >
          {{ comprobanteFeedback }}
        </div>

        <div class="grid grid-cols-1 gap-2 sm:grid-cols-3">
          <button
            type="button"
            :disabled="downloadingPdf"
            class="inline-flex items-center justify-center gap-1.5 rounded-xl bg-emerald-800 px-3 py-2 text-xs font-semibold text-white hover:bg-emerald-900 disabled:opacity-50"
            @click="onDescargarComprobantePdf(comprobanteModal)"
          >
            <Download class="h-4 w-4" />
            {{ downloadingPdf ? 'Generando...' : 'Descargar PDF' }}
          </button>
          <button
            type="button"
            :disabled="sendingMail || !comprobanteModal.socioMail"
            :title="comprobanteModal.socioMail ? `Enviar a ${comprobanteModal.socioMail}` : 'El socio no tiene correo cargado'"
            class="inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-50 disabled:opacity-50"
            @click="onEnviarComprobanteMail(comprobanteModal)"
          >
            <Mail class="h-4 w-4" />
            {{ sendingMail ? 'Enviando...' : 'Enviar por Mail' }}
          </button>
          <button
            type="button"
            class="inline-flex items-center justify-center gap-1.5 rounded-xl bg-green-600 px-3 py-2 text-xs font-semibold text-white hover:bg-green-700"
            @click="onEnviarComprobanteWhatsApp(comprobanteModal)"
          >
            <MessageCircle class="h-4 w-4" />
            Enviar WhatsApp
          </button>
        </div>

        <div class="flex items-center justify-between pt-1 text-xs">
          <RouterLink
            :to="`/verificar/${comprobanteModal.codigo}`"
            class="inline-flex items-center gap-1 font-semibold text-emerald-800 hover:underline"
            @click="cerrarModalComprobante"
          >
            <QrCode class="h-3.5 w-3.5" />
            Abrir en Verificador
          </RouterLink>
          <button
            type="button"
            class="rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            @click="cerrarModalComprobante"
          >
            Cerrar
          </button>
        </div>
      </div>
    </div>

    <!-- Modal de confirmación de anulación -->
    <div
      v-if="anularTarget"
      class="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4"
    >
      <div class="w-full max-w-md space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-xl">
        <div class="flex items-start gap-3">
          <div class="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-red-100 text-red-700">
            <Ban class="h-5 w-5" />
          </div>
          <div>
            <h3 class="text-base font-bold text-slate-900">Anular Cobranza de Cuota</h3>
            <p class="text-xs text-slate-600">
              La cuota volverá a estado <strong>pendiente</strong> y se guardará un registro inmutable de auditoría con tu usuario.
            </p>
          </div>
        </div>

        <div class="rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs text-slate-700 space-y-1">
          <p><strong>Socio:</strong> {{ anularTarget.socioNombre || `${selectedSocio?.apellido || ''}, ${selectedSocio?.nombre || ''}` }}</p>
          <p><strong>Período:</strong> {{ anularTarget.periodo }} • <strong>Fecha pago:</strong> {{ anularTarget.fechaPago }}</p>
          <p><strong>Importe cobrado:</strong> {{ formatARS(anularTarget.montoPagado ?? anularTarget.montoOriginal) }} ({{ getMetodoPagoLabel(anularTarget.metodoPago) }})</p>
        </div>

        <div>
          <label class="mb-1 block text-xs font-semibold text-slate-700">
            Motivo de la anulación (obligatorio)
          </label>
          <textarea
            v-model="anularMotivo"
            rows="3"
            placeholder="Ej.: Se imputó como Efectivo pero abonó con Transferencia"
            class="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs text-slate-900 focus:border-red-600 focus:outline-none"
          />
        </div>

        <div class="flex justify-end gap-2 pt-1">
          <button
            type="button"
            :disabled="busyAction"
            class="rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            @click="cerrarModalAnular"
          >
            Cancelar
          </button>
          <button
            type="button"
            :disabled="busyAction || anularMotivo.trim().length < 3"
            class="inline-flex items-center gap-1.5 rounded-lg bg-red-700 px-3.5 py-2 text-xs font-semibold text-white hover:bg-red-800 disabled:opacity-50"
            @click="confirmarAnulacion"
          >
            <Ban class="h-3.5 w-3.5" />
            Confirmar anulación
          </button>
        </div>
      </div>
    </div>
  </section>
</template>
