import { db } from '@/firebase'
import {
  collection,
  doc,
  getDocs,
  query,
  serverTimestamp,
  updateDoc,
  where,
  writeBatch
} from 'firebase/firestore'
import {
  METODOS_PAGO,
  buildCuotaDocId,
  calcularCuotaGrupoFamiliar,
  calcularImporteTarifa,
  calcularMontoCuotaActualizado,
  esIntegranteAsociadoGrupo,
  esTitularGrupoFamiliar,
  getLocalDateString,
  getProximaCuotaCobrable,
  isCuotaCancelada,
  isSocioExentoCuota,
  normalizePlanPago,
  planificarFacturacionMasiva,
  puedeAnularCobro,
  resolverTarifaCodigoSocio
} from '../utils/cuotasCalculator'
import { chunkOperations } from '@/modules/admin/utils/backupSerializer'
import { generateComprobanteCodigo } from '../utils/comprobanteUtils'
import { COMPROBANTES_COLLECTION, ComprobanteService } from './ComprobanteService'
import { ROLES, hasRole } from '@/services/auth/permissions'

export const CUOTAS_COLLECTION = 'cuotas'
export const ANULACIONES_COLLECTION = 'anulaciones_cuotas'
export const AJUSTES_COLLECTION = 'ajustes_cuotas'
export const FACTURACIONES_COLLECTION = 'facturaciones_mensuales'

function mapCuota(snap) {
  return {
    id: snap.id,
    ...snap.data()
  }
}

export class CuotaService {
  static async listBySocioId(socioId) {
    if (!socioId) return []
    const q = query(collection(db, CUOTAS_COLLECTION), where('socioId', '==', socioId))
    const snap = await getDocs(q)
    return snap.docs
      .map(mapCuota)
      .sort((a, b) => String(a.periodo || '').localeCompare(String(b.periodo || '')))
  }

  static async listByUid(uid) {
    if (!uid) return []
    const qOwn = query(collection(db, CUOTAS_COLLECTION), where('uid', '==', uid))
    const qFamily = query(
      collection(db, CUOTAS_COLLECTION),
      where('integrantesUids', 'array-contains', uid)
    )
    const [snapOwn, snapFamily] = await Promise.all([
      getDocs(qOwn),
      getDocs(qFamily).catch(() => ({ docs: [] }))
    ])
    const byId = new Map()
    for (const d of snapOwn.docs) byId.set(d.id, mapCuota(d))
    for (const d of snapFamily.docs) byId.set(d.id, mapCuota(d))
    return Array.from(byId.values()).sort((a, b) =>
      String(a.periodo || '').localeCompare(String(b.periodo || ''))
    )
  }

  static async listPagadas() {
    const q = query(collection(db, CUOTAS_COLLECTION), where('estado', 'in', ['pagada', 'ajustada']))
    const snap = await getDocs(q)
    return snap.docs
      .map(mapCuota)
      .sort((a, b) => {
        const byFecha = String(b.fechaPago || b.fechaAjuste || '').localeCompare(
          String(a.fechaPago || a.fechaAjuste || '')
        )
        if (byFecha !== 0) return byFecha
        return String(b.periodo || '').localeCompare(String(a.periodo || ''))
      })
  }

  static async listAnulaciones() {
    const snap = await getDocs(collection(db, ANULACIONES_COLLECTION))
    return snap.docs
      .map(mapCuota)
      .sort((a, b) => {
        const byFecha = String(b.fechaAnulacion || '').localeCompare(String(a.fechaAnulacion || ''))
        if (byFecha !== 0) return byFecha
        return String(b.periodo || '').localeCompare(String(a.periodo || ''))
      })
  }

  static async listByPeriodo(periodo) {
    if (!periodo) return []
    const q = query(collection(db, CUOTAS_COLLECTION), where('periodo', '==', String(periodo).trim()))
    const snap = await getDocs(q)
    return snap.docs.map(mapCuota)
  }

