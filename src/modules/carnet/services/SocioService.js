import { db } from '@/firebase'
import {
  collection,
  doc,
  getDoc,
  getDocs,
  query,
  where,
  addDoc,
  updateDoc,
  deleteDoc,
  setDoc
} from 'firebase/firestore'
import { Socio } from '../models/Socio'

const sociosCollection = collection(db, 'socios')

export class SocioService {
  static async getById(id) {
    const ref = doc(db, 'socios', id)
    const snap = await getDoc(ref)
    return Socio.fromFirestore(snap)
  }

  static async list() {
    const snapshot = await getDocs(sociosCollection)
    return snapshot.docs.map((docSnap) => Socio.fromFirestore(docSnap))
  }

  static async findByUid(uid) {
    const q = query(sociosCollection, where('uid', '==', uid))
    const snapshot = await getDocs(q)
    if (snapshot.empty) return null
    return Socio.fromFirestore(snapshot.docs[0])
  }

  static async create(data) {
    const socio = data instanceof Socio ? data : new Socio(data)
    const { id, ...payload } = socio.toFirestore()
    const docRef = await addDoc(sociosCollection, payload)
    const snap = await getDoc(docRef)
    return Socio.fromFirestore(snap)
  }

  static async update(id, partialData) {
    const ref = doc(db, 'socios', id)
    await updateDoc(ref, partialData)
    const snap = await getDoc(ref)
    return Socio.fromFirestore(snap)
  }

  static async save(socio) {
    const instance = socio instanceof Socio ? socio : new Socio(socio)
    if (!instance.id) {
      return this.create(instance)
    }

    const ref = doc(db, 'socios', instance.id)
    await setDoc(ref, instance.toFirestore(), { merge: true })
    const snap = await getDoc(ref)
    return Socio.fromFirestore(snap)
  }

  static async delete(id) {
    const ref = doc(db, 'socios', id)
    await deleteDoc(ref)
  }
}

