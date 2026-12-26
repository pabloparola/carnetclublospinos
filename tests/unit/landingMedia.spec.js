import { describe, it, expect, vi } from 'vitest'

vi.mock('@/firebase', () => ({ db: {}, storage: {} }))

import {
  DEFAULT_HERO_IMAGES,
  DEFAULT_SPORT_IMAGES,
  MAX_LANDING_IMAGE_BYTES,
  normalizeLandingMedia,
  validateLandingImageFile
} from '@/modules/landing/services/LandingMediaService'

describe('LandingMediaService helpers (unitario)', () => {
  it('devuelve imágenes por defecto cuando Firestore aún no tiene configuración', () => {
    const media = normalizeLandingMedia(null)
    expect(media.heroImages).toHaveLength(1)
    expect(media.heroImages[0].url).toBe(DEFAULT_HERO_IMAGES[0].url)
    expect(media.deportes.RUGBY.url).toBe(DEFAULT_SPORT_IMAGES.RUGBY.url)
    expect(media.deportes.HOCKEY.url).toBe(DEFAULT_SPORT_IMAGES.HOCKEY.url)
  })

  it('normaliza múltiples fotos del Hero y fotos personalizadas por deporte', () => {
    const media = normalizeLandingMedia({
      heroImages: [
        { url: 'https://cdn.example.com/hero1.jpg', storagePath: 'landing/hero/1.jpg' },
        { url: 'https://cdn.example.com/hero2.jpg', storagePath: 'landing/hero/2.jpg' }
      ],
      deportes: {
        RUGBY: { url: 'https://cdn.example.com/rugby.jpg', storagePath: 'landing/deportes-rugby/1.jpg' }
      }
    })

    expect(media.heroImages).toHaveLength(2)
    expect(media.heroImages[0].isDefault).toBe(false)
    expect(media.deportes.RUGBY.url).toBe('https://cdn.example.com/rugby.jpg')
    expect(media.deportes.RUGBY.isDefault).toBe(false)
    // Hockey cae al default al no estar personalizado
    expect(media.deportes.HOCKEY.url).toBe(DEFAULT_SPORT_IMAGES.HOCKEY.url)
    expect(media.deportes.HOCKEY.isDefault).toBe(true)
  })

  it('valida tipo MIME y tamaño máximo de imagen (8 MB)', () => {
    expect(validateLandingImageFile({ type: 'image/jpeg', size: 1024 }).valid).toBe(true)
    expect(validateLandingImageFile({ type: 'application/pdf', size: 1024 }).valid).toBe(false)
    expect(
      validateLandingImageFile({ type: 'image/png', size: MAX_LANDING_IMAGE_BYTES + 1 }).valid
    ).toBe(false)
  })
})
