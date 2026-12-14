'use client'

import React from 'react'
import { Search, X } from 'lucide-react'
import { cn } from '@/lib/utils'

const baseControlClasses = [
  'adm-focus-ring w-full rounded-[var(--adm-radius-md)] border border-[var(--adm-border-control)]',
  'bg-[var(--adm-surface)] text-[var(--adm-ink)] text-[14px] leading-[1.4]',
  'placeholder:text-[var(--adm-ink-muted)]',
  'transition-[border-color,background-color,box-shadow] duration-150',
  'hover:border-[var(--adm-border-control-hover)]',
  'focus-visible:border-[var(--adm-focus-ring)]',
  'disabled:cursor-not-allowed disabled:opacity-60 disabled:bg-[var(--adm-surface-subtle)]',
  'aria-invalid:border-[var(--adm-danger-ink)]',
].join(' ')

export type AdminInputProps = React.InputHTMLAttributes<HTMLInputElement>

export const AdminInput = React.forwardRef<HTMLInputElement, AdminInputProps>(
  function AdminInput({ className, ...props }, ref) {
    return (
      <input
        ref={ref}
        data-slot="admin-input"
        className={cn(baseControlClasses, 'h-9 px-3', className)}
        {...props}
      />
    )
  }
)

export type AdminTextareaProps = React.TextareaHTMLAttributes<HTMLTextAreaElement>

export const AdminTextarea = React.forwardRef<HTMLTextAreaElement, AdminTextareaProps>(
  function AdminTextarea({ className, ...props }, ref) {
    return (
      <textarea
        ref={ref}
        data-slot="admin-textarea"
        className={cn(baseControlClasses, 'min-h-[84px] px-3 py-2 resize-y', className)}
        {...props}
      />
    )
  }
)

export interface AdminSearchInputProps
  extends Omit<React.InputHTMLAttributes<HTMLInputElement>, 'value' | 'onChange'> {
  value: string
  onChange: (value: string) => void
  onClear?: () => void
  shortcutHint?: string
  containerClassName?: string
}

export const AdminSearchInput = React.forwardRef<HTMLInputElement, AdminSearchInputProps>(
  function AdminSearchInput(
    {
      value,
      onChange,
      onClear,
      shortcutHint,
      containerClassName,
      className,
      placeholder = 'Buscar...',
      'aria-label': ariaLabel = 'Buscar registros',
      ...props
    },
    ref
  ) {
    return (
      <div className={cn('relative flex items-center w-full', containerClassName)}>
        <Search
          aria-hidden="true"
          className="pointer-events-none absolute left-3 size-4 text-[var(--adm-ink-muted)]"
        />
        <input
          ref={ref}
          type="search"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder={placeholder}
          aria-label={ariaLabel}
          data-slot="admin-search-input"
          className={cn(
            baseControlClasses,
            'h-9 pl-9 pr-14 [&::-webkit-search-cancel-button]:hidden',
            className
          )}
          {...props}
        />
        <div className="absolute right-2 flex items-center gap-1">
          {value ? (
            <button
              type="button"
              onClick={() => {
                onChange('')
                onClear?.()
              }}
              aria-label="Limpiar búsqueda"
              className="adm-focus-ring inline-flex size-6 items-center justify-center rounded-[var(--adm-radius-xs)] text-[var(--adm-ink-secondary)] hover:bg-[var(--adm-surface-hover)] hover:text-[var(--adm-ink)] cursor-pointer transition-colors"
            >
              <X className="size-3.5" aria-hidden="true" />
            </button>
          ) : shortcutHint ? (
            <kbd className="pointer-events-none hidden sm:inline-flex h-5 items-center rounded-[var(--adm-radius-xs)] border border-[var(--adm-border)] bg-[var(--adm-surface-subtle)] px-1.5 text-[11px] font-medium text-[var(--adm-ink-muted)]">
              {shortcutHint}
            </kbd>
          ) : null}
        </div>
      </div>
    )
  }
)
