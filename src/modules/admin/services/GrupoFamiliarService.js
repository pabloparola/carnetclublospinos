import { db } from '@/firebase'
import {
  collection,
  doc,
  getDoc,
  getDocs,
  serverTimestamp,
  writeBatch
} from 'firebase/firestore'
import { SocioService } from '@/modules/carnet/services/SocioService'
import { validarComposicionGrupoFamiliar } from '@/modules/caja/utils/cuotasCalculator'

export const GRUPOS_FAMILIARES_COLLECTION = 'grupos_familiares'

function mapGrupo(snap) {
  return {
    id: snap.id,
    ...snap.data()
  }
}

export class GrupoFamiliarService {
  static async list() {
    const snap = await getDocs(collection(db, GRUPOS_FAMILIARES_COLLECTION))
    return snap.docs
      .map(mapGrupo)
      .sort((a, b) => String(a.nombre || '').localeCompare(String(b.nombre || ''), 'es'))
  }

  /**
   * Crea o actualiza un Grupo Familiar de forma atómica (`writeBatch`),
   * validando contra Firestore que ningún socio pertenezca a otro grupo familiar.
   */
  static async saveGrupo({
    id = null,
    nombre = '',
    titularSocioId = '',
    asociadosIds = []
  }) {
    const allSocios = await SocioService.list()
    const sociosById = new Map(allSocios.map((s) => [s.id, s]))

    const titular = sociosById.get(titularSocioId) || null
    const cleanAsociadosIds = [...new Set((asociadosIds || []).filter(Boolean))]
    const asociados = cleanAsociadosIds.map((aid) => sociosById.get(aid)).filter(Boolean)

    const validation = validarComposicionGrupoFamiliar({
      titularSocio: titular,
      asociadosSocios: asociados,
      grupoIdActual: id || null
    })
    if (!validation.valid) {
      throw new Error(validation.errors.join(' '))
    }

    const groupRef = id
      ? doc(db, GRUPOS_FAMILIARES_COLLECTION, id)
      : doc(collection(db, GRUPOS_FAMILIARES_COLLECTION))

    let prevIntegrantesIds = []
    if (id) {
      const prevSnap = await getDoc(groupRef)
      if (prevSnap.exists()) {
        prevIntegrantesIds = Array.isArray(prevSnap.data().integrantesIds)
          ? prevSnap.data().integrantesIds
          : []
      }
    }

    const newIntegrantesIds = [titular.id, ...asociados.map((a) => a.id)]
    const newSet = new Set(newIntegrantesIds)
    const removedIds = prevIntegrantesIds.filter((pid) => !newSet.has(pid))

    const integrantesUids = [
      ...new Set([titular.uid, ...asociados.map((a) => a.uid)].filter(Boolean))
    ]

    const nombreClean =
      String(nombre || '').trim().toUpperCase() ||
      `FAMILIA ${String(titular.apellido || titular.nombre || '').trim().toUpperCase()}`

    const payload = {
      nombre: nombreClean,
      titularSocioId: titular.id,
      titularUid: titular.uid || '',
      titularNombre: `${titular.apellido || ''}, ${titular.nombre || ''}`.trim(),
      titularCodigo: titular.codigo || '',
      asociadosIds: asociados.map((a) => a.id),
      integrantesIds: newIntegrantesIds,
      integrantesUids,
      activo: true,
      updatedAt: serverTimestamp()
    }
    if (!id) {
      payload.createdAt = serverTimestamp()
    }

    const batch = writeBatch(db)
    batch.set(groupRef, payload, { merge: true })

    // Liberar ex-integrantes removidos
    for (const removedId of removedIds) {
      if (!sociosById.has(removedId)) continue
      batch.update(doc(db, 'socios', removedId), {
        grupoFamiliarId: '',
        grupoFamiliarRol: '',
        grupoFamiliarTitularId: '',
        updatedAt: serverTimestamp()
      })
    }

    // Marcar titular
    batch.update(doc(db, 'socios', titular.id), {
      grupoFamiliarId: groupRef.id,
      grupoFamiliarRol: 'titular',
      grupoFamiliarTitularId: titular.id,
      updatedAt: serverTimestamp()
    })

    // Marcar asociados
    for (const asoc of asociados) {
      batch.update(doc(db, 'socios', asoc.id), {
        grupoFamiliarId: groupRef.id,
        grupoFamiliarRol: 'asociado',
        grupoFamiliarTitularId: titular.id,
        updatedAt: serverTimestamp()
      })
    }

    await batch.commit()

    return {
      id: groupRef.id,
      ...payload
    }
  }

  /**
   * Disuelve un grupo familiar liberando al titular y a todos los socios asociados.
   */
  static async disolverGrupo(grupoId) {
    if (!grupoId) throw new Error('ID de grupo familiar inválido.')
    const groupRef = doc(db, GRUPOS_FAMILIARES_COLLECTION, grupoId)
    const snap = await getDoc(groupRef)
    if (!snap.exists()) return

    const data = snap.data()
    const integrantesIds = Array.isArray(data.integrantesIds) ? data.integrantesIds : []

    const batch = writeBatch(db)
    for (const sid of integrantesIds) {
      batch.update(doc(db, 'socios', sid), {
        grupoFamiliarId: '',
        grupoFamiliarRol: '',
        grupoFamiliarTitularId: '',
        updatedAt: serverTimestamp()
      })
    }
    batch.delete(groupRef)
    await batch.commit()
  }
}
