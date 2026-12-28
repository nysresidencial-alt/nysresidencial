'use client'

import React, { useEffect, useMemo, useState } from 'react'
import {
  X,
  Plus,
  Trash2,
  Save,
  Download,
  Building2,
  Check,
  Sparkles,
  Link2,
} from 'lucide-react'
import { cn } from '@/lib/utils'
import {
  BudgetItem,
  BudgetLaborItem,
  computeBudgetTotals,
  formatBudgetClp,
  generateBudgetPdf,
  resolveLaborItems,
} from '@/lib/budget-pdf'
import { createBudget, updateBudget, SaveBudgetInput } from '@/app/admin/presupuestos/actions'
import type {
  ContractSuggestion,
  OwnerCompanySuggestion,
  PropertyOwnerSuggestion,
} from '@/components/admin/WorkOrderFormModal'

export interface BudgetCatalogSuggestion {
  id: string
  name: string
  defaultUnit: string
  lastUnitPriceNet: number
  usageCount: number
}

export interface BudgetRecord {
  id: string
  budgetNumber: number
  status: string
  reportDate: string | null
  contractId: string | null
  workOrderId: string | null
  ownerName: string
  propertyName: string
  unitLabel: string
  unitNumber: string | null
  tenantName: string | null
  items: BudgetItem[]
  materialsTotal: number
  laborCost: number
  laborDetail: string | null
  laborItems?: BudgetLaborItem[]
  subtotal: number
  otherPercent: number
  otherCost: number
  totalNet: number
  ivaRate: number
  ivaAmount: number
  grandTotal: number
  observations: string | null
  createdBy: string | null
  createdAt: string
  updatedAt: string
}

interface ProviderOption {
  id: string
  name: string
  rut: string | null
  specialty: string | null
}

interface BudgetFormModalProps {
  open: boolean
  initialBudget: BudgetRecord | null
  nextBudgetNumber: number
  catalog: BudgetCatalogSuggestion[]
  providers: ProviderOption[]
  contracts: ContractSuggestion[]
  ownerCompanies: OwnerCompanySuggestion[]
  propertyOwners: PropertyOwnerSuggestion[]
  onClose: () => void
  onSaved: (saved: BudgetRecord) => void
}

const UNIT_OPTIONS = ['UN', 'GL', 'MT', 'M2', 'KG', 'LT', 'CJ', 'BOL', 'PAR', 'KIT']
const UNIT_LABELS = ['DEPTO', 'CASA', 'LOCAL', 'OFICINA', 'BODEGA', 'ESTAC.']
const STATUS_OPTIONS = ['Borrador', 'En Revisión', 'Aprobado', 'Rechazado']

function mapPropertyTypeToUnitLabel(propertyType: string | null | undefined): string {
  const upper = (propertyType || '').toUpperCase()
  if (upper.includes('CASA')) return 'CASA'
  if (upper.includes('LOCAL')) return 'LOCAL'
  if (upper.includes('OFICINA')) return 'OFICINA'
  if (upper.includes('BODEGA')) return 'BODEGA'
  if (upper.includes('ESTAC')) return 'ESTAC.'
  return 'DEPTO'
}

function emptyItem(): BudgetItem {
  return {
    product: '',
    unit: 'UN',
    quantity: 1,
    unitPriceNet: 0,
    totalNet: 0,
    invoiceNumber: '',
    workDescription: '',
  }
}