  static async listFacturaciones() {
    const snap = await getDocs(collection(db, FACTURACIONES_COLLECTION))
    return snap.docs
      .map(mapCuota)
      .sort((a, b) => {
        const byFecha = String(b.fechaEjecucion || '').localeCompare(String(a.fechaEjecucion || ''))
        if (byFecha !== 0) return byFecha
        return String(b.periodo || '').localeCompare(String(a.periodo || ''))
      })
  }

  /**
   * Cambia el plan de pago habitual del socio (`EFECTIVO_TRANSFERENCIA` <-> `TARJETA_CREDITO`)
   * y migra automáticamente TODAS sus cuotas `pendiente` al nuevo plan/importe vigente.
   * Las cuotas `pagada` y `ajustada` permanecen intactas.
   */
  static async cambiarPlanPagoSocio({
    socio,
    nuevoPlanPago,
    tarifasMap = {},
    skipSocioUpdate = false
  }) {
    if (!socio?.id) throw new Error('Socio inválido para cambiar plan de pago.')
    const planId = normalizePlanPago(nuevoPlanPago)
    const cuotas = await this.listBySocioId(socio.id)
    const pendientes = cuotas.filter((c) => c && !isCuotaCancelada(c))

    const ops = []
    if (!skipSocioUpdate) {
      ops.push({
        type: 'socio',
        ref: doc(db, 'socios', socio.id),
        data: {
          planPago: planId,
          updatedAt: serverTimestamp()
        }
      })
    }

    const cuotasActualizadas = []
    for (const c of cuotas) {
      if (isCuotaCancelada(c)) {
        cuotasActualizadas.push(c)
        continue
      }
      const nuevoMontoOriginal = calcularMontoCuotaActualizado(c, tarifasMap, planId)
      ops.push({
        type: 'cuota',
        ref: doc(db, CUOTAS_COLLECTION, c.id),
        data: {
          metodoPago: planId,
          montoOriginal: nuevoMontoOriginal,
          updatedAt: serverTimestamp()
        }
      })
      cuotasActualizadas.push({
        ...c,
        metodoPago: planId,
        montoOriginal: nuevoMontoOriginal
      })
    }

    const chunks = chunkOperations(ops, 400)
    for (const chunk of chunks) {
      const batch = writeBatch(db)
      for (const op of chunk) {
        batch.update(op.ref, op.data)
      }
      await batch.commit()
    }

    return {
      socioActualizado: {
        ...socio,
        planPago: planId
      },
      cuotasActualizadas,
      cantidadActualizadas: pendientes.length
    }
  }

