'use client'

import React, { useEffect, useRef, useState } from 'react'
import { Check, Palette, RotateCcw, Sun, Moon, X } from 'lucide-react'
import { cn } from '@/lib/utils'
import { useAdminTheme } from '@/components/admin/AdminThemeProvider'
import {
  ADMIN_ACCENT_PRESETS,
  ADMIN_BG_PRESETS,
  AdminAccentPresetId,
  AdminBgPresetId,
  DEFAULT_ADMIN_THEME_PREFS,
} from '@/lib/admin-theme-presets'
import { saveMyThemePreferences } from '@/app/admin/theme-actions'

interface ProfileThemePickerProps {
  open: boolean
  onClose: () => void
  anchorClassName?: string
}

export function ProfileThemePicker({
  open,
  onClose,
  anchorClassName,
}: ProfileThemePickerProps) {
  const { adminTheme, toggleAdminTheme, themePrefs, setThemePrefs } = useAdminTheme()
  const panelRef = useRef<HTMLDivElement | null>(null)
  const [savingState, setSavingState] = useState<'idle' | 'saving' | 'saved' | 'error'>('idle')

  useEffect(() => {
    if (!open) return
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
    }
    const handleClickOutside = (e: MouseEvent) => {
      if (panelRef.current && !panelRef.current.contains(e.target as Node)) {
        onClose()
      }
    }
    document.addEventListener('keydown', handleKeyDown)
    const timer = setTimeout(() => {
      document.addEventListener('mousedown', handleClickOutside)
    }, 0)
    return () => {
      clearTimeout(timer)
      document.removeEventListener('keydown', handleKeyDown)
      document.removeEventListener('mousedown', handleClickOutside)
    }
  }, [open, onClose])

  if (!open) return null

  const isDark = adminTheme === 'dark'
  const isCustom =
    themePrefs.bg !== DEFAULT_ADMIN_THEME_PREFS.bg ||
    themePrefs.accent !== DEFAULT_ADMIN_THEME_PREFS.accent

  async function applyPrefs(nextBg: AdminBgPresetId, nextAccent: AdminAccentPresetId) {
    const next = { bg: nextBg, accent: nextAccent }
    setThemePrefs(next)
    setSavingState('saving')
    const res = await saveMyThemePreferences(next)
    if (res.success) {
      setSavingState('saved')
      setTimeout(() => setSavingState('idle'), 1600)
    } else {
      setSavingState('error')
    }
  }

  return (
    <div
      ref={panelRef}
      role="dialog"
      aria-label="Personalizar colores del panel"
      className={cn(
        'z-50 w-[290px] rounded-[var(--adm-radius-lg)] bg-[var(--adm-surface)] border border-[var(--adm-border)] shadow-[var(--adm-shadow-md)] p-3.5 space-y-3.5',
        anchorClassName
      )}
    >
      {/* Header */}
      <div className="flex items-center justify-between gap-2 pb-2 border-b border-[var(--adm-border-subtle)]">
        <div className="flex items-center gap-1.5 min-w-0">
          <Palette className="size-4 text-[var(--adm-brand-text)] shrink-0" aria-hidden="true" />
          <span className="text-[13px] font-semibold text-[var(--adm-ink)] truncate">
            Colores del perfil
          </span>
        </div>
        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            onClick={toggleAdminTheme}
            title={isDark ? 'Cambiar a modo claro' : 'Cambiar a modo oscuro'}
            className="adm-focus-ring inline-flex items-center gap-1 h-7 px-2 rounded-[var(--adm-radius-sm)] text-[11px] font-medium border border-[var(--adm-border)] bg-[var(--adm-surface-subtle)] hover:bg-[var(--adm-surface-hover)] text-[var(--adm-ink)] cursor-pointer transition-colors"
          >
            {isDark ? (
              <>
                <Sun className="size-3.5 text-[var(--adm-warning-ink)]" aria-hidden="true" />
                <span>Claro</span>
              </>
            ) : (
              <>
                <Moon className="size-3.5 text-[var(--adm-ink-secondary)]" aria-hidden="true" />
                <span>Oscuro</span>
              </>
            )}
          </button>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar selector de colores"
            className="adm-focus-ring inline-flex size-7 items-center justify-center rounded-[var(--adm-radius-sm)] text-[var(--adm-ink-secondary)] hover:text-[var(--adm-ink)] hover:bg-[var(--adm-surface-hover)] cursor-pointer transition-colors"
          >
            <X className="size-3.5" aria-hidden="true" />
          </button>
        </div>
      </div>

      {/* Color de fondo */}
      <div className="space-y-1.5">
        <div className="text-[11px] font-semibold uppercase tracking-wider text-[var(--adm-ink-muted)]">
          Color de fondo ({isDark ? 'Oscuro' : 'Claro'})
        </div>
        <div className="grid grid-cols-1 gap-1">
          {ADMIN_BG_PRESETS.map((preset) => {
            const active = themePrefs.bg === preset.id
            const swatch = isDark ? preset.previewDark : preset.previewLight
            return (
              <button
                key={preset.id}
                type="button"
                onClick={() => applyPrefs(preset.id, themePrefs.accent)}
                className={cn(
                  'adm-focus-ring flex items-center gap-2.5 w-full px-2 py-1.5 rounded-[var(--adm-radius-sm)] text-left transition-colors cursor-pointer border',
                  active
                    ? 'bg-[var(--adm-brand-tint)] border-[var(--adm-brand-tint-border)] text-[var(--adm-ink)]'
                    : 'bg-transparent border-transparent hover:bg-[var(--adm-surface-hover)] text-[var(--adm-ink)]'
                )}
              >
                <span
                  className="size-5 rounded-full border border-[var(--adm-border-control)] shrink-0 shadow-xs"
                  style={{
                    background: `linear-gradient(135deg, ${preset.previewLight} 50%, ${preset.previewDark} 50%)`,
                  }}
                  title={`${preset.name} (${swatch})`}
                />
                <span className="min-w-0 flex-1">
                  <span className="block text-[12px] font-medium leading-tight truncate">
                    {preset.name}
                  </span>
                  <span className="block text-[10px] text-[var(--adm-ink-muted)] truncate">
                    {preset.description}
                  </span>
                </span>
                {active && (
                  <Check className="size-3.5 text-[var(--adm-brand-text)] shrink-0" aria-hidden="true" />
                )}
              </button>
            )
          })}
        </div>
      </div>

      {/* Color de realce */}
      <div className="space-y-1.5">
        <div className="text-[11px] font-semibold uppercase tracking-wider text-[var(--adm-ink-muted)]">
          Color de realce
        </div>
        <div className="grid grid-cols-7 gap-1.5">
          {ADMIN_ACCENT_PRESETS.map((preset) => {
            const active = themePrefs.accent === preset.id
            return (
              <button
                key={preset.id}
                type="button"
                onClick={() => applyPrefs(themePrefs.bg, preset.id)}
                title={`${preset.name} — ${preset.description}`}
                aria-label={`${preset.name}: ${preset.description}`}
                className={cn(
                  'adm-focus-ring relative size-8 rounded-full flex items-center justify-center cursor-pointer transition-transform hover:scale-105',
                  active && 'ring-2 ring-offset-2 ring-[var(--adm-ink)] ring-offset-[var(--adm-surface)]'
                )}
                style={{ backgroundColor: preset.previewColor }}
              >
                {active && <Check className="size-3.5 text-white drop-shadow-xs" aria-hidden="true" />}
              </button>
            )
          })}
        </div>
        <div className="text-[11px] text-[var(--adm-ink-secondary)]">
          {ADMIN_ACCENT_PRESETS.find((p) => p.id === themePrefs.accent)?.name} —{' '}
          <span className="text-[var(--adm-ink-muted)]">
            {ADMIN_ACCENT_PRESETS.find((p) => p.id === themePrefs.accent)?.description}
          </span>
        </div>
      </div>

      {/* Footer */}
      <div className="flex items-center justify-between pt-2 border-t border-[var(--adm-border-subtle)] text-[11px]">
        <span className="text-[var(--adm-ink-muted)]">
          {savingState === 'saving' && 'Guardando...'}
          {savingState === 'saved' && 'Guardado en tu perfil'}
          {savingState === 'error' && 'Error al guardar'}
          {savingState === 'idle' && 'Se guarda en tu perfil'}
        </span>
        {isCustom && (
          <button
            type="button"
            onClick={() => applyPrefs(DEFAULT_ADMIN_THEME_PREFS.bg, DEFAULT_ADMIN_THEME_PREFS.accent)}
            className="adm-focus-ring inline-flex items-center gap-1 font-medium text-[var(--adm-brand-text)] hover:underline cursor-pointer"
          >
            <RotateCcw className="size-3" aria-hidden="true" />
            <span>Restablecer</span>
          </button>
        )}
      </div>
    </div>
  )
}
