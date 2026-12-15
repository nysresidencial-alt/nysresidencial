'use client'

import React from 'react'
import { Popover as BasePopover } from '@base-ui/react/popover'
import { useAdminPortalContainer } from '@/components/admin/AdminThemeProvider'
import { cn } from '@/lib/utils'

export interface AdminPopoverProps {
  trigger: React.ReactElement
  children: React.ReactNode
  open?: boolean
  onOpenChange?: (open: boolean) => void
  side?: 'top' | 'right' | 'bottom' | 'left'
  align?: 'start' | 'center' | 'end'
  sideOffset?: number
  className?: string
}

/**
 * Popover en portal dentro de .admin-shell.
 * Escapa contenedores overflow-x-auto / overflow-hidden y hereda data-admin-theme.
 */
export function AdminPopover({
  trigger,
  children,
  open,
  onOpenChange,
  side = 'bottom',
  align = 'end',
  sideOffset = 6,
  className,
}: AdminPopoverProps) {
  const portalContainer = useAdminPortalContainer()

  return (
    <BasePopover.Root open={open} onOpenChange={onOpenChange}>
      <BasePopover.Trigger render={trigger} />
      <BasePopover.Portal container={portalContainer}>
        <BasePopover.Positioner side={side} align={align} sideOffset={sideOffset} className="z-[60]">
          <BasePopover.Popup
            className={cn(
              'adm-animate-popover min-w-[200px] rounded-[var(--adm-radius-lg)]',
              'border border-[var(--adm-border)] bg-[var(--adm-surface)] p-1.5',
              'text-[13px] text-[var(--adm-ink)] shadow-[var(--adm-shadow-md)] outline-none',
              className
            )}
          >
            {children}
          </BasePopover.Popup>
        </BasePopover.Positioner>
      </BasePopover.Portal>
    </BasePopover.Root>
  )
}
