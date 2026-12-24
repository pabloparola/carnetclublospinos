import { db } from '@/firebase'
import { doc, getDoc, runTransaction, serverTimestamp } from 'firebase/firestore'
import { extractCodigoFromScan, formatNumeroRecibo } from '../utils/comprobanteUtils'

export const COMPROBANTES_COLLECTION = 'comprobantes'
const CONTADOR_COMPROBANTES_DOC = 'comprobantes'

export class ComprobanteService {
  /**
   * Reserva el próximo número correlativo de recibo (`REC-000001`) de forma atómica.
   */
  static async getNextNumeroRecibo() {
    const counterRef = doc(db, 'contadores', CONTADOR_COMPROBANTES_DOC)
    const nextSeq = await runTransaction(db, async (tx) => {
      const snap = await tx.get(counterRef)
      const current = snap.exists() ? Number(snap.data().ultimoNumero || 0) : 0
      const next = current + 1
      tx.set(
        counterRef,
        {
          ultimoNumero: next,
          updatedAt: serverTimestamp()
        },
        { merge: true }
      )
      return next
    })
    return formatNumeroRecibo(nextSeq)
  }

  /**
   * Consulta un comprobante puntual en Firestore por su código único (o URL escaneada).
   */
  static async verifyByCodigo(rawCodigo) {
    const codigo = extractCodigoFromScan(rawCodigo)
    if (!codigo) {
      return { found: false, status: 'invalid', codigo: '', comprobante: null }
    }

    const snap = await getDoc(doc(db, COMPROBANTES_COLLECTION, codigo))
    if (!snap.exists()) {
      return { found: false, status: 'not_found', codigo, comprobante: null }
    }

    const comprobante = {
      id: snap.id,
      ...snap.data()
    }
    const status = comprobante.estado === 'anulado' ? 'anulado' : 'valido'
    return {
      found: true,
      status,
      codigo,
      comprobante
    }
  }
}