  /**
   * Emite la facturación masiva mensual para el período `YYYY-MM` respetando:
   * - Solo socios `activo` no exentos.
   * - Calendario de cada socio según su `planPago` (Ene/Dic solo Tarjeta; Feb–Nov todos).
   * - 100% idempotente (omite socios que ya tengan cuota emitida en ese período).
   * - Escritura en lotes de hasta 400 docs + registro inmutable en `facturaciones_mensuales`.
   */
  static async generarFacturacionMasiva({
    socios = [],
    anio = new Date().getFullYear(),
    mes = String(new Date().getMonth() + 1).padStart(2, '0'),
    actividadFiltro = '',
    tarifasMap = {},
    operador = null,
    userRoles = [],
    onProgress = null
  }) {
    if (!operador?.uid) {
      throw new Error('No se pudo identificar el usuario que ejecuta la facturación masiva.')
    }

    const mm = String(mes).padStart(2, '0')
    const periodo = `${Number(anio)}-${mm}`
    const existentes = await this.listByPeriodo(periodo)

    const plan = planificarFacturacionMasiva({
      socios,
      cuotasDelPeriodo: existentes,
      tarifasMap,
      anio: Number(anio),
      mes: mm,
      actividadFiltro
    })

    if (plan.aEmitir.length === 0) {
      return {
        periodo,
        createdCount: 0,
        skippedCount:
          plan.yaEmitidos.length +
          plan.fueraCalendario.length +
          plan.cubiertosPorGrupo.length +
          plan.exentos.length +
          plan.inactivos.length,
        totalMontoProyectado: 0,
        plan,
        facturacion: null
      }
    }

    const chunks = chunkOperations(plan.aEmitir, 400)
    for (let i = 0; i < chunks.length; i += 1) {
      if (typeof onProgress === 'function') {
        onProgress({ batchIndex: i + 1, totalBatches: chunks.length })
      }
      const batch = writeBatch(db)
      for (const item of chunks[i]) {
        const s = item.socio
        const docPayload = {
          socioId: s.id,
          uid: s.uid || '',
          socioNombre: item.socioNombre,
          socioDni: s.dni || '',
          socioCodigo: s.codigo || '',
          socioMail: s.mail || '',
          socioTelefono: s.telefono || '',
          tarifaCodigo: item.tarifaCodigo,
          tarifaNombre: item.tarifaNombre,
          periodo: item.periodo,
          anio: item.anio,
          mes: item.mes,
          montoOriginal: item.montoOriginal,
          montoPagado: 0,
          estado: 'pendiente',
          metodoPago: item.planPago,
          fechaPago: '',
          cajeroUid: '',
          origenEmision: 'masiva',
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp()
        }
        if (item.grupoFamiliarId) {
          docPayload.grupoFamiliarId = item.grupoFamiliarId
          docPayload.detalleGrupoFamiliar = item.detalleGrupoFamiliar || []
          docPayload.integrantesUids = item.integrantesUids || []
        }
        batch.set(doc(db, CUOTAS_COLLECTION, item.docId), docPayload, { merge: true })
      }
      await batch.commit()
    }

    const operadorRol = hasRole(userRoles, ROLES.ADMIN) ? ROLES.ADMIN : ROLES.CAJERO
    const operadorNombre = operador.nombre || operador.email || operador.uid
    const todayStr = getLocalDateString()

    const facturacionRef = doc(collection(db, FACTURACIONES_COLLECTION))
    const facturacionPayload = {
      periodo,
      anio: Number(anio),
      mes: Number(mm),
      actividadFiltro: String(actividadFiltro || '').trim().toUpperCase() || 'TODAS',
      fechaEjecucion: todayStr,
      operadorUid: operador.uid,
      operadorEmail: operador.email || '',
      operadorNombre,
      operadorRol,
      emitidasCount: plan.aEmitir.length,
      omitidasYaEmitidas: plan.yaEmitidos.length,
      omitidasFueraCalendario: plan.fueraCalendario.length,
      omitidasCubiertasPorGrupo: plan.cubiertosPorGrupo.length,
      omitidasExentos: plan.exentos.length,
      omitidasInactivos: plan.inactivos.length,
      totalMontoProyectado: plan.totalMontoProyectado,
      resumenPorTarifa: plan.resumenPorTarifa,
      resumenPorPlan: plan.resumenPorPlan,
      createdAt: serverTimestamp()
    }

    const auditBatch = writeBatch(db)
    auditBatch.set(facturacionRef, facturacionPayload)
    await auditBatch.commit()

    return {
      periodo,
      createdCount: plan.aEmitir.length,
      skippedCount:
        plan.yaEmitidos.length +
        plan.fueraCalendario.length +
        plan.cubiertosPorGrupo.length +
        plan.exentos.length +
        plan.inactivos.length,
      totalMontoProyectado: plan.totalMontoProyectado,
      plan,
      facturacion: {
        id: facturacionRef.id,
        ...facturacionPayload
      }
    }
  }

