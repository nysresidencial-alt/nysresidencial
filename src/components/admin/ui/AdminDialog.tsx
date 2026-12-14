'use client'

import React from 'react'
import { Dialog as BaseDialog } from '@base-ui/react/dialog'
import { AlertDialog as BaseAlertDialog } from '@base-ui/react/alert-dialog'
import { AlertTriangle, X } from 'lucide-react'
import { useAdminPortalContainer } from '@/components/admin/AdminThemeProvider'
import { AdminButton } from './AdminButton'
import { cn } from '@/lib/utils'

export interface AdminDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  title: string
  description?: string
  children: React.ReactNode
  footer?: React.ReactNode
  size?: 'sm' | 'md' | 'lg'
  className?: string
}

const dialogSizeClasses: Record<NonNullable<AdminDialogProps['size']>, string> = {
  sm: 'max-w-md',
  md: 'max-w-xl',
  lg: 'max-w-2xl',
}

/**
 * Diálogo modal accesible (WCAG 2.2 AA: role="dialog", aria-modal, focus trap, Escape)
 * renderizado mediante portal dentro de .admin-shell para heredar tema y tokens.
 */
export function AdminDialog({
  open,
  onOpenChange,
  title,
  description,
  children,
  footer,
  size = 'md',
  className,
}: AdminDialogProps) {
  const portalContainer = useAdminPortalContainer()

  return (
    <BaseDialog.Root open={open} onOpenChange={onOpenChange}>
      <BaseDialog.Portal container={portalContainer}>
        <BaseDialog.Backdrop className="adm-animate-fade fixed inset-0 z-[60] bg-[var(--adm-backdrop)] backdrop-blur-[2px]" />
        <BaseDialog.Viewport className="fixed inset-0 z-[60] flex items-center justify-center p-4">
          <BaseDialog.Popup
            className={cn(
              'adm-animate-dialog flex max-h-[90dvh] w-full flex-col overflow-hidden',
              'rounded-[var(--adm-radius-lg)] border border-[var(--adm-border)]',
              'bg-[var(--adm-surface)] text-[var(--adm-ink)] shadow-[var(--adm-shadow-md)] outline-none',
              dialogSizeClasses[size],
              className
            )}
          >
            <div className="flex shrink-0 items-start justify-between gap-4 border-b border-[var(--adm-border)] px-5 py-4">
              <div className="min-w-0">
                <BaseDialog.Title className="adm-section-title truncate">
                  {title}
                </BaseDialog.Title>
                {description && (
                  <BaseDialog.Description className="mt-1 text-[13px] text-[var(--adm-ink-secondary)]">
                    {description}
                  </BaseDialog.Description>
                )}
              </div>
              <BaseDialog.Close
                render={
                  <AdminButton
                    type="button"
                    variant="ghost"
                    size="icon"
                    aria-label="Cerrar ventana"
                  >
                    <X className="size-4" aria-hidden="true" />
                  </AdminButton>
                }
              />
            </div>

            <div className="adm-scrollbar flex-1 overflow-y-auto px-5 py-4 text-[14px]">
              {children}
            </div>

            {footer && (
              <div className="flex shrink-0 items-center justify-end gap-2 border-t border-[var(--adm-border)] bg-[var(--adm-surface-subtle)] px-5 py-3">
                {footer}
              </div>
            )}
          </BaseDialog.Popup>
        </BaseDialog.Viewport>
      </BaseDialog.Portal>
    </BaseDialog.Root>
  )
}

export interface AdminConfirmDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  title: string
  description: string
  confirmLabel?: string
  cancelLabel?: string
  variant?: 'warning' | 'destructive'
  loading?: boolean
  onConfirm: () => void | Promise<void>
}

/**
 * Diálogo de confirmación accesible para acciones críticas o irreversibles,
 * con foco inicial seguro en Cancelar y portal aislado en .admin-shell.
 */
export function AdminConfirmDialog({
  open,
  onOpenChange,
  title,
  description,
  confirmLabel = 'Confirmar',
  cancelLabel = 'Cancelar',
  variant = 'warning',
  loading = false,
  onConfirm,
}: AdminConfirmDialogProps) {
  const portalContainer = useAdminPortalContainer()

  return (
    <BaseAlertDialog.Root open={open} onOpenChange={onOpenChange}>
      <BaseAlertDialog.Portal container={portalContainer}>
        <BaseAlertDialog.Backdrop className="adm-animate-fade fixed inset-0 z-[70] bg-[var(--adm-backdrop)] backdrop-blur-[2px]" />
        <BaseAlertDialog.Viewport className="fixed inset-0 z-[70] flex items-center justify-center p-4">
          <BaseAlertDialog.Popup
            data-admin-nested-overlay="true"
            className={cn(
              'adm-animate-dialog w-full max-w-md overflow-hidden',
              'rounded-[var(--adm-radius-lg)] border border-[var(--adm-border)]',
              'bg-[var(--adm-surface)] text-[var(--adm-ink)] shadow-[var(--adm-shadow-md)] outline-none'
            )}
          >
            <div className="flex items-start gap-3.5 p-5">
              <div
                className={cn(
                  'mt-0.5 flex size-9 shrink-0 items-center justify-center rounded-[var(--adm-radius-md)] border',
                  variant === 'destructive'
                    ? 'border-[var(--adm-danger-border)] bg-[var(--adm-danger-bg)] text-[var(--adm-danger-ink)]'
                    : 'border-[var(--adm-warning-border)] bg-[var(--adm-warning-bg)] text-[var(--adm-warning-ink)]'
                )}
              >
                <AlertTriangle className="size-4" aria-hidden="true" />
              </div>
              <div className="min-w-0 flex-1">
                <BaseAlertDialog.Title className="adm-section-title">
                  {title}
                </BaseAlertDialog.Title>
                <BaseAlertDialog.Description className="mt-1.5 text-[13.5px] leading-relaxed text-[var(--adm-ink-secondary)]">
                  {description}
                </BaseAlertDialog.Description>
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 border-t border-[var(--adm-border)] bg-[var(--adm-surface-subtle)] px-5 py-3">
              <BaseAlertDialog.Close
                render={
                  <AdminButton type="button" variant="secondary" disabled={loading}>
                    {cancelLabel}
                  </AdminButton>
                }
              />
              <AdminButton
                type="button"
                variant={variant === 'destructive' ? 'destructive' : 'primary'}
                loading={loading}
                onClick={onConfirm}
              >
                {confirmLabel}
              </AdminButton>
            </div>
          </BaseAlertDialog.Popup>
        </BaseAlertDialog.Viewport>
      </BaseAlertDialog.Portal>
    </BaseAlertDialog.Root>
  )
}
