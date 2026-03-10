import { db } from '@/firebase'
import {
  collection,
  doc,
  getDoc,
  getDocs,
  addDoc,
  updateDoc,
  deleteDoc,
  setDoc
} from 'firebase/firestore'
import { Actividad } from '../models/Actividad'

const actividadesCollection = collection(db, 'actividades')

export class ActividadService {
  static async getById(id) {
    const ref = doc(db, 'actividades', id)
    const snap = await getDoc(ref)
    return Actividad.fromFirestore(snap)
  }

  static async list() {
    const snapshot = await getDocs(actividadesCollection)
    return snapshot.docs.map((docSnap) => Actividad.fromFirestore(docSnap))
  }

  static async create(data) {
    const actividad = data instanceof Actividad ? data : new Actividad(data)
    const { id, ...payload } = actividad.toFirestore()
    const docRef = await addDoc(actividadesCollection, payload)
    const snap = await getDoc(docRef)
    return Actividad.fromFirestore(snap)
  }

  // Actualización parcial de una actividad existente
  static async update(id, partialData) {
    const ref = doc(db, 'actividades', id)
    await updateDoc(ref, partialData)
    const snap = await getDoc(ref)
    return Actividad.fromFirestore(snap)
  }

  // Guardado genérico (crea si no tiene id, actualiza si tiene)
  static async save(actividad) {
    const instance = actividad instanceof Actividad ? actividad : new Actividad(actividad)
    if (!instance.id) {
      return this.create(instance)
    }

    const ref = doc(db, 'actividades', instance.id)
    await setDoc(ref, instance.toFirestore(), { merge: true })
    const snap = await getDoc(ref)
    return Actividad.fromFirestore(snap)
  }

  static async delete(id) {
    const ref = doc(db, 'actividades', id)
    await deleteDoc(ref)
  }
}

