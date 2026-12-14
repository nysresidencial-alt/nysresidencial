'use client'

import React from 'react'
import { cn } from '@/lib/utils'

export interface AdminFormFieldProps {
  id: string
  label: string
  required?: boolean
  hint?: string
  error?: string | null
  className?: string
  children: React.ReactNode
}

export function AdminFormField({
  id,
  label,
  required = false,
  hint,
  error,
  className,
  children,
}: AdminFormFieldProps) {
  const hintId = hint ? `${id}-hint` : undefined
  const errorId = error ? `${id}-error` : undefined

  return (
    <div data-slot="admin-form-field" className={cn('flex flex-col gap-1.5', className)}>
      <label
        htmlFor={id}
        className="inline-flex items-center gap-1 text-[13px] font-medium leading-snug text-[var(--adm-ink-secondary)]"
      >
        <span>{label}</span>
        {required && (
          <span aria-hidden="true" className="text-[var(--adm-danger-ink)] font-semibold">
            *
          </span>
        )}
      </label>

      {children}

      {error ? (
        <p
          id={errorId}
          role="alert"
          className="text-[12px] font-medium text-[var(--adm-danger-ink)] leading-snug"
        >
          {error}
        </p>
      ) : hint ? (
        <p id={hintId} className="adm-aux-text">
          {hint}
        </p>
      ) : null}
    </div>
  )
}
