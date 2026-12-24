import { describe, it, expect } from 'vitest'
import {
  calcularCategoriaSugerida,
  isSocioElegibleDeporte,
  isFechaAsistenciaValida,
  sortSociosAlfabeticamente,
  buildAsistenciaDocId
} from '@/modules/manager/utils/categorizacion'

describe('categorizacion deportiva (Rugby y Hockey) + regla 15 días', () => {
  it('calcula correctamente categorías de Rugby según edad en 2026', () => {
    expect(calcularCategoriaSugerida('RUGBY', '2020-05-10', 2026)).toBe('Escuelita')
    expect(calcularCategoriaSugerida('RUGBY', '2018-03-01', 2026)).toBe('M8')
    expect(calcularCategoriaSugerida('RUGBY', '2012-08-15', 2026)).toBe('M14')
    expect(calcularCategoriaSugerida('RUGBY', '2011-01-20', 2026)).toBe('M15')
    expect(calcularCategoriaSugerida('RUGBY', '2007-11-30', 2026)).toBe('M19')
    expect(calcularCategoriaSugerida('RUGBY', '2006-02-10', 2026)).toBe('Plantel Superior')
    expect(calcularCategoriaSugerida('RUGBY', '1985-06-01', 2026)).toBe('Plantel Superior')
  })

  it('calcula correctamente divisiones de Hockey según agents.md para 2026', () => {
    expect(calcularCategoriaSugerida('HOCKEY', '2019-04-01', 2026)).toBe('Décima')
    expect(calcularCategoriaSugerida('HOCKEY', '2018-10-01', 2026)).toBe('Décima')
    expect(calcularCategoriaSugerida('HOCKEY', '2017-01-01', 2026)).toBe('Novena')
    expect(calcularCategoriaSugerida('HOCKEY', '2016-12-01', 2026)).toBe('Novena')
    expect(calcularCategoriaSugerida('HOCKEY', '2015-05-01', 2026)).toBe('Octava')
    expect(calcularCategoriaSugerida('HOCKEY', '2014-05-01', 2026)).toBe('Octava')
    expect(calcularCategoriaSugerida('HOCKEY', '2013-05-01', 2026)).toBe('Séptima')
    expect(calcularCategoriaSugerida('HOCKEY', '2010-05-01', 2026)).toBe('Sexta')
    expect(calcularCategoriaSugerida('HOCKEY', '2008-05-01', 2026)).toBe('Quinta')
    expect(calcularCategoriaSugerida('HOCKEY', '2007-05-01', 2026)).toBe('Mayores')
    expect(calcularCategoriaSugerida('HOCKEY', '1990-05-01', 2026)).toBe('Cuarta')
  })

  it('excluye COLABORADOR, bajas y rechazados de actividades deportivas', () => {
    expect(isSocioElegibleDeporte({ actividadId: 'COLABORADOR', estado: 'activo' })).toBe(false)
    expect(isSocioElegibleDeporte({ actividadId: 'RUGBY', permiteDeporte: false, estado: 'activo' })).toBe(false)
    expect(isSocioElegibleDeporte({ actividadId: 'RUGBY', estado: 'baja' })).toBe(false)
    expect(isSocioElegibleDeporte({ actividadId: 'RUGBY', estado: 'activo' })).toBe(true)
  })

  it('valida la ventana exacta de hasta 15 días atrás sin fechas futuras', () => {
    const today = new Date(2026, 11, 23) // 2026-12-23
    expect(isFechaAsistenciaValida('2026-12-23', today)).toBe(true)
    expect(isFechaAsistenciaValida('2026-12-08', today)).toBe(true) // exactamente 15 días atrás
    expect(isFechaAsistenciaValida('2026-12-07', today)).toBe(false) // 16 días atrás
    expect(isFechaAsistenciaValida('2026-12-24', today)).toBe(false) // futuro
  })

  it('ordena socios alfabéticamente por apellido y nombre y genera ID determinístico', () => {
    const sorted = sortSociosAlfabeticamente([
      { apellido: 'ZAPATA', nombre: 'CARLOS' },
      { apellido: 'ALVAREZ', nombre: 'MARIA' },
      { apellido: 'ALVAREZ', nombre: 'ANA' }
    ])
    expect(sorted.map((s) => `${s.apellido} ${s.nombre}`)).toEqual([
      'ALVAREZ ANA',
      'ALVAREZ MARIA',
      'ZAPATA CARLOS'
    ])
    expect(
      buildAsistenciaDocId({
        deporte: 'HOCKEY',
        categoria: 'Décima',
        fecha: '2026-12-23',
        socioId: 'soc-1'
      })
    ).toBe('HOCKEY_decima_2026-12-23_soc-1')
  })
})