  /**
   * Genera una cuota puntual o el plan anual completo (10 cuotas Efectivo o 12 Tarjeta -10%).
   * Bloquea emisión individual a asociados de un Grupo Familiar; para titulares emite cuota familiar.
   */
  static async generarCuotasSocio({
    socio,
    anio = new Date().getFullYear(),
    meses = null,
    metodoPago = 'EFECTIVO_TRANSFERENCIA',
    tarifaCodigoOverride = null,
    tarifasMap = {},
    asociadosGrupo = []
  }) {
    if (!socio?.id) throw new Error('Socio inválido para generar cuotas.')
    if (esIntegranteAsociadoGrupo(socio)) {
      throw new Error(
        'Este socio forma parte de un Grupo Familiar como asociado. La facturación se realiza únicamente al socio principal (titular).'
      )
    }
    const esTitularFamilia = esTitularGrupoFamiliar(socio)
    if (!esTitularFamilia && isSocioExentoCuota(socio)) {
      throw new Error('Los socios Colaboradores están exentos de cuota.')
    }

    const metodo = METODOS_PAGO[metodoPago] || METODOS_PAGO.EFECTIVO_TRANSFERENCIA
    const targetMeses = Array.isArray(meses) && meses.length > 0 ? meses : metodo.meses

    let tarifaCodigo = ''
    let tarifaNombre = ''
    let montoOriginal = 0
    let extraFamilyFields = {}

    if (esTitularFamilia && (!tarifaCodigoOverride || tarifaCodigoOverride === 'GRUPO_FAMILIAR')) {
      const calc = calcularCuotaGrupoFamiliar({
        titular: socio,
        asociados: asociadosGrupo,
        tarifasMap,
        anioReferencia: anio,
        metodoPago: metodo.id
      })
      tarifaCodigo = 'GRUPO_FAMILIAR'
      tarifaNombre = `Grupo Familiar (${calc.integrantesIds.length} int.)`
      montoOriginal = calc.totalFinal
      extraFamilyFields = {
        grupoFamiliarId: socio.grupoFamiliarId,
        detalleGrupoFamiliar: calc.detalleGrupoFamiliar,
        integrantesUids: calc.integrantesUids
      }
    } else {
      tarifaCodigo = tarifaCodigoOverride || resolverTarifaCodigoSocio(socio, anio)
      const tarifa = tarifasMap[tarifaCodigo]
      if (!tarifa) {
        throw new Error(`No se encontró la tarifa vigente para "${tarifaCodigo}".`)
      }
      tarifaNombre = tarifa.nombre || tarifaCodigo
      montoOriginal = calcularImporteTarifa(tarifa, metodo.id)
    }

    const existing = await this.listBySocioId(socio.id)
    const existingById = new Map(existing.map((c) => [c.id, c]))

    const batch = writeBatch(db)
    let createdCount = 0

    for (const mes of targetMeses) {
      const mm = String(mes).padStart(2, '0')
      const periodo = `${anio}-${mm}`
      const docId = buildCuotaDocId(socio.id, periodo)
      const prev = existingById.get(docId)
      if (prev && isCuotaCancelada(prev)) {
        continue
      }

      batch.set(
        doc(db, CUOTAS_COLLECTION, docId),
        {
          socioId: socio.id,
          uid: socio.uid || '',
          socioNombre: `${socio.apellido || ''}, ${socio.nombre || ''}`.trim(),
          socioDni: socio.dni || '',
          socioCodigo: socio.codigo || '',
          socioMail: socio.mail || '',
          socioTelefono: socio.telefono || '',
          tarifaCodigo,
          tarifaNombre,
          ...extraFamilyFields,
          periodo,
          anio: Number(anio),
          mes: Number(mm),
          montoOriginal,
          montoPagado: 0,
          estado: 'pendiente',
          metodoPago: metodo.id,
          fechaPago: '',
          cajeroUid: '',
          createdAt: prev?.createdAt || serverTimestamp(),
          updatedAt: serverTimestamp()
        },
        { merge: true }
      )
      createdCount += 1
    }

    if (createdCount > 0) {
      await batch.commit()
    }
    return { createdCount, tarifaCodigo, montoOriginal }
  }

