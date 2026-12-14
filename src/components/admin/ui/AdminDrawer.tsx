'use client'

import React from 'react'
import { Dialog as BaseDialog } from '@base-ui/react/dialog'
import { X } from 'lucide-react'
import { useAdminPortalContainer } from '@/components/admin/AdminThemeProvider'
import { AdminButton } from './AdminButton'
import { cn } from '@/lib/utils'

export interface AdminDrawerProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  /**
   * Callback opcional para interceptar el cierre (Escape, backdrop o botón X)
   * cuando existan cambios sin guardar (isDirty). Devolver false cancela el cierre.
   */
  onBeforeClose?: () => boolean
  title: React.ReactNode
  subtitle?: React.ReactNode
  headerActions?: React.ReactNode
  footer?: React.ReactNode
  children: React.ReactNode
  size?: 'md' | 'wide'
  className?: string
}

/**
 * Panel lateral amplio (65–75% en escritorio, 100% bajo 1024px) con header y footer fijos.
 * Renderizado en portal dentro de .admin-shell para heredar tokens y tema administrativo.
 */
export function AdminDrawer({
  open,
  onOpenChange,
  onBeforeClose,
  title,
  subtitle,
  headerActions,
  footer,
  children,
  size = 'wide',
  className,
}: AdminDrawerProps) {
  const portalContainer = useAdminPortalContainer()

  const handleOpenChange = (nextOpen: boolean) => {
    if (!nextOpen && onBeforeClose && !onBeforeClose()) {
      return
    }
    onOpenChange(nextOpen)
  }

  return (
    <BaseDialog.Root open={open} onOpenChange={handleOpenChange}>
      <BaseDialog.Portal container={portalContainer}>
        <BaseDialog.Backdrop className="adm-animate-fade fixed inset-0 z-[55] bg-[var(--adm-backdrop)] backdrop-blur-[1px]" />
        <BaseDialog.Viewport className="fixed inset-0 z-[55] flex justify-end">
          <BaseDialog.Popup
            className={cn(
              'adm-animate-drawer flex h-dvh w-full flex-col overflow-hidden',
              'border-l border-[var(--adm-border)] bg-[var(--adm-surface)] text-[var(--adm-ink)]',
              'shadow-[var(--adm-shadow-drawer)] outline-none',
              size === 'wide'
                ? 'lg:w-[76vw] xl:w-[70vw] xl:min-w-[760px] xl:max-w-[1060px]'
                : 'lg:w-[540px] xl:w-[620px]',
              className
            )}
          >
            {/* Header fijo */}
            <div className="flex shrink-0 items-start justify-between gap-4 border-b border-[var(--adm-border)] bg-[var(--adm-surface)] px-5 py-3.5 sm:px-6">
              <div className="min-w-0 flex-1">
                <BaseDialog.Title className="adm-section-title truncate">
                  {title}
                </BaseDialog.Title>
                {subtitle && (
                  <BaseDialog.Description className="mt-0.5 text-[13px] text-[var(--adm-ink-secondary)]">
                    {subtitle}
                  </BaseDialog.Description>
                )}
              </div>

              <div className="flex shrink-0 items-center gap-2">
                {headerActions}
                <AdminButton
                  type="button"
                  variant="ghost"
                  size="icon"
                  aria-label="Cerrar panel lateral"
                  onClick={() => handleOpenChange(false)}
                >
                  <X className="size-4" aria-hidden="true" />
                </AdminButton>
              </div>
            </div>

            {/* Contenido scrollable */}
            <div className="adm-scrollbar flex-1 overflow-y-auto px-5 py-4 sm:px-6">
              {children}
            </div>

            {/* Footer fijo */}
            {footer && (
              <div className="flex shrink-0 flex-wrap items-center justify-between gap-3 border-t border-[var(--adm-border)] bg-[var(--adm-surface-subtle)] px-5 py-3 sm:px-6">
                {footer}
              </div>
            )}
          </BaseDialog.Popup>
        </BaseDialog.Viewport>
      </BaseDialog.Portal>
    </BaseDialog.Root>
  )
}
