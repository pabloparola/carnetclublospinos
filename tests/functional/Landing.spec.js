import { describe, it, expect, vi, beforeEach } from 'vitest'
import { mount, flushPromises } from '@vue/test-utils'

const mockGetLandingMedia = vi.fn()

vi.mock('vue-router', () => ({
  RouterLink: { template: '<a><slot /></a>' }
}))

vi.mock('@/firebase', () => ({ db: {}, storage: {}, auth: {} }))

vi.mock('@/modules/landing/services/LandingMediaService', () => ({
  DEFAULT_HERO_IMAGES: [
    { url: '/images/club-hero.jpg', storagePath: '', alt: 'Instalaciones Club Los Pinos', isDefault: true }
  ],
  DEFAULT_SPORT_IMAGES: {
    RUGBY: { url: '/images/rugby-hero.jpg', storagePath: '', isDefault: true },
    HOCKEY: { url: '/images/hockey-hero.jpg', storagePath: '', isDefault: true }
  },
  getCachedLandingMedia: () => ({
    heroImages: [{ url: '/images/club-hero.jpg', alt: 'Default', isDefault: true }],
    deportes: {
      RUGBY: { url: '/images/rugby-hero.jpg', isDefault: true },
      HOCKEY: { url: '/images/hockey-hero.jpg', isDefault: true }
    }
  }),
  LandingMediaService: {
    getLandingMedia: (...args) => mockGetLandingMedia(...args)
  }
}))

import Landing from '@/modules/landing/views/Landing.vue'

describe('Landing.vue (fotos dinámicas de Hero y Deportes)', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('renderiza múltiples fotos personalizadas en Hero y fotos personalizadas por deporte', async () => {
    mockGetLandingMedia.mockResolvedValue({
      heroImages: [
        { url: 'https://cdn.example.com/hero-1.jpg', alt: 'Cancha 1', isDefault: false },
        { url: 'https://cdn.example.com/hero-2.jpg', alt: 'Cancha 2', isDefault: false }
      ],
      deportes: {
        RUGBY: { url: 'https://cdn.example.com/rugby-2026.jpg', isDefault: false },
        HOCKEY: { url: 'https://cdn.example.com/hockey-2026.jpg', isDefault: false }
      }
    })

    const wrapper = mount(Landing)
    await flushPromises()

    const heroImgs = wrapper.findAll('[data-testid="hero-bg-image"]')
    expect(heroImgs).toHaveLength(2)
    expect(heroImgs[0].attributes('src')).toBe('https://cdn.example.com/hero-1.jpg')
    expect(heroImgs[1].attributes('src')).toBe('https://cdn.example.com/hero-2.jpg')
    expect(wrapper.findAll('.hero-dot')).toHaveLength(2)

    expect(wrapper.find('[data-testid="sport-image-RUGBY"]').attributes('src')).toBe(
      'https://cdn.example.com/rugby-2026.jpg'
    )
    expect(wrapper.find('[data-testid="sport-image-HOCKEY"]').attributes('src')).toBe(
      'https://cdn.example.com/hockey-2026.jpg'
    )
  })
})
