import { db } from '@/firebase'
import {
  collection,
  doc,
  getDocs,
  query,
  serverTimestamp,
  where,
  writeBatch
} from 'firebase/firestore'
import {
  buildAsistenciaDocId,
  isFechaAsistenciaValida,
  MAX_DIAS_ATRAS_ASISTENCIA
} from '../utils/categorizacion'

export const ASISTENCIAS_COLLECTION = 'asistencias'

export class AsistenciaService {
  /**
   * Devuelve un mapa { [socioId]: boolean } con las asistencias ya registradas
   * para un deporte, categoría y fecha dados.
   */
  static async getAsistenciasPorFecha({ deporte, categoria, fecha }) {
    const dep = String(deporte || '').trim().toUpperCase()
    const q = query(
      collection(db, ASISTENCIAS_COLLECTION),
      where('deporte', '==', dep),
      where('categoria', '==', categoria),
      where('fecha', '==', fecha)
    )
    const snapshot = await getDocs(q)
    const map = {}
    for (const d of snapshot.docs) {
      const data = d.data()
      if (data?.socio_id) {
        map[data.socio_id] = Boolean(data.presente)
      }
    }
    return map
  }

  /**
   * Guarda atómicamente (writeBatch) 1 documento por jugador (Enfoque A)
   * validando la regla de ventana máxima de 15 días atrás.
   */
  static async guardarAsistencias({ deporte, categoria, fecha, registros, managerUid }) {
    if (!deporte || !categoria || !fecha) {
      throw new Error('Deporte, categoría y fecha son obligatorios.')
    }
    if (!isFechaAsistenciaValida(fecha)) {
      throw new Error(
        `Solo se permite cargar o modificar asistencia hasta ${MAX_DIAS_ATRAS_ASISTENCIA} días atrás (sin fechas futuras).`
      )
    }
    if (!Array.isArray(registros) || registros.length === 0) {
      throw new Error('No hay jugadores en la lista para registrar asistencia.')
    }

    const dep = String(deporte).trim().toUpperCase()
    const batch = writeBatch(db)
    for (const item of registros) {
      const docId = buildAsistenciaDocId({
        deporte: dep,
        categoria,
        fecha,
        socioId: item.socioId
      })
      const ref = doc(db, ASISTENCIAS_COLLECTION, docId)
      batch.set(
        ref,
        {
          socio_id: item.socioId,
          usuario_manager_id: managerUid || '',
          deporte: dep,
          categoria,
          fecha,
          presente: Boolean(item.presente),
          updatedAt: serverTimestamp()
        },
        { merge: true }
      )
    }

    await batch.commit()
    return { count: registros.length, fecha, categoria, deporte: dep }
  }
}