  /**
   * Registra el pago de una cuota aplicando:
   * 1) Regla FIFO obligatoria (siempre de la cuota impaga más vieja a la más nueva).
   * 2) Regla de Oro (valor de tarifa vigente a la fecha de pago).
   * 3) Emisión atómica del comprobante antifraude con código único y número correlativo.
   */
  static async registrarPago({
    cuota,
    metodoPago = 'EFECTIVO',
    tarifasMap = {},
    cajeroUid = '',
    cajeroNombre = '',
    socio = null,
    cuotasSocio = null
  }) {
    if (!cuota?.id) throw new Error('Cuota inválida.')
    if (isCuotaCancelada(cuota)) throw new Error('Esta cuota ya fue abonada o ajustada.')

    // Validación FIFO estricta: debe cobrarse primero la cuota impaga más antigua
    const listaCuotas =
      Array.isArray(cuotasSocio) && cuotasSocio.length > 0
        ? cuotasSocio
        : await this.listBySocioId(cuota.socioId)
    const proxima = getProximaCuotaCobrable(listaCuotas)
    if (proxima && proxima.id !== cuota.id) {
      throw new Error(
        `No se puede saltear cuotas: debés cobrar primero la cuota más antigua impaga (período ${proxima.periodo}).`
      )
    }

    const montoCobrado = calcularMontoCuotaActualizado(cuota, tarifasMap, metodoPago)
    const today = getLocalDateString()
    const numeroRecibo = await ComprobanteService.getNextNumeroRecibo()
    const comprobanteCodigo = generateComprobanteCodigo(new Date().getFullYear())

    const socioNombre =
      (socio ? `${socio.apellido || ''}, ${socio.nombre || ''}`.trim() : '') ||
      cuota.socioNombre ||
      ''
    const socioDni = socio?.dni || cuota.socioDni || ''
    const socioCodigo = socio?.codigo || cuota.socioCodigo || ''
    const socioMail = socio?.mail || cuota.socioMail || ''
    const socioTelefono = socio?.telefono || cuota.socioTelefono || ''

    const patch = {
      estado: 'pagada',
      metodoPago,
      montoPagado: montoCobrado,
      fechaPago: today,
      cajeroUid: cajeroUid || '',
      cajeroNombre: cajeroNombre || cajeroUid || '',
      comprobanteCodigo,
      numeroRecibo,
      socioNombre,
      socioDni,
      socioCodigo,
      socioMail,
      socioTelefono,
      updatedAt: serverTimestamp()
    }

    const comprobantePayload = {
      codigo: comprobanteCodigo,
      numeroRecibo,
      cuotaId: cuota.id,
      socioId: cuota.socioId || socio?.id || '',
      uid: cuota.uid || socio?.uid || '',
      socioNombre,
      socioDni,
      socioCodigo,
      socioMail,
      socioTelefono,
      periodo: cuota.periodo || '',
      tarifaCodigo: cuota.tarifaCodigo || '',
      tarifaNombre: cuota.tarifaNombre || cuota.tarifaCodigo || '',
      metodoPago,
      montoOriginal: Number(cuota.montoOriginal ?? 0),
      montoPagado: montoCobrado,
      fechaPago: today,
      cajeroUid: cajeroUid || '',
      cajeroNombre: cajeroNombre || cajeroUid || '',
      estado: 'vigente',
      anuladoFecha: '',
      anuladoMotivo: '',
      anuladoPorUid: '',
      anuladoPorNombre: '',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp()
    }

    const batch = writeBatch(db)
    batch.update(doc(db, CUOTAS_COLLECTION, cuota.id), patch)
    batch.set(doc(db, COMPROBANTES_COLLECTION, comprobanteCodigo), comprobantePayload)
    await batch.commit()

    return {
      ...cuota,
      ...patch,
      comprobante: {
        id: comprobanteCodigo,
        ...comprobantePayload
      }
    }
  }

