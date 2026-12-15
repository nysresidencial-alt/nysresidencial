'use client'

import React from 'react'
import { Button as BaseButton } from '@base-ui/react/button'
import { cva, type VariantProps } from 'class-variance-authority'
import { Loader2 } from 'lucide-react'
import { cn } from '@/lib/utils'

export const adminButtonVariants = cva(
  [
    'adm-focus-ring inline-flex shrink-0 items-center justify-center gap-2 whitespace-nowrap font-semibold select-none cursor-pointer',
    'border border-transparent transition-[background-color,border-color,color,box-shadow,opacity] duration-150',
    'disabled:pointer-events-none disabled:opacity-50 disabled:cursor-not-allowed',
    '[&_svg]:pointer-events-none [&_svg]:shrink-0',
  ].join(' '),
  {
    variants: {
      variant: {
        primary:
          'bg-[var(--adm-brand)] text-[var(--adm-brand-foreground)] hover:bg-[var(--adm-brand-hover)] active:bg-[var(--adm-brand-active)] shadow-[var(--adm-shadow-sm)]',
        secondary:
          'bg-[var(--adm-surface)] text-[var(--adm-ink)] border-[var(--adm-border-control)] hover:bg-[var(--adm-surface-hover)] hover:border-[var(--adm-border-control-hover)] shadow-[var(--adm-shadow-sm)]',
        subtle:
          'bg-[var(--adm-surface-subtle)] text-[var(--adm-ink)] border-[var(--adm-border)] hover:bg-[var(--adm-surface-hover)]',
        ghost:
          'bg-transparent text-[var(--adm-ink-secondary)] hover:bg-[var(--adm-surface-hover)] hover:text-[var(--adm-ink)]',
        destructive:
          'bg-[var(--adm-danger-solid-bg)] text-[var(--adm-danger-solid-ink)] hover:bg-[var(--adm-danger-solid-hover)] shadow-[var(--adm-shadow-sm)]',
        'destructive-ghost':
          'bg-transparent text-[var(--adm-danger-ink)] hover:bg-[var(--adm-danger-bg)]',
      },
      size: {
        sm: 'h-8 px-3 text-[13px] rounded-[var(--adm-radius-sm)] [&_svg]:size-3.5',
        md: 'h-9 px-3.5 text-[13px] rounded-[var(--adm-radius-md)] [&_svg]:size-4',
        lg: 'h-10 px-4 text-[14px] rounded-[var(--adm-radius-md)] [&_svg]:size-4',
        icon: 'size-8 rounded-[var(--adm-radius-sm)] [&_svg]:size-4',
        'icon-md': 'size-9 rounded-[var(--adm-radius-md)] [&_svg]:size-4',
      },
    },
    defaultVariants: {
      variant: 'secondary',
      size: 'md',
    },
  }
)

export interface AdminButtonProps
  extends Omit<BaseButton.Props, 'className'>,
    VariantProps<typeof adminButtonVariants> {
  className?: string
  loading?: boolean
}

export function AdminButton({
  className,
  variant,
  size,
  loading = false,
  disabled,
  children,
  ...props
}: AdminButtonProps) {
  return (
    <BaseButton
      data-slot="admin-button"
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      className={cn(adminButtonVariants({ variant, size }), className)}
      {...props}
    >
      {loading && <Loader2 className="animate-spin" aria-hidden="true" />}
      {children}
    </BaseButton>
  )
}
