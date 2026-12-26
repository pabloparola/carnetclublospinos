import { esColaborador } from '@/modules/carnet/constants/actividades'
import { getCategoriaEfectiva } from '@/modules/manager/utils/categorizacion'
import { PERMISSIONS, hasPermission } from '@/services/auth/permissions'

export function getLocalDateString(date = new Date()) {
  const y = date.getFullYear()
  const m = String(date.getMonth() + 1).padStart(2, '0')
  const d = String(date.getDate()).padStart(2, '0')
  return `${y}-${m}-${d}`
}

export function isCuotaCancelada(cuota) {
  return Boolean(cuota && (cuota.estado === 'pagada' || cuota.estado === 'ajustada'))
}

/**
 * Evalúa si un usuario con `roles` puede anular un cobro o ajuste puntual:
 * - `admin` (`CUOTAS_ANULAR_CUALQUIERA`): puede anular cualquier cuota pagada/ajustada sin restricción de fecha.
 * - `cajero` (`CUOTAS_ANULAR_HOY`): solo puede anular cobros/ajustes del día (`fechaPago === todayStr`).
 */
export function puedeAnularCobro(cuota, roles = [], todayStr = getLocalDateString()) {
  if (!isCuotaCancelada(cuota)) return false
  if (hasPermission(roles, PERMISSIONS.CUOTAS_ANULAR_CUALQUIERA)) return true
  if (hasPermission(roles, PERMISSIONS.CUOTAS_ANULAR_HOY)) {
    const fechaRef = cuota.fechaPago || cuota.fechaAjuste || ''
    return String(fechaRef).trim() === String(todayStr || '').trim()
  }
  return false
}

export const METODOS_PAGO = Object.freeze({
  EFECTIVO_TRANSFERENCIA: {
    id: 'EFECTIVO_TRANSFERENCIA',
    label: 'Efectivo / Transferencia (10 cuotas • Feb–Nov)',
    cantidadCuotas: 10,
    descuentoPorcentaje: 0,
    meses: ['02', '03', '04', '05', '06', '07', '08', '09', '10', '11']
  },
  TARJETA_CREDITO: {
    id: 'TARJETA_CREDITO',
    label: 'Tarjeta de Crédito (12 cuotas • Ene–Dic • 10% desc.)',
    cantidadCuotas: 12,
    descuentoPorcentaje: 10,
    meses: ['01', '02', '03', '04', '05', '06', '07', '08', '09', '10', '11', '12']
  }
})

export const MESES_NOMBRES = Object.freeze([
  { value: '01', label: 'Enero' },
  { value: '02', label: 'Febrero' },
  { value: '03', label: 'Marzo' },
  { value: '04', label: 'Abril' },
  { value: '05', label: 'Mayo' },
  { value: '06', label: 'Junio' },
  { value: '07', label: 'Julio' },
  { value: '08', label: 'Agosto' },
  { value: '09', label: 'Septiembre' },
  { value: '10', label: 'Octubre' },
  { value: '11', label: 'Noviembre' },
  { value: '12', label: 'Diciembre' }
])

export function normalizePlanPago(planPago) {
  const clean = String(planPago || '').trim().toUpperCase()
  if (clean === 'TARJETA_CREDITO') return 'TARJETA_CREDITO'
  return 'EFECTIVO_TRANSFERENCIA'
}

export function getPlanPagoLabel(planPago) {
  const id = normalizePlanPago(planPago)
  return METODOS_PAGO[id]?.label || id
}

/**
 * Indica si un plan de pago incluye un mes determinado ('01'..'12').
 * - EFECTIVO_TRANSFERENCIA: 10 cuotas (Febrero a Noviembre: 02..11)
 * - TARJETA_CREDITO: 12 cuotas (Enero a Diciembre: 01..12)
 */
export function planIncluyeMes(planPago, mes) {
  const plan = METODOS_PAGO[normalizePlanPago(planPago)]
  const mm = String(mes || '').trim().padStart(2, '0')
  return Boolean(plan && plan.meses.includes(mm))
}

export const METODOS_COBRO = Object.freeze({
  EFECTIVO: {
    id: 'EFECTIVO',
    label: 'Efectivo',
    descuentoPorcentaje: 0
  },
  TRANSFERENCIA: {
    id: 'TRANSFERENCIA',
    label: 'Transferencia',
    descuentoPorcentaje: 0
  },
  TARJETA_CREDITO: {
    id: 'TARJETA_CREDITO',
    label: 'Tarjeta de Crédito (-10%)',
    descuentoPorcentaje: 10
  },
  MERCADO_PAGO: {
    id: 'MERCADO_PAGO',
    label: 'Mercado Pago (Online)',
    descuentoPorcentaje: 0
  }
})

