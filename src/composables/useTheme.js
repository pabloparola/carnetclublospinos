import { computed, ref } from 'vue'

const STORAGE_KEY = 'club_los_pinos_theme'
const theme = ref('dark')

function applyTheme(value) {
  if (typeof document === 'undefined') return
  const root = document.documentElement
  root.classList.remove('light', 'dark')
  root.classList.add(value)
  root.style.colorScheme = value
}

export function initTheme() {
  let initial = 'dark'
  if (typeof window !== 'undefined') {
    const saved = window.localStorage?.getItem(STORAGE_KEY)
    if (saved === 'light' || saved === 'dark') {
      initial = saved
    } else if (window.matchMedia?.('(prefers-color-scheme: light)').matches) {
      initial = 'light'
    }
  }
  theme.value = initial
  applyTheme(initial)
  return initial
}

export function setTheme(value) {
  const next = value === 'light' ? 'light' : 'dark'
  theme.value = next
  applyTheme(next)
  if (typeof window !== 'undefined') {
    window.localStorage?.setItem(STORAGE_KEY, next)
  }
}

export function toggleTheme() {
  setTheme(theme.value === 'dark' ? 'light' : 'dark')
}

export function useTheme() {
  const isDark = computed(() => theme.value === 'dark')
  return {
    theme,
    isDark,
    setTheme,
    toggleTheme,
    initTheme
  }
}
