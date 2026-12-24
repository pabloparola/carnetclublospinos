import { db } from '@/firebase'
import { Timestamp, collection, doc, getDocs, writeBatch } from 'firebase/firestore'
import {
  ALLOWED_COLLECTION_MAP,
  BACKUP_COLLECTIONS,
  buildBackupPayload,
  chunkOperations,
  deserializeFirestoreValue,
  validateBackupPayload
} from '../utils/backupSerializer'

export class BackupService {
  /**
   * Lee todas las colecciones operativas de Firestore y arma el payload JSON de backup.
   */
  static async exportBackup({ exportedBy = null, onProgress = null } = {}) {
    const collectionsData = {}
    const totalCols = BACKUP_COLLECTIONS.length

    for (let i = 0; i < totalCols; i += 1) {
      const col = BACKUP_COLLECTIONS[i]
      if (typeof onProgress === 'function') {
        onProgress({
          step: i + 1,
          total: totalCols,
          collection: col.name,
          label: col.label
        })
      }
      const snap = await getDocs(collection(db, col.name))
      collectionsData[col.name] = snap.docs.map((d) => ({
        id: d.id,
        data: d.data()
      }))
    }

    return buildBackupPayload({
      collectionsData,
      exportedBy
    })
  }

  /**
   * Restaura colecciones seleccionadas desde un payload validado usando lotes de hasta 400 ops.
   * - Modo merge no destructivo para colecciones normales.
   * - Colecciones `createOnly` (ej. `anulaciones_cuotas`) omiten IDs ya existentes para preservar inmutabilidad.
   */
  static async restoreBackup({ payload, selectedCollections = [], onProgress = null } = {}) {
    const validation = validateBackupPayload(payload)
    if (!validation.valid) {
      throw new Error(validation.errors.join(' '))
    }

    const targets = selectedCollections.filter((name) => Boolean(ALLOWED_COLLECTION_MAP[name]))
    if (targets.length === 0) {
      throw new Error('Seleccioná al menos una colección para restaurar.')
    }

    const ops = []
    let skippedExisting = 0
    const statsByCollection = {}

    for (const colName of targets) {
      const colDef = ALLOWED_COLLECTION_MAP[colName]
      const docsList = validation.payload.collections[colName] || []
      let existingIds = null

      if (colDef.createOnly && docsList.length > 0) {
        const snap = await getDocs(collection(db, colName))
        existingIds = new Set(snap.docs.map((d) => d.id))
      }

      let queued = 0
      let skipped = 0
      for (const item of docsList) {
        if (existingIds && existingIds.has(item.id)) {
          skipped += 1
          skippedExisting += 1
          continue
        }
        const restoredData = deserializeFirestoreValue(item.data, (d) => Timestamp.fromDate(d))
        ops.push({
          collectionName: colName,
          id: item.id,
          data: restoredData,
          merge: !colDef.createOnly
        })
        queued += 1
      }

      statsByCollection[colName] = {
        label: colDef.label,
        restored: queued,
        skipped
      }
    }

    const chunks = chunkOperations(ops, 400)
    for (let i = 0; i < chunks.length; i += 1) {
      if (typeof onProgress === 'function') {
        onProgress({
          batchIndex: i + 1,
          totalBatches: chunks.length,
          processedOps: i * 400,
          totalOps: ops.length
        })
      }
      const batch = writeBatch(db)
      for (const op of chunks[i]) {
        const ref = doc(db, op.collectionName, op.id)
        if (op.merge) {
          batch.set(ref, op.data, { merge: true })
        } else {
          batch.set(ref, op.data)
        }
      }
      await batch.commit()
    }

    return {
      restoredCount: ops.length,
      skippedExisting,
      batchesCommitted: chunks.length,
      statsByCollection
    }
  }
}
