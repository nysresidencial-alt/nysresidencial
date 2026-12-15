'use client'

import React from 'react'
import { cva, type VariantProps } from 'class-variance-authority'
import { cn } from '@/lib/utils'

const adminBadgeVariants = cva(
  [
    'inline-flex items-center gap-1.5 whitespace-nowrap font-semibold border',
    'rounded-[var(--adm-radius-sm)] px-2 py-0.5 text-[12px] leading-[1.25]',
  ].join(' '),
  {
    variants: {
      tone: {
        neutral:
          'bg-[var(--adm-neutral-bg)] text-[var(--adm-neutral-ink)] border-[var(--adm-neutral-border)]',
        brand:
          'bg-[var(--adm-brand-tint)] text-[var(--adm-brand-tint-ink)] border-[var(--adm-brand-tint-border)]',
        success:
          'bg-[var(--adm-success-bg)] text-[var(--adm-success-ink)] border-[var(--adm-success-border)]',
        warning:
          'bg-[var(--adm-warning-bg)] text-[var(--adm-warning-ink)] border-[var(--adm-warning-border)]',
        danger:
          'bg-[var(--adm-danger-bg)] text-[var(--adm-danger-ink)] border-[var(--adm-danger-border)]',
        info:
          'bg-[var(--adm-info-bg)] text-[var(--adm-info-ink)] border-[var(--adm-info-border)]',
        purple:
          'bg-[var(--adm-purple-bg)] text-[var(--adm-purple-ink)] border-[var(--adm-purple-border)]',
      },
      shape: {
        soft: 'rounded-[var(--adm-radius-sm)]',
        pill: 'rounded-[var(--adm-radius-full)] px-2.5',
      },
    },
    defaultVariants: {
      tone: 'neutral',
      shape: 'soft',
    },
  }
)

const dotColorByTone: Record<NonNullable<VariantProps<typeof adminBadgeVariants>['tone']>, string> = {
  neutral: 'bg-[var(--adm-neutral-dot)]',
  brand: 'bg-[var(--adm-brand)]',
  success: 'bg-[var(--adm-success-dot)]',
  warning: 'bg-[var(--adm-warning-dot)]',
  danger: 'bg-[var(--adm-danger-dot)]',
  info: 'bg-[var(--adm-info-dot)]',
  purple: 'bg-[var(--adm-purple-dot)]',
}

export interface AdminBadgeProps
  extends React.HTMLAttributes<HTMLSpanElement>,
    VariantProps<typeof adminBadgeVariants> {
  dot?: boolean
}

export function AdminBadge({
  className,
  tone = 'neutral',
  shape,
  dot = false,
  children,
  ...props
}: AdminBadgeProps) {
  const resolvedTone = tone ?? 'neutral'
  return (
    <span
      data-slot="admin-badge"
      className={cn(adminBadgeVariants({ tone: resolvedTone, shape }), className)}
      {...props}
    >
      {dot && (
        <span
          aria-hidden="true"
          className={cn('size-1.5 rounded-full shrink-0', dotColorByTone[resolvedTone])}
        />
      )}
      {children}
    </span>
  )
}
