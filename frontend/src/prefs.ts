import { useSyncExternalStore } from 'react'

// D-059：偏好設定存瀏覽器 localStorage，不送後端；以 data 屬性驅動 CSS。
export type Theme = 'system' | 'light' | 'dark'
export type Accent = 'blue' | 'teal' | 'purple'
export type Size = 'sm' | 'md' | 'lg' | 'xl'
export interface Prefs {
  theme: Theme
  accent: Accent
  size: Size
}

const KEY = 'aiguide-prefs'
const DEFAULTS: Prefs = { theme: 'system', accent: 'blue', size: 'md' }
const THEMES: Theme[] = ['system', 'light', 'dark']
const ACCENTS: Accent[] = ['blue', 'teal', 'purple']
const SIZES: Size[] = ['sm', 'md', 'lg', 'xl']

function read(): Prefs {
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) ?? '{}') as Partial<Prefs>
    return {
      theme: THEMES.includes(raw.theme as Theme) ? (raw.theme as Theme) : DEFAULTS.theme,
      accent: ACCENTS.includes(raw.accent as Accent) ? (raw.accent as Accent) : DEFAULTS.accent,
      size: SIZES.includes(raw.size as Size) ? (raw.size as Size) : DEFAULTS.size,
    }
  } catch {
    return DEFAULTS
  }
}

let current: Prefs = read()
const listeners = new Set<() => void>()

export function applyPrefs(p: Prefs = current) {
  const root = document.documentElement
  if (p.theme === 'system') delete root.dataset.theme
  else root.dataset.theme = p.theme
  if (p.accent === 'blue') delete root.dataset.accent
  else root.dataset.accent = p.accent
  if (p.size === 'md') delete root.dataset.size
  else root.dataset.size = p.size
}

export function setPref<K extends keyof Prefs>(key: K, value: Prefs[K]) {
  current = { ...current, [key]: value }
  try {
    localStorage.setItem(KEY, JSON.stringify(current))
  } catch {
    /* 無痕模式等情況存不進去，仍套用在這次瀏覽 */
  }
  applyPrefs()
  listeners.forEach((l) => l())
}

export function usePrefs(): Prefs {
  return useSyncExternalStore(
    (cb) => {
      listeners.add(cb)
      return () => listeners.delete(cb)
    },
    () => current,
  )
}
