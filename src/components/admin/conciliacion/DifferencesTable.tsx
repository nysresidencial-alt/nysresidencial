'use client'

import React, { useMemo, useState } from 'react'
import {
  AlertTriangle,
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  FileSpreadsheet,
  FileText,
} from 'lucide-react'
import {
  AdminBadge,
  AdminSearchInput,
  AdminTable,
  AdminTableBody,
  AdminTableCell,
  AdminTableHead,
  AdminTableHeader,
  AdminTableRow,
} from '@/components/admin/ui'
import { formatCLP } from '@/lib/conciliacion/parsers'
import type { NormalizedRecord } from '@/lib/conciliacion/types'
import { cn } from '@/lib/utils'

type SortField = 'fila' | 'fecha' | 'empresa' | 'rendicion' | 'glosa' | 'monto'
type SortDir = 'asc' | 'desc'

export interface DifferencesTableProps {
  variant: 'pdf' | 'excel'
  title: string
  subtitle: string
  records: NormalizedRecord[]
  totalGasto: number
  totalNeto: number
  duplicadosSet: Set<string>
}

export function DifferencesTable({
  variant,
  title,
  subtitle,
  records,
  totalGasto,
  totalNeto,
  duplicadosSet,
}: DifferencesTableProps) {
  const [search, setSearch] = useState('')
  const [sortField, setSortField] = useState<SortField>('fecha')
  const [sortDir, setSortDir] = useState<SortDir>('asc')

  const toggleSort = (field: SortField) => {
    if (sortField === field) {
      setSortDir((prev) => (prev === 'asc' ? 'desc' : 'asc'))
    } else {
      setSortField(field)
      setSortDir('asc')
    }
  }

  const filteredAndSorted = useMemo(() => {
    const q = search.trim().toLowerCase()
    const list = q
      ? records.filter((r) => {
          const hay = [
            r.fechaDisplay,
            r.glosa,
            r.receptor || '',
            r.empresa,
            r.rendicion,
            r.referencia,
            String(r.filaORegistro),
            String(r.monto),
          ]
            .join(' ')
            .toLowerCase()
          return hay.includes(q)
        })
      : [...records]

    list.sort((a, b) => {
      let cmp = 0
      switch (sortField) {
        case 'fila':
          cmp = String(a.filaORegistro).localeCompare(
            String(b.filaORegistro),
            'es',
            { numeric: true }
          )
          break
        case 'fecha':
          cmp = a.fecha.localeCompare(b.fecha)
          if (cmp === 0) cmp = a.monto - b.monto
          break
        case 'empresa':
          cmp = a.empresa.localeCompare(b.empresa, 'es')
          break
        case 'rendicion':
          cmp = a.rendicion.localeCompare(b.rendicion, 'es', { numeric: true })
          break
        case 'glosa':
          cmp = a.glosa.localeCompare(b.glosa, 'es')
          break
        case 'monto':
          cmp = a.monto - b.monto
          break
      }
      return sortDir === 'asc' ? cmp : -cmp
    })

    return list
  }, [records, search, sortField, sortDir])

  const renderSortIcon = (field: SortField) => {
    if (sortField !== field) {
      return <ArrowUpDown className="size-3 opacity-40" />
    }
    return sortDir === 'asc' ? (
      <ArrowUp className="size-3 text-[var(--adm-brand)]" />
    ) : (
      <ArrowDown className="size-3 text-[var(--adm-brand)]" />
    )
  }

  const isPdf = variant === 'pdf'
  const Icon = isPdf ? FileText : FileSpreadsheet

  return (
    <section
      className={cn(
        'rounded-[var(--adm-radius-lg)] border bg-[var(--adm-surface)] shadow-[var(--adm-shadow-sm)] overflow-hidden flex flex-col',
        isPdf
          ? 'border-[var(--adm-info-border)]'
          : 'border-[var(--adm-brand-tint-border)]'
      )}
    >
      {/* Cabecera diferenciada por color + ícono + badge */}
      <div
        className={cn(
          'px-4 py-3 border-b flex flex-col gap-2',
          isPdf
            ? 'bg-[var(--adm-info-bg)]/70 border-[var(--adm-info-border)]'
            : 'bg-[var(--adm-brand-tint)]/70 border-[var(--adm-brand-tint-border)]'
        )}
      >
        <div className="flex items-start justify-between gap-3 flex-wrap">
          <div className="flex items-center gap-2.5">
            <div
              className={cn(
                'size-8 rounded-[var(--adm-radius-sm)] flex items-center justify-center border shrink-0',
                isPdf
                  ? 'bg-[var(--adm-surface)] text-[var(--adm-info-ink)] border-[var(--adm-info-border)]'
                  : 'bg-[var(--adm-surface)] text-[var(--adm-brand-tint-ink)] border-[var(--adm-brand-tint-border)]'
              )}
            >
              <Icon className="size-4" aria-hidden="true" />
            </div>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <h3 className="text-[14px] font-bold text-[var(--adm-ink)]">
                  {title}
                </h3>
                <AdminBadge tone={isPdf ? 'info' : 'brand'}>
                  {records.length} {records.length === 1 ? 'registro' : 'registros'}
                </AdminBadge>
              </div>
              <p className="text-[12px] text-[var(--adm-ink-secondary)]">
                {subtitle}
              </p>
            </div>
          </div>

          <div className="text-right flex items-center gap-4 flex-wrap">
            <div>
              <div className="text-[11px] uppercase tracking-wider font-semibold text-[var(--adm-ink-muted)]">
                Gastos no emparejados
              </div>
              <div
                className={cn(
                  'text-[16px] font-bold adm-tabular',
                  isPdf ? 'text-[var(--adm-info-ink)]' : 'text-[var(--adm-brand-tint-ink)]'
                )}
              >
                {formatCLP(totalGasto)}
              </div>
            </div>
            {totalNeto !== -totalGasto && (
              <div className="border-l border-[var(--adm-border)] pl-4">
                <div className="text-[11px] uppercase tracking-wider font-semibold text-[var(--adm-ink-muted)]">
                  Ingresos / Neto
                </div>
                <div className="text-[14px] font-semibold adm-tabular text-[var(--adm-success-ink)]">
                  +{formatCLP(totalNeto + totalGasto)}{' '}
                  <span className="text-[var(--adm-ink-muted)] font-normal">
                    (Neto: {formatCLP(totalNeto)})
                  </span>
                </div>
              </div>
            )}
          </div>
        </div>

        {records.length > 0 && (
          <AdminSearchInput
            value={search}
            onChange={setSearch}
            onClear={() => setSearch('')}
            placeholder="Buscar en diferencias por glosa, empresa, rendición, fecha..."
            className="h-8 text-[13px]"
          />
        )}
      </div>

      {/* Tabla */}
      {records.length === 0 ? (
        <div className="p-8 text-center text-[13px] text-[var(--adm-ink-muted)]">
          No hay registros exclusivos en esta fuente.
        </div>
      ) : filteredAndSorted.length === 0 ? (
        <div className="p-8 text-center text-[13px] text-[var(--adm-ink-muted)]">
          Ningún registro coincide con la búsqueda &ldquo;{search}&rdquo;.
        </div>
      ) : (
        <AdminTable
          density="compact"
          containerClassName="border-0 rounded-none shadow-none"
          maxHeightClassName="max-h-[420px]"
        >
          <AdminTableHeader>
            <AdminTableRow>
              <AdminTableHead>
                <button
                  type="button"
                  onClick={() => toggleSort('fila')}
                  className="inline-flex items-center gap-1 hover:text-[var(--adm-ink)] cursor-pointer"
                >
                  <span>{isPdf ? 'N° Reg.' : 'Fila'}</span>
                  {renderSortIcon('fila')}
                </button>
              </AdminTableHead>
              <AdminTableHead>
                <button
                  type="button"
                  onClick={() => toggleSort('fecha')}
                  className="inline-flex items-center gap-1 hover:text-[var(--adm-ink)] cursor-pointer"
                >
                  <span>Fecha</span>
                  {renderSortIcon('fecha')}
                </button>
              </AdminTableHead>
              <AdminTableHead>
                <button
                  type="button"
                  onClick={() => toggleSort('empresa')}
                  className="inline-flex items-center gap-1 hover:text-[var(--adm-ink)] cursor-pointer"
                >
                  <span>Emp.</span>
                  {renderSortIcon('empresa')}
                </button>
              </AdminTableHead>
              <AdminTableHead>
                <button
                  type="button"
                  onClick={() => toggleSort('rendicion')}
                  className="inline-flex items-center gap-1 hover:text-[var(--adm-ink)] cursor-pointer"
                >
                  <span>Rend.</span>
                  {renderSortIcon('rendicion')}
                </button>
              </AdminTableHead>
              <AdminTableHead>
                <button
                  type="button"
                  onClick={() => toggleSort('glosa')}
                  className="inline-flex items-center gap-1 hover:text-[var(--adm-ink)] cursor-pointer"
                >
                  <span>Glosa / Detalle</span>
                  {renderSortIcon('glosa')}
                </button>
              </AdminTableHead>
              <AdminTableHead className="text-right">
                <button
                  type="button"
                  onClick={() => toggleSort('monto')}
                  className="inline-flex items-center gap-1 hover:text-[var(--adm-ink)] cursor-pointer ml-auto"
                >
                  <span>Monto</span>
                  {renderSortIcon('monto')}
                </button>
              </AdminTableHead>
            </AdminTableRow>
          </AdminTableHeader>
          <AdminTableBody>
            {filteredAndSorted.map((r) => {
              const isDup = duplicadosSet.has(r.id)
              return (
                <AdminTableRow key={r.id}>
                  <AdminTableCell className="py-2 px-2.5 adm-tabular font-mono text-[12px] text-[var(--adm-ink-muted)] whitespace-nowrap w-[64px]">
                    #{r.filaORegistro}
                  </AdminTableCell>
                  <AdminTableCell className="py-2 px-2.5 adm-tabular whitespace-nowrap w-[104px]">
                    {r.fechaDisplay}
                  </AdminTableCell>
                  <AdminTableCell className="py-2 px-2.5 whitespace-nowrap w-[86px]">
                    {r.empresa ? (
                      <AdminBadge tone="neutral">{r.empresa}</AdminBadge>
                    ) : (
                      <span className="text-[var(--adm-ink-muted)]">—</span>
                    )}
                  </AdminTableCell>
                  <AdminTableCell className="py-2 px-2.5 adm-tabular whitespace-nowrap w-[60px]">
                    {r.rendicion || '—'}
                  </AdminTableCell>
                  <AdminTableCell className="py-2 px-2.5">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-medium text-[var(--adm-ink)] leading-snug">
                        {r.glosa}
                      </span>
                      {r.monto > 0 && (
                        <AdminBadge tone="success">Ingreso</AdminBadge>
                      )}
                      {isDup && (
                        <AdminBadge tone="warning">
                          <AlertTriangle className="size-3" />
                          Posible duplicado
                        </AdminBadge>
                      )}
                    </div>
                    {r.receptor && (
                      <div className="text-[11px] text-[var(--adm-ink-muted)] mt-0.5">
                        Receptor: {r.receptor}
                      </div>
                    )}
                  </AdminTableCell>
                  <AdminTableCell
                    className={cn(
                      'py-2 px-3 text-right font-semibold adm-tabular whitespace-nowrap w-[115px]',
                      r.monto < 0
                        ? 'text-[var(--adm-danger-ink)]'
                        : 'text-[var(--adm-success-ink)]'
                    )}
                  >
                    {formatCLP(r.monto)}
                  </AdminTableCell>
                </AdminTableRow>
              )
            })}
          </AdminTableBody>
        </AdminTable>
      )}
    </section>
  )
}
