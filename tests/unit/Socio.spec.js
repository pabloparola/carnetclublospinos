import { describe, it, expect } from 'vitest'
import { Socio } from '@/modules/carnet/models/Socio'

describe('Socio model', () => {
  it('normaliza nombre y apellido en mayúsculas y sin espacios extremos', () => {
    const socio = new Socio({
      nombre: '  juan carlos  ',
      apellido: ' pérez gómez ',
      dni: '35123456'
    })

    expect(socio.nombre).toBe('JUAN CARLOS')
    expect(socio.apellido).toBe('PÉREZ GÓMEZ')
  })

  it('excluye el campo id en toFirestore()', () => {
    const socio = new Socio({
      id: 'doc-123',
      nombre: 'ana',
      apellido: 'lopez',
      dni: '40111222',
      codigo: '1000'
    })

    const plain = socio.toFirestore()
    expect(plain).not.toHaveProperty('id')
    expect(plain.nombre).toBe('ANA')
    expect(plain.apellido).toBe('LOPEZ')
    expect(plain.codigo).toBe('1000')
  })
})
