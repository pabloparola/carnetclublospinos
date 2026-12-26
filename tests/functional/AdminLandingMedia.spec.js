import { describe, it, expect, vi, beforeEach } from 'vitest'
import { mount, flushPromises } from '@vue/test-utils'

const mockGetLandingMedia = vi.fn()
const mockUploadLandingImage = vi.fn()
const mockSaveLandingMedia = vi.fn()
const mockDeleteStorage = vi.fn().mockResolvedValue()

vi.mock('vue-router', () => ({
  RouterLink: { template: '<a><slot /></a>' }
}))

vi.mock('@/firebase', () => ({
  auth: { currentUser: { uid: 'uid-admin', email: 'admin@lospinos.com' } },
  db: {},
  storage: {}
}))

vi.mock('@/modules/landing/services/LandingMediaService', () => ({
  DEFAULT_HERO_IMAGES: [
    { url: '/images/club-hero.jpg', storagePath: '', alt: 'Instalaciones Club Los Pinos', isDefault: true }
  ],
  DEFAULT_SPORT_IMAGES: {
    RUGBY: { url: '/images/rugby-hero.jpg', storagePath: '', isDefault: true },
    HOCKEY: { url: '/images/hockey-hero.jpg', storagePath: '', isDefault: true }
  },
  LandingMediaService: {
    getLandingMedia: (...args) => mockGetLandingMedia(...args),
    uploadLandingImage: (...args) => mockUploadLandingImage(...args),
    saveLandingMedia: (...args) => mockSaveLandingMedia(...args),
    deleteLandingStorageObject: (...args) => mockDeleteStorage(...args)
  }
}))

import AdminLandingMedia from '@/modules/admin/views/AdminLandingMedia.vue'

describe('AdminLandingMedia.vue (funcional /admin/landing)', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mockGetLandingMedia.mockResolvedValue({
      heroImages: [
        { url: '/images/club-hero.jpg', storagePath: '', alt: 'Instalaciones Club Los Pinos', isDefault: true }
      ],
      deportes: {
        RUGBY: { url: '/images/rugby-hero.jpg', storagePath: '', isDefault: true },
        HOCKEY: { url: '/images/hockey-hero.jpg', storagePath: '', isDefault: true }
      },
      updatedByEmail: ''
    })
  })

  it('permite subir foto al Hero y cambiar/restaurar la foto de un deporte', async () => {
    mockUploadLandingImage.mockResolvedValueOnce({
      url: 'https://storage.example.com/hero-new.jpg',
      storagePath: 'landing/hero/hero-new.jpg',
      isDefault: false
    })
    mockSaveLandingMedia.mockImplementation(async ({ heroImages, deportes }) => ({
      heroImages,
      deportes,
      updatedByEmail: 'admin@lospinos.com'
    }))

    const wrapper = mount(AdminLandingMedia)
    await flushPromises()

    // Subir nueva foto al Hero (reemplaza la original por defecto)
    const heroInput = wrapper.find('[data-testid="input-hero-upload"]')
    const fakeHero = new File(['img'], 'portada.jpg', { type: 'image/jpeg' })
    Object.defineProperty(heroInput.element, 'files', { value: [fakeHero] })
    await heroInput.trigger('change')
    await flushPromises()

    expect(mockUploadLandingImage).toHaveBeenCalledWith('hero', fakeHero)
    expect(mockSaveLandingMedia).toHaveBeenCalledTimes(1)
    expect(wrapper.find('[data-testid="landing-media-success"]').text()).toContain('Hero')

    // Cambiar foto de Rugby
    mockUploadLandingImage.mockResolvedValueOnce({
      url: 'https://storage.example.com/rugby-new.jpg',
      storagePath: 'landing/deportes-rugby/rugby-new.jpg',
      isDefault: false
    })
    const rugbyInput = wrapper.find('[data-testid="input-sport-upload-RUGBY"]')
    const fakeRugby = new File(['img2'], 'rugby.jpg', { type: 'image/jpeg' })
    Object.defineProperty(rugbyInput.element, 'files', { value: [fakeRugby] })
    await rugbyInput.trigger('change')
    await flushPromises()

    expect(wrapper.find('[data-testid="sport-preview-RUGBY"]').attributes('src')).toBe(
      'https://storage.example.com/rugby-new.jpg'
    )

    // Restaurar original de Rugby (elimina archivo viejo en Storage)
    await wrapper.find('[data-testid="btn-sport-restore-RUGBY"]').trigger('click')
    await flushPromises()

    expect(wrapper.find('[data-testid="sport-preview-RUGBY"]').attributes('src')).toBe(
      '/images/rugby-hero.jpg'
    )
    expect(mockDeleteStorage).toHaveBeenCalledWith('landing/deportes-rugby/rugby-new.jpg')
  })
})