export function getMetodoPagoLabel(metodoId) {
  if (METODOS_COBRO[metodoId]) return METODOS_COBRO[metodoId].label
  if (metodoId === 'EFECTIVO_TRANSFERENCIA') return 'Efectivo / Transferencia'
  if (metodoId === 'AJUSTE') return 'Ajuste / Excepción ($0)'
  return metodoId || 'Sin especificar'
}

export const DEFAULT_TARIFAS_2026 = Object.freeze([
  {
    codigo: 'ADHERENTE',
    nombre: 'Adherente',
    actividadId: 'ADHERENTE',
    montoBase: 21000,
    montoAdicional: 0,
    vigenciaDesde: '2026-01-01'
  },
  {
    codigo: 'ACTIVO',
    nombre: 'Socio Activo',
    actividadId: 'ACTIVO',
    montoBase: 25000,
    montoAdicional: 0,
    vigenciaDesde: '2026-01-01'
  },
  {
    codigo: 'RUGBY_INFANTIL',
    nombre: 'Infantil (Rugby)',
    actividadId: 'RUGBY',
    montoBase: 15000,
    montoAdicional: 0,
    vigenciaDesde: '2026-01-01'
  },
  {
    codigo: 'RUGBY_JUVENIL',
    nombre: 'Juvenil (Rugby)',
    actividadId: 'RUGBY',
    montoBase: 22000,
    montoAdicional: 0,
    vigenciaDesde: '2026-01-01'
  },
  {
    codigo: 'RUGBY_MAYOR',
    nombre: 'Plantel Superior / Veteranos (Rugby)',
    actividadId: 'RUGBY',
    montoBase: 26000,
    montoAdicional: 0,
    vigenciaDesde: '2026-01-01'
  },
  {
    codigo: 'HOCKEY_INFANTIL',
    nombre: 'Infantil (Hockey)',
    actividadId: 'HOCKEY',
    montoBase: 13000,
    montoAdicional: 7500,
    vigenciaDesde: '2026-01-01'
  },
  {
    codigo: 'HOCKEY_CADETE',
    nombre: 'Cadete (Hockey)',
    actividadId: 'HOCKEY',
    montoBase: 22500,
    montoAdicional: 13500,
    vigenciaDesde: '2026-01-01'
  },
  {
    codigo: 'HOCKEY_MAYOR',
    nombre: 'Mayores / Cuarta (Hockey)',
    actividadId: 'HOCKEY',
    montoBase: 25000,
    montoAdicional: 15000,
    vigenciaDesde: '2026-01-01'
  },
  {
    codigo: 'GRUPO_FAMILIAR',
    nombre: 'Grupo Familiar (Base)',
    actividadId: 'FAMILIAR',
    montoBase: 91000,
    montoAdicional: 0,
    vigenciaDesde: '2026-01-01'
  }
])

export function buildTarifasMap(tarifasList = DEFAULT_TARIFAS_2026) {
  const map = {}
  for (const t of DEFAULT_TARIFAS_2026) {
    map[t.codigo] = { ...t }
  }
  for (const t of tarifasList || []) {
    if (t?.codigo) {
      map[t.codigo] = {
        ...map[t.codigo],
        ...t,
        montoBase: Number(t.montoBase ?? 0),
        montoAdicional: Number(t.montoAdicional ?? 0)
      }
    }
  }
  return map
}

export function isSocioExentoCuota(socio) {
  if (!socio) return false
  return esColaborador(socio.actividadId) || socio.cobraCuota === false
}

export function esIntegranteAsociadoGrupo(socio) {
  return Boolean(socio?.grupoFamiliarId && socio?.grupoFamiliarRol === 'asociado')
}

export function esTitularGrupoFamiliar(socio) {
  return Boolean(socio?.grupoFamiliarId && socio?.grupoFamiliarRol === 'titular')
}

/**
 * Valida las invariantes de composición de un Grupo Familiar:
 * - Un socio pertenece a como máximo 1 grupo familiar (ni titular ni asociado en dos grupos).
 * - Un socio que forma parte de un grupo no puede ser cabeza de otro grupo.
 * - El titular no puede figurar como asociado de sí mismo ni haber duplicados.
 */
