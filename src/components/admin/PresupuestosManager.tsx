'use client'

import React, { useMemo, useState } from 'react'
import {
  Plus,
  Search,
  Download,
  Copy,
  Pencil,
  Trash2,
  CheckCircle2,
  Clock,
  XCircle,
  FileText,
  Sparkles,
  Link2,
} from 'lucide-react'
import { cn } from '@/lib/utils'
import {
  formatBudgetClp,
  formatBudgetDate,
  generateBudgetPdf,
} from '@/lib/budget-pdf'
import {
  deleteBudget,
  duplicateBudget,
  updateBudgetStatus,
} from '@/app/admin/presupuestos/actions'
import {
  BudgetCatalogSuggestion,
  BudgetFormModal,
  BudgetRecord,
} from '@/components/admin/BudgetFormModal'
import type {
  ContractSuggestion,
  OwnerCompanySuggestion,
  PropertyOwnerSuggestion,
} from '@/components/admin/WorkOrderFormModal'

interface ProviderOption {
  id: string
  name: string
  rut: string | null
  specialty: string | null
}

interface PresupuestosManagerProps {
  initialBudgets: BudgetRecord[]
  initialCatalog: BudgetCatalogSuggestion[]
  providers: ProviderOption[]
  contracts: ContractSuggestion[]
  ownerCompanies: OwnerCompanySuggestion[]
  propertyOwners: PropertyOwnerSuggestion[]
}

const STATUS_TABS = ['Todos', 'En Revisión', 'Aprobado', 'Rechazado', 'Borrador'] as const

function getStatusBadgeClass(status: string) {
  const s = status.toLowerCase()
  if (s.includes('aprob')) {
    return 'bg-[var(--adm-success-bg)] text-[var(--adm-success-ink)] border-[var(--adm-success-border)]'
  }
  if (s.includes('rechaz')) {
    return 'bg-[var(--adm-danger-bg)] text-[var(--adm-danger-ink)] border-[var(--adm-danger-border)]'
  }
  if (s.includes('revis')) {
    return 'bg-[var(--adm-warning-bg)] text-[var(--adm-warning-ink)] border-[var(--adm-warning-border)]'
  }
  return 'bg-[var(--adm-neutral-bg)] text-[var(--adm-neutral-ink)] border-[var(--adm-neutral-border)]'
}

