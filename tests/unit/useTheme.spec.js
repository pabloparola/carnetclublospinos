import { describe, it, expect, beforeEach } from 'vitest'
import { initTheme, setTheme, toggleTheme, useTheme } from '@/composables/useTheme'

describe('useTheme composable', () => {
  beforeEach(() => {
    localStorage.clear()
    document.documentElement.className = ''
    document.documentElement.style.colorScheme = ''
  })

  it('inicializa en tema oscuro por defecto cuando no hay preferencia guardada', () => {
    const initial = initTheme()
    expect(initial).toBe('dark')
    expect(document.documentElement.classList.contains('dark')).toBe(true)
    expect(document.documentElement.classList.contains('light')).toBe(false)
  })

  it('alterna entre oscuro y claro y persiste en localStorage', () => {
    setTheme('dark')
    const { theme, isDark } = useTheme()
    expect(isDark.value).toBe(true)

    toggleTheme()
    expect(theme.value).toBe('light')
    expect(isDark.value).toBe(false)
    expect(localStorage.getItem('club_los_pinos_theme')).toBe('light')
    expect(document.documentElement.classList.contains('light')).toBe(true)
    expect(document.documentElement.classList.contains('dark')).toBe(false)

    toggleTheme()
    expect(theme.value).toBe('dark')
    expect(localStorage.getItem('club_los_pinos_theme')).toBe('dark')
  })

  it('recupera la preferencia persistida al llamar initTheme()', () => {
    localStorage.setItem('club_los_pinos_theme', 'light')
    const initial = initTheme()
    expect(initial).toBe('light')
    expect(document.documentElement.classList.contains('light')).toBe(true)
  })
})
