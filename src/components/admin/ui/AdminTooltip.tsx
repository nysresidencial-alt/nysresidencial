'use client'

import React from 'react'
import { Tooltip as BaseTooltip } from '@base-ui/react/tooltip'
import { useAdminPortalContainer } from '@/components/admin/AdminThemeProvider'
import { cn } from '@/lib/utils'

export function AdminTooltipProvider({
  children,
  delay = 250,
}: {
  children: React.ReactNode
  delay?: number
}) {
  return <BaseTooltip.Provider delay={delay}>{children}</BaseTooltip.Provider>
}

export interface AdminTooltipProps {
  content: React.ReactNode
  children: React.ReactElement
  side?: 'top' | 'right' | 'bottom' | 'left'
  sideOffset?: number
  disabled?: boolean
  className?: string
}

/**
 * Tooltip accesible (hover + focus-visible) renderizado dentro de .admin-shell
 * para heredar tokens y tema administrativo sin recortes por overflow.
 */
export function AdminTooltip({
  content,
  children,
  side = 'top',
  sideOffset = 8,
  disabled = false,
  className,
}: AdminTooltipProps) {
  const portalContainer = useAdminPortalContainer()

  if (disabled || !content) {
    return children
  }

  return (
    <BaseTooltip.Root>
      <BaseTooltip.Trigger render={children} />
      <BaseTooltip.Portal container={portalContainer}>
        <BaseTooltip.Positioner side={side} sideOffset={sideOffset} className="z-[80]">
          <BaseTooltip.Popup
            className={cn(
              'adm-animate-popover pointer-events-none select-none',
              'rounded-[var(--adm-radius-sm)] border border-[var(--adm-border)]',
              'bg-[var(--adm-surface)] px-2.5 py-1.5 text-[12px] font-medium text-[var(--adm-ink)]',
              'shadow-[var(--adm-shadow-md)] whitespace-nowrap',
              className
            )}
          >
            {content}
          </BaseTooltip.Popup>
        </BaseTooltip.Positioner>
      </BaseTooltip.Portal>
    </BaseTooltip.Root>
  )
}