export function PresupuestosManager({
  initialBudgets,
  initialCatalog,
  providers,
  contracts,
  ownerCompanies,
  propertyOwners,
}: PresupuestosManagerProps) {
  const [budgets, setBudgets] = useState<BudgetRecord[]>(initialBudgets)
  const [catalog] = useState<BudgetCatalogSuggestion[]>(initialCatalog)
  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState<string>('Todos')
  const [buildingFilter, setBuildingFilter] = useState<string>('TODOS')

  const [modalOpen, setModalOpen] = useState(false)
  const [editingBudget, setEditingBudget] = useState<BudgetRecord | null>(null)
  const [busyId, setBusyId] = useState<string | null>(null)

  const nextBudgetNumber = useMemo(() => {
    const maxNum = budgets.reduce((max, b) => (b.budgetNumber > max ? b.budgetNumber : max), 0)
    return maxNum + 1
  }, [budgets])

  const buildings = useMemo(() => {
    const set = new Set<string>()
    budgets.forEach((b) => {
      if (b.propertyName?.trim()) set.add(b.propertyName.trim().toUpperCase())
    })
    return Array.from(set).sort()
  }, [budgets])

  const filteredBudgets = useMemo(() => {
    const q = search.trim().toLowerCase()
    return budgets.filter((b) => {
      if (statusFilter !== 'Todos' && b.status !== statusFilter) return false
      if (
        buildingFilter !== 'TODOS' &&
        b.propertyName.trim().toUpperCase() !== buildingFilter
      ) {
        return false
      }
      if (!q) return true
      const itemMatch = b.items.some(
        (i) =>
          i.product.toLowerCase().includes(q) ||
          i.invoiceNumber.toLowerCase().includes(q) ||
          i.workDescription.toLowerCase().includes(q)
      )
      return (
        String(b.budgetNumber).includes(q) ||
        b.ownerName.toLowerCase().includes(q) ||
        b.propertyName.toLowerCase().includes(q) ||
        (b.unitNumber || '').toLowerCase().includes(q) ||
        (b.laborDetail || '').toLowerCase().includes(q) ||
        itemMatch
      )
    })
  }, [budgets, search, statusFilter, buildingFilter])

  const stats = useMemo(() => {
    const total = budgets.length
    const inReview = budgets.filter((b) => b.status === 'En Revisión').length
    const approved = budgets.filter((b) => b.status === 'Aprobado')
    const approvedSum = approved.reduce((sum, b) => sum + (b.grandTotal || 0), 0)
    return {
      total,
      inReview,
      approvedCount: approved.length,
      approvedSum,
    }
  }, [budgets])

  function handleSaved(saved: BudgetRecord) {
    setBudgets((prev) => {
      const idx = prev.findIndex((b) => b.id === saved.id)
      if (idx >= 0) {
        return prev.map((b) => (b.id === saved.id ? saved : b))
      }
      return [saved, ...prev]
    })
    setModalOpen(false)
    setEditingBudget(null)
  }

  async function handleQuickStatus(id: string, nextStatus: string) {
    setBusyId(id)
    const res = await updateBudgetStatus(id, nextStatus)
    setBusyId(null)
    if (res.success) {
      setBudgets((prev) =>
        prev.map((b) => (b.id === id ? { ...b, status: nextStatus } : b))
      )
    }
  }

  async function handleDuplicate(id: string) {
    setBusyId(id)
    const res = await duplicateBudget(id)
    setBusyId(null)
    if (res.success && res.budget) {
      setBudgets((prev) => [res.budget as BudgetRecord, ...prev])
    }
  }

  async function handleDelete(b: BudgetRecord) {
    if (
      !window.confirm(
        `¿Eliminar el Presupuesto #${String(b.budgetNumber).padStart(2, '0')} (${b.propertyName} ${b.unitNumber || ''})?`
      )
    ) {
      return
    }
    setBusyId(b.id)
    const res = await deleteBudget(b.id)
    setBusyId(null)
    if (res.success) {
      setBudgets((prev) => prev.filter((item) => item.id !== b.id))
    }
  }

  function handleDownloadPdf(b: BudgetRecord) {
    const doc = generateBudgetPdf({
      budgetNumber: b.budgetNumber,
      status: b.status,
      reportDate: b.reportDate,
      ownerName: b.ownerName,
      propertyName: b.propertyName,
      unitLabel: b.unitLabel,
      unitNumber: b.unitNumber,
      items: b.items,
      materialsTotal: b.materialsTotal,
      laborCost: b.laborCost,
      laborDetail: b.laborDetail,
      laborItems: b.laborItems,
      subtotal: b.subtotal,
      otherPercent: b.otherPercent,
      otherCost: b.otherCost,
      totalNet: b.totalNet,
      ivaRate: b.ivaRate,
      ivaAmount: b.ivaAmount,
      grandTotal: b.grandTotal,
      observations: b.observations,
    })
    doc.save(`Presupuesto_${String(b.budgetNumber).padStart(2, '0')}_${b.propertyName}.pdf`)
  }

  return (
    <div className="p-4 md:p-6 w-full max-w-[1440px] mx-auto space-y-5">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-[22px] font-bold text-[var(--adm-ink)] tracking-tight">
            Presupuestos de Mantención
          </h1>
          <p className="text-[13px] text-[var(--adm-ink-secondary)] mt-0.5">
            Informes de reparación y mantención vinculados a propiedades activas, con catálogo
            auto-poblado y exportación PDF.
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            setEditingBudget(null)
            setModalOpen(true)
          }}
          className="adm-focus-ring inline-flex items-center justify-center gap-2 h-9 px-4 rounded-[var(--adm-radius-md)] text-[13px] font-semibold bg-[var(--adm-brand)] hover:bg-[var(--adm-brand-hover)] text-[var(--adm-brand-foreground)] cursor-pointer shrink-0"
        >
          <Plus className="size-4" />
          <span>Nuevo Presupuesto</span>
        </button>
      </div>

      {/* KPIs */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="p-3.5 rounded-[var(--adm-radius-md)] bg-[var(--adm-surface)] border border-[var(--adm-border)]">
          <div className="text-[11px] font-semibold uppercase text-[var(--adm-ink-muted)] flex items-center gap-1.5">
            <FileText className="size-3.5" />
            Total Presupuestos
          </div>
          <div className="text-[22px] font-bold text-[var(--adm-ink)] mt-1 tabular-nums">
            {stats.total}
          </div>
        </div>
        <div className="p-3.5 rounded-[var(--adm-radius-md)] bg-[var(--adm-surface)] border border-[var(--adm-border)]">
          <div className="text-[11px] font-semibold uppercase text-[var(--adm-warning-ink)] flex items-center gap-1.5">
            <Clock className="size-3.5" />
            En Revisión
          </div>
          <div className="text-[22px] font-bold text-[var(--adm-ink)] mt-1 tabular-nums">
            {stats.inReview}
          </div>
        </div>
        <div className="p-3.5 rounded-[var(--adm-radius-md)] bg-[var(--adm-surface)] border border-[var(--adm-border)]">
          <div className="text-[11px] font-semibold uppercase text-[var(--adm-success-ink)] flex items-center gap-1.5">
            <CheckCircle2 className="size-3.5" />
            Aprobados
          </div>
          <div className="text-[22px] font-bold text-[var(--adm-ink)] mt-1 tabular-nums">
            {stats.approvedCount}{' '}
            <span className="text-[12px] font-medium text-[var(--adm-ink-secondary)]">
              ($ {formatBudgetClp(stats.approvedSum)})
            </span>
          </div>
        </div>
        <div className="p-3.5 rounded-[var(--adm-radius-md)] bg-[var(--adm-surface)] border border-[var(--adm-border)]">
          <div className="text-[11px] font-semibold uppercase text-[var(--adm-info-ink)] flex items-center gap-1.5">
            <Sparkles className="size-3.5" />
            Productos en Catálogo
          </div>
          <div className="text-[22px] font-bold text-[var(--adm-ink)] mt-1 tabular-nums">
            {catalog.length}
          </div>
        </div>
      </div>

      {/* Filtros */}
      <div className="p-3.5 rounded-[var(--adm-radius-md)] bg-[var(--adm-surface)] border border-[var(--adm-border)] space-y-3">
        <div className="flex flex-col md:flex-row gap-2.5">
          <div className="relative flex-1">
            <Search className="size-4 text-[var(--adm-ink-muted)] absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Buscar por N°, propietario, edificio, depto, producto o N° factura..."
              className="adm-focus-ring w-full h-9 pl-9 pr-3 rounded-[var(--adm-radius-sm)] text-[13px] bg-[var(--adm-surface)] border border-[var(--adm-border-control)] text-[var(--adm-ink)]"
            />
          </div>
          <select
            value={buildingFilter}
            onChange={(e) => setBuildingFilter(e.target.value)}
            className="adm-focus-ring h-9 px-3 rounded-[var(--adm-radius-sm)] text-[13px] bg-[var(--adm-surface)] border border-[var(--adm-border-control)] text-[var(--adm-ink)] md:w-56"
          >
            <option value="TODOS">Todos los Edificios</option>
            {buildings.map((b) => (
              <option key={b} value={b}>
                {b}
              </option>
            ))}
          </select>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {STATUS_TABS.map((tab) => {
            const active = statusFilter === tab
            return (
              <button
                key={tab}
                type="button"
                onClick={() => setStatusFilter(tab)}
                className={cn(
                  'adm-focus-ring h-7 px-3 rounded-full text-[12px] font-medium border transition-colors cursor-pointer',
                  active
                    ? 'bg-[var(--adm-brand)] text-[var(--adm-brand-foreground)] border-transparent'
                    : 'bg-[var(--adm-surface-subtle)] text-[var(--adm-ink-secondary)] border-[var(--adm-border)] hover:text-[var(--adm-ink)]'
                )}
              >
                {tab}
              </button>
            )
          })}
        </div>
      </div>

      {/* Tabla */}
      <div className="rounded-[var(--adm-radius-md)] bg-[var(--adm-surface)] border border-[var(--adm-border)] overflow-hidden">
        {filteredBudgets.length === 0 ? (
          <div className="p-10 text-center space-y-2">
            <p className="text-[14px] font-semibold text-[var(--adm-ink)]">
              No hay presupuestos registrados con los filtros actuales
            </p>
            <p className="text-[12px] text-[var(--adm-ink-secondary)]">
              Crea el primer presupuesto para empezar a poblar automáticamente el catálogo de
              productos.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-[13px] border-collapse">
              <thead>
                <tr className="bg-[var(--adm-surface-subtle)] border-b border-[var(--adm-border)] text-left text-[11px] uppercase tracking-wider text-[var(--adm-ink-muted)]">
                  <th className="py-2.5 px-2.5 font-semibold">N°</th>
                  <th className="py-2.5 px-2 font-semibold">Fecha</th>
                  <th className="py-2.5 px-2 font-semibold">Propiedad / Propietario</th>
                  <th className="py-2.5 px-2 font-semibold">Ítems / Facturas</th>
                  <th className="py-2.5 px-2 font-semibold text-right">Total</th>
                  <th className="py-2.5 px-2 font-semibold">Estado</th>
                  <th className="py-2.5 px-2.5 font-semibold text-right">Acciones</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--adm-border-subtle)]">
                {filteredBudgets.map((b) => {
                  const invoices = Array.from(
                    new Set(b.items.map((i) => i.invoiceNumber).filter(Boolean))
                  )
                  const isBusy = busyId === b.id
                  return (
                    <tr
                      key={b.id}
                      className="hover:bg-[var(--adm-surface-row-hover)] transition-colors"
                    >
                      <td className="py-2.5 px-2.5 font-bold text-[var(--adm-ink)] whitespace-nowrap">
                        #{String(b.budgetNumber).padStart(2, '0')}
                      </td>
                      <td className="py-2.5 px-2 text-[var(--adm-ink-secondary)] whitespace-nowrap">
                        {formatBudgetDate(b.reportDate)}
                      </td>
                      <td className="py-2.5 px-2">
                        <div className="flex items-center gap-1.5 font-semibold text-[var(--adm-ink)]">
                          <span>
                            {b.propertyName} · {b.unitLabel} {b.unitNumber || ''}
                          </span>
                          {b.contractId && (
                            <span
                              title="Vinculado a propiedad del sistema"
                              className="inline-flex items-center text-[var(--adm-success-ink)]"
                            >
                              <Link2 className="size-3.5" />
                            </span>
                          )}
                        </div>
                        <div className="text-[12px] text-[var(--adm-ink-secondary)]">
                          {b.ownerName}
                        </div>
                      </td>
                      <td className="py-2.5 px-2">
                        <div className="text-[12px] text-[var(--adm-ink)]">
                          {b.items.length} {b.items.length === 1 ? 'ítem' : 'ítems'}
                          {b.laborDetail ? ` · ${b.laborDetail}` : ''}
                        </div>
                        {invoices.length > 0 && (
                          <div className="text-[11px] text-[var(--adm-ink-muted)] truncate max-w-[180px]">
                            Facturas: {invoices.join(', ')}
                          </div>
                        )}
                      </td>
                      <td className="py-2.5 px-2 text-right font-bold text-[var(--adm-ink)] tabular-nums whitespace-nowrap">
                        $ {formatBudgetClp(b.grandTotal)}
                      </td>
                      <td className="py-2.5 px-2">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <select
                            disabled={isBusy}
                            value={b.status}
                            onChange={(e) => handleQuickStatus(b.id, e.target.value)}
                            className={cn(
                              'adm-focus-ring h-7 px-2 rounded-full text-[11px] font-semibold border cursor-pointer',
                              getStatusBadgeClass(b.status)
                            )}
                          >
                            <option value="Borrador">Borrador</option>
                            <option value="En Revisión">En Revisión</option>
                            <option value="Aprobado">Aprobado</option>
                            <option value="Rechazado">Rechazado</option>
                          </select>
                          {b.status !== 'Aprobado' && (
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => handleQuickStatus(b.id, 'Aprobado')}
                              title="Marcar como Aprobado"
                              className="inline-flex size-6 items-center justify-center rounded-full text-[var(--adm-success-ink)] hover:bg-[var(--adm-success-bg)] cursor-pointer"
                            >
                              <CheckCircle2 className="size-3.5" />
                            </button>
                          )}
                          {b.status !== 'Rechazado' && (
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => handleQuickStatus(b.id, 'Rechazado')}
                              title="Marcar como Rechazado"
                              className="inline-flex size-6 items-center justify-center rounded-full text-[var(--adm-danger-ink)] hover:bg-[var(--adm-danger-bg)] cursor-pointer"
                            >
                              <XCircle className="size-3.5" />
                            </button>
                          )}
                        </div>
                      </td>
                      <td className="p-3">
                        <div className="flex items-center justify-end gap-1">
                          <button
                            type="button"
                            onClick={() => handleDownloadPdf(b)}
                            title="Descargar PDF"
                            className="adm-focus-ring inline-flex items-center gap-1 h-7 px-2 rounded-[var(--adm-radius-xs)] text-[11px] font-semibold border border-[var(--adm-border-control)] bg-[var(--adm-surface)] hover:bg-[var(--adm-surface-hover)] text-[var(--adm-ink)] cursor-pointer"
                          >
                            <Download className="size-3.5" />
                            <span>PDF</span>
                          </button>
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => handleDuplicate(b.id)}
                            title="Duplicar presupuesto"
                            className="adm-focus-ring inline-flex size-7 items-center justify-center rounded-[var(--adm-radius-xs)] text-[var(--adm-ink-secondary)] hover:text-[var(--adm-ink)] hover:bg-[var(--adm-surface-hover)] cursor-pointer"
                          >
                            <Copy className="size-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setEditingBudget(b)
                              setModalOpen(true)
                            }}
                            title="Editar"
                            className="adm-focus-ring inline-flex size-7 items-center justify-center rounded-[var(--adm-radius-xs)] text-[var(--adm-ink-secondary)] hover:text-[var(--adm-ink)] hover:bg-[var(--adm-surface-hover)] cursor-pointer"
                          >
                            <Pencil className="size-3.5" />
                          </button>
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => handleDelete(b)}
                            title="Eliminar"
                            className="adm-focus-ring inline-flex size-7 items-center justify-center rounded-[var(--adm-radius-xs)] text-[var(--adm-danger-ink)] hover:bg-[var(--adm-danger-bg)] cursor-pointer"
                          >
                            <Trash2 className="size-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <BudgetFormModal
        open={modalOpen}
        initialBudget={editingBudget}
        nextBudgetNumber={nextBudgetNumber}
        catalog={catalog}
        providers={providers}
        contracts={contracts}
        ownerCompanies={ownerCompanies}
        propertyOwners={propertyOwners}
        onClose={() => {
          setModalOpen(false)
          setEditingBudget(null)
        }}
        onSaved={handleSaved}
      />
    </div>
  )
}