export function BudgetFormModal({
  open,
  initialBudget,
  nextBudgetNumber,
  catalog,
  providers,
  contracts,
  ownerCompanies,
  propertyOwners,
  onClose,
  onSaved,
}: BudgetFormModalProps) {
  const isEditing = Boolean(initialBudget)

  const [budgetNumber, setBudgetNumber] = useState<number>(
    initialBudget?.budgetNumber ?? nextBudgetNumber
  )
  const [status, setStatus] = useState<string>(initialBudget?.status || 'En Revisión')
  const [reportDate, setReportDate] = useState<string>(
    initialBudget?.reportDate || new Date().toISOString().split('T')[0]
  )
  const [contractId, setContractId] = useState<string>(initialBudget?.contractId || '')
  const [propertySearch, setPropertySearch] = useState<string>('')
  const [isPropertyDropdownOpen, setIsPropertyDropdownOpen] = useState<boolean>(false)
  const propertyBoxRef = React.useRef<HTMLDivElement | null>(null)
  const [ownerName, setOwnerName] = useState<string>(initialBudget?.ownerName || '')
  const [propertyName, setPropertyName] = useState<string>(initialBudget?.propertyName || '')
  const [unitLabel, setUnitLabel] = useState<string>(initialBudget?.unitLabel || 'DEPTO')
  const [unitNumber, setUnitNumber] = useState<string>(initialBudget?.unitNumber || '')
  const [tenantName, setTenantName] = useState<string>(initialBudget?.tenantName || '')

  const [items, setItems] = useState<BudgetItem[]>(
    initialBudget?.items && initialBudget.items.length > 0 ? initialBudget.items : [emptyItem()]
  )

  const [laborItems, setLaborItems] = useState<BudgetLaborItem[]>(() => {
    const resolved = resolveLaborItems(
      initialBudget?.laborItems,
      initialBudget?.laborCost ?? 0,
      initialBudget?.laborDetail ?? null
    )
    return resolved.length > 0 ? resolved : [{ detail: '', cost: 0 }]
  })
  const [otherPercent, setOtherPercent] = useState<number>(initialBudget?.otherPercent ?? 10)
  const [ivaRate, setIvaRate] = useState<number>(initialBudget?.ivaRate ?? 19)

  // Overrides manuales opcionales sobre totales calculados
  const [manualTotals, setManualTotals] = useState<boolean>(false)
  const [materialsTotalOverride, setMaterialsTotalOverride] = useState<number>(
    initialBudget?.materialsTotal ?? 0
  )
  const [subtotalOverride, setSubtotalOverride] = useState<number>(initialBudget?.subtotal ?? 0)
  const [otherCostOverride, setOtherCostOverride] = useState<number>(initialBudget?.otherCost ?? 0)
  const [totalNetOverride, setTotalNetOverride] = useState<number>(initialBudget?.totalNet ?? 0)
  const [ivaAmountOverride, setIvaAmountOverride] = useState<number>(initialBudget?.ivaAmount ?? 0)
  const [grandTotalOverride, setGrandTotalOverride] = useState<number>(
    initialBudget?.grandTotal ?? 0
  )

  const [observations, setObservations] = useState<string>(initialBudget?.observations || '')
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (!open) return
    setBudgetNumber(initialBudget?.budgetNumber ?? nextBudgetNumber)
    setStatus(initialBudget?.status || 'En Revisión')
    setReportDate(initialBudget?.reportDate || new Date().toISOString().split('T')[0])
    setContractId(initialBudget?.contractId || '')
    const linked = initialBudget?.contractId
      ? contracts.find((c) => c.id === initialBudget.contractId)
      : null
    setPropertySearch(
      linked
        ? `${linked.building || 'SIN EDIFICIO'} · ${linked.unitNumber} — ${
            linked.newAssignee?.trim() || linked.company?.name || 'Sin propietario'
          }`
        : ''
    )
    setIsPropertyDropdownOpen(false)
    setOwnerName(initialBudget?.ownerName || '')
    setPropertyName(initialBudget?.propertyName || '')
    setUnitLabel(initialBudget?.unitLabel || 'DEPTO')
    setUnitNumber(initialBudget?.unitNumber || '')
    setTenantName(initialBudget?.tenantName || '')
    setItems(
      initialBudget?.items && initialBudget.items.length > 0 ? initialBudget.items : [emptyItem()]
    )
    const resolvedLabor = resolveLaborItems(
      initialBudget?.laborItems,
      initialBudget?.laborCost ?? 0,
      initialBudget?.laborDetail ?? null
    )
    setLaborItems(resolvedLabor.length > 0 ? resolvedLabor : [{ detail: '', cost: 0 }])
    setOtherPercent(initialBudget?.otherPercent ?? 10)
    setIvaRate(initialBudget?.ivaRate ?? 19)
    setManualTotals(false)
    setMaterialsTotalOverride(initialBudget?.materialsTotal ?? 0)
    setSubtotalOverride(initialBudget?.subtotal ?? 0)
    setOtherCostOverride(initialBudget?.otherCost ?? 0)
    setTotalNetOverride(initialBudget?.totalNet ?? 0)
    setIvaAmountOverride(initialBudget?.ivaAmount ?? 0)
    setGrandTotalOverride(initialBudget?.grandTotal ?? 0)
    setObservations(initialBudget?.observations || '')
    setError(null)
  }, [open, initialBudget, nextBudgetNumber])

  const laborCost = useMemo(
    () => laborItems.reduce((sum, l) => sum + (Number(l.cost) || 0), 0),
    [laborItems]
  )
  const laborDetail = useMemo(
    () =>
      laborItems
        .map((l) => l.detail.trim())
        .filter(Boolean)
        .join(' + '),
    [laborItems]
  )

  const computed = useMemo(
    () =>
      computeBudgetTotals({
        items,
        laborCost,
        otherPercent,
        ivaRate,
      }),
    [items, laborCost, otherPercent, ivaRate]
  )

  const effectiveTotals = manualTotals
    ? {
        materialsTotal: materialsTotalOverride,
        laborCost,
        subtotal: subtotalOverride,
        otherPercent,
        otherCost: otherCostOverride,
        totalNet: totalNetOverride,
        ivaRate,
        ivaAmount: ivaAmountOverride,
        grandTotal: grandTotalOverride,
      }
    : computed

  useEffect(() => {
    if (!isPropertyDropdownOpen) return
    const handleOutside = (e: MouseEvent) => {
      if (propertyBoxRef.current && !propertyBoxRef.current.contains(e.target as Node)) {
        setIsPropertyDropdownOpen(false)
      }
    }
    document.addEventListener('mousedown', handleOutside)
    return () => document.removeEventListener('mousedown', handleOutside)
  }, [isPropertyDropdownOpen])

  const filteredContracts = useMemo(() => {
    const q = propertySearch.trim().toLowerCase()
    if (!q) return contracts.slice(0, 60)
    return contracts
      .filter((c) => {
        const owner = c.newAssignee?.trim() || c.company?.name || ''
        const combined = `${c.building} ${c.unitNumber} ${owner} ${c.tenantName}`.toLowerCase()
        return q.split(/\s+/).every((term) => combined.includes(term))
      })
      .slice(0, 60)
  }, [contracts, propertySearch])

  const ownerSuggestions = useMemo(() => {
    const names = new Set<string>()
    propertyOwners.forEach((o) => names.add(o.name))
    ownerCompanies.forEach((c) => names.add(c.name))
    return Array.from(names).sort()
  }, [propertyOwners, ownerCompanies])

  const buildingSuggestions = useMemo(() => {
    const set = new Set<string>()
    contracts.forEach((c) => {
      if (c.building?.trim()) set.add(c.building.trim())
    })
    return Array.from(set).sort()
  }, [contracts])

  const catalogMap = useMemo(() => {
    const map = new Map<string, BudgetCatalogSuggestion>()
    catalog.forEach((c) => map.set(c.name.toUpperCase(), c))
    return map
  }, [catalog])

  if (!open) return null

  function handleSelectContract(selectedId: string) {
    setContractId(selectedId)
    setIsPropertyDropdownOpen(false)
    if (!selectedId) {
      setPropertySearch('')
      return
    }
    const found = contracts.find((c) => c.id === selectedId)
    if (!found) return
    const owner = (found.newAssignee?.trim() || found.company?.name || '').toUpperCase()
    setPropertySearch(
      `${found.building || 'SIN EDIFICIO'} · ${found.unitNumber} — ${
        found.newAssignee?.trim() || found.company?.name || 'Sin propietario'
      }`
    )
    setOwnerName(owner)
    setPropertyName((found.building || found.address || '').toUpperCase())
    setUnitLabel(mapPropertyTypeToUnitLabel(found.propertyType))
    setUnitNumber(found.unitNumber || '')
    setTenantName(
      found.tenantName && found.tenantName.toUpperCase() !== 'DISPONIBLE'
        ? found.tenantName
        : ''
    )
  }

  function updateItem(index: number, patch: Partial<BudgetItem>) {
    setItems((prev) =>
      prev.map((item, idx) => {
        if (idx !== index) return item
        const next = { ...item, ...patch }

        // Auto-poblar desde catálogo si el nombre coincide exactamente
        if (patch.product !== undefined) {
          const match = catalogMap.get(patch.product.trim().toUpperCase())
          if (match) {
            if (!patch.unit) next.unit = match.defaultUnit
            if (item.unitPriceNet === 0 && match.lastUnitPriceNet > 0) {
              next.unitPriceNet = match.lastUnitPriceNet
            }
          }
        }

        if (
          patch.quantity !== undefined ||
          patch.unitPriceNet !== undefined ||
          patch.product !== undefined
        ) {
          if (patch.totalNet === undefined) {
            next.totalNet = Math.round((Number(next.quantity) || 0) * (Number(next.unitPriceNet) || 0))
          }
        }
        return next
      })
    )
  }

  function toggleManualTotals(enable: boolean) {
    if (enable) {
      setMaterialsTotalOverride(computed.materialsTotal)
      setSubtotalOverride(computed.subtotal)
      setOtherCostOverride(computed.otherCost)
      setTotalNetOverride(computed.totalNet)
      setIvaAmountOverride(computed.ivaAmount)
      setGrandTotalOverride(computed.grandTotal)
    }
    setManualTotals(enable)
  }

  function buildPayload(): SaveBudgetInput {
    return {
      budgetNumber,
      status,
      reportDate,
      contractId: contractId || null,
      ownerName,
      propertyName,
      unitLabel,
      unitNumber: unitNumber || null,
      tenantName: tenantName || null,
      items,
      materialsTotal: effectiveTotals.materialsTotal,
      laborCost: effectiveTotals.laborCost,
      laborDetail: laborDetail || null,
      laborItems: laborItems.filter((l) => l.detail.trim() !== '' || l.cost > 0),
      subtotal: effectiveTotals.subtotal,
      otherPercent: effectiveTotals.otherPercent,
      otherCost: effectiveTotals.otherCost,
      totalNet: effectiveTotals.totalNet,
      ivaRate: effectiveTotals.ivaRate,
      ivaAmount: effectiveTotals.ivaAmount,
      grandTotal: effectiveTotals.grandTotal,
      observations: observations || null,
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setError(null)
    setSaving(true)
    const payload = buildPayload()
    const res =
      isEditing && initialBudget
        ? await updateBudget(initialBudget.id, payload)
        : await createBudget(payload)
    setSaving(false)
    if (res.error) {
      setError(res.error)
      return
    }
    if (res.budget) {
      onSaved(res.budget as BudgetRecord)
    }
  }

  function handleExportPreviewPdf() {
    const doc = generateBudgetPdf({
      budgetNumber,
      status,
      reportDate,
      ownerName,
      propertyName,
      unitLabel,
      unitNumber,
      items,
      ...effectiveTotals,
      laborDetail: laborDetail || null,
      laborItems: laborItems.filter((l) => l.detail.trim() !== '' || l.cost > 0),
      observations: observations || null,
    })
    doc.save(`Presupuesto_${String(budgetNumber).padStart(2, '0')}_${propertyName || 'NyS'}.pdf`)
  }

  const linkedContract = contracts.find((c) => c.id === contractId)

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={isEditing ? `Editar Presupuesto #${budgetNumber}` : 'Nuevo Presupuesto'}
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5 bg-[var(--adm-backdrop)] backdrop-blur-[2px]"
    >
      <div className="w-full max-w-7xl max-h-[92vh] flex flex-col rounded-[var(--adm-radius-lg)] bg-[var(--adm-surface)] border border-[var(--adm-border)] shadow-[var(--adm-shadow-md)] overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between gap-3 px-5 py-3.5 border-b border-[var(--adm-border)] bg-[var(--adm-surface-subtle)] shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <span className="px-2.5 py-1 rounded-[var(--adm-radius-sm)] text-[12px] font-bold bg-[var(--adm-brand-tint)] text-[var(--adm-brand-tint-ink)] border border-[var(--adm-brand-tint-border)]">
              Presupuesto #{String(budgetNumber).padStart(2, '0')}
            </span>
            <h2 className="text-[16px] font-bold text-[var(--adm-ink)] truncate">
              {isEditing ? 'Editar Informe / Presupuesto' : 'Nuevo Informe / Presupuesto'}
            </h2>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handleExportPreviewPdf}
              className="adm-focus-ring inline-flex items-center gap-1.5 h-8 px-3 rounded-[var(--adm-radius-sm)] text-[12px] font-medium border border-[var(--adm-border-control)] bg-[var(--adm-surface)] hover:bg-[var(--adm-surface-hover)] text-[var(--adm-ink)] cursor-pointer"
            >
              <Download className="size-3.5" aria-hidden="true" />
              <span>Vista previa PDF</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Cerrar modal"
              className="adm-focus-ring inline-flex size-8 items-center justify-center rounded-[var(--adm-radius-sm)] text-[var(--adm-ink-secondary)] hover:text-[var(--adm-ink)] hover:bg-[var(--adm-surface-hover)] cursor-pointer"
            >
              <X className="size-4" />
            </button>
          </div>
        </div>

        {/* Body */}
        <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto p-5 space-y-5">
          {error && (
            <div className="p-3 rounded-[var(--adm-radius-md)] bg-[var(--adm-danger-bg)] border border-[var(--adm-danger-border)] text-[var(--adm-danger-ink)] text-[13px] font-medium">
              {error}
            </div>
          )}

          {/* Bloque 1: Propiedad y Datos del Informe */}
          <div className="p-4 rounded-[var(--adm-radius-md)] bg-[var(--adm-surface-subtle)] border border-[var(--adm-border)] space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-[var(--adm-border)]">
              <div className="flex items-center gap-2 text-[13px] font-bold text-[var(--adm-ink)]">
                <Link2 className="size-4 text-[var(--adm-brand-text)]" aria-hidden="true" />
                <span>1. Propiedad y Datos del Informe</span>
              </div>
              {linkedContract && (
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-[var(--adm-success-bg)] text-[var(--adm-success-ink)] border border-[var(--adm-success-border)]">
                  <Check className="size-3" />
                  Vinculada: {linkedContract.building} · {linkedContract.unitNumber}
                </span>
              )}
            </div>

            <div>
              <label className="block text-[11px] font-semibold text-[var(--adm-ink-secondary)] mb-1">
                Buscar propiedad del sistema (opcional, solo activos)
              </label>
              <div ref={propertyBoxRef} className="relative">
                <div className="relative flex items-center">
                  <input
                    type="text"
                    value={propertySearch}
                    onFocus={() => setIsPropertyDropdownOpen(true)}
                    onChange={(e) => {
                      setPropertySearch(e.target.value)
                      setIsPropertyDropdownOpen(true)
                      if (contractId) setContractId('')
                    }}
                    placeholder="Escribe o despliega para elegir propiedad (ej: Amalfi 1502, Ana María...)"
                    className="adm-focus-ring w-full h-9 pl-3 pr-16 rounded-[var(--adm-radius-sm)] text-[13px] bg-[var(--adm-surface)] border border-[var(--adm-border-control)] text-[var(--adm-ink)]"
                  />
                  {(propertySearch || contractId) && (
                    <button
                      type="button"
                      onClick={() => handleSelectContract('')}
                      title="Limpiar selección"
                      className="absolute right-8 inline-flex size-6 items-center justify-center rounded text-[var(--adm-ink-muted)] hover:text-[var(--adm-ink)] cursor-pointer"
                    >
                      <X className="size-3.5" />
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => setIsPropertyDropdownOpen((prev) => !prev)}
                    title="Mostrar / ocultar propiedades"
                    className="absolute right-1.5 inline-flex size-6 items-center justify-center rounded text-[var(--adm-ink-secondary)] hover:text-[var(--adm-ink)] cursor-pointer"
                  >
                    <svg className="size-4" viewBox="0 0 20 20" fill="currentColor" aria-hidden="true">
                      <path
                        fillRule="evenodd"
                        d="M5.23 7.21a.75.75 0 011.06.02L10 11.168l3.71-3.938a.75.75 0 111.08 1.04l-4.25 4.5a.75.75 0 01-1.08 0l-4.25-4.5a.75.75 0 01.02-1.06z"
                        clipRule="evenodd"
                      />
                    </svg>
                  </button>
                </div>

                {isPropertyDropdownOpen && (
                  <div className="absolute left-0 right-0 top-full mt-1 z-30 max-h-60 overflow-y-auto rounded-[var(--adm-radius-md)] bg-[var(--adm-surface)] border border-[var(--adm-border)] shadow-[var(--adm-shadow-md)] divide-y divide-[var(--adm-border-subtle)]">
                    {filteredContracts.length === 0 ? (
                      <div className="px-3 py-2.5 text-[12px] text-[var(--adm-ink-muted)]">
                        No se encontraron propiedades activas con &quot;{propertySearch}&quot;.
                      </div>
                    ) : (
                      filteredContracts.map((c) => {
                        const owner = c.newAssignee?.trim() || c.company?.name || 'Sin propietario'
                        const selected = c.id === contractId
                        return (
                          <button
                            key={c.id}
                            type="button"
                            onClick={() => handleSelectContract(c.id)}
                            className={cn(
                              'w-full px-3 py-2 text-left text-[12px] flex items-center justify-between gap-2 hover:bg-[var(--adm-surface-hover)] cursor-pointer transition-colors',
                              selected && 'bg-[var(--adm-brand-tint)]'
                            )}
                          >
                            <span className="min-w-0 truncate">
                              <span className="font-semibold text-[var(--adm-ink)]">
                                {c.building || 'SIN EDIFICIO'} · {c.unitNumber}
                              </span>
                              <span className="text-[var(--adm-ink-secondary)]"> — {owner}</span>
                            </span>
                            <span className="shrink-0 text-[11px] font-medium text-[var(--adm-ink-muted)]">
                              {c.status}
                            </span>
                          </button>
                        )
                      })
                    )}
                  </div>
                )}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3">
              <div>
                <label className="block text-[11px] font-semibold text-[var(--adm-ink-secondary)] mb-1">
                  Estado
                </label>
                <select
                  value={status}
                  onChange={(e) => setStatus(e.target.value)}
                  className="adm-focus-ring w-full h-9 px-3 rounded-[var(--adm-radius-sm)] text-[13px] bg-[var(--adm-surface)] border border-[var(--adm-border-control)] text-[var(--adm-ink)] font-medium"
                >
                  {STATUS_OPTIONS.map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-[var(--adm-ink-secondary)] mb-1">
                  Fecha
                </label>
                <input
                  type="date"
                  value={reportDate}
                  onChange={(e) => setReportDate(e.target.value)}
                  className="adm-focus-ring w-full h-9 px-3 rounded-[var(--adm-radius-sm)] text-[13px] bg-[var(--adm-surface)] border border-[var(--adm-border-control)] text-[var(--adm-ink)]"
                />
              </div>

              <div className="lg:col-span-2">
                <label className="block text-[11px] font-semibold text-[var(--adm-ink-secondary)] mb-1">
                  Propietario *
                </label>
                <input
                  type="text"
                  required
                  list="budget-owners-list"
                  value={ownerName}
                  onChange={(e) => setOwnerName(e.target.value)}
                  placeholder="Ej: ANA MARÍA BUSTOS"
                  className="adm-focus-ring w-full h-9 px-3 rounded-[var(--adm-radius-sm)] text-[13px] bg-[var(--adm-surface)] border border-[var(--adm-border-control)] text-[var(--adm-ink)]"
                />
                <datalist id="budget-owners-list">
                  {ownerSuggestions.map((name) => (
                    <option key={name} value={name.toUpperCase()} />
                  ))}
                </datalist>
              </div>

              <div className="lg:col-span-2">
                <label className="block text-[11px] font-semibold text-[var(--adm-ink-secondary)] mb-1">
                  Edificio / Propiedad *
                </label>
                <input
                  type="text"
                  required
                  list="budget-buildings-list"
                  value={propertyName}
                  onChange={(e) => setPropertyName(e.target.value)}
                  placeholder="Ej: EL LIBERTADOR"
                  className="adm-focus-ring w-full h-9 px-3 rounded-[var(--adm-radius-sm)] text-[13px] bg-[var(--adm-surface)] border border-[var(--adm-border-control)] text-[var(--adm-ink)]"
                />
                <datalist id="budget-buildings-list">
                  {buildingSuggestions.map((b) => (
                    <option key={b} value={b} />
                  ))}
                </datalist>
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-[var(--adm-ink-secondary)] mb-1">
                  Tipo Unidad
                </label>
                <select
                  value={unitLabel}
                  onChange={(e) => setUnitLabel(e.target.value)}
                  className="adm-focus-ring w-full h-9 px-3 rounded-[var(--adm-radius-sm)] text-[13px] bg-[var(--adm-surface)] border border-[var(--adm-border-control)] text-[var(--adm-ink)]"
                >
                  {UNIT_LABELS.map((u) => (
                    <option key={u} value={u}>
                      {u}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-[var(--adm-ink-secondary)] mb-1">
                  N° Unidad
                </label>
                <input
                  type="text"
                  value={unitNumber}
                  onChange={(e) => setUnitNumber(e.target.value)}
                  placeholder="Ej: E-401"
                  className="adm-focus-ring w-full h-9 px-3 rounded-[var(--adm-radius-sm)] text-[13px] bg-[var(--adm-surface)] border border-[var(--adm-border-control)] text-[var(--adm-ink)]"
                />
              </div>

              <div className="lg:col-span-4">
                <label className="block text-[11px] font-semibold text-[var(--adm-ink-secondary)] mb-1">
                  Arrendatario (referencia)
                </label>
                <input
                  type="text"
                  value={tenantName}
                  onChange={(e) => setTenantName(e.target.value)}
                  placeholder="Opcional"
                  className="adm-focus-ring w-full h-9 px-3 rounded-[var(--adm-radius-sm)] text-[13px] bg-[var(--adm-surface)] border border-[var(--adm-border-control)] text-[var(--adm-ink)]"
                />
              </div>
            </div>
          </div>

          {/* Bloque 2: Tabla dinámica de Materiales / Ítems */}
          <div className="p-4 rounded-[var(--adm-radius-md)] bg-[var(--adm-surface)] border border-[var(--adm-border)] space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-[var(--adm-border-subtle)]">
              <div className="flex items-center gap-2">
                <h3 className="text-[13px] font-bold text-[var(--adm-ink)]">
                  2. Materiales e Ítems
                </h3>
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-medium bg-[var(--adm-info-bg)] text-[var(--adm-info-ink)] border border-[var(--adm-info-border)]">
                  <Sparkles className="size-3" />
                  Catálogo auto-poblado ({catalog.length} productos)
                </span>
              </div>
              <button
                type="button"
                onClick={() => setItems((prev) => [...prev, emptyItem()])}
                className="adm-focus-ring inline-flex items-center gap-1.5 h-8 px-3 rounded-[var(--adm-radius-sm)] text-[12px] font-semibold bg-[var(--adm-brand)] hover:bg-[var(--adm-brand-hover)] text-[var(--adm-brand-foreground)] cursor-pointer"
              >
                <Plus className="size-3.5" />
                <span>Agregar ítem</span>
              </button>
            </div>

            <datalist id="budget-catalog-products">
              {catalog.map((c) => (
                <option key={c.id} value={c.name}>
                  {c.defaultUnit} · ${formatBudgetClp(c.lastUnitPriceNet)}
                </option>
              ))}
            </datalist>

            <div className="overflow-x-auto rounded-[var(--adm-radius-md)] border border-[var(--adm-border)]">
              <table className="w-full text-[12px] border-collapse">
                <thead>
                  <tr className="bg-[var(--adm-surface-subtle)] border-b border-[var(--adm-border)] text-[var(--adm-ink-secondary)] text-left">
                    <th className="p-2 font-semibold">Producto</th>
                    <th className="p-2 font-semibold w-[64px]">Unid.</th>
                    <th className="p-2 font-semibold w-[62px] text-right">Cant.</th>
                    <th className="p-2 font-semibold w-[92px] text-right">P.U (Neto)</th>
                    <th className="p-2 font-semibold w-[92px] text-right">Total</th>
                    <th className="p-2 font-semibold w-[96px]">N° Factura</th>
                    <th className="p-2 font-semibold">Descripción del trabajo</th>
                    <th className="p-2 w-[34px]" />
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--adm-border-subtle)]">
                  {items.map((item, idx) => (
                    <tr key={idx} className="hover:bg-[var(--adm-surface-row-hover)]">
                      <td className="p-1.5">
                        <input
                          type="text"
                          list="budget-catalog-products"
                          value={item.product}
                          onChange={(e) => updateItem(idx, { product: e.target.value })}
                          placeholder="Ej: RODILLO CORTA GOTA 18CM"
                          className="adm-focus-ring w-full h-8 px-2 rounded-[var(--adm-radius-xs)] bg-[var(--adm-surface)] border border-[var(--adm-border-control)] text-[var(--adm-ink)]"
                        />
                      </td>
                      <td className="p-1.5">
                        <input
                          type="text"
                          list="budget-units-list"
                          value={item.unit}
                          onChange={(e) => updateItem(idx, { unit: e.target.value })}
                          className="adm-focus-ring w-full h-8 px-2 rounded-[var(--adm-radius-xs)] bg-[var(--adm-surface)] border border-[var(--adm-border-control)] text-[var(--adm-ink)] uppercase text-center"
                        />
                      </td>
                      <td className="p-1.5">
                        <input
                          type="number"
                          step="any"
                          min={0}
                          value={item.quantity}
                          onChange={(e) =>
                            updateItem(idx, { quantity: Number(e.target.value) || 0 })
                          }
                          className="adm-focus-ring w-full h-8 px-2 rounded-[var(--adm-radius-xs)] bg-[var(--adm-surface)] border border-[var(--adm-border-control)] text-[var(--adm-ink)] text-right tabular-nums"
                        />
                      </td>
                      <td className="p-1.5">
                        <input
                          type="number"
                          min={0}
                          placeholder="0"
                          value={item.unitPriceNet === 0 ? '' : item.unitPriceNet}
                          onChange={(e) =>
                            updateItem(idx, { unitPriceNet: Number(e.target.value) || 0 })
                          }
                          className="adm-focus-ring w-full h-8 px-2 rounded-[var(--adm-radius-xs)] bg-[var(--adm-surface)] border border-[var(--adm-border-control)] text-[var(--adm-ink)] text-right tabular-nums"
                        />
                      </td>
                      <td className="p-1.5">
                        <input
                          type="number"
                          min={0}
                          placeholder="0"
                          value={item.totalNet === 0 ? '' : item.totalNet}
                          onChange={(e) =>
                            updateItem(idx, { totalNet: Number(e.target.value) || 0 })
                          }
                          className="adm-focus-ring w-full h-8 px-2 rounded-[var(--adm-radius-xs)] bg-[var(--adm-surface)] border border-[var(--adm-border-control)] text-[var(--adm-ink)] font-semibold text-right tabular-nums"
                        />
                      </td>
                      <td className="p-1.5">
                        <input
                          type="text"
                          value={item.invoiceNumber}
                          onChange={(e) => updateItem(idx, { invoiceNumber: e.target.value })}
                          placeholder="Ej: 58090"
                          className="adm-focus-ring w-full h-8 px-2 rounded-[var(--adm-radius-xs)] bg-[var(--adm-surface)] border border-[var(--adm-border-control)] text-[var(--adm-ink)]"
                        />
                      </td>
                      <td className="p-1.5">
                        <input
                          type="text"
                          value={item.workDescription}
                          onChange={(e) => updateItem(idx, { workDescription: e.target.value })}
                          placeholder="Ej: Pintura muro living"
                          className="adm-focus-ring w-full h-8 px-2 rounded-[var(--adm-radius-xs)] bg-[var(--adm-surface)] border border-[var(--adm-border-control)] text-[var(--adm-ink)]"
                        />
                      </td>
                      <td className="p-1.5 text-center">
                        <button
                          type="button"
                          onClick={() =>
                            setItems((prev) =>
                              prev.length > 1 ? prev.filter((_, i) => i !== idx) : [emptyItem()]
                            )
                          }
                          aria-label="Eliminar fila"
                          className="inline-flex size-7 items-center justify-center rounded-[var(--adm-radius-xs)] text-[var(--adm-danger-ink)] hover:bg-[var(--adm-danger-bg)] cursor-pointer"
                        >
                          <Trash2 className="size-3.5" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <datalist id="budget-units-list">
              {UNIT_OPTIONS.map((u) => (
                <option key={u} value={u} />
              ))}
            </datalist>
          </div>

          {/* Bloque 3: Mano de Obra, Otros, IVA y Totales */}
          <div className="p-4 rounded-[var(--adm-radius-md)] bg-[var(--adm-surface)] border border-[var(--adm-border)] space-y-4">
            <h3 className="text-[13px] font-bold text-[var(--adm-ink)] pb-2 border-b border-[var(--adm-border-subtle)]">
              3. Mano de Obra, Cargos Adicionales y Totales
            </h3>
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            <div className="space-y-3">
              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <label className="block text-[11px] font-semibold text-[var(--adm-ink-secondary)]">
                    Mano de obra ($ {formatBudgetClp(laborCost)})
                  </label>
                  <button
                    type="button"
                    onClick={() => setLaborItems((prev) => [...prev, { detail: '', cost: 0 }])}
                    className="adm-focus-ring inline-flex items-center gap-1 h-7 px-2.5 rounded-[var(--adm-radius-xs)] text-[11px] font-semibold border border-[var(--adm-border-control)] bg-[var(--adm-surface)] hover:bg-[var(--adm-surface-hover)] text-[var(--adm-ink)] cursor-pointer"
                  >
                    <Plus className="size-3" />
                    <span>Agregar otra mano de obra</span>
                  </button>
                </div>

                <div className="space-y-2">
                  {laborItems.map((row, idx) => (
                    <div key={idx} className="flex items-center gap-2">
                      <input
                        type="text"
                        list="budget-providers-list"
                        value={row.detail}
                        onChange={(e) =>
                          setLaborItems((prev) =>
                            prev.map((item, i) =>
                              i === idx ? { ...item, detail: e.target.value } : item
                            )
                          )
                        }
                        placeholder="Detalle / Boleta / Prestador (ej: FRANCISCA URRUTIA B.H.T. 164)"
                        className="adm-focus-ring flex-1 h-9 px-3 rounded-[var(--adm-radius-sm)] text-[13px] bg-[var(--adm-surface)] border border-[var(--adm-border-control)] text-[var(--adm-ink)]"
                      />
                      <input
                        type="number"
                        min={0}
                        placeholder="0"
                        value={row.cost === 0 ? '' : row.cost}
                        onChange={(e) =>
                          setLaborItems((prev) =>
                            prev.map((item, i) =>
                              i === idx
                                ? { ...item, cost: Math.round(Number(e.target.value) || 0) }
                                : item
                            )
                          )
                        }
                        className="adm-focus-ring w-32 h-9 px-3 rounded-[var(--adm-radius-sm)] text-[13px] bg-[var(--adm-surface)] border border-[var(--adm-border-control)] text-[var(--adm-ink)] text-right tabular-nums"
                      />
                      <button
                        type="button"
                        onClick={() =>
                          setLaborItems((prev) =>
                            prev.length > 1
                              ? prev.filter((_, i) => i !== idx)
                              : [{ detail: '', cost: 0 }]
                          )
                        }
                        aria-label="Eliminar mano de obra"
                        className="inline-flex size-8 items-center justify-center rounded-[var(--adm-radius-xs)] text-[var(--adm-danger-ink)] hover:bg-[var(--adm-danger-bg)] cursor-pointer shrink-0"
                      >
                        <Trash2 className="size-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
                <datalist id="budget-providers-list">
                  {providers.map((p) => (
                    <option key={p.id} value={p.name.toUpperCase()} />
                  ))}
                </datalist>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-semibold text-[var(--adm-ink-secondary)] mb-1">
                    Otros Varios (%)
                  </label>
                  <input
                    type="number"
                    step="any"
                    min={0}
                    value={otherPercent}
                    onChange={(e) => setOtherPercent(Number(e.target.value) || 0)}
                    className="adm-focus-ring w-full h-9 px-3 rounded-[var(--adm-radius-sm)] text-[13px] bg-[var(--adm-surface)] border border-[var(--adm-border-control)] text-[var(--adm-ink)] tabular-nums"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-[var(--adm-ink-secondary)] mb-1">
                    IVA (%)
                  </label>
                  <input
                    type="number"
                    step="any"
                    min={0}
                    value={ivaRate}
                    onChange={(e) => setIvaRate(Number(e.target.value) || 0)}
                    className="adm-focus-ring w-full h-9 px-3 rounded-[var(--adm-radius-sm)] text-[13px] bg-[var(--adm-surface)] border border-[var(--adm-border-control)] text-[var(--adm-ink)] tabular-nums"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-[var(--adm-ink-secondary)] mb-1">
                  Observaciones / Motivo de revisión o rechazo
                </label>
                <textarea
                  rows={2}
                  value={observations}
                  onChange={(e) => setObservations(e.target.value)}
                  placeholder="Notas internas opcionales..."
                  className="adm-focus-ring w-full p-2.5 rounded-[var(--adm-radius-sm)] text-[13px] bg-[var(--adm-surface)] border border-[var(--adm-border-control)] text-[var(--adm-ink)]"
                />
              </div>
            </div>

            {/* Tarjeta de Totales */}
            <div className="p-4 rounded-[var(--adm-radius-md)] bg-[var(--adm-surface-subtle)] border border-[var(--adm-border)] space-y-2.5">
              <div className="flex items-center justify-between border-b border-[var(--adm-border)] pb-2">
                <span className="text-[13px] font-bold text-[var(--adm-ink)] flex items-center gap-1.5">
                  <Building2 className="size-4 text-[var(--adm-brand-text)]" />
                  Resumen del Presupuesto
                </span>
                <label className="inline-flex items-center gap-1.5 text-[11px] font-medium text-[var(--adm-ink-secondary)] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={manualTotals}
                    onChange={(e) => toggleManualTotals(e.target.checked)}
                    className="rounded border-[var(--adm-border-control)]"
                  />
                  <span>Editar totales manualmente</span>
                </label>
              </div>

              {[
                {
                  label: 'Total Materiales',
                  val: effectiveTotals.materialsTotal,
                  onEdit: setMaterialsTotalOverride,
                },
                {
                  label: 'Mano de obra',
                  val: effectiveTotals.laborCost,
                  readOnly: true,
                },
                {
                  label: 'Subtotal',
                  val: effectiveTotals.subtotal,
                  onEdit: setSubtotalOverride,
                  bold: true,
                },
                {
                  label: `Otros Varios (${otherPercent}%)`,
                  val: effectiveTotals.otherCost,
                  onEdit: setOtherCostOverride,
                },
                {
                  label: 'Total (Neto)',
                  val: effectiveTotals.totalNet,
                  onEdit: setTotalNetOverride,
                  bold: true,
                },
                {
                  label: `IVA (${ivaRate}%)`,
                  val: effectiveTotals.ivaAmount,
                  onEdit: setIvaAmountOverride,
                },
              ].map((row) => (
                <div key={row.label} className="flex items-center justify-between gap-3 text-[13px]">
                  <span
                    className={
                      row.bold
                        ? 'font-bold text-[var(--adm-ink)]'
                        : 'text-[var(--adm-ink-secondary)]'
                    }
                  >
                    {row.label}
                  </span>
                  {manualTotals && row.onEdit ? (
                    <input
                      type="number"
                      value={row.val}
                      onChange={(e) => row.onEdit!(Number(e.target.value) || 0)}
                      className="adm-focus-ring w-32 h-7 px-2 rounded-[var(--adm-radius-xs)] bg-[var(--adm-surface)] border border-[var(--adm-border-control)] text-right tabular-nums text-[12px]"
                    />
                  ) : (
                    <span
                      className={cn(
                        'tabular-nums',
                        row.bold ? 'font-bold text-[var(--adm-ink)]' : 'text-[var(--adm-ink)]'
                      )}
                    >
                      $ {formatBudgetClp(row.val)}
                    </span>
                  )}
                </div>
              ))}

              <div className="pt-2 border-t border-[var(--adm-border)] flex items-center justify-between gap-3">
                <span className="text-[15px] font-extrabold text-[var(--adm-ink)]">TOTAL</span>
                {manualTotals ? (
                  <input
                    type="number"
                    value={effectiveTotals.grandTotal}
                    onChange={(e) => setGrandTotalOverride(Number(e.target.value) || 0)}
                    className="adm-focus-ring w-36 h-8 px-2 rounded-[var(--adm-radius-xs)] bg-[var(--adm-surface)] border border-[var(--adm-border-control)] text-right font-extrabold tabular-nums text-[14px]"
                  />
                ) : (
                  <span className="text-[18px] font-extrabold text-[var(--adm-brand-text)] tabular-nums">
                    $ {formatBudgetClp(effectiveTotals.grandTotal)}
                  </span>
                )}
              </div>
            </div>
          </div>
          </div>

          {/* Footer */}
          <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-[var(--adm-border)]">
            <button
              type="button"
              onClick={onClose}
              className="adm-focus-ring h-9 px-4 rounded-[var(--adm-radius-sm)] text-[13px] font-medium border border-[var(--adm-border-control)] bg-[var(--adm-surface)] hover:bg-[var(--adm-surface-hover)] text-[var(--adm-ink)] cursor-pointer"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={saving}
              className="adm-focus-ring inline-flex items-center gap-2 h-9 px-5 rounded-[var(--adm-radius-sm)] text-[13px] font-semibold bg-[var(--adm-brand)] hover:bg-[var(--adm-brand-hover)] text-[var(--adm-brand-foreground)] disabled:opacity-60 cursor-pointer"
            >
              <Save className="size-4" />
              <span>{saving ? 'Guardando...' : isEditing ? 'Guardar cambios' : 'Crear presupuesto'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}
