'use client'

import React from 'react'
import { ChevronDown } from 'lucide-react'
import { cn } from '@/lib/utils'

export interface AdminSelectProps extends React.SelectHTMLAttributes<HTMLSelectElement> {
  containerClassName?: string
}

export const AdminSelect = React.forwardRef<HTMLSelectElement, AdminSelectProps>(
  function AdminSelect({ className, containerClassName, style, children, ...props }, ref) {
    return (
      <div className={cn('relative w-full', containerClassName)}>
        <select
          ref={ref}
          data-slot="admin-select"
          style={{
            WebkitAppearance: 'none',
            MozAppearance: 'none',
            appearance: 'none',
            ...style,
          }}
          className={cn(
            'adm-focus-ring h-9 w-full appearance-none rounded-[var(--adm-radius-md)] border border-[var(--adm-border-control)]',
            'bg-[var(--adm-surface)] pl-3 pr-8 text-[14px] text-[var(--adm-ink)]',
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
        <ChevronDown
          aria-hidden="true"
          className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 size-4 text-[var(--adm-ink-secondary)]"
        />
      </div>
    )
  }
)
