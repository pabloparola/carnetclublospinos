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
  calcularImporteTarifa,
  calcularMontoCuotaActualizado,
  getLocalDateString,
  isSocioExentoCuota,
  puedeAnularCobro,
  resolverTarifaCodigoSocio
} from '../utils/cuotasCalculator'
import { ROLES, hasRole } from '@/services/auth/permissions'

export const CUOTAS_COLLECTION = 'cuotas'
export const ANULACIONES_COLLECTION = 'anulaciones_cuotas'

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
    const q = query(collection(db, CUOTAS_COLLECTION), where('uid', '==', uid))
    const snap = await getDocs(q)
    return snap.docs
      .map(mapCuota)
      .sort((a, b) => String(a.periodo || '').localeCompare(String(b.periodo || '')))
  }

  static async listPagadas() {
    const q = query(collection(db, CUOTAS_COLLECTION), where('estado', '==', 'pagada'))
    const snap = await getDocs(q)
    return snap.docs
      .map(mapCuota)
      .sort((a, b) => {
        const byFecha = String(b.fechaPago || '').localeCompare(String(a.fechaPago || ''))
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

  /**
   * Genera una cuota puntual o el plan anual completo (10 cuotas Efectivo o 12 Tarjeta -10%).
   * Respeta exención total de COLABORADOR y no sobrescribe cuotas ya pagadas.
   */
  static async generarCuotasSocio({
    socio,
    anio = new Date().getFullYear(),
    meses = null,
    metodoPago = 'EFECTIVO_TRANSFERENCIA',
    tarifaCodigoOverride = null,
    tarifasMap = {}
  }) {
    if (!socio?.id) throw new Error('Socio inválido para generar cuotas.')
    if (isSocioExentoCuota(socio)) {
      throw new Error('Los socios Colaboradores están exentos de cuota.')
    }

    const tarifaCodigo = tarifaCodigoOverride || resolverTarifaCodigoSocio(socio, anio)
    const tarifa = tarifasMap[tarifaCodigo]
    if (!tarifa) {
      throw new Error(`No se encontró la tarifa vigente para "${tarifaCodigo}".`)
    }

    const metodo = METODOS_PAGO[metodoPago] || METODOS_PAGO.EFECTIVO_TRANSFERENCIA
    const targetMeses = Array.isArray(meses) && meses.length > 0 ? meses : metodo.meses
    const montoOriginal = calcularImporteTarifa(tarifa, metodo.id)

    const existing = await this.listBySocioId(socio.id)
    const existingById = new Map(existing.map((c) => [c.id, c]))

    const batch = writeBatch(db)
    let createdCount = 0

    for (const mes of targetMeses) {
      const mm = String(mes).padStart(2, '0')
      const periodo = `${anio}-${mm}`
      const docId = buildCuotaDocId(socio.id, periodo)
      const prev = existingById.get(docId)
      if (prev && prev.estado === 'pagada') {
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
          tarifaCodigo,
          tarifaNombre: tarifa.nombre || tarifaCodigo,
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
   * Registra el pago de una cuota aplicando automáticamente la Regla de Oro
   * (valor de tarifa vigente a la fecha de pago).
   */
  static async registrarPago({
    cuota,
    metodoPago = 'EFECTIVO',
    tarifasMap = {},
    cajeroUid = '',
    socio = null
  }) {
    if (!cuota?.id) throw new Error('Cuota inválida.')
    if (cuota.estado === 'pagada') throw new Error('Esta cuota ya fue abonada.')

    const montoCobrado = calcularMontoCuotaActualizado(cuota, tarifasMap, metodoPago)
    const today = getLocalDateString()
    const ref = doc(db, CUOTAS_COLLECTION, cuota.id)

    const patch = {
      estado: 'pagada',
      metodoPago,
      montoPagado: montoCobrado,
      fechaPago: today,
      cajeroUid: cajeroUid || '',
      updatedAt: serverTimestamp()
    }
    if (socio) {
      patch.socioNombre = `${socio.apellido || ''}, ${socio.nombre || ''}`.trim()
      patch.socioDni = socio.dni || ''
      patch.socioCodigo = socio.codigo || ''
    }

    await updateDoc(ref, patch)

    return {
      ...cuota,
      ...patch
    }
  }

  /**
   * Anula una cobranza de forma atómica:
   * - Cajero: solo puede anular cobros cuya fechaPago sea el día actual (hora local).
   * - Admin: puede anular cualquier recibo de cualquier fecha.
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
    if (cuota.estado !== 'pagada') {
      throw new Error('Solo se pueden anular cuotas que estén pagadas.')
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
        'No tenés permiso para anular este cobro. Un cajero solo puede anular cobranzas del día; recibos de días anteriores requieren un administrador.'
      )
    }

    const batch = writeBatch(db)
    const cuotaRef = doc(db, CUOTAS_COLLECTION, cuota.id)
    const anulacionRef = doc(collection(db, ANULACIONES_COLLECTION))

    const revertPatch = {
      estado: 'pendiente',
      montoPagado: 0,
      fechaPago: '',
      cajeroUid: '',
      updatedAt: serverTimestamp()
    }

    const anulacionPayload = {
      cuotaId: cuota.id,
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
      montoAnulado: Number(cuota.montoPagado ?? cuota.montoOriginal ?? 0),
      fechaPagoOriginal: cuota.fechaPago || '',
      fechaAnulacion: todayStr,
      cajeroUidOriginal: cuota.cajeroUid || '',
      anuladoPorUid: operador.uid,
      anuladoPorEmail: operador.email || '',
      anuladoPorNombre: operador.nombre || operador.email || operador.uid,
      anuladoPorRol: hasRole(userRoles, ROLES.ADMIN) ? ROLES.ADMIN : ROLES.CAJERO,
      motivo: motivoClean,
      createdAt: serverTimestamp()
    }

    batch.update(cuotaRef, revertPatch)
    batch.set(anulacionRef, anulacionPayload)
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
