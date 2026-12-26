import { describe, it, expect } from 'vitest'
import {
  MAX_BOOK_FOTOS,
  sortEncuentrosDesc,
  getUltimosPorCategoria,
  filterEncuentros,
  validateExternalAlbumUrl,
  validateEncuentroPayload,
  canViewBook,
  canManageBookForDeporte
} from '@/modules/book/utils/bookUtils'

describe('bookUtils (unitario Book de Encuentros)', () => {
  const sample = [
    { id: 'e1', deporte: 'RUGBY', categoria: 'M12', fecha: '2026-10-01', titulo: 'Fecha 1', fotos: [{ url: 'https://a/1.jpg' }] },
    { id: 'e2', deporte: 'RUGBY', categoria: 'M12', fecha: '2026-12-10', titulo: 'Fecha 5', fotos: [{ url: 'https://a/2.jpg' }] },
    { id: 'e3', deporte: 'HOCKEY', categoria: 'Octava', fecha: '2026-12-15', titulo: 'Encuentro Pilar', fotos: [{ url: 'https://a/3.jpg' }] },
    { id: 'e4', deporte: 'RUGBY', categoria: 'Plantel Superior', fecha: '2026-11-20', titulo: 'Clásico', fotos: [{ url: 'https://a/4.jpg' }] }
  ]

  it('ordena del más nuevo al más viejo y agrupa el último encuentro por cada deporte/categoría', () => {
    const sorted = sortEncuentrosDesc(sample)
    expect(sorted.map((e) => e.id)).toEqual(['e3', 'e2', 'e4', 'e1'])

    const ultimos = getUltimosPorCategoria(sample)
    expect(ultimos).toHaveLength(3)
    expect(ultimos.map((e) => e.id)).toEqual(['e3', 'e2', 'e4'])
    expect(ultimos.find((e) => e.id === 'e2').totalEnCategoria).toBe(2)
    expect(ultimos.find((e) => e.id === 'e3').totalEnCategoria).toBe(1)

    expect(filterEncuentros(sample, { deporte: 'RUGBY', categoria: 'M12' }).map((e) => e.id)).toEqual([
      'e2',
      'e1'
    ])
  })

  it('valida tope estricto de 3 fotos y sanitiza el enlace al álbum externo', () => {
    expect(validateExternalAlbumUrl('').valid).toBe(true)
    expect(validateExternalAlbumUrl('https://photos.app.goo.gl/abc').valid).toBe(true)
    expect(validateExternalAlbumUrl('javascript:alert(1)').valid).toBe(false)

    const tooMany = validateEncuentroPayload({
      deporte: 'RUGBY',
      categoria: 'M12',
      fecha: '2026-12-20',
      titulo: 'Partido 4 fotos',
      fotos: [{ url: 'u1' }, { url: 'u2' }, { url: 'u3' }, { url: 'u4' }]
    })
    expect(tooMany.valid).toBe(false)
    expect(tooMany.errors[0]).toContain(String(MAX_BOOK_FOTOS))

    const ok = validateEncuentroPayload({
      deporte: 'HOCKEY',
      categoria: 'Octava',
      fecha: '2026-12-20',
      titulo: 'Encuentro final',
      fotos: [{ url: 'u1' }, { url: 'u2' }, { url: 'u3' }],
      linkAlbumExterno: 'https://drive.google.com/album'
    })
    expect(ok.valid).toBe(true)
  })

  it('restringe visualización a socios activos/staff y publicación por rol y deporte', () => {
    expect(canViewBook({ estado: 'activo', codigo: '1001' }, { roles: ['socio'], activo: true })).toBe(true)
    expect(canViewBook({ estado: 'pendiente_aprobacion', codigo: '' }, { roles: ['socio'], activo: true })).toBe(false)
    expect(canViewBook(null, { roles: ['manager'], activo: true })).toBe(true)

    expect(canManageBookForDeporte({ roles: ['socio'], activo: true }, 'RUGBY')).toBe(false)
    expect(canManageBookForDeporte({ roles: ['manager'], deportesAsignados: ['RUGBY'], activo: true }, 'RUGBY')).toBe(true)
    expect(canManageBookForDeporte({ roles: ['manager'], deportesAsignados: ['RUGBY'], activo: true }, 'HOCKEY')).toBe(false)
    expect(canManageBookForDeporte({ roles: ['admin'], activo: true }, 'HOCKEY')).toBe(true)
  })
})
