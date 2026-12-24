import { describe, it, expect } from 'vitest'
import {
  ACTIVIDADES_PRINCIPALES,
  getActividadMeta,
  esColaborador
} from '@/modules/carnet/constants/actividades'

describe('Actividades principales y Colaborador', () => {
  it('incluye COLABORADOR sin actividades deportivas y exento de cuota', () => {
    const colab = getActividadMeta('COLABORADOR')
    expect(colab).not.toBeNull()
    expect(colab.nombre).toBe('Colaborador')
    expect(colab.permiteDeporte).toBe(false)
    expect(colab.cobraCuota).toBe(false)
    expect(esColaborador('colaborador')).toBe(true)
  })

  it('mantiene deportes con permiteDeporte=true y cobraCuota=true', () => {
    const rugby = getActividadMeta('RUGBY')
    const hockey = getActividadMeta('HOCKEY')
    expect(rugby.permiteDeporte).toBe(true)
    expect(rugby.cobraCuota).toBe(true)
    expect(hockey.permiteDeporte).toBe(true)
    expect(hockey.cobraCuota).toBe(true)
    expect(ACTIVIDADES_PRINCIPALES.map((a) => a.codigo)).toContain('COLABORADOR')
  })
})
