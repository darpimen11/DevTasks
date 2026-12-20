import { useEffect } from 'react'
import { create } from 'zustand'

export type Theme = 'light' | 'dark'

const THEME_KEY = 'devtasks-11-theme'
const THEME_KEY_LEGACY = 'devtasks-theme'

const getInitialTheme = (): Theme => {
  if (typeof window === 'undefined') return 'light'

  return (
    (localStorage.getItem(THEME_KEY) as Theme | null) ||
    (localStorage.getItem(THEME_KEY_LEGACY) as Theme | null) ||
    (window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light')
  )
}

interface ThemeState {
  theme: Theme
  setTheme: (theme: Theme) => void
  toggleTheme: () => void
}

const useThemeStore = create<ThemeState>((set, get) => ({
  theme: getInitialTheme(),
  setTheme: (theme) => {
    if (typeof document !== 'undefined') {
      document.documentElement.classList.toggle('dark', theme === 'dark')
    }
    if (typeof window !== 'undefined') {
      localStorage.setItem(THEME_KEY, theme)
    }
    set({ theme })
  },
  toggleTheme: () => get().setTheme(get().theme === 'light' ? 'dark' : 'light'),
}))

export function useTheme() {
  const theme = useThemeStore((state) => state.theme)
  const toggleTheme = useThemeStore((state) => state.toggleTheme)

  useEffect(() => {
    document.documentElement.classList.toggle('dark', theme === 'dark')

    // Migrate old key if present
    if (!localStorage.getItem(THEME_KEY) && localStorage.getItem(THEME_KEY_LEGACY)) {
      localStorage.setItem(THEME_KEY, theme)
    }
  }, [theme])

  return { theme, toggleTheme }
}