  /**
   * Ajusta/condona una cuota por excepción ($0 a caja) respetando estrictamente FIFO:
   * - No suma dinero a caja ni emite comprobante de pago.
   * - Exige motivo obligatorio descriptivo (mín. 10 caracteres).
   * - Guarda registro inmutable de auditoría en `ajustes_cuotas` con el usuario responsable.
   */
  static async ajustarCuota({
    cuota,
    motivo = '',
    operador = null,
    userRoles = [],
    tarifasMap = {},
    socio = null,
    cuotasSocio = null,
    todayStr = getLocalDateString()
  }) {
    if (!cuota?.id) throw new Error('Cuota inválida para ajustar.')
    if (isCuotaCancelada(cuota)) {
      throw new Error('Esta cuota ya se encuentra cancelada o ajustada.')
    }
    if (!operador?.uid) {
      throw new Error('No se pudo identificar el usuario que realiza el ajuste.')
    }

    const motivoClean = String(motivo || '').trim()
    if (motivoClean.length < 10) {
      throw new Error('Ingresá una descripción detallada del motivo del ajuste (mínimo 10 caracteres).')
    }

    // Validación FIFO estricta: debe regularizarse primero la cuota más antigua impaga
    const listaCuotas =
      Array.isArray(cuotasSocio) && cuotasSocio.length > 0
        ? cuotasSocio
        : await this.listBySocioId(cuota.socioId)
    const proxima = getProximaCuotaCobrable(listaCuotas)
    if (proxima && proxima.id !== cuota.id) {
      throw new Error(
        `No se puede saltear cuotas: debés regularizar primero la cuota más antigua impaga (período ${proxima.periodo}).`
      )
    }

    const montoCondonado = calcularMontoCuotaActualizado(cuota, tarifasMap, 'EFECTIVO')
    const ajustadoPorRol = hasRole(userRoles, ROLES.ADMIN) ? ROLES.ADMIN : ROLES.CAJERO
    const ajustadoPorNombre = operador.nombre || operador.email || operador.uid

    const socioNombre =
      (socio ? `${socio.apellido || ''}, ${socio.nombre || ''}`.trim() : '') ||
      cuota.socioNombre ||
      ''
    const socioDni = socio?.dni || cuota.socioDni || ''
    const socioCodigo = socio?.codigo || cuota.socioCodigo || ''

    const cuotaPatch = {
      estado: 'ajustada',
      metodoPago: 'AJUSTE',
      montoPagado: 0,
      montoCondonado,
      fechaPago: todayStr,
      fechaAjuste: todayStr,
      motivoAjuste: motivoClean,
      ajustadoPorUid: operador.uid,
      ajustadoPorEmail: operador.email || '',
      ajustadoPorNombre,
      ajustadoPorRol,
      cajeroUid: operador.uid,
      cajeroNombre: ajustadoPorNombre,
      comprobanteCodigo: '',
      numeroRecibo: '',
      socioNombre,
      socioDni,
      socioCodigo,
      updatedAt: serverTimestamp()
    }

    const ajustePayload = {
      cuotaId: cuota.id,
      socioId: cuota.socioId || socio?.id || '',
      uid: cuota.uid || socio?.uid || '',
      socioNombre,
      socioDni,
      socioCodigo,
      periodo: cuota.periodo || '',
      tarifaCodigo: cuota.tarifaCodigo || '',
      tarifaNombre: cuota.tarifaNombre || cuota.tarifaCodigo || '',
      montoOriginal: Number(cuota.montoOriginal ?? 0),
      montoCondonado,
      fechaAjuste: todayStr,
      ajustadoPorUid: operador.uid,
      ajustadoPorEmail: operador.email || '',
      ajustadoPorNombre,
      ajustadoPorRol,
      motivo: motivoClean,
      createdAt: serverTimestamp()
    }

    const batch = writeBatch(db)
    const cuotaRef = doc(db, CUOTAS_COLLECTION, cuota.id)
    const ajusteRef = doc(collection(db, AJUSTES_COLLECTION))

    batch.update(cuotaRef, cuotaPatch)
    batch.set(ajusteRef, ajustePayload)
    await batch.commit()

    return {
      cuotaAjustada: {
        ...cuota,
        ...cuotaPatch
      },
      ajuste: {
        id: ajusteRef.id,
        ...ajustePayload
      }
    }
  }

