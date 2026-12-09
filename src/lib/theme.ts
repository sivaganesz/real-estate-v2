/**
 * Light or dark theme. Ported from wireframe-rebuild/src/lib/theme.ts (key renamed to crm-e2e-theme).
 * The colours live in index.css (`:root` light, `.dark` dark); this only puts `.dark` and `color-scheme` on <html>.
 * index.html applies the saved choice before the page draws, so a dark page never flashes white.
 * When nothing is saved yet, dark is applied if the system prefers dark; otherwise light.
 */
import { useSyncExternalStore } from 'react'

export type ThemeChoice = 'light' | 'dark'
export const THEMES: ThemeChoice[] = ['light', 'dark']
export const THEME_STORAGE_KEY = 'crm-e2e-theme'

const deviceDarkQuery = () =>
  typeof window !== 'undefined' && typeof window.matchMedia === 'function'
    ? window.matchMedia('(prefers-color-scheme: dark)')
    : null

function defaultTheme(): ThemeChoice {
  return deviceDarkQuery()?.matches ? 'dark' : 'light'
}

function readSaved(): ThemeChoice | null {
  try {
    const v = localStorage.getItem(THEME_STORAGE_KEY)
    return v === 'dark' || v === 'light' ? v : null
  } catch {
    return null
  }
}

let current: ThemeChoice = typeof window === 'undefined' ? 'light' : (readSaved() ?? defaultTheme())
const listeners = new Set<() => void>()

export function isDarkApplied(): boolean {
  return current === 'dark'
}

function apply() {
  const dark = isDarkApplied()
  document.documentElement.classList.toggle('dark', dark)
  document.documentElement.style.colorScheme = dark ? 'dark' : 'light'
}

export function setTheme(choice: ThemeChoice) {
  current = choice
  try {
    localStorage.setItem(THEME_STORAGE_KEY, choice)
  } catch {
    /* storage blocked: lasts for this visit */
  }
  apply()
  listeners.forEach((l) => l())
}

/** Once, at start: apply the saved choice (or fall back to the system dark/light preference until one is saved). */
export function initTheme() {
  apply()
  deviceDarkQuery()?.addEventListener('change', (e) => {
    if (readSaved() === null) {
      current = e.matches ? 'dark' : 'light'
      apply()
      listeners.forEach((l) => l())
    }
  })
}

const subscribe = (l: () => void) => {
  listeners.add(l)
  return () => {
    listeners.delete(l)
  }
}

export function useTheme(): [ThemeChoice, (choice: ThemeChoice) => void] {
  const choice = useSyncExternalStore(subscribe, () => current, () => 'light' as ThemeChoice)
  return [choice, setTheme]
}

/** true while dark colours are on screen. */
export function useIsDark(): boolean {
  return useSyncExternalStore(subscribe, isDarkApplied, () => false)
}
