import { db } from '@/firebase'
import {
  addDoc,
  collection,
  getDocs,
  query,
  serverTimestamp,
  where
} from 'firebase/firestore'
import { SocioService } from '@/modules/carnet/services/SocioService'
import { CuotaService } from '@/modules/caja/services/CuotaService'
import { TarifaService } from '@/modules/caja/services/TarifaService'
import {
  evaluarEstadoDeudaSocio,
  getLocalDateString
} from '@/modules/caja/utils/cuotasCalculator'
import {
  evaluarAccesoPorteria,
  validateDynamicCarnetQr
} from '@/modules/carnet/utils/carnetQr'

export const ACCESOS_PORTERIA_COLLECTION = 'accesos_porteria'

function getLocalTimeString(date = new Date()) {
  const hh = String(date.getHours()).padStart(2, '0')
  const mm = String(date.getMinutes()).padStart(2, '0')
  const ss = String(date.getSeconds()).padStart(2, '0')
  return `${hh}:${mm}:${ss}`
}

async function evaluateSocioRecord(socio, metodoValidacion) {
  if (!socio) {
    return {
      ok: false,
      metodoValidacion,
      socio: null,
      deudaSummary: null,
      acceso: evaluarAccesoPorteria(null, null)
    }
  }

  const [cuotas, tarifasMap] = await Promise.all([
    socio.uid ? CuotaService.listByUid(socio.uid) : CuotaService.listBySocioId(socio.id),
    TarifaService.getTarifasMap()
  ])
  const deudaSummary = evaluarEstadoDeudaSocio(socio, cuotas, tarifasMap)
  const acceso = evaluarAccesoPorteria(socio, deudaSummary)

  return {
    ok: true,
    metodoValidacion,
    socio,
    deudaSummary,
    acceso
  }
}

export class PorteriaService {
  /**
   * Valida un QR dinámico escaneado en Portería: verifica firma y expiración (60s ± 1 slot)
   * antes de consultar Firestore para evitar capturas de pantalla.
   */
  static async validarPorQr(rawQr, nowMs = Date.now()) {
    const qrCheck = validateDynamicCarnetQr(rawQr, nowMs)
    if (!qrCheck.valid) {
      return {
        ok: false,
        metodoValidacion: 'QR_DINAMICO',
        qrCheck,
        socio: null,
        deudaSummary: null,
        acceso: {
          resultado: 'DENEGADO',
          titulo:
            qrCheck.status === 'expired'
              ? 'QR VENCIDO — POSIBLE CAPTURA DE PANTALLA'
              : 'QR INVÁLIDO O ADULTERADO',
          detalle: qrCheck.message
        }
      }
    }

    const socio = await SocioService.findByUid(qrCheck.uid)
    const evalRes = await evaluateSocioRecord(socio, 'QR_DINAMICO')
    return {
      ...evalRes,
      qrCheck
    }
  }

  /**
   * Respaldo manual por DNI o N° de Socio (cuando el socio no tiene batería/teléfono).
   */
  static async validarPorDocumentoOCodigo(queryText) {
    const clean = String(queryText || '').trim()
    if (!clean) {
      throw new Error('Ingresá un DNI o número de socio para buscar.')
    }

    const cleanDigits = clean.replace(/\D+/g, '')
    let socio = null

    if (cleanDigits) {
      const qDni = query(collection(db, 'socios'), where('dni', '==', cleanDigits))
      const snapDni = await getDocs(qDni)
      if (!snapDni.empty) {
        socio = { id: snapDni.docs[0].id, ...snapDni.docs[0].data() }
      }
    }

    if (!socio) {
      const qCode = query(collection(db, 'socios'), where('codigo', '==', clean))
      const snapCode = await getDocs(qCode)
      if (!snapCode.empty) {
        socio = { id: snapCode.docs[0].id, ...snapCode.docs[0].data() }
      }
    }

    return evaluateSocioRecord(socio, 'DNI_MANUAL')
  }

  /**
   * Guarda un registro inmutable de ingreso/control en `accesos_porteria`.
   */
  static async registrarIngreso({ validacion, operador }) {
    if (!operador?.uid) {
      throw new Error('No se pudo identificar al operador de portería.')
    }
    const now = new Date()
    const socio = validacion?.socio || null
    const acceso = validacion?.acceso || { resultado: 'DENEGADO', titulo: '' }

    const payload = {
      fecha: getLocalDateString(now),
      hora: getLocalTimeString(now),
      socioId: socio?.id || '',
      socioUid: socio?.uid || '',
      socioNombre: socio ? `${socio.apellido || ''}, ${socio.nombre || ''}`.trim() : 'No identificado',
      socioCodigo: socio?.codigo || '',
      socioDni: socio?.dni || '',
      actividadId: socio?.actividadId || '',
      resultado: acceso.resultado || 'DENEGADO',
      tituloResultado: acceso.titulo || '',
      metodoValidacion: validacion?.metodoValidacion || 'QR_DINAMICO',
      porteroUid: operador.uid,
      porteroNombre: operador.nombre || operador.email || operador.uid,
      porteroEmail: operador.email || '',
      createdAt: serverTimestamp()
    }

    const ref = await addDoc(collection(db, ACCESOS_PORTERIA_COLLECTION), payload)
    return {
      id: ref.id,
      ...payload
    }
  }

  static async listIngresosDelDia(fecha = getLocalDateString()) {
    const q = query(collection(db, ACCESOS_PORTERIA_COLLECTION), where('fecha', '==', fecha))
    const snap = await getDocs(q)
    return snap.docs
      .map((d) => ({ id: d.id, ...d.data() }))
      .sort((a, b) => String(b.hora || '').localeCompare(String(a.hora || '')))
  }
}
