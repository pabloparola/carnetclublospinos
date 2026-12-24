import { db } from '@/firebase'
import {
  collection,
  doc,
  getDocs,
  serverTimestamp,
  setDoc,
  writeBatch
} from 'firebase/firestore'
import { DEFAULT_TARIFAS_2026, buildTarifasMap } from '../utils/cuotasCalculator'

export const TARIFAS_COLLECTION = 'tarifas'

export class TarifaService {
  static async list() {
    try {
      const snap = await getDocs(collection(db, TARIFAS_COLLECTION))
      const docs = snap.docs.map((d) => ({
        codigo: d.id,
        ...d.data()
      }))
      const map = buildTarifasMap(docs)
      return Object.values(map)
    } catch (e) {
      console.warn('No se pudieron leer tarifas de Firestore, se usan valores base 2026.', e)
      return DEFAULT_TARIFAS_2026.map((t) => ({ ...t }))
    }
  }

  static async getTarifasMap() {
    const list = await this.list()
    return buildTarifasMap(list)
  }

  static async saveTarifa(tarifa) {
    const codigo = String(tarifa?.codigo || '').trim().toUpperCase()
    if (!codigo) throw new Error('El código de tarifa es obligatorio.')

    const payload = {
      codigo,
      nombre: String(tarifa.nombre || codigo).trim(),
      actividadId: String(tarifa.actividadId || '').trim().toUpperCase(),
      montoBase: Math.max(0, Number(tarifa.montoBase || 0)),
      montoAdicional: Math.max(0, Number(tarifa.montoAdicional || 0)),
      vigenciaDesde: tarifa.vigenciaDesde || new Date().toISOString().slice(0, 10),
      updatedAt: serverTimestamp()
    }
    await setDoc(doc(db, TARIFAS_COLLECTION, codigo), payload, { merge: true })
    return payload
  }

  static async seedDefaultTarifas() {
    const batch = writeBatch(db)
    for (const t of DEFAULT_TARIFAS_2026) {
      batch.set(
        doc(db, TARIFAS_COLLECTION, t.codigo),
        {
          ...t,
          updatedAt: serverTimestamp()
        },
        { merge: true }
      )
    }
    await batch.commit()
    return DEFAULT_TARIFAS_2026.map((t) => ({ ...t }))
  }
}
