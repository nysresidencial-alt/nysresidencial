'use client'

import React from 'react'
import { cn } from '@/lib/utils'

export interface AdminKpiCardProps {
  label: string
  value: React.ReactNode
  meta?: React.ReactNode
  icon?: React.ReactNode
  active?: boolean
  onClick?: () => void
  className?: string
}

/**
 * Indicador superior compacto para métricas operativas,
 * diseñado para minimizar el consumo de espacio vertical.
 */
export function AdminKpiCard({
  label,
  value,
  meta,
  icon,
  active = false,
  onClick,
  className,
}: AdminKpiCardProps) {
  const sharedClasses = cn(
    'flex flex-col justify-between rounded-[var(--adm-radius-lg)] border px-4 py-3 text-left transition-[background-color,border-color,box-shadow] duration-150',
    active
      ? 'border-[var(--adm-brand)] bg-[var(--adm-brand-tint)]'
      : 'border-[var(--adm-border)] bg-[var(--adm-surface)] shadow-[var(--adm-shadow-sm)]',
    onClick && 'adm-focus-ring cursor-pointer hover:border-[var(--adm-border-control)]',
    className
  )

  const content = (
    <>
      <div className="flex items-center justify-between gap-2">
        <span className="text-[12px] font-medium text-[var(--adm-ink-secondary)] truncate">
          {label}
        </span>
        {icon && (
          <span className="shrink-0 text-[var(--adm-ink-muted)]" aria-hidden="true">
            {icon}
          </span>
        )}
      </div>
      <div className="mt-1 flex items-baseline justify-between gap-2">
        <span className="adm-tabular text-[20px] font-bold leading-tight tracking-[-0.02em] text-[var(--adm-ink)] truncate">
          {value}
        </span>
        {meta && (
          <span className="adm-aux-text shrink-0 truncate">{meta}</span>
        )}
      </div>
    </>
  )

  if (onClick) {
    return (
      <button
        type="button"
        onClick={onClick}
        aria-pressed={active}
        data-slot="admin-kpi-card"
        className={sharedClasses}
      >
        {content}
      </button>
    )
  }

  return (
    <div data-slot="admin-kpi-card" className={sharedClasses}>
      {content}
    </div>
  )
}