export function validarComposicionGrupoFamiliar({
  titularSocio = null,
  asociadosSocios = [],
  grupoIdActual = null
}) {
  const errors = []
  if (!titularSocio?.id) {
    return { valid: false, errors: ['Debés seleccionar un socio principal (cabeza del grupo familiar).'] }
  }

  if (titularSocio.grupoFamiliarId && titularSocio.grupoFamiliarId !== grupoIdActual) {
    errors.push(
      `${titularSocio.apellido || ''} ${titularSocio.nombre || ''} ya forma parte de otro grupo familiar y no puede ser cabeza de este grupo.`
    )
  } else if (
    grupoIdActual &&
    titularSocio.grupoFamiliarId === grupoIdActual &&
    titularSocio.grupoFamiliarRol === 'asociado'
  ) {
    errors.push(
      `${titularSocio.apellido || ''} ${titularSocio.nombre || ''} es asociado en este grupo; quitá su asociación antes de asignarlo como titular.`
    )
  }

  const seen = new Set([titularSocio.id])
  for (const socio of asociadosSocios || []) {
    if (!socio?.id) continue
    if (socio.id === titularSocio.id) {
      errors.push('El socio principal no puede agregarse como asociado de su propio grupo.')
      continue
    }
    if (seen.has(socio.id)) {
      errors.push(`Socio duplicado en la lista de asociados: ${socio.apellido || ''} ${socio.nombre || ''}.`)
      continue
    }
    seen.add(socio.id)

    if (socio.grupoFamiliarId && socio.grupoFamiliarId !== grupoIdActual) {
      errors.push(
        `${socio.apellido || ''} ${socio.nombre || ''} ya pertenece a otro grupo familiar (${socio.grupoFamiliarRol === 'titular' ? 'como titular' : 'como asociado'}).`
      )
    }
  }

  return {
    valid: errors.length === 0,
    errors
  }
}

/**
 * Calcula la cuota mensual de un Grupo Familiar:
 * Base GRUPO_FAMILIAR ($91.000 vigente) + suma de `montoAdicional` deportivo
 * de cada integrante activo (titular + asociados) que realice actividad con adicional.
 * Aplica el plan de pago del socio titular (Tarjeta de Crédito: -10%).
 */
export function calcularCuotaGrupoFamiliar({
  titular,
  asociados = [],
  tarifasMap = {},
  anioReferencia = new Date().getFullYear(),
  metodoPago = null
}) {
  const tarifaBase = tarifasMap.GRUPO_FAMILIAR || DEFAULT_TARIFAS_2026.find((t) => t.codigo === 'GRUPO_FAMILIAR')
  const baseGrupo = Number(tarifaBase?.montoBase || 0) + Number(tarifaBase?.montoAdicional || 0)

  const todosIntegrantes = [titular, ...(asociados || [])].filter(Boolean)
  const integrantesActivos = todosIntegrantes.filter((s) => s.estado === 'activo')

  const detalleGrupoFamiliar = []
  let totalAdicionales = 0

  for (const integrante of integrantesActivos) {
    const tarifaCodigo = isSocioExentoCuota(integrante)
      ? null
      : resolverTarifaCodigoSocio(integrante, anioReferencia)
    const tarifa = tarifaCodigo ? tarifasMap[tarifaCodigo] : null
    const adicional = tarifa ? Number(tarifa.montoAdicional || 0) : 0
    totalAdicionales += adicional

    detalleGrupoFamiliar.push({
      socioId: integrante.id,
      socioNombre: `${integrante.apellido || ''}, ${integrante.nombre || ''}`.trim(),
      rol: integrante.id === titular?.id ? 'titular' : 'asociado',
      actividadId: integrante.actividadId || '',
      tarifaCodigo: tarifaCodigo || '',
      tarifaNombre: tarifa?.nombre || integrante.actividadId || 'Sin actividad',
      adicional
    })
  }

  const bruto = baseGrupo + totalAdicionales
  const metodoId = metodoPago || normalizePlanPago(titular?.planPago)
  const metodo =
    METODOS_COBRO[metodoId] ||
    METODOS_PAGO[metodoId] ||
    METODOS_PAGO.EFECTIVO_TRANSFERENCIA
  const totalFinal = Math.round(bruto * (1 - metodo.descuentoPorcentaje / 100))

  const integrantesIds = [...new Set(todosIntegrantes.map((s) => s.id).filter(Boolean))]
  const integrantesUids = [...new Set(todosIntegrantes.map((s) => s.uid).filter(Boolean))]

  return {
    baseGrupo,
    totalAdicionales,
    bruto,
    totalFinal,
    metodoId,
    detalleGrupoFamiliar,
    integrantesIds,
    integrantesUids
  }
}

