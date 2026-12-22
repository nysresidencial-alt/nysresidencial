import type React from 'react'

export type AdminBgPresetId = 'slate' | 'ice' | 'ivory' | 'mint' | 'lavender'
export type AdminAccentPresetId = 'nys' | 'blue' | 'ocean' | 'emerald' | 'indigo' | 'amber' | 'graphite'

export interface AdminThemePreferences {
  bg: AdminBgPresetId
  accent: AdminAccentPresetId
}

export const DEFAULT_ADMIN_THEME_PREFS: AdminThemePreferences = {
  bg: 'slate',
  accent: 'nys',
}

export interface AdminBgPreset {
  id: AdminBgPresetId
  name: string
  description: string
  previewLight: string
  previewDark: string
  light: Record<string, string>
  dark: Record<string, string>
}

export interface AdminAccentPreset {
  id: AdminAccentPresetId
  name: string
  description: string
  previewColor: string
  light: Record<string, string>
  dark: Record<string, string>
}

export const ADMIN_BG_PRESETS: AdminBgPreset[] = [
  {
    id: 'slate',
    name: 'Pizarra NyS',
    description: 'Neutro limpio (original)',
    previewLight: '#f8fafc',
    previewDark: '#0a0a0c',
    light: {
      '--adm-bg': '#f8fafc',
      '--adm-surface': '#ffffff',
      '--adm-surface-subtle': '#f1f5f9',
      '--adm-surface-hover': '#f1f5f9',
      '--adm-surface-row-hover': '#f8fafc',
      '--adm-border': '#e2e8f0',
      '--adm-border-subtle': '#eef2f6',
    },
    dark: {
      '--adm-bg': '#0a0a0c',
      '--adm-surface': '#111114',
      '--adm-surface-subtle': '#18181b',
      '--adm-surface-hover': '#222227',
      '--adm-surface-row-hover': '#18181b',
      '--adm-border': '#27272a',
      '--adm-border-subtle': '#1f1f23',
    },
  },
  {
    id: 'ice',
    name: 'Blanco & Azul Hielo',
    description: 'Luminoso / Azul noche',
    previewLight: '#f4f7fb',
    previewDark: '#09101d',
    light: {
      '--adm-bg': '#f4f7fb',
      '--adm-surface': '#ffffff',
      '--adm-surface-subtle': '#ebf1f8',
      '--adm-surface-hover': '#e3ecf6',
      '--adm-surface-row-hover': '#f4f7fb',
      '--adm-border': '#dce5f0',
      '--adm-border-subtle': '#e8eff7',
    },
    dark: {
      '--adm-bg': '#09101d',
      '--adm-surface': '#0f172a',
      '--adm-surface-subtle': '#162033',
      '--adm-surface-hover': '#1e2b42',
      '--adm-surface-row-hover': '#131d30',
      '--adm-border': '#23314a',
      '--adm-border-subtle': '#1a253a',
    },
  },
  {
    id: 'ivory',
    name: 'Marfil Cálido',
    description: 'Suave para lectura larga',
    previewLight: '#faf8f5',
    previewDark: '#12100e',
    light: {
      '--adm-bg': '#faf8f5',
      '--adm-surface': '#ffffff',
      '--adm-surface-subtle': '#f3efea',
      '--adm-surface-hover': '#ebe5dd',
      '--adm-surface-row-hover': '#faf8f5',
      '--adm-border': '#e7e0d6',
      '--adm-border-subtle': '#f0ebe3',
    },
    dark: {
      '--adm-bg': '#12100e',
      '--adm-surface': '#1b1815',
      '--adm-surface-subtle': '#24201c',
      '--adm-surface-hover': '#2e2924',
      '--adm-surface-row-hover': '#201c19',
      '--adm-border': '#332d27',
      '--adm-border-subtle': '#28231e',
    },
  },
  {
    id: 'mint',
    name: 'Menta Suave',
    description: 'Sereno y descansado',
    previewLight: '#f4f8f6',
    previewDark: '#0a1310',
    light: {
      '--adm-bg': '#f4f8f6',
      '--adm-surface': '#ffffff',
      '--adm-surface-subtle': '#e9f1ed',
      '--adm-surface-hover': '#dfebe5',
      '--adm-surface-row-hover': '#f4f8f6',
      '--adm-border': '#d6e4dd',
      '--adm-border-subtle': '#e5efe9',
    },
    dark: {
      '--adm-bg': '#0a1310',
      '--adm-surface': '#101c18',
      '--adm-surface-subtle': '#162620',
      '--adm-surface-hover': '#1d322a',
      '--adm-surface-row-hover': '#13211c',
      '--adm-border': '#233830',
      '--adm-border-subtle': '#1a2b24',
    },
  },
  {
    id: 'lavender',
    name: 'Lavanda Grisáceo',
    description: 'Moderno y sutil',
    previewLight: '#f7f6fa',
    previewDark: '#0e0d16',
    light: {
      '--adm-bg': '#f7f6fa',
      '--adm-surface': '#ffffff',
      '--adm-surface-subtle': '#efeff6',
      '--adm-surface-hover': '#e6e5f2',
      '--adm-surface-row-hover': '#f7f6fa',
      '--adm-border': '#e0dfec',
      '--adm-border-subtle': '#ecebf4',
    },
    dark: {
      '--adm-bg': '#0e0d16',
      '--adm-surface': '#151422',
      '--adm-surface-subtle': '#1d1c2e',
      '--adm-surface-hover': '#26243b',
      '--adm-surface-row-hover': '#191829',
      '--adm-border': '#2d2b45',
      '--adm-border-subtle': '#212036',
    },
  },
]

