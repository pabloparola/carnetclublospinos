import { db } from '@/firebase'
import {
  collection,
  doc,
  getDoc,
  getDocs,
  serverTimestamp,
  setDoc
} from 'firebase/firestore'
import { ROLES, normalizeRoles } from './permissions'

export const USUARIOS_COLLECTION = 'usuarios'

function mapDoc(snap) {
  if (!snap.exists()) return null
  const data = snap.data()
  return {
    uid: snap.id,
    mail: data.mail || '',
    nombre: data.nombre || '',
    socioId: data.socioId || '',
    roles: normalizeRoles(data.roles?.length ? data.roles : [ROLES.SOCIO]),
    deportesAsignados: Array.isArray(data.deportesAsignados) ? data.deportesAsignados : [],
    activo: data.activo !== false
  }
}

export class UserAccessService {
  static async getByUid(uid) {
    if (!uid) return null
    const ref = doc(db, USUARIOS_COLLECTION, uid)
    const snap = await getDoc(ref)
    return mapDoc(snap)
  }

  /**
   * Crea el perfil base de acceso (`roles: ['socio']`) para un usuario recién registrado
   * o un socio previo que todavía no tenía documento en `usuarios/{uid}`.
   */
  static async ensureSocioProfile({ uid, mail = '', nombre = '', socioId = '' }) {
    if (!uid) return null
    const existing = await this.getByUid(uid)
    if (existing) return existing

    const ref = doc(db, USUARIOS_COLLECTION, uid)
    const payload = {
      uid,
      mail: String(mail || '').trim(),
      nombre: String(nombre || '').trim().toUpperCase(),
      socioId: socioId || '',
      roles: [ROLES.SOCIO],
      deportesAsignados: [],
      activo: true,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp()
    }
    await setDoc(ref, payload)
    return {
      ...payload,
      roles: [ROLES.SOCIO]
    }
  }

  static async listUsuarios() {
    const snap = await getDocs(collection(db, USUARIOS_COLLECTION))
    return snap.docs.map(mapDoc).filter(Boolean)
  }

  static async saveUserAccess(uid, { mail = '', nombre = '', socioId = '', roles = [ROLES.SOCIO], deportesAsignados = [], activo = true }) {
    if (!uid) {
      throw new Error('El UID del usuario es obligatorio.')
    }
    const cleanRoles = normalizeRoles(roles)
    if (cleanRoles.length === 0) {
      throw new Error('El usuario debe tener al menos un rol asignado.')
    }

    const cleanDeportes = cleanRoles.includes(ROLES.MANAGER)
      ? [...new Set((deportesAsignados || []).map((d) => String(d || '').trim().toUpperCase()).filter(Boolean))]
      : []

    const ref = doc(db, USUARIOS_COLLECTION, uid)
    const payload = {
      uid,
      mail: String(mail || '').trim(),
      nombre: String(nombre || '').trim().toUpperCase(),
      socioId: socioId || '',
      roles: cleanRoles,
      deportesAsignados: cleanDeportes,
      activo: Boolean(activo),
      updatedAt: serverTimestamp()
    }
    await setDoc(ref, payload, { merge: true })
    return {
      uid,
      mail: payload.mail,
      nombre: payload.nombre,
      socioId: payload.socioId,
      roles: cleanRoles,
      deportesAsignados: cleanDeportes,
      activo: payload.activo
    }
  }
}