export function resolverTarifaCodigoSocio(socio, anioReferencia = new Date().getFullYear()) {
  if (!socio || isSocioExentoCuota(socio)) return null

  const act = String(socio.actividadId || '').trim().toUpperCase()
  if (act === 'ADHERENTE') return 'ADHERENTE'
  if (act === 'ACTIVO') return 'ACTIVO'
  if (act === 'FAMILIAR' || act === 'GRUPO_FAMILIAR') return 'GRUPO_FAMILIAR'

  const cat = getCategoriaEfectiva(socio, anioReferencia)
  if (act === 'RUGBY') {
    if (!cat || cat === 'Escuelita' || /^M(8|9|10|11|12|13|14)$/.test(cat)) {
      return 'RUGBY_INFANTIL'
    }
    if (/^M(15|16|17|18|19)$/.test(cat)) {
      return 'RUGBY_JUVENIL'
    }
    return 'RUGBY_MAYOR'
  }

  if (act === 'HOCKEY') {
    if (cat === 'Décima' || cat === 'Novena' || cat === 'Octava') {
      return 'HOCKEY_INFANTIL'
    }
    if (cat === 'Séptima' || cat === 'Sexta' || cat === 'Quinta') {
      return 'HOCKEY_CADETE'
    }
    return 'HOCKEY_MAYOR'
  }

  return 'ACTIVO'
}

export function calcularImporteTarifa(tarifa, metodoPago = 'EFECTIVO_TRANSFERENCIA') {
  if (!tarifa) return 0
  const bruto = Number(tarifa.montoBase || 0) + Number(tarifa.montoAdicional || 0)
  const metodo =
    METODOS_COBRO[metodoPago] ||
    METODOS_PAGO[metodoPago] ||
    METODOS_PAGO.EFECTIVO_TRANSFERENCIA
  const factor = 1 - metodo.descuentoPorcentaje / 100
  return Math.round(bruto * factor)
}

/**
 * Regla de Oro: toda cuota impaga (incluidas las de años anteriores) se actualiza
 * automáticamente al valor de la tarifa vigente a la fecha de pago.
 */
export function calcularMontoCuotaActualizado(cuota, tarifasMap = {}, metodoPago = null) {
  if (!cuota) return 0
  if (cuota.estado === 'ajustada') return 0
  if (cuota.estado === 'pagada') {
    return Number(cuota.montoPagado ?? cuota.montoOriginal ?? 0)
  }
  const metodoId = metodoPago || cuota.metodoPago || 'EFECTIVO_TRANSFERENCIA'
  const metodo =
    METODOS_COBRO[metodoId] ||
    METODOS_PAGO[metodoId] ||
    METODOS_PAGO.EFECTIVO_TRANSFERENCIA

  // Regla de Oro para cuotas de Grupo Familiar: recalcula Base vigente + adicionales deportivos vigentes
  if (cuota.tarifaCodigo === 'GRUPO_FAMILIAR' && Array.isArray(cuota.detalleGrupoFamiliar)) {
    const tarifaBase = tarifasMap.GRUPO_FAMILIAR
    const baseVigente = tarifaBase
      ? Number(tarifaBase.montoBase || 0) + Number(tarifaBase.montoAdicional || 0)
      : 91000
    const adicionalesVigentes = cuota.detalleGrupoFamiliar.reduce((acc, item) => {
      const t = item?.tarifaCodigo ? tarifasMap[item.tarifaCodigo] : null
      const adic = t ? Number(t.montoAdicional || 0) : Number(item?.adicional || 0)
      return acc + adic
    }, 0)
    return Math.round((baseVigente + adicionalesVigentes) * (1 - metodo.descuentoPorcentaje / 100))
  }

  const tarifaVigente = tarifasMap[cuota.tarifaCodigo]
  if (tarifaVigente) {
    return calcularImporteTarifa(tarifaVigente, metodoId)
  }
  return Number(cuota.montoOriginal ?? 0)
}

export function parsePeriodo(periodo, anioFallback = null, mesFallback = null) {
  const match = String(periodo || '').trim().match(/^(\d{4})-(\d{2})$/)
  if (match) {
    return { anio: Number(match[1]), mes: Number(match[2]) }
  }
  const anio = Number(anioFallback)
  const mes = Number(mesFallback)
  if (Number.isInteger(anio) && Number.isInteger(mes) && mes >= 1 && mes <= 12) {
    return { anio, mes }
  }
  return null
}

/**
 * Clasifica una cuota impaga según la cantidad de meses de atraso respecto a `today`:
 * - <= 0 meses (mes actual o futuro): 'a_vencer'
 * - 1 a 2 meses de atraso: 'vencida'
 * - >= 3 meses de atraso: 'en_mora'
 */