export const ADMIN_ACCENT_PRESETS: AdminAccentPreset[] = [
  {
    id: 'nys',
    name: 'Magenta NyS',
    description: 'Marca original',
    previewColor: '#ce1156',
    light: {
      '--adm-brand': '#ce1156',
      '--adm-brand-hover': '#b00e49',
      '--adm-brand-active': '#940b3d',
      '--adm-brand-foreground': '#ffffff',
      '--adm-brand-text': '#b00e49',
      '--adm-brand-tint': '#fdf2f6',
      '--adm-brand-tint-ink': '#a60d45',
      '--adm-brand-tint-border': '#f7c6d8',
      '--adm-focus-ring': '#ce1156',
    },
    dark: {
      '--adm-brand': '#ce1156',
      '--adm-brand-hover': '#e01b63',
      '--adm-brand-active': '#b00e49',
      '--adm-brand-foreground': '#ffffff',
      '--adm-brand-text': '#f4729b',
      '--adm-brand-tint': '#2a121b',
      '--adm-brand-tint-ink': '#f9a8c3',
      '--adm-brand-tint-border': '#5c2036',
      '--adm-focus-ring': '#f4729b',
    },
  },
  {
    id: 'blue',
    name: 'Azul Ejecutivo',
    description: 'Azul & Blanco clásico',
    previewColor: '#1d4ed8',
    light: {
      '--adm-brand': '#1d4ed8',
      '--adm-brand-hover': '#1e40af',
      '--adm-brand-active': '#1e3a8a',
      '--adm-brand-foreground': '#ffffff',
      '--adm-brand-text': '#1d4ed8',
      '--adm-brand-tint': '#eff6ff',
      '--adm-brand-tint-ink': '#1e40af',
      '--adm-brand-tint-border': '#bfdbfe',
      '--adm-focus-ring': '#1d4ed8',
    },
    dark: {
      '--adm-brand': '#2563eb',
      '--adm-brand-hover': '#3b82f6',
      '--adm-brand-active': '#1d4ed8',
      '--adm-brand-foreground': '#ffffff',
      '--adm-brand-text': '#60a5fa',
      '--adm-brand-tint': '#172554',
      '--adm-brand-tint-ink': '#93c5fd',
      '--adm-brand-tint-border': '#1e3a8a',
      '--adm-focus-ring': '#60a5fa',
    },
  },
  {
    id: 'ocean',
    name: 'Azul Océano',
    description: 'Fresco y claro',
    previewColor: '#0284c7',
    light: {
      '--adm-brand': '#0284c7',
      '--adm-brand-hover': '#0369a1',
      '--adm-brand-active': '#075985',
      '--adm-brand-foreground': '#ffffff',
      '--adm-brand-text': '#0369a1',
      '--adm-brand-tint': '#f0f9ff',
      '--adm-brand-tint-ink': '#0369a1',
      '--adm-brand-tint-border': '#bae6fd',
      '--adm-focus-ring': '#0284c7',
    },
    dark: {
      '--adm-brand': '#0284c7',
      '--adm-brand-hover': '#0ea5e9',
      '--adm-brand-active': '#0369a1',
      '--adm-brand-foreground': '#ffffff',
      '--adm-brand-text': '#38bdf8',
      '--adm-brand-tint': '#082f49',
      '--adm-brand-tint-ink': '#7dd3fc',
      '--adm-brand-tint-border': '#0c4a6e',
      '--adm-focus-ring': '#38bdf8',
    },
  },
  {
    id: 'emerald',
    name: 'Esmeralda',
    description: 'Verde financiero',
    previewColor: '#059669',
    light: {
      '--adm-brand': '#059669',
      '--adm-brand-hover': '#047857',
      '--adm-brand-active': '#065f46',
      '--adm-brand-foreground': '#ffffff',
      '--adm-brand-text': '#047857',
      '--adm-brand-tint': '#ecfdf5',
      '--adm-brand-tint-ink': '#047857',
      '--adm-brand-tint-border': '#a7f3d0',
      '--adm-focus-ring': '#059669',
    },
    dark: {
      '--adm-brand': '#059669',
      '--adm-brand-hover': '#10b981',
      '--adm-brand-active': '#047857',
      '--adm-brand-foreground': '#ffffff',
      '--adm-brand-text': '#34d399',
      '--adm-brand-tint': '#022c22',
      '--adm-brand-tint-ink': '#6ee7b7',
      '--adm-brand-tint-border': '#064e3b',
      '--adm-focus-ring': '#34d399',
    },
  },
  {
    id: 'indigo',
    name: 'Índigo',
    description: 'Elegante y técnico',
    previewColor: '#4f46e5',
    light: {
      '--adm-brand': '#4f46e5',
      '--adm-brand-hover': '#4338ca',
      '--adm-brand-active': '#3730a3',
      '--adm-brand-foreground': '#ffffff',
      '--adm-brand-text': '#4338ca',
      '--adm-brand-tint': '#eef2ff',
      '--adm-brand-tint-ink': '#4338ca',
      '--adm-brand-tint-border': '#c7d2fe',
      '--adm-focus-ring': '#4f46e5',
    },
    dark: {
      '--adm-brand': '#4f46e5',
      '--adm-brand-hover': '#6366f1',
      '--adm-brand-active': '#4338ca',
      '--adm-brand-foreground': '#ffffff',
      '--adm-brand-text': '#818cf8',
      '--adm-brand-tint': '#1e1b4b',
      '--adm-brand-tint-ink': '#a5b4fc',
      '--adm-brand-tint-border': '#312e81',
      '--adm-focus-ring': '#818cf8',
    },
  },
  {
    id: 'amber',
    name: 'Terracota / Ámbar',
    description: 'Cálido y distinguido',
    previewColor: '#b45309',
    light: {
      '--adm-brand': '#b45309',
      '--adm-brand-hover': '#92400e',
      '--adm-brand-active': '#78350f',
      '--adm-brand-foreground': '#ffffff',
      '--adm-brand-text': '#92400e',
      '--adm-brand-tint': '#fffbeb',
      '--adm-brand-tint-ink': '#92400e',
      '--adm-brand-tint-border': '#fde68a',
      '--adm-focus-ring': '#b45309',
    },
    dark: {
      '--adm-brand': '#d97706',
      '--adm-brand-hover': '#f59e0b',
      '--adm-brand-active': '#b45309',
      '--adm-brand-foreground': '#ffffff',
      '--adm-brand-text': '#fbbf24',
      '--adm-brand-tint': '#2d1b06',
      '--adm-brand-tint-ink': '#fcd34d',
      '--adm-brand-tint-border': '#5c370b',
      '--adm-focus-ring': '#fbbf24',
    },
  },
  {
    id: 'graphite',
    name: 'Grafito Sobrio',
    description: 'Minimalista monocromo',
    previewColor: '#334155',
    light: {
      '--adm-brand': '#334155',
      '--adm-brand-hover': '#1e293b',
      '--adm-brand-active': '#0f172a',
      '--adm-brand-foreground': '#ffffff',
      '--adm-brand-text': '#334155',
      '--adm-brand-tint': '#f1f5f9',
      '--adm-brand-tint-ink': '#1e293b',
      '--adm-brand-tint-border': '#cbd5e1',
      '--adm-focus-ring': '#334155',
    },
    dark: {
      '--adm-brand': '#475569',
      '--adm-brand-hover': '#64748b',
      '--adm-brand-active': '#334155',
      '--adm-brand-foreground': '#ffffff',
      '--adm-brand-text': '#cbd5e1',
      '--adm-brand-tint': '#1e293b',
      '--adm-brand-tint-ink': '#e2e8f0',
      '--adm-brand-tint-border': '#334155',
      '--adm-focus-ring': '#cbd5e1',
    },
  },
]

