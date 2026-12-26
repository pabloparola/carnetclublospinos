import { doc, getDoc, serverTimestamp, setDoc } from 'firebase/firestore'
import {
  deleteObject,
  getDownloadURL,
  ref as storageRef,
  uploadBytes
} from 'firebase/storage'
import { db, storage } from '@/firebase'

export const LANDING_MEDIA_COLLECTION = 'config_landing'
export const LANDING_MEDIA_DOC_ID = 'media'
export const MAX_LANDING_IMAGE_BYTES = 8 * 1024 * 1024 // 8 MB
const CACHE_KEY = 'clp_landing_media_v1'

export const DEFAULT_HERO_IMAGES = Object.freeze([
  {
    url: '/images/club-hero.jpg',
    storagePath: '',
    alt: 'Instalaciones Club Los Pinos',
    isDefault: true
  }
])

export const DEFAULT_SPORT_IMAGES = Object.freeze({
  RUGBY: {
    url: '/images/rugby-hero.jpg',
    storagePath: '',
    isDefault: true
  },
  HOCKEY: {
    url: '/images/hockey-hero.jpg',
    storagePath: '',
    isDefault: true
  }
})

export function validateLandingImageFile(file) {
  if (!file) {
    return { valid: false, error: 'Seleccioná un archivo de imagen.' }
  }
  const type = String(file.type || '').toLowerCase()
  if (!type.startsWith('image/')) {
    return { valid: false, error: 'El archivo debe ser una imagen válida (JPG, PNG o WebP).' }
  }
  if (Number(file.size || 0) > MAX_LANDING_IMAGE_BYTES) {
    return { valid: false, error: 'La imagen supera el tamaño máximo permitido (8 MB).' }
  }
  return { valid: true, error: '' }
}

export function normalizeLandingMedia(raw = null) {
  const rawHero = Array.isArray(raw?.heroImages) ? raw.heroImages : []
  const normalizedHero = rawHero
    .map((item) => {
      if (typeof item === 'string' && item.trim()) {
        return {
          url: item.trim(),
          storagePath: '',
          alt: 'Instalaciones Club Los Pinos',
          isDefault: item.trim() === DEFAULT_HERO_IMAGES[0].url
        }
      }
      if (item && typeof item === 'object' && String(item.url || '').trim()) {
        const cleanUrl = String(item.url).trim()
        return {
          url: cleanUrl,
          storagePath: String(item.storagePath || ''),
          alt: String(item.alt || 'Instalaciones Club Los Pinos'),
          isDefault: Boolean(item.isDefault) || cleanUrl === DEFAULT_HERO_IMAGES[0].url
        }
      }
      return null
    })
    .filter(Boolean)

  const heroImages =
    normalizedHero.length > 0
      ? normalizedHero
      : DEFAULT_HERO_IMAGES.map((img) => ({ ...img }))

  const deportes = {}
  for (const [code, defVal] of Object.entries(DEFAULT_SPORT_IMAGES)) {
    const rawEntry = raw?.deportes?.[code]
    const rawUrl =
      typeof rawEntry === 'string'
        ? rawEntry.trim()
        : String(rawEntry?.url || rawEntry?.imageUrl || '').trim()
    if (rawUrl) {
      deportes[code] = {
        url: rawUrl,
        storagePath: String(rawEntry?.storagePath || ''),
        isDefault: Boolean(rawEntry?.isDefault) || rawUrl === defVal.url
      }
    } else {
      deportes[code] = { ...defVal }
    }
  }

  return {
    heroImages,
    deportes,
    updatedByEmail: String(raw?.updatedByEmail || ''),
    updatedAt: raw?.updatedAt || null
  }
}

export function getCachedLandingMedia() {
  if (typeof localStorage === 'undefined') {
    return normalizeLandingMedia(null)
  }
  try {
    const raw = localStorage.getItem(CACHE_KEY)
    if (!raw) return normalizeLandingMedia(null)
    return normalizeLandingMedia(JSON.parse(raw))
  } catch {
    return normalizeLandingMedia(null)
  }
}

function saveCachedLandingMedia(media) {
  if (typeof localStorage === 'undefined') return
  try {
    localStorage.setItem(
      CACHE_KEY,
      JSON.stringify({
        heroImages: media.heroImages,
        deportes: media.deportes
      })
    )
  } catch {
    // noop
  }
}

function buildStoragePath(folder, fileName = 'imagen.jpg') {
  const safeFolder = String(folder || 'hero').replace(/[^a-zA-Z0-9_-]/g, '').toLowerCase() || 'hero'
  const extMatch = String(fileName || '').match(/\.([a-zA-Z0-9]{2,5})$/)
  const ext = extMatch ? extMatch[1].toLowerCase() : 'jpg'
  return `landing/${safeFolder}/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`
}

export class LandingMediaService {
  static async getLandingMedia() {
    const snap = await getDoc(doc(db, LANDING_MEDIA_COLLECTION, LANDING_MEDIA_DOC_ID))
    const normalized = normalizeLandingMedia(snap.exists() ? snap.data() : null)
    saveCachedLandingMedia(normalized)
    return normalized
  }

  static async uploadLandingImage(folder, file) {
    const check = validateLandingImageFile(file)
    if (!check.valid) {
      throw new Error(check.error)
    }
    const storagePath = buildStoragePath(folder, file.name)
    const fileRef = storageRef(storage, storagePath)
    await uploadBytes(fileRef, file, {
      contentType: file.type || 'image/jpeg',
      cacheControl: 'public, max-age=31536000'
    })
    const url = await getDownloadURL(fileRef)
    return { url, storagePath, isDefault: false }
  }

  static async saveLandingMedia({ heroImages, deportes, adminUser = null }) {
    const normalized = normalizeLandingMedia({ heroImages, deportes })
    const docPayload = {
      heroImages: normalized.heroImages.map((img) => ({
        url: img.url,
        storagePath: img.storagePath || '',
        alt: img.alt || 'Instalaciones Club Los Pinos',
        isDefault: Boolean(img.isDefault)
      })),
      deportes: Object.fromEntries(
        Object.entries(normalized.deportes).map(([code, val]) => [
          code,
          {
            url: val.url,
            storagePath: val.storagePath || '',
            isDefault: Boolean(val.isDefault)
          }
        ])
      ),
      updatedByUid: adminUser?.uid || '',
      updatedByEmail: adminUser?.email || '',
      updatedAt: serverTimestamp()
    }

    await setDoc(doc(db, LANDING_MEDIA_COLLECTION, LANDING_MEDIA_DOC_ID), docPayload, { merge: true })
    const result = {
      ...normalized,
      updatedByEmail: docPayload.updatedByEmail
    }
    saveCachedLandingMedia(result)
    return result
  }

  static async deleteLandingStorageObject(storagePath) {
    const clean = String(storagePath || '').trim()
    if (!clean || !clean.startsWith('landing/')) return
    try {
      await deleteObject(storageRef(storage, clean))
    } catch {
      // Ignorar si ya fue eliminado o no existe
    }
  }
}
