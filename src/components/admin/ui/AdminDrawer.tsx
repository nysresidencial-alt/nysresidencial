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
  /** Franja fija bajo el header (por ejemplo, pestañas de navegación del formulario). */
  subheader?: React.ReactNode
  footer?: React.ReactNode
  children: React.ReactNode
  size?: 'md' | 'wide'
  /** Alternativa reversible: 'drawer' (panel lateral amplio) o 'modal' (modal clásico centrado). */
  presentation?: 'drawer' | 'modal'
  className?: string
  bodyClassName?: string
}

/**
 * Panel lateral amplio (65–75% en escritorio, 100% bajo 1024px) con header y footer fijos.
 * Admite presentation="modal" como alternativa reversible dentro del mismo portal .admin-shell.
 */
export function AdminDrawer({
  open,
  onOpenChange,
  onBeforeClose,
  title,
  subtitle,
  headerActions,
  subheader,
  footer,
  children,
  size = 'wide',
  presentation = 'drawer',
  className,
  bodyClassName,
}: AdminDrawerProps) {
  const portalContainer = useAdminPortalContainer()

  const handleOpenChange = (
    nextOpen: boolean,
    eventDetails?: { reason?: string; event?: Event }
  ) => {
    if (!nextOpen) {
      const target = eventDetails?.event?.target as HTMLElement | null
      if (
        eventDetails?.reason === 'outside-press' &&
        target &&
        (target.closest('[data-admin-nested-overlay]') ||
          target.closest('[class*="z-[9999]"]'))
      ) {
        return
      }
      if (
        eventDetails?.reason === 'escape-key' &&
        typeof document !== 'undefined' &&
        (document.querySelector('[data-admin-nested-overlay]') ||
          document.querySelector('[class*="z-[9999]"]'))
      ) {
        return
      }
      if (onBeforeClose && !onBeforeClose()) {
        return
      }
    }
    onOpenChange(nextOpen)
  }

  const isModal = presentation === 'modal'

  return (
    <BaseDialog.Root open={open} onOpenChange={handleOpenChange}>
      <BaseDialog.Portal container={portalContainer}>
        <BaseDialog.Backdrop className="adm-animate-fade fixed inset-0 z-[55] bg-[var(--adm-backdrop)] backdrop-blur-[1px]" />
        <BaseDialog.Viewport
          className={cn(
            'fixed inset-0 z-[55] flex',
            isModal ? 'items-center justify-center p-3 sm:p-4' : 'justify-end'
          )}
        >
          <BaseDialog.Popup
            className={cn(
              'flex w-full flex-col overflow-hidden bg-[var(--adm-surface)] text-[var(--adm-ink)] outline-none',
              isModal
                ? 'adm-animate-dialog max-h-[92vh] max-w-4xl rounded-[var(--adm-radius-lg)] border border-[var(--adm-border)] shadow-[var(--adm-shadow-md)]'
                : cn(
                    'adm-animate-drawer h-dvh border-l border-[var(--adm-border)] shadow-[var(--adm-shadow-drawer)]',
                    size === 'wide'
                      ? 'lg:w-[76vw] xl:w-[70vw] xl:min-w-[760px] xl:max-w-[1060px]'
                      : 'lg:w-[540px] xl:w-[620px]'
                  ),
              className
            )}
          >
            {/* Header fijo */}
            <div className="flex shrink-0 flex-wrap items-start justify-between gap-3 border-b border-[var(--adm-border)] bg-[var(--adm-surface)] px-5 py-3.5 sm:px-6">
              <div className="min-w-0 flex-1">
                <BaseDialog.Title className="text-[17px] font-bold leading-snug tracking-[-0.015em] text-[var(--adm-ink)]">
                  {title}
                </BaseDialog.Title>
                {subtitle && (
                  <BaseDialog.Description className="mt-0.5 text-[13px] text-[var(--adm-ink-secondary)]">
                    {subtitle}
                  </BaseDialog.Description>
                )}
              </div>

              <div className="flex shrink-0 flex-wrap items-center justify-end gap-1.5">
                {headerActions}
                <AdminButton
                  type="button"
                  variant="ghost"
                  size="icon"
                  aria-label={isModal ? 'Cerrar ventana' : 'Cerrar panel lateral'}
                  onClick={() => handleOpenChange(false)}
                >
                  <X className="size-4" aria-hidden="true" />
                </AdminButton>
              </div>
            </div>

            {/* Subheader fijo opcional (ej. pestañas de edición) */}
            {subheader && (
              <div className="shrink-0 border-b border-[var(--adm-border)] bg-[var(--adm-surface-subtle)] px-5 sm:px-6">
                {subheader}
              </div>
            )}

            {/* Contenido scrollable */}
            <div className={cn('adm-scrollbar flex-1 overflow-y-auto px-5 py-5 sm:px-6', bodyClassName)}>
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
