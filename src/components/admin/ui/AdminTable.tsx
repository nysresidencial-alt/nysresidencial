'use client'

import React, { createContext, useContext } from 'react'
import { type AdminTableDensity } from '@/components/admin/AdminThemeProvider'
import { cn } from '@/lib/utils'

const AdminTableDensityContext = createContext<AdminTableDensity>('comfortable')

export interface AdminTableProps extends React.TableHTMLAttributes<HTMLTableElement> {
  density?: AdminTableDensity
  containerClassName?: string
  maxHeightClassName?: string
}

/**
 * Infraestructura tabular compartida y aislada para /admin.
 * - Densidad predeterminada: "comfortable" (14px cuerpo, 12px encabezados).
 * - Modo opcional: "compact" (13px cuerpo, 12px encabezados).
 * - Soporta encabezados fijos y columnas congeladas izquierda/derecha.
 */
export function AdminTable({
  density = 'comfortable',
  containerClassName,
  maxHeightClassName,
  className,
  children,
  ...props
}: AdminTableProps) {
  return (
    <AdminTableDensityContext.Provider value={density}>
      <div
        data-slot="admin-table-shell"
        data-density={density}
        className={cn(
          'rounded-[var(--adm-radius-lg)] border border-[var(--adm-border)] bg-[var(--adm-surface)] shadow-[var(--adm-shadow-sm)] overflow-hidden',
          containerClassName
        )}
      >
        <div
          className={cn(
            'adm-scrollbar relative w-full overflow-x-auto [scroll-padding-inline-start:220px] [scroll-padding-inline-end:132px] [scroll-padding-top:48px]',
            maxHeightClassName
          )}
        >
          <table
            data-slot="admin-table"
            className={cn(
              'w-full border-collapse text-left',
              density === 'compact' ? 'text-[13px]' : 'text-[14px]',
              className
            )}
            {...props}
          >
            {children}
          </table>
        </div>
      </div>
    </AdminTableDensityContext.Provider>
  )
}

export function AdminTableHeader({
  className,
  sticky = true,
  ...props
}: React.HTMLAttributes<HTMLTableSectionElement> & { sticky?: boolean }) {
  return (
    <thead
      data-slot="admin-table-header"
      className={cn(
        'bg-[var(--adm-surface-subtle)] text-[var(--adm-ink-secondary)] border-b border-[var(--adm-border)]',
        sticky && 'sticky top-0 z-20',
        className
      )}
      {...props}
    />
  )
}

export function AdminTableBody({
  className,
  ...props
}: React.HTMLAttributes<HTMLTableSectionElement>) {
  return (
    <tbody
      data-slot="admin-table-body"
      className={cn('divide-y divide-[var(--adm-border-subtle)]', className)}
      {...props}
    />
  )
}

export function AdminTableRow({
  className,
  selected = false,
  ...props
}: React.HTMLAttributes<HTMLTableRowElement> & { selected?: boolean }) {
  return (
    <tr
      data-slot="admin-table-row"
      data-selected={selected || undefined}
      className={cn(
        'group transition-colors duration-150 hover:bg-[var(--adm-surface-row-hover)]',
        selected && 'bg-[var(--adm-brand-tint)] hover:bg-[var(--adm-brand-tint)]',
        className
      )}
      {...props}
    />
  )
}

export function AdminTableHead({
  className,
  align = 'left',
  sticky,
  ...props
}: React.ThHTMLAttributes<HTMLTableCellElement> & {
  align?: 'left' | 'center' | 'right'
  sticky?: 'left' | 'right'
}) {
  const density = useContext(AdminTableDensityContext)

  return (
    <th
      data-slot="admin-table-head"
      className={cn(
        'text-[12px] font-semibold tracking-[0.02em] text-[var(--adm-ink-secondary)] whitespace-nowrap select-none',
        density === 'compact' ? 'px-3 py-2.5' : 'px-4 py-3',
        align === 'right' && 'text-right',
        align === 'center' && 'text-center',
        sticky === 'left' &&
          'sticky left-0 z-30 bg-[var(--adm-surface-subtle)] shadow-[var(--adm-shadow-sticky-r)]',
        sticky === 'right' &&
          'sticky right-0 z-30 bg-[var(--adm-surface-subtle)] shadow-[var(--adm-shadow-sticky-l)]',
        className
      )}
      {...props}
    />
  )
}

export function AdminTableCell({
  className,
  align = 'left',
  numeric = false,
  sticky,
  ...props
}: React.TdHTMLAttributes<HTMLTableCellElement> & {
  align?: 'left' | 'center' | 'right'
  numeric?: boolean
  sticky?: 'left' | 'right'
}) {
  const density = useContext(AdminTableDensityContext)

  return (
    <td
      data-slot="admin-table-cell"
      className={cn(
        'align-middle text-[var(--adm-ink)]',
        density === 'compact' ? 'px-3 py-2 leading-snug' : 'px-4 py-3 leading-normal',
        align === 'right' && 'text-right',
        align === 'center' && 'text-center',
        numeric && 'adm-tabular whitespace-nowrap',
        sticky === 'left' &&
          'sticky left-0 z-10 bg-[var(--adm-surface)] group-hover:bg-[var(--adm-surface-row-hover)] group-data-[selected=true]:bg-[var(--adm-brand-tint)] shadow-[var(--adm-shadow-sticky-r)] transition-colors duration-150',
        sticky === 'right' &&
          'sticky right-0 z-10 bg-[var(--adm-surface)] group-hover:bg-[var(--adm-surface-row-hover)] group-data-[selected=true]:bg-[var(--adm-brand-tint)] shadow-[var(--adm-shadow-sticky-l)] transition-colors duration-150',
        className
      )}
      {...props}
    />
  )
}