export function normalizeThemePreferences(raw: unknown): AdminThemePreferences {
  if (!raw || typeof raw !== 'object') {
    return { ...DEFAULT_ADMIN_THEME_PREFS }
  }
  const obj = raw as Record<string, unknown>
  const bg = ADMIN_BG_PRESETS.some((p) => p.id === obj.bg)
    ? (obj.bg as AdminBgPresetId)
    : DEFAULT_ADMIN_THEME_PREFS.bg
  const accent = ADMIN_ACCENT_PRESETS.some((p) => p.id === obj.accent)
    ? (obj.accent as AdminAccentPresetId)
    : DEFAULT_ADMIN_THEME_PREFS.accent
  return { bg, accent }
}

export function getAdminThemeCssVars(
  prefs: AdminThemePreferences,
  isDark: boolean
): React.CSSProperties {
  const bgPreset = ADMIN_BG_PRESETS.find((p) => p.id === prefs.bg) ?? ADMIN_BG_PRESETS[0]
  const accentPreset =
    ADMIN_ACCENT_PRESETS.find((p) => p.id === prefs.accent) ?? ADMIN_ACCENT_PRESETS[0]
  const mode = isDark ? 'dark' : 'light'

  return {
    ...bgPreset[mode],
    ...accentPreset[mode],
  } as React.CSSProperties
}
