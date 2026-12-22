'use client'

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from 'react'
import { cn } from '@/lib/utils'
import {
  AdminThemePreferences,
  DEFAULT_ADMIN_THEME_PREFS,
  getAdminThemeCssVars,
  normalizeThemePreferences,
} from '@/lib/admin-theme-presets'

export type AdminTheme = 'light' | 'dark'
export type AdminTableDensity = 'comfortable' | 'compact'

const ADMIN_THEME_STORAGE_KEY = 'nys-admin-theme'
const ADMIN_DENSITY_STORAGE_KEY = 'nys-admin-table-density'
const ADMIN_PREFS_EVENT = 'nys-admin-prefs-change'

function subscribeAdminPrefs(callback: () => void) {
  const onStorage = (event: StorageEvent) => {
    if (
      event.key === null ||
      event.key === ADMIN_THEME_STORAGE_KEY ||
      event.key === ADMIN_DENSITY_STORAGE_KEY
    ) {
      callback()
    }
  }
  window.addEventListener('storage', onStorage)
  window.addEventListener(ADMIN_PREFS_EVENT, callback)
  return () => {
    window.removeEventListener('storage', onStorage)
    window.removeEventListener(ADMIN_PREFS_EVENT, callback)
  }
}

function readAdminTheme(fallback: AdminTheme): AdminTheme {
  try {
    const saved = localStorage.getItem(ADMIN_THEME_STORAGE_KEY)
    if (saved === 'light' || saved === 'dark') return saved
  } catch {
    // Ignorar si localStorage no está disponible
  }
  return fallback
}

function readTableDensity(): AdminTableDensity {
  try {
    const saved = localStorage.getItem(ADMIN_DENSITY_STORAGE_KEY)
    if (saved === 'comfortable' || saved === 'compact') return saved
  } catch {
    // Ignorar
  }
  return 'comfortable'
}

const emptySubscribe = () => () => {}

interface AdminThemeContextValue {
  adminTheme: AdminTheme
  setAdminTheme: (next: AdminTheme) => void
  toggleAdminTheme: () => void
  isMounted: boolean
  portalContainerRef: React.RefObject<HTMLDivElement | null>
  tableDensity: AdminTableDensity
  setTableDensity: (next: AdminTableDensity) => void
  themePrefs: AdminThemePreferences
  setThemePrefs: (next: AdminThemePreferences) => void
}

const AdminThemeContext = createContext<AdminThemeContextValue | null>(null)

interface AdminThemeScopeProps {
  children: React.ReactNode
  className?: string
  defaultTheme?: AdminTheme
  initialThemePrefs?: AdminThemePreferences
}

/**
 * Aislamiento completo del tema administrativo (/admin).
 * - Persiste en localStorage("nys-admin-theme"), independiente del tema global ("theme").
 * - Aplica data-admin-theme="light" | "dark" exclusivamente sobre .admin-shell.
 * - Expone portalContainerRef dentro de .admin-shell para que Drawers, Dialogs,
 *   Popovers, Tooltips y Toasts hereden todos los tokens y el tema administrativo.
 * - Gestiona además la densidad de tablas (predeterminada: "comfortable").
 */
export function AdminThemeScope({
  children,
  className,
  defaultTheme = 'light',
  initialThemePrefs,
}: AdminThemeScopeProps) {
  const portalContainerRef = useRef<HTMLDivElement | null>(null)
  const [themePrefs, setThemePrefsState] = useState<AdminThemePreferences>(() =>
    normalizeThemePreferences(initialThemePrefs)
  )

  useEffect(() => {
    if (initialThemePrefs) {
      setThemePrefsState(normalizeThemePreferences(initialThemePrefs))
    } else {
      setThemePrefsState({ ...DEFAULT_ADMIN_THEME_PREFS })
    }
  }, [initialThemePrefs])

  const setThemePrefs = useCallback((next: AdminThemePreferences) => {
    setThemePrefsState(normalizeThemePreferences(next))
  }, [])

  const isMounted = useSyncExternalStore(
    emptySubscribe,
    () => true,
    () => false
  )

  const adminTheme = useSyncExternalStore<AdminTheme>(
    subscribeAdminPrefs,
    () => readAdminTheme(defaultTheme),
    () => defaultTheme
  )

  const tableDensity = useSyncExternalStore<AdminTableDensity>(
    subscribeAdminPrefs,
    readTableDensity,
    () => 'comfortable'
  )

  const setAdminTheme = useCallback((next: AdminTheme) => {
    try {
      localStorage.setItem(ADMIN_THEME_STORAGE_KEY, next)
    } catch {
      // Ignorar
    }
    window.dispatchEvent(new Event(ADMIN_PREFS_EVENT))
  }, [])

  const toggleAdminTheme = useCallback(() => {
    const current = readAdminTheme(defaultTheme)
    const next: AdminTheme = current === 'dark' ? 'light' : 'dark'
    try {
      localStorage.setItem(ADMIN_THEME_STORAGE_KEY, next)
    } catch {
      // Ignorar
    }
    window.dispatchEvent(new Event(ADMIN_PREFS_EVENT))
  }, [defaultTheme])

  const setTableDensity = useCallback((next: AdminTableDensity) => {
    try {
      localStorage.setItem(ADMIN_DENSITY_STORAGE_KEY, next)
    } catch {
      // Ignorar
    }
    window.dispatchEvent(new Event(ADMIN_PREFS_EVENT))
  }, [])

  const value = useMemo<AdminThemeContextValue>(
    () => ({
      adminTheme,
      setAdminTheme,
      toggleAdminTheme,
      isMounted,
      portalContainerRef,
      tableDensity,
      setTableDensity,
      themePrefs,
      setThemePrefs,
    }),
    [adminTheme, setAdminTheme, toggleAdminTheme, isMounted, tableDensity, setTableDensity, themePrefs, setThemePrefs]
  )

  const themeCssVars = useMemo(
    () => getAdminThemeCssVars(themePrefs, adminTheme === 'dark'),
    [themePrefs, adminTheme]
  )

  return (
    <AdminThemeContext.Provider value={value}>
      <div
        className={cn('admin-shell min-h-screen', className)}
        data-admin-theme={adminTheme}
        style={themeCssVars}
        suppressHydrationWarning
      >
        {children}
        {/* Raíz de portales dentro de .admin-shell para herencia garantizada de tokens y tema */}
        <div
          ref={portalContainerRef}
          data-admin-portal-root=""
          className="relative z-50"
        />
      </div>
    </AdminThemeContext.Provider>
  )
}

export function useAdminTheme() {
  const ctx = useContext(AdminThemeContext)
  if (!ctx) {
    throw new Error('useAdminTheme debe utilizarse dentro de <AdminThemeScope>.')
  }
  return ctx
}

export function useAdminPortalContainer() {
  const ctx = useContext(AdminThemeContext)
  return ctx?.portalContainerRef ?? undefined
}
