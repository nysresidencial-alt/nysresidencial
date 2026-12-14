'use client'

import React from 'react'
import { cn } from '@/lib/utils'

export interface AdminSelectProps extends React.SelectHTMLAttributes<HTMLSelectElement> {
  containerClassName?: string
}

export const AdminSelect = React.forwardRef<HTMLSelectElement, AdminSelectProps>(
  function AdminSelect({ className, containerClassName, children, ...props }, ref) {
    return (
      <div className={cn('relative w-full', containerClassName)}>
        <select
          ref={ref}
          data-slot="admin-select"
          className={cn(
            'adm-focus-ring h-9 w-full rounded-[var(--adm-radius-md)] border border-[var(--adm-border-control)]',
            'bg-[var(--adm-surface)] px-3 text-[14px] text-[var(--adm-ink)]',
            'transition-[border-color,background-color] duration-150 cursor-pointer',
            'hover:border-[var(--adm-border-control-hover)] focus-visible:border-[var(--adm-focus-ring)]',
            'disabled:cursor-not-allowed disabled:opacity-60 disabled:bg-[var(--adm-surface-subtle)]',
            'aria-invalid:border-[var(--adm-danger-ink)]',
            className
          )}
          {...props}
        >
          {children}
        </select>
      </div>
    )
  }
)
