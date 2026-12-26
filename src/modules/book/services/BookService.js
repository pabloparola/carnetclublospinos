import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDocs,
  serverTimestamp,
  updateDoc
} from 'firebase/firestore'
import {
  deleteObject,
  getDownloadURL,
  ref as storageRef,
  uploadBytes
} from 'firebase/storage'
import { db, storage } from '@/firebase'
import {
  MAX_BOOK_FOTOS,
  sortEncuentrosDesc,
  validateBookImageFile,
  validateEncuentroPayload
} from '../utils/bookUtils'

export const BOOK_COLLECTION = 'book_encuentros'

function buildBookPhotoPath(deporte, fileName = 'foto.jpg') {
  const safeDep = String(deporte || 'club').replace(/[^a-zA-Z0-9_-]/g, '').toLowerCase()
  const extMatch = String(fileName || '').match(/\.([a-zA-Z0-9]{2,5})$/)
  const ext = extMatch ? extMatch[1].toLowerCase() : 'jpg'
  return `book/${safeDep}/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`
}

export class BookService {
  static async listEncuentros() {
    const snap = await getDocs(collection(db, BOOK_COLLECTION))
    const list = snap.docs.map((d) => ({ id: d.id, ...d.data() }))
    return sortEncuentrosDesc(list)
  }

  static async uploadFoto(deporte, file) {
    const check = validateBookImageFile(file)
    if (!check.valid) {
      throw new Error(check.error)
    }
    const storagePath = buildBookPhotoPath(deporte, file.name)
    const fileRef = storageRef(storage, storagePath)
    await uploadBytes(fileRef, file, {
      contentType: file.type || 'image/jpeg',
      cacheControl: 'public, max-age=31536000'
    })
    const url = await getDownloadURL(fileRef)
    return { url, storagePath }
  }

  static async deleteStoragePhotoQuietly(storagePath) {
    const clean = String(storagePath || '').trim()
    if (!clean || !clean.startsWith('book/')) return
    try {
      await deleteObject(storageRef(storage, clean))
    } catch {
      // Ignorar si el archivo ya fue eliminado
    }
  }

  static async createEncuentro({
    deporte,
    categoria,
    fecha,
    titulo,
    rival = '',
    resultado = '',
    resena = '',
    fotos = [],
    linkAlbumExterno = '',
    autor = null
  }) {
    const validation = validateEncuentroPayload({
      deporte,
      categoria,
      fecha,
      titulo,
      fotos,
      linkAlbumExterno
    })
    if (!validation.valid) {
      throw new Error(validation.errors[0])
    }

    const cleanFotos = fotos.slice(0, MAX_BOOK_FOTOS).map((f) => ({
      url: String(f.url).trim(),
      storagePath: String(f.storagePath || '').trim()
    }))

    const payload = {
      deporte: String(deporte).trim().toUpperCase(),
      categoria: String(categoria).trim(),
      fecha: String(fecha).trim(),
      titulo: String(titulo).trim(),
      rival: String(rival || '').trim(),
      resultado: String(resultado || '').trim(),
      resena: String(resena || '').trim(),
      fotos: cleanFotos,
      linkAlbumExterno: validation.normalizedUrl,
      publicadoPorUid: autor?.uid || '',
      publicadoPorNombre: autor?.nombre || autor?.email || 'Club Los Pinos',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp()
    }

    const ref = await addDoc(collection(db, BOOK_COLLECTION), payload)
    return {
      id: ref.id,
      ...payload,
      createdAt: new Date()
    }
  }

  static async updateEncuentro(
    id,
    {
      deporte,
      categoria,
      fecha,
      titulo,
      rival = '',
      resultado = '',
      resena = '',
      fotos = [],
      linkAlbumExterno = ''
    },
    removedStoragePaths = []
  ) {
    if (!id) throw new Error('Falta el identificador del encuentro.')
    const validation = validateEncuentroPayload({
      deporte,
      categoria,
      fecha,
      titulo,
      fotos,
      linkAlbumExterno
    })
    if (!validation.valid) {
      throw new Error(validation.errors[0])
    }

    const cleanFotos = fotos.slice(0, MAX_BOOK_FOTOS).map((f) => ({
      url: String(f.url).trim(),
      storagePath: String(f.storagePath || '').trim()
    }))

    const updates = {
      deporte: String(deporte).trim().toUpperCase(),
      categoria: String(categoria).trim(),
      fecha: String(fecha).trim(),
      titulo: String(titulo).trim(),
      rival: String(rival || '').trim(),
      resultado: String(resultado || '').trim(),
      resena: String(resena || '').trim(),
      fotos: cleanFotos,
      linkAlbumExterno: validation.normalizedUrl,
      updatedAt: serverTimestamp()
    }

    await updateDoc(doc(db, BOOK_COLLECTION, id), updates)
    for (const p of removedStoragePaths || []) {
      await BookService.deleteStoragePhotoQuietly(p)
    }

    return {
      id,
      ...updates
    }
  }

  static async deleteEncuentro(encuentro) {
    if (!encuentro?.id) return
    await deleteDoc(doc(db, BOOK_COLLECTION, encuentro.id))
    const fotos = Array.isArray(encuentro.fotos) ? encuentro.fotos : []
    for (const f of fotos) {
      if (f?.storagePath) {
        await BookService.deleteStoragePhotoQuietly(f.storagePath)
      }
    }
  }
}