export function clasificarCuotaImpaga(cuota, today = new Date()) {
  if (!cuota || isCuotaCancelada(cuota)) {
    return { categoriaDeuda: cuota?.estado || 'pagada', mesesAtraso: 0 }
  }
  const parsed = parsePeriodo(cuota.periodo, cuota.anio, cuota.mes)
  if (!parsed) {
    return { categoriaDeuda: 'vencida', mesesAtraso: 1 }
  }
  const currentIdx = today.getFullYear() * 12 + (today.getMonth() + 1)
  const cuotaIdx = parsed.anio * 12 + parsed.mes
  const mesesAtraso = currentIdx - cuotaIdx

  if (mesesAtraso >= 3) return { categoriaDeuda: 'en_mora', mesesAtraso }
  if (mesesAtraso >= 1) return { categoriaDeuda: 'vencida', mesesAtraso }
  return { categoriaDeuda: 'a_vencer', mesesAtraso: Math.max(0, mesesAtraso) }
}

export function evaluarEstadoDeudaSocio(socio, cuotas = [], tarifasMap = {}, today = new Date()) {
  if (!esTitularGrupoFamiliar(socio) && !esIntegranteAsociadoGrupo(socio) && isSocioExentoCuota(socio)) {
    return {
      estadoCuenta: 'exento',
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
  }

  const cuotasAdeudadas = (cuotas || [])
    .filter((c) => c && !isCuotaCancelada(c))
    .map((c) => {
      const { categoriaDeuda, mesesAtraso } = clasificarCuotaImpaga(c, today)
      return {
        ...c,
        categoriaDeuda,
        mesesAtraso,
        montoActualizado: calcularMontoCuotaActualizado(c, tarifasMap)
      }
    })
    .sort((a, b) => String(a.periodo || '').localeCompare(String(b.periodo || '')))

  const cuotasAVencer = cuotasAdeudadas.filter((c) => c.categoriaDeuda === 'a_vencer')
  const cuotasVencidas = cuotasAdeudadas.filter((c) => c.categoriaDeuda === 'vencida')
  const cuotasEnMora = cuotasAdeudadas.filter((c) => c.categoriaDeuda === 'en_mora')

  const sum = (arr) => arr.reduce((acc, c) => acc + Number(c.montoActualizado || 0), 0)
  const deudaAVencer = sum(cuotasAVencer)
  const deudaVencida = sum(cuotasVencidas)
  const deudaEnMora = sum(cuotasEnMora)
  const totalAdeudado = deudaAVencer + deudaVencida + deudaEnMora

  let estadoCuenta = 'al_dia'
  if (cuotasEnMora.length > 0) {
    estadoCuenta = 'en_mora'
  } else if (cuotasVencidas.length > 0) {
    estadoCuenta = 'vencida'
  } else if (cuotasAVencer.length > 0) {
    estadoCuenta = 'a_vencer'
  }

  return {
    estadoCuenta,
    cuotasAdeudadas,
    cuotasAVencer,
    cuotasVencidas,
    cuotasEnMora,
    deudaAVencer,
    deudaVencida,
    deudaEnMora,
    totalAdeudado,
    tieneDeudaExigible: cuotasEnMora.length > 0 || cuotasVencidas.length > 0
  }
}

export function buildCuotaDocId(socioId, periodo) {
  return `${socioId}_${String(periodo || '').trim()}`
}

/**
 * Planifica (dry-run) la facturación masiva mensual para un período `YYYY-MM`.
 * Clasifica cada socio en:
 * - aEmitir: activos, no exentos, sin cuota previa en ese período, y cuyo planPago incluye ese mes.
 * - yaEmitidos: ya tienen una cuota registrada (pendiente, pagada o ajustada) en ese período.
 * - fueraCalendario: activos con plan EFECTIVO_TRANSFERENCIA en Enero (01) o Diciembre (12).
 * - exentos: Colaboradores o cobraCuota === false.
 * - inactivos: estado !== 'activo' (pendiente_aprobacion, baja, rechazado).
 */
export function planificarFacturacionMasiva({
  socios = [],
  cuotasDelPeriodo = [],
  tarifasMap = {},
  anio = new Date().getFullYear(),
  mes = String(new Date().getMonth() + 1).padStart(2, '0'),
  actividadFiltro = ''
}) {
  const mm = String(mes).padStart(2, '0')
  const periodo = `${Number(anio)}-${mm}`
  const actFilter = String(actividadFiltro || '').trim().toUpperCase()

  const existentesPorSocioId = new Set(
    (cuotasDelPeriodo || [])
      .filter((c) => c && String(c.periodo || '') === periodo && c.socioId)
      .map((c) => c.socioId)
  )

  const aEmitir = []
  const yaEmitidos = []
  const fueraCalendario = []
  const cubiertosPorGrupo = []
  const exentos = []
  const inactivos = []
  const resumenPorTarifaMap = new Map()
  const resumenPorPlan = {
    EFECTIVO_TRANSFERENCIA: { cantidad: 0, total: 0 },
    TARJETA_CREDITO: { cantidad: 0, total: 0 }
  }

  // Agrupar asociados por grupoFamiliarId para calcular adicionales deportivos del titular
  const asociadosPorGrupoId = new Map()
  for (const s of socios || []) {
    if (esIntegranteAsociadoGrupo(s)) {
      if (!asociadosPorGrupoId.has(s.grupoFamiliarId)) {
        asociadosPorGrupoId.set(s.grupoFamiliarId, [])
      }
      asociadosPorGrupoId.get(s.grupoFamiliarId).push(s)
    }
  }

  let totalMontoProyectado = 0

  for (const socio of socios || []) {
    if (!socio?.id) continue
    if (actFilter && String(socio.actividadId || '').trim().toUpperCase() !== actFilter) {
      continue
    }

    if (socio.estado !== 'activo') {
      inactivos.push(socio)
      continue
    }

    // Los socios asociados a un grupo familiar NO se facturan individualmente
    if (esIntegranteAsociadoGrupo(socio)) {
      cubiertosPorGrupo.push(socio)
      continue
    }

    const esTitularFamilia = esTitularGrupoFamiliar(socio)

    if (!esTitularFamilia && isSocioExentoCuota(socio)) {
      exentos.push(socio)
      continue
    }

    if (existentesPorSocioId.has(socio.id)) {
      yaEmitidos.push(socio)
      continue
    }

    const planPago = normalizePlanPago(socio.planPago)
    if (!planIncluyeMes(planPago, mm)) {
      fueraCalendario.push(socio)
      continue
    }

    let tarifaCodigo = ''
    let tarifaNombre = ''
    let montoOriginal = 0
    let grupoFamiliarId = ''
    let detalleGrupoFamiliar = null
    let integrantesUids = null

    if (esTitularFamilia) {
      const asociados = asociadosPorGrupoId.get(socio.grupoFamiliarId) || []
      const calc = calcularCuotaGrupoFamiliar({
        titular: socio,
        asociados,
        tarifasMap,
        anioReferencia: Number(anio),
        metodoPago: planPago
      })
      tarifaCodigo = 'GRUPO_FAMILIAR'
      tarifaNombre = `Grupo Familiar (${calc.integrantesIds.length} int.)`
      montoOriginal = calc.totalFinal
      grupoFamiliarId = socio.grupoFamiliarId
      detalleGrupoFamiliar = calc.detalleGrupoFamiliar
      integrantesUids = calc.integrantesUids
    } else {
      tarifaCodigo = resolverTarifaCodigoSocio(socio, Number(anio))
      const tarifa = tarifasMap[tarifaCodigo]
      if (!tarifa) continue
      tarifaNombre = tarifa.nombre || tarifaCodigo
      montoOriginal = calcularImporteTarifa(tarifa, planPago)
    }

    totalMontoProyectado += montoOriginal

    aEmitir.push({
      docId: buildCuotaDocId(socio.id, periodo),
      socio,
      socioId: socio.id,
      socioNombre: `${socio.apellido || ''}, ${socio.nombre || ''}`.trim(),
      socioCodigo: socio.codigo || '',
      socioDni: socio.dni || '',
      actividadId: socio.actividadId || '',
      planPago,
      tarifaCodigo,
      tarifaNombre,
      grupoFamiliarId,
      detalleGrupoFamiliar,
      integrantesUids,
      periodo,
      anio: Number(anio),
      mes: Number(mm),
      montoOriginal
    })

    if (!resumenPorTarifaMap.has(tarifaCodigo)) {
      resumenPorTarifaMap.set(tarifaCodigo, {
        codigo: tarifaCodigo,
        nombre: esTitularFamilia ? 'Grupo Familiar' : tarifaNombre,
        cantidad: 0,
        total: 0
      })
    }
    const bucket = resumenPorTarifaMap.get(tarifaCodigo)
    bucket.cantidad += 1
    bucket.total += montoOriginal

    resumenPorPlan[planPago].cantidad += 1
    resumenPorPlan[planPago].total += montoOriginal
  }

  aEmitir.sort((a, b) => a.socioNombre.localeCompare(b.socioNombre, 'es'))

  return {
    periodo,
    anio: Number(anio),
    mes: mm,
    esMesSoloTarjeta: mm === '01' || mm === '12',
    aEmitir,
    yaEmitidos,
    fueraCalendario,
    cubiertosPorGrupo,
    exentos,
    inactivos,
    totalMontoProyectado,
    resumenPorTarifa: Array.from(resumenPorTarifaMap.values()),
    resumenPorPlan
  }
}

/**
 * Regla FIFO: devuelve la cuota impaga más antigua del socio (menor período YYYY-MM).
 * Si no hay cuotas pendientes, retorna null.
 */
export function getProximaCuotaCobrable(cuotas = []) {
  const impagas = (cuotas || [])
    .filter((c) => c && !isCuotaCancelada(c))
    .sort((a, b) => String(a.periodo || '').localeCompare(String(b.periodo || '')))
  return impagas.length > 0 ? impagas[0] : null
}

/**
 * Indica si `cuota` es la próxima cuota habilitada para cobrar o ajustar según regla FIFO.
 */
export function esProximaCuotaCobrable(cuota, cuotas = []) {
  if (!cuota || isCuotaCancelada(cuota)) return false
  const proxima = getProximaCuotaCobrable(cuotas)
  if (!proxima) return false
  if (cuota.id && proxima.id) return cuota.id === proxima.id
  return String(cuota.periodo || '') === String(proxima.periodo || '')
}

export function formatARS(amount) {
  const num = Number(amount || 0)
  return new Intl.NumberFormat('es-AR', {
    style: 'currency',
    currency: 'ARS',
    maximumFractionDigits: 0
  }).format(num)
}

/**
 * Filtra y totaliza la planilla de cuotas imputadas (pagadas) y opcionalmente incluye
 * las anulaciones de auditoría SIN sumar sus importes al total general ni a los subtotales por método.
 */
export function buildResumenPlanillaImputada(cuotas = [], filtros = {}, anulaciones = []) {
  const fechaDesde = String(filtros.fechaDesde || '').trim()
  const fechaHasta = String(filtros.fechaHasta || '').trim()
  const periodo = String(filtros.periodo || '').trim()
  const metodoPago = String(filtros.metodoPago || '').trim()
  const tipoFiltro = String(filtros.tipo || '').trim().toUpperCase()
  const search = String(filtros.search || '').trim().toLowerCase()

  const cobroRows = (cuotas || [])
    .filter((c) => c && c.estado === 'pagada')
    .map((c) => {
      const monto = Number(c.montoPagado ?? c.montoOriginal ?? 0)
      return {
        ...c,
        rowKey: `cobro_${c.id}`,
        tipo: 'COBRO',
        fechaMovimiento: c.fechaPago || '',
        montoEfectivo: monto,
        montoReferencia: monto
      }
    })

  const ajusteRows = (cuotas || [])
    .filter((c) => c && c.estado === 'ajustada')
    .map((c) => {
      const montoRef = Number(c.montoCondonado ?? c.montoOriginal ?? 0)
      return {
        ...c,
        rowKey: `ajuste_${c.id}`,
        tipo: 'AJUSTE',
        metodoPago: 'AJUSTE',
        fechaMovimiento: c.fechaAjuste || c.fechaPago || '',
        montoPagado: 0,
        montoEfectivo: 0,
        montoReferencia: montoRef
      }
    })

  const anulacionRows = (anulaciones || [])
    .filter(Boolean)
    .map((a) => {
      const montoAnulado = Number(a.montoAnulado ?? a.montoOriginal ?? 0)
      return {
        ...a,
        rowKey: `anul_${a.id}`,
        tipo: 'ANULACION',
        estado: 'anulada',
        fechaMovimiento: a.fechaAnulacion || a.fechaPagoOriginal || '',
        fechaPago: a.fechaPagoOriginal || '',
        montoPagado: 0,
        montoEfectivo: 0,
        montoReferencia: montoAnulado
      }
    })

  const rows = [...cobroRows, ...ajusteRows, ...anulacionRows]
    .filter((r) => {
      if (tipoFiltro && r.tipo !== tipoFiltro) return false
      if (fechaDesde && String(r.fechaMovimiento || '') < fechaDesde) return false
      if (fechaHasta && String(r.fechaMovimiento || '') > fechaHasta) return false
      if (periodo && String(r.periodo || '') !== periodo) return false
      if (metodoPago && String(r.metodoPago || '') !== metodoPago) return false
      if (search) {
        const haystack = [
          r.socioNombre,
          r.socioDni,
          r.socioCodigo,
          r.tarifaNombre,
          r.tarifaCodigo,
          r.periodo,
          r.anuladoPorNombre,
          r.anuladoPorEmail,
          r.ajustadoPorNombre,
          r.ajustadoPorEmail,
          r.motivoAjuste,
          r.motivo
        ]
          .filter(Boolean)
          .join(' ')
          .toLowerCase()
        if (!haystack.includes(search)) return false
      }
      return true
    })
    .sort((a, b) => {
      const byFecha = String(b.fechaMovimiento || '').localeCompare(String(a.fechaMovimiento || ''))
      if (byFecha !== 0) return byFecha
      const byPeriodo = String(b.periodo || '').localeCompare(String(a.periodo || ''))
      if (byPeriodo !== 0) return byPeriodo
      return String(a.socioNombre || '').localeCompare(String(b.socioNombre || ''), 'es')
    })

  const porMetodoMap = new Map([
    ['EFECTIVO', { id: 'EFECTIVO', label: METODOS_COBRO.EFECTIVO.label, cantidad: 0, total: 0 }],
    ['TRANSFERENCIA', { id: 'TRANSFERENCIA', label: METODOS_COBRO.TRANSFERENCIA.label, cantidad: 0, total: 0 }],
    ['TARJETA_CREDITO', { id: 'TARJETA_CREDITO', label: METODOS_COBRO.TARJETA_CREDITO.label, cantidad: 0, total: 0 }],
    ['MERCADO_PAGO', { id: 'MERCADO_PAGO', label: METODOS_COBRO.MERCADO_PAGO.label, cantidad: 0, total: 0 }]
  ])

  let totalCantidad = 0
  let totalCobrado = 0
  let totalAjustes = 0
  let montoAjustadoInformativo = 0
  let totalAnulaciones = 0
  let montoAnuladoInformativo = 0

  for (const row of rows) {
    if (row.tipo === 'ANULACION') {
      totalAnulaciones += 1
      montoAnuladoInformativo += Number(row.montoReferencia || 0)
      continue
    }
    if (row.tipo === 'AJUSTE') {
      totalAjustes += 1
      montoAjustadoInformativo += Number(row.montoReferencia || 0)
      continue
    }
    const monto = Number(row.montoEfectivo || 0)
    totalCantidad += 1
    totalCobrado += monto
    const key = row.metodoPago || 'SIN_ESPECIFICAR'
    if (!porMetodoMap.has(key)) {
      porMetodoMap.set(key, {
        id: key,
        label: getMetodoPagoLabel(key),
        cantidad: 0,
        total: 0
      })
    }
    const bucket = porMetodoMap.get(key)
    bucket.cantidad += 1
    bucket.total += monto
  }

  return {
    rows,
    totalCantidad,
    totalCobrado,
    totalAjustes,
    montoAjustadoInformativo,
    totalAnulaciones,
    montoAnuladoInformativo,
    resumenPorMetodo: Array.from(porMetodoMap.values())
  }
}

function escapeCsvField(val) {
  const str = String(val ?? '')
  if (/[";\r\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`
  }
  return str
}

export function buildPlanillaImputadaCSV(rows = []) {
  const headers = [
    'Tipo',
    'Fecha Movimiento',
    'Fecha Pago Original',
    'Período',
    'N° Socio',
    'DNI',
    'Socio',
    'Tarifa',
    'Método de Pago',
    'Monto Original',
    'Monto Referencia',
    'Importe Efectivo',
    'Cajero UID',
    'Anulado / Ajustado Por',
    'Motivo'
  ]
  const lines = [headers.map(escapeCsvField).join(';')]
  for (const r of rows) {
    const isAnulacion = r.tipo === 'ANULACION'
    const isAjuste = r.tipo === 'AJUSTE'
    const montoRef = Number(r.montoReferencia ?? r.montoPagado ?? r.montoOriginal ?? 0)
    const importeEfectivo = isAnulacion || isAjuste ? 0 : montoRef
    let responsable = ''
    let motivo = ''
    if (isAnulacion) {
      responsable =
        [r.anuladoPorNombre, r.anuladoPorEmail ? `(${r.anuladoPorEmail})` : '']
          .filter(Boolean)
          .join(' ') || r.anuladoPorUid || ''
      motivo = r.motivo || ''
    } else if (isAjuste) {
      responsable =
        [r.ajustadoPorNombre, r.ajustadoPorEmail ? `(${r.ajustadoPorEmail})` : '']
          .filter(Boolean)
          .join(' ') || r.ajustadoPorUid || ''
      motivo = r.motivoAjuste || r.motivo || ''
    }
    lines.push(
      [
        isAnulacion ? 'ANULACION' : isAjuste ? 'AJUSTE' : 'COBRO',
        r.fechaMovimiento || r.fechaPago || '',
        isAnulacion ? r.fechaPagoOriginal || r.fechaPago || '' : r.fechaPago || '',
        r.periodo || '',
        r.socioCodigo || '',
        r.socioDni || '',
        r.socioNombre || '',
        r.tarifaNombre || r.tarifaCodigo || '',
        getMetodoPagoLabel(r.metodoPago),
        Number(r.montoOriginal ?? 0),
        montoRef,
        importeEfectivo,
        isAnulacion ? r.cajeroUidOriginal || '' : r.cajeroUid || '',
        responsable,
        motivo
      ]
        .map(escapeCsvField)
        .join(';')
    )
  }
  return `\uFEFF${lines.join('\r\n')}`
}
