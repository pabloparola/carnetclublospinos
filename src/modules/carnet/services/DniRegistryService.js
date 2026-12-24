import { db } from '@/firebase'
import { deleteDoc, doc, getDoc, serverTimestamp, setDoc } from 'firebase/firestore'

export const DNIS_COLLECTION = 'dnis'

export function normalizeDni(dni) {
  return String(dni || '').replace(/\D/g, '').trim()
}

export class DniRegistryService {
  static async exists(dni) {
    const clean = normalizeDni(dni)
    if (!clean) return false
    const snap = await getDoc(doc(db, DNIS_COLLECTION, clean))
    return snap.exists()
  }

  static async get(dni) {
    const clean = normalizeDni(dni)
    if (!clean) return null
    const snap = await getDoc(doc(db, DNIS_COLLECTION, clean))
    return snap.exists() ? { dni: clean, ...snap.data() } : null
  }

  static async reserve(dni, { socioId = '', uid = '' } = {}) {
    const clean = normalizeDni(dni)
    if (!clean) return
    await setDoc(doc(db, DNIS_COLLECTION, clean), {
      socioId,
      uid,
      createdAt: serverTimestamp()
    })
  }

  static async release(dni) {
    const clean = normalizeDni(dni)
    if (!clean) return
    try {
      await deleteDoc(doc(db, DNIS_COLLECTION, clean))
    } catch (e) {
      console.warn(`No se pudo liberar el índice dnis/${clean}`, e)
    }
  }
}