  /**
   * Anula una cobranza o ajuste de forma atómica:
   * - Cajero: solo puede anular movimientos del día actual (hora local).
   * - Admin: puede anular cualquier recibo o ajuste de cualquier fecha.
   * Devuelve la cuota a estado 'pendiente' y deja un registro inmutable en `anulaciones_cuotas`.
   */
  static async anularPago({
    cuota,
    motivo = '',
    operador = null,
    userRoles = [],
    todayStr = getLocalDateString()
  }) {
    if (!cuota?.id) throw new Error('Cuota inválida para anular.')
    if (!isCuotaCancelada(cuota)) {
      throw new Error('Solo se pueden anular cuotas que estén pagadas o ajustadas.')
    }
    if (!operador?.uid) {
      throw new Error('No se pudo identificar el usuario que realiza la anulación.')
    }

    const motivoClean = String(motivo || '').trim()
    if (motivoClean.length < 3) {
      throw new Error('Ingresá un motivo de anulación (mínimo 3 caracteres).')
    }

    if (!puedeAnularCobro(cuota, userRoles, todayStr)) {
      throw new Error(
        'No tenés permiso para anular este movimiento. Un cajero solo puede anular operaciones del día; registros de días anteriores requieren un administrador.'
      )
    }

    const batch = writeBatch(db)
    const cuotaRef = doc(db, CUOTAS_COLLECTION, cuota.id)
    const anulacionRef = doc(collection(db, ANULACIONES_COLLECTION))

    const eraAjuste = cuota.estado === 'ajustada'
    const revertPatch = {
      estado: 'pendiente',
      montoPagado: 0,
      montoCondonado: 0,
      fechaPago: '',
      fechaAjuste: '',
      motivoAjuste: '',
      ajustadoPorUid: '',
      ajustadoPorEmail: '',
      ajustadoPorNombre: '',
      ajustadoPorRol: '',
      cajeroUid: '',
      cajeroNombre: '',
      comprobanteCodigo: '',
      numeroRecibo: '',
      updatedAt: serverTimestamp()
    }

    const anuladoPorRol = hasRole(userRoles, ROLES.ADMIN) ? ROLES.ADMIN : ROLES.CAJERO
    const anuladoPorNombre = operador.nombre || operador.email || operador.uid

    const anulacionPayload = {
      cuotaId: cuota.id,
      tipoOriginal: eraAjuste ? 'AJUSTE' : 'COBRO',
      comprobanteCodigo: cuota.comprobanteCodigo || '',
      numeroRecibo: cuota.numeroRecibo || '',
      socioId: cuota.socioId || '',
      uid: cuota.uid || '',
      socioNombre: cuota.socioNombre || '',
      socioDni: cuota.socioDni || '',
      socioCodigo: cuota.socioCodigo || '',
      periodo: cuota.periodo || '',
      tarifaCodigo: cuota.tarifaCodigo || '',
      tarifaNombre: cuota.tarifaNombre || cuota.tarifaCodigo || '',
      metodoPago: cuota.metodoPago || '',
      montoOriginal: Number(cuota.montoOriginal ?? 0),
      montoAnulado: eraAjuste
        ? Number(cuota.montoCondonado ?? cuota.montoOriginal ?? 0)
        : Number(cuota.montoPagado ?? cuota.montoOriginal ?? 0),
      fechaPagoOriginal: cuota.fechaPago || cuota.fechaAjuste || '',
      fechaAnulacion: todayStr,
      cajeroUidOriginal: cuota.cajeroUid || cuota.ajustadoPorUid || '',
      anuladoPorUid: operador.uid,
      anuladoPorEmail: operador.email || '',
      anuladoPorNombre,
      anuladoPorRol,
      motivo: motivoClean,
      createdAt: serverTimestamp()
    }

    batch.update(cuotaRef, revertPatch)
    batch.set(anulacionRef, anulacionPayload)
    if (cuota.comprobanteCodigo) {
      const compRef = doc(db, COMPROBANTES_COLLECTION, cuota.comprobanteCodigo)
      batch.update(compRef, {
        estado: 'anulado',
        anuladoFecha: todayStr,
        anuladoMotivo: motivoClean,
        anuladoPorUid: operador.uid,
        anuladoPorEmail: operador.email || '',
        anuladoPorNombre,
        anuladoPorRol,
        updatedAt: serverTimestamp()
      })
    }
    await batch.commit()

    return {
      cuotaRevertida: {
        ...cuota,
        ...revertPatch
      },
      anulacion: {
        id: anulacionRef.id,
        ...anulacionPayload
      }
    }
  }
}
