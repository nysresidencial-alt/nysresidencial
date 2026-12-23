'use client'

import React, { useState, useMemo, useEffect, useRef, useSyncExternalStore, startTransition } from 'react'
import Link from 'next/link'
import dynamic from 'next/dynamic'
import {
  Building,
  Plus,
  Trash2,
  FileSpreadsheet,
  Phone,
  Mail,
  Home,
  Check,
  ChevronLeft,
  ChevronRight,
  ChevronsLeft,
  ChevronsRight,
  SlidersHorizontal,
  RotateCcw,
  Download,
  DollarSign,
  Tag,
  HelpCircle,
  Archive,
  Building2,
  Warehouse,
  Car,
  ChevronDown,
  Pencil,
  FileText,
  ClipboardCheck,
  Wrench,
  LayoutList,
  Table2,
  Rows3,
  Rows4,
  FilterX,
  MoreHorizontal,
  AlertCircle,
  X,
} from 'lucide-react'
import * as XLSX from 'xlsx'
import type { ContractItem } from './ContractEditModal'

const ContractEditModal = dynamic(
  () => import('./ContractEditModal').then((m) => m.ContractEditModal),
  { ssr: false }
)
import { deleteContractRecord, changeContractStatus } from '@/app/admin/arriendos/actions'
import { normalizePercentToDisplay } from '@/lib/rent-adjustments'
import { useAdminTheme } from '@/components/admin/AdminThemeProvider'
import {
  AdminBadge,
  AdminButton,
  AdminConfirmDialog,
  AdminDialog,
  AdminKpiCard,
  AdminPopover,
  AdminSearchInput,
  AdminSelect,
  AdminTable,
  AdminTableBody,
  AdminTableCell,
  AdminTableHead,
  AdminTableHeader,
  AdminTableRow,
  AdminTooltip,
  useAdminToast,
} from '@/components/admin/ui'
import { cn } from '@/lib/utils'

interface ArriendosManagerProps {
  initialContracts: ContractItem[]
  companies: { id: string; code: string; name: string }[]
  managementCompanies?: { id: string; name: string; rut: string | null }[]
  buildings: string[]
  isSuperadmin: boolean
}

export interface ColumnDefinition {
  key: string
  label: string
  group: 'Inmueble' | 'Arrendatario' | 'Contrato' | 'Valores' | 'Estados'
  defaultVisible: boolean
}

export const ALL_COLUMNS: ColumnDefinition[] = [
  // Inmueble
  { key: 'inmueble', label: 'Inmueble / Unidad', group: 'Inmueble', defaultVisible: true },
  { key: 'tipo', label: 'Tipo Inmueble', group: 'Inmueble', defaultVisible: true },
  { key: 'rol', label: 'ROL', group: 'Inmueble', defaultVisible: false },
  { key: 'bodega', label: 'Bodega', group: 'Inmueble', defaultVisible: false },
  { key: 'estacionamiento', label: 'Estacionamiento', group: 'Inmueble', defaultVisible: false },
  { key: 'empresa', label: 'Empresa', group: 'Inmueble', defaultVisible: true },

  // Arrendatario
  { key: 'arrendatario', label: 'Arrendatario / Titular', group: 'Arrendatario', defaultVisible: true },
  { key: 'rut', label: 'RUT Arrendatario', group: 'Arrendatario', defaultVisible: false },
  { key: 'telefono', label: 'Teléfono', group: 'Arrendatario', defaultVisible: true },
  { key: 'correo', label: 'Correo Electrónico', group: 'Arrendatario', defaultVisible: true },
  { key: 'aval', label: 'Aval / Contacto Adicional', group: 'Arrendatario', defaultVisible: false },

  // Contrato
  { key: 'fechaContrato', label: 'Fecha Contrato', group: 'Contrato', defaultVisible: true },
  { key: 'renovacion', label: 'Período Renovación', group: 'Contrato', defaultVisible: false },

  // Valores Financieros
  { key: 'arriendoBase', label: 'Arriendo Base', group: 'Valores', defaultVisible: true },
  { key: 'reajustePorc', label: '% Reajuste', group: 'Valores', defaultVisible: false },
  { key: 'reajusteMonto', label: 'Reajuste ($)', group: 'Valores', defaultVisible: false },
  { key: 'valorT', label: 'Valor T (Reajustado)', group: 'Valores', defaultVisible: true },
  { key: 'total', label: 'Total a Pagar ($)', group: 'Valores', defaultVisible: true },
  { key: 'saldoPendiente', label: 'Saldo Pendiente', group: 'Valores', defaultVisible: true },
  { key: 'garantia', label: 'Garantía', group: 'Valores', defaultVisible: false },
  { key: 'gastosComunes', label: 'Gastos Comunes', group: 'Valores', defaultVisible: false },
  { key: 'arriendoAnterior', label: 'Arriendo Anterior', group: 'Valores', defaultVisible: false },

  // Estados & Acciones
  { key: 'estadoPropiedad', label: 'Estado Propiedad', group: 'Estados', defaultVisible: true },
  { key: 'estadoPago', label: 'Estado de Pago', group: 'Estados', defaultVisible: true },
  { key: 'acciones', label: 'Acciones', group: 'Estados', defaultVisible: true },
]

type ColumnPresetId = 'predeterminado' | 'recaudacion' | 'auditoria' | 'completa'

const COLUMN_PRESETS: { id: ColumnPresetId; label: string; keys: string[] | 'default' | 'all' }[] = [
  { id: 'predeterminado', label: 'Predeterminado', keys: 'default' },
  {
    id: 'recaudacion',
    label: 'Recaudación',
    keys: [
      'inmueble',
      'empresa',
      'arrendatario',
      'arriendoBase',
      'valorT',
      'total',
      'saldoPendiente',
      'estadoPago',
      'acciones',
    ],
  },
  {
    id: 'auditoria',
    label: 'Auditoría',
    keys: [
      'inmueble',
      'tipo',
      'rol',
      'empresa',
      'arrendatario',
      'rut',
      'fechaContrato',
      'renovacion',
      'valorT',
      'estadoPropiedad',
      'acciones',
    ],
  },
  { id: 'completa', label: 'Completa (25)', keys: 'all' },
]

const STORAGE_KEY = 'nys_arriendos_visible_columns_v3'
const VIEW_FORMAT_STORAGE_KEY = 'nys_arriendos_view_format_v1'
const FILTERS_STORAGE_KEY = 'nys_arriendos_filters_v1'
const VIEW_PREFS_EVENT = 'nys-arriendos-prefs-change'

function getDefaultVisibleColumns(): Record<string, boolean> {
  const map: Record<string, boolean> = {}
  ALL_COLUMNS.forEach((col) => {
    map[col.key] = col.defaultVisible
  })
  return map
}

function buildColumnsForPreset(preset: ColumnPresetId): Record<string, boolean> {
  const found = COLUMN_PRESETS.find((p) => p.id === preset)
  if (!found || found.keys === 'default') return getDefaultVisibleColumns()
  const map: Record<string, boolean> = {}
  if (found.keys === 'all') {
    ALL_COLUMNS.forEach((c) => {
      map[c.key] = true
    })
    return map
  }
  const keySet = new Set(found.keys)
  ALL_COLUMNS.forEach((c) => {
    map[c.key] = keySet.has(c.key)
  })
  return map
}

function detectMatchingPreset(cols: Record<string, boolean>): ColumnPresetId | null {
  for (const preset of COLUMN_PRESETS) {
    const expected = buildColumnsForPreset(preset.id)
    const matches = ALL_COLUMNS.every((c) => Boolean(cols[c.key]) === Boolean(expected[c.key]))
    if (matches) return preset.id
  }
  return null
}

function subscribeViewPrefs(callback: () => void) {
  window.addEventListener(VIEW_PREFS_EVENT, callback)
  window.addEventListener('storage', callback)
  return () => {
    window.removeEventListener(VIEW_PREFS_EVENT, callback)
    window.removeEventListener('storage', callback)
  }
}

function readStoredViewFormat(): 'properties' | 'detailed' {
  try {
    const saved = localStorage.getItem(VIEW_FORMAT_STORAGE_KEY)
    if (saved === 'properties' || saved === 'detailed') return saved
  } catch {
    // Ignorar
  }
  return 'properties'
}

const DEFAULT_COLUMNS_JSON = JSON.stringify(getDefaultVisibleColumns())

function readStoredColumnsJson(): string {
  try {
    const saved = localStorage.getItem(STORAGE_KEY)
    if (saved) return saved
  } catch {
    // Ignorar
  }
  return DEFAULT_COLUMNS_JSON
}

function formatPropertyHeadline(building?: string | null, unitNumber?: string | null) {
  const parts = [building?.trim(), unitNumber?.trim()].filter(Boolean)
  return parts.length > 0 ? parts.join(', ') : 'Sin dirección'
}

function getPropertyStatusTone(status: string): 'success' | 'info' | 'purple' | 'warning' {
  if (status === 'Ocupado') return 'success'
  if (status === 'Disponible') return 'info'
  if (status === 'Vendido') return 'purple'
  return 'warning'
}

function getPaymentStatusTone(
  paymentStatus: string
): 'success' | 'warning' | 'danger' | 'info' | 'purple' | 'neutral' {
  const normalized = paymentStatus.toLowerCase()
  if (normalized === 'pagado') return 'success'
  if (normalized === 'parcial') return 'warning'
  if (
    normalized === 'pendiente' ||
    normalized.includes('expirado') ||
    normalized.includes('atrasado') ||
    normalized.includes('mora')
  ) {
    return 'danger'
  }
  if (normalized === 'saldo a favor') return 'info'
  if (normalized === 'disponible') return 'info'
  if (normalized === 'vendido') return 'purple'
  return 'neutral'
}

type OperationalTagId =
  | 'has_work_orders'
  | 'incomplete_data'
  | 'pending_balance'
  | 'audited'
  | 'missing_contract_date'
  | 'has_adjustment'

function isArchivedProperty(c: ContractItem): boolean {
  return c.status === 'Vendido' || c.status === 'En Retiro'
}

function isContractIncompleteHelper(c: ContractItem): boolean {
  if (c.status === 'Disponible' || c.status === 'Vendido') return false
  return (
    !c.tenantRut ||
    !c.tenantPhone ||
    !c.contractDate ||
    !c.rol ||
    c.tenantName === 'Sin Asignar' ||
    c.tenantName === 'POR ASIGNAR'
  )
}

const OPERATIONAL_TAGS: {
  id: OperationalTagId
  label: string
  description: string
  matches: (c: ContractItem) => boolean
}[] = [
  {
    id: 'pending_balance',
    label: 'Con saldo pendiente',
    description: 'Voucher vigente con saldo por cobrar > $0',
    matches: (c) => (c.latestVoucher?.pendingBalance ?? 0) > 0,
  },
  {
    id: 'incomplete_data',
    label: 'Datos pendientes',
    description: 'Falta RUT, teléfono, fecha contrato o ROL',
    matches: (c) => isContractIncompleteHelper(c),
  },
  {
    id: 'has_work_orders',
    label: 'Con Órdenes de Trabajo',
    description: 'Propiedades con mantenciones vinculadas',
    matches: (c) => (c.workOrders?.length ?? 0) > 0,
  },
  {
    id: 'audited',
    label: 'Auditadas físicamente',
    description: 'Contrato validado contra documento físico',
    matches: (c) => Boolean(c.isAudited),
  },
  {
    id: 'missing_contract_date',
    label: 'Sin fecha de contrato',
    description: 'No registra fecha de inicio contractual',
    matches: (c) => !c.contractDate,
  },
  {
    id: 'has_adjustment',
    label: 'Con reajuste activo',
    description: 'Registra porcentaje o monto de reajuste',
    matches: (c) => (c.adjustmentAmount || 0) > 0 || (c.adjustmentPercentage || 0) > 0,
  },
]

export function ArriendosManager({
  initialContracts,
  companies,
  managementCompanies = [],
  buildings,
  isSuperadmin,
}: ArriendosManagerProps) {
  const { tableDensity, setTableDensity } = useAdminTheme()
  const { notify } = useAdminToast()
  const searchInputRef = useRef<HTMLInputElement | null>(null)

  const [contracts, setContracts] = useState<ContractItem[]>(initialContracts)
  const [editingContract, setEditingContractRaw] = useState<ContractItem | null>(null)
  const setEditingContract = (val: React.SetStateAction<ContractItem | null>) => {
    startTransition(() => {
      setEditingContractRaw(val)
    })
  }
  const [modalInitialMode, setModalInitialMode] = useState<'view' | 'edit'>('view')
  const [isCreating, setIsCreating] = useState(false)
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set())
  const [isActionsOpen, setIsActionsOpen] = useState(false)
  const [isTagsOpen, setIsTagsOpen] = useState(false)
  const [showArchived, setShowArchived] = useState(false)
  const [selectedTags, setSelectedTags] = useState<OperationalTagId[]>([])
  const [modalInitialTab, setModalInitialTab] = useState<'inmueble' | 'arrendatario' | 'valores'>('inmueble')
  const [statusMenuContractId, setStatusMenuContractId] = useState<string | null>(null)
  const [showColumnModal, setShowColumnModal] = useState(false)

  // Confirmaciones visuales accesibles (preservando exactamente las acciones originales)
  const [confirmState, setConfirmState] = useState<{
    title: string
    description: string
    confirmLabel: string
    variant: 'warning' | 'destructive'
    onConfirm: () => Promise<void>
  } | null>(null)
  const [isConfirmLoading, setIsConfirmLoading] = useState(false)

  // Preferencias persistidas sin setState-in-effect
  const viewFormat = useSyncExternalStore<'properties' | 'detailed'>(
    subscribeViewPrefs,
    readStoredViewFormat,
    () => 'properties'
  )

  const setViewFormat = (next: 'properties' | 'detailed') => {
    try {
      localStorage.setItem(VIEW_FORMAT_STORAGE_KEY, next)
    } catch {
      // Ignorar
    }
    window.dispatchEvent(new Event(VIEW_PREFS_EVENT))
  }

  const storedColumnsJson = useSyncExternalStore(
    subscribeViewPrefs,
    readStoredColumnsJson,
    () => DEFAULT_COLUMNS_JSON
  )

  const visibleColumns = useMemo<Record<string, boolean>>(() => {
    const defaults = getDefaultVisibleColumns()
    try {
      const parsed = JSON.parse(storedColumnsJson)
      if (parsed && typeof parsed === 'object') {
        return { ...defaults, ...parsed }
      }
    } catch {
      // Ignorar
    }
    return defaults
  }, [storedColumnsJson])

  function persistVisibleColumns(updated: Record<string, boolean>) {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(updated))
    } catch {
      // Ignorar
    }
    window.dispatchEvent(new Event(VIEW_PREFS_EVENT))
  }

  function toggleColumn(key: string) {
    persistVisibleColumns({ ...visibleColumns, [key]: !visibleColumns[key] })
  }

  function applyColumnPreset(presetId: ColumnPresetId) {
    persistVisibleColumns(buildColumnsForPreset(presetId))
  }

  function resetColumns() {
    persistVisibleColumns(getDefaultVisibleColumns())
  }

  function setAllColumns(visible: boolean) {
    const updated: Record<string, boolean> = {}
    ALL_COLUMNS.forEach((c) => {
      if (!visible && c.key === 'acciones') {
        updated[c.key] = true
      } else {
        updated[c.key] = visible
      }
    })
    persistVisibleColumns(updated)
  }

  // Filtros (con persistencia en sessionStorage para conservar contexto entre recargas y vistas)
  const [searchTerm, setSearchTerm] = useState('')
  const [filterCompany, setFilterCompany] = useState('TODAS')
  const [filterBuilding, setFilterBuilding] = useState('TODOS')
  const [filterType, setFilterType] = useState('TODOS')
  const [filterStatus, setFilterStatus] = useState('TODOS')
  const [filterPaymentStatus, setFilterPaymentStatus] = useState('TODOS')
  const [filterIncompleteOnly, setFilterIncompleteOnly] = useState(false)
  const [filterAudit, setFilterAudit] = useState<'TODOS' | 'PENDIENTES' | 'REVISADOS'>('TODOS')
  const [currentPage, setCurrentPage] = useState(1)
  const [pageSize, setPageSize] = useState(25)

  // Restaurar filtros guardados una sola vez en cliente si existen
  const filtersRestoredRef = useRef(false)
  const filtersHydratedRef = useRef(false)
  useEffect(() => {
    if (filtersRestoredRef.current) return
    filtersRestoredRef.current = true
    try {
      const raw = sessionStorage.getItem(FILTERS_STORAGE_KEY)
      if (!raw) {
        filtersHydratedRef.current = true
        return
      }
      const saved = JSON.parse(raw)
      if (!saved || typeof saved !== 'object') {
        filtersHydratedRef.current = true
        return
      }
      queueMicrotask(() => {
        if (typeof saved.searchTerm === 'string') setSearchTerm(saved.searchTerm)
        if (typeof saved.filterCompany === 'string') setFilterCompany(saved.filterCompany)
        if (typeof saved.filterBuilding === 'string') setFilterBuilding(saved.filterBuilding)
        if (typeof saved.filterType === 'string') setFilterType(saved.filterType)
        if (typeof saved.filterStatus === 'string') setFilterStatus(saved.filterStatus)
        if (typeof saved.filterPaymentStatus === 'string') setFilterPaymentStatus(saved.filterPaymentStatus)
        if (typeof saved.filterIncompleteOnly === 'boolean') {
          setFilterIncompleteOnly(saved.filterIncompleteOnly)
        }
        if (typeof saved.showArchived === 'boolean') {
          setShowArchived(saved.showArchived)
        }
        if (Array.isArray(saved.selectedTags)) {
          const validIds = new Set<string>(OPERATIONAL_TAGS.map((t) => t.id))
          setSelectedTags(
            saved.selectedTags.filter((id: unknown): id is OperationalTagId =>
              typeof id === 'string' && validIds.has(id)
            )
          )
        }
        if (
          saved.filterAudit === 'TODOS' ||
          saved.filterAudit === 'PENDIENTES' ||
          saved.filterAudit === 'REVISADOS'
        ) {
          setFilterAudit(saved.filterAudit)
        }
        if (typeof saved.pageSize === 'number' && [10, 25, 50, 100].includes(saved.pageSize)) {
          setPageSize(saved.pageSize)
        }
        filtersHydratedRef.current = true
      })
    } catch {
      filtersHydratedRef.current = true
    }
  }, [])

  // Guardar filtros en sessionStorage al cambiar (solo después de hidratar)
  useEffect(() => {
    if (!filtersHydratedRef.current) return
    try {
      sessionStorage.setItem(
        FILTERS_STORAGE_KEY,
        JSON.stringify({
          searchTerm,
          filterCompany,
          filterBuilding,
          filterType,
          filterStatus,
          filterPaymentStatus,
          filterIncompleteOnly,
          showArchived,
          selectedTags,
          filterAudit,
          pageSize,
        })
      )
    } catch {
      // Ignorar
    }
  }, [
    searchTerm,
    filterCompany,
    filterBuilding,
    filterType,
    filterStatus,
    filterPaymentStatus,
    filterIncompleteOnly,
    showArchived,
    selectedTags,
    filterAudit,
    pageSize,
  ])

  // Atajo de teclado "/" para enfocar el buscador rápidamente (cuando no se edita en un campo)
  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key !== '/' || event.ctrlKey || event.metaKey || event.altKey) return
      const target = event.target as HTMLElement | null
      const tag = target?.tagName?.toLowerCase()
      if (tag === 'input' || tag === 'textarea' || tag === 'select' || target?.isContentEditable) {
        return
      }
      if (editingContract || isCreating || showColumnModal || confirmState) return
      event.preventDefault()
      searchInputRef.current?.focus()
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [editingContract, isCreating, showColumnModal, confirmState])

  function showMessage(text: string, type: 'success' | 'error') {
    notify(text, type)
  }

  async function executeQuickStatusChange(contract: ContractItem, newStatus: string) {
    const res = await changeContractStatus(contract.id, newStatus)
    if (res.error) {
      showMessage(res.error, 'error')
    } else if (res.requiresTenantForm) {
      setEditingContract({
        ...contract,
        status: 'Ocupado',
        tenantName: '',
      })
      setModalInitialMode('edit')
      setModalInitialTab('arrendatario')
    } else if (res.contract) {
      setContracts((prev) =>
        prev.map((item) => (item.id === contract.id ? { ...item, ...res.contract } : item))
      )
      showMessage(
        `Propiedad ${formatPropertyHeadline(contract.building, contract.unitNumber)} actualizada a ${newStatus.toUpperCase()} exitosamente.`,
        'success'
      )
    }
  }

  async function handleQuickStatusChange(contract: ContractItem, newStatus: string) {
    setStatusMenuContractId(null)
    if (contract.status === newStatus) return

    // Si pasa a Ocupado y la propiedad estaba vacante/disponible/vendida (lógica original preservada)
    if (newStatus === 'Ocupado') {
      const isPlaceholder = ['disponible', 'vendido', 'por asignar', ''].includes(
        (contract.tenantName || '').toLowerCase().trim()
      )
      if (isPlaceholder) {
        setEditingContract({
          ...contract,
          status: 'Ocupado',
          tenantName: '',
        })
        setModalInitialMode('edit')
        setModalInitialTab('arrendatario')
        showMessage(
          `Para pasar ${formatPropertyHeadline(contract.building, contract.unitNumber)} a Ocupado, ingresa los datos del nuevo arrendatario.`,
          'success'
        )
        return
      }
    }

    // Si pasa a Disponible o Vendido, confirmar con diálogo accesible in-app
    if (newStatus === 'Disponible' || newStatus === 'Vendido') {
      const hasRealTenant =
        contract.tenantName &&
        !['disponible', 'vendido', 'por asignar', ''].includes(
          contract.tenantName.toLowerCase().trim()
        )

      const label = formatPropertyHeadline(contract.building, contract.unitNumber)
      const description = hasRealTenant
        ? `¿Deseas marcar la propiedad ${label} como ${newStatus.toUpperCase()}? El arrendatario actual (${contract.tenantName}) pasará automáticamente al historial de la ficha para que la propiedad quede limpia.`
        : `¿Deseas marcar la propiedad ${label} como ${newStatus.toUpperCase()}?`

      setConfirmState({
        title: `Cambiar estado a ${newStatus}`,
        description,
        confirmLabel: `Marcar como ${newStatus}`,
        variant: 'warning',
        onConfirm: async () => {
          await executeQuickStatusChange(contract, newStatus)
        },
      })
      return
    }

    await executeQuickStatusChange(contract, newStatus)
  }

  // Opciones de filtro dependientes (en cascada — lógica original intacta)
  const availableBuildings = useMemo(() => {
    let pool = contracts
    if (filterCompany !== 'TODAS') {
      pool = pool.filter((c) => c.company?.code === filterCompany)
    }
    const bSet = new Set<string>()
    pool.forEach((c) => {
      if (c.building) bSet.add(c.building)
    })
    return Array.from(bSet).sort()
  }, [contracts, filterCompany])

  const availableTypes = useMemo(() => {
    let pool = contracts
    if (filterCompany !== 'TODAS') {
      pool = pool.filter((c) => c.company?.code === filterCompany)
    }
    if (filterBuilding !== 'TODOS') {
      pool = pool.filter((c) => c.building === filterBuilding)
    }
    const tSet = new Set<string>()
    pool.forEach((c) => {
      if (c.propertyType) tSet.add(c.propertyType)
    })
    return Array.from(tSet).sort()
  }, [contracts, filterCompany, filterBuilding])

  const availableStatuses = useMemo(() => {
    let pool = contracts
    if (filterCompany !== 'TODAS') {
      pool = pool.filter((c) => c.company?.code === filterCompany)
    }
    if (filterBuilding !== 'TODOS') {
      pool = pool.filter((c) => c.building === filterBuilding)
    }
    const sSet = new Set<string>()
    pool.forEach((c) => {
      if (c.status) sSet.add(c.status)
    })
    return Array.from(sSet).sort()
  }, [contracts, filterCompany, filterBuilding])

  function handleCompanyChange(newCompany: string) {
    setFilterCompany(newCompany)
    setCurrentPage(1)
    if (newCompany !== 'TODAS') {
      const validForNewCompany = new Set(
        contracts.filter((c) => c.company?.code === newCompany).map((c) => c.building)
      )
      if (filterBuilding !== 'TODOS' && !validForNewCompany.has(filterBuilding)) {
        setFilterBuilding('TODOS')
      }
    }
  }

  function handleBuildingChange(newBuilding: string) {
    setFilterBuilding(newBuilding)
    setCurrentPage(1)
    if (newBuilding !== 'TODOS') {
      const validTypes = new Set(
        contracts.filter((c) => c.building === newBuilding).map((c) => c.propertyType)
      )
      if (filterType !== 'TODOS' && !validTypes.has(filterType)) {
        setFilterType('TODOS')
      }
    }
  }

  // Comprobar si un contrato tiene campos vacíos / incompletos
  function isContractIncomplete(c: ContractItem): boolean {
    return isContractIncompleteHelper(c)
  }

  function toggleOperationalTag(tagId: OperationalTagId) {
    setSelectedTags((prev) =>
      prev.includes(tagId) ? prev.filter((id) => id !== tagId) : [...prev, tagId]
    )
    setCurrentPage(1)
  }

  // Filtrado reactivo en cliente (incluye F3 archivadas/etiquetas y F31 datos incompletos)
  const filteredContracts = useMemo(() => {
    return contracts.filter((c) => {
      if (showArchived && !isArchivedProperty(c)) return false
      if (filterCompany !== 'TODAS' && c.company?.code !== filterCompany) return false
      if (filterBuilding !== 'TODOS' && c.building !== filterBuilding) return false
      if (filterType !== 'TODOS' && c.propertyType !== filterType) return false
      if (filterStatus !== 'TODOS' && c.status !== filterStatus) return false
      if (filterPaymentStatus !== 'TODOS') {
        const pStatus =
          c.latestVoucher?.paymentStatus || (c.status === 'Disponible' ? 'Disponible' : 'Pendiente')
        if (pStatus !== filterPaymentStatus) return false
      }

      if (filterIncompleteOnly && !isContractIncompleteHelper(c)) return false
      if (filterAudit === 'REVISADOS' && !c.isAudited) return false
      if (filterAudit === 'PENDIENTES' && c.isAudited) return false

      if (selectedTags.length > 0) {
        const matchesAllTags = selectedTags.every((tagId) => {
          const def = OPERATIONAL_TAGS.find((t) => t.id === tagId)
          return def ? def.matches(c) : true
        })
        if (!matchesAllTags) return false
      }

      if (searchTerm.trim()) {
        const q = searchTerm.toLowerCase().trim()
        const matchTenant = c.tenantName?.toLowerCase().includes(q)
        const matchRut = c.tenantRut?.toLowerCase().includes(q)
        const matchBuilding = c.building?.toLowerCase().includes(q)
        const matchUnit = c.unitNumber?.toLowerCase().includes(q)
        const matchRol = c.rol?.toLowerCase().includes(q)
        const matchPhone = c.tenantPhone?.toLowerCase().includes(q)
        const matchEmail = c.tenantEmail?.toLowerCase().includes(q)
        const matchAssignee = c.newAssignee?.toLowerCase().includes(q)

        if (
          !matchTenant &&
          !matchRut &&
          !matchBuilding &&
          !matchUnit &&
          !matchRol &&
          !matchPhone &&
          !matchEmail &&
          !matchAssignee
        ) {
          return false
        }
      }

      return true
    })
  }, [
    contracts,
    showArchived,
    filterCompany,
    filterBuilding,
    filterType,
    filterStatus,
    filterPaymentStatus,
    filterIncompleteOnly,
    filterAudit,
    selectedTags,
    searchTerm,
  ])

  const activeFilterCount = useMemo(() => {
    let count = 0
    if (searchTerm.trim()) count++
    if (filterCompany !== 'TODAS') count++
    if (filterBuilding !== 'TODOS') count++
    if (filterType !== 'TODOS') count++
    if (filterStatus !== 'TODOS') count++
    if (filterPaymentStatus !== 'TODOS') count++
    if (filterAudit !== 'TODOS') count++
    if (filterIncompleteOnly) count++
    if (showArchived) count++
    count += selectedTags.length
    return count
  }, [
    searchTerm,
    filterCompany,
    filterBuilding,
    filterType,
    filterStatus,
    filterPaymentStatus,
    filterAudit,
    filterIncompleteOnly,
    showArchived,
    selectedTags,
  ])

  function clearAllFilters() {
    setSearchTerm('')
    setFilterCompany('TODAS')
    setFilterBuilding('TODOS')
    setFilterType('TODOS')
    setFilterStatus('TODOS')
    setFilterPaymentStatus('TODOS')
    setFilterAudit('TODOS')
    setFilterIncompleteOnly(false)
    setShowArchived(false)
    setSelectedTags([])
    setCurrentPage(1)
  }

  // Paginación
  const totalPages = Math.ceil(filteredContracts.length / pageSize) || 1
  const safeCurrentPage = Math.min(currentPage, totalPages)
  const paginatedContracts = useMemo(() => {
    const start = (safeCurrentPage - 1) * pageSize
    return filteredContracts.slice(start, start + pageSize)
  }, [filteredContracts, safeCurrentPage, pageSize])

  const rangeStart = filteredContracts.length === 0 ? 0 : (safeCurrentPage - 1) * pageSize + 1
  const rangeEnd = Math.min(safeCurrentPage * pageSize, filteredContracts.length)

  function toggleSelectAll() {
    if (
      paginatedContracts.length > 0 &&
      paginatedContracts.every((c) => selectedIds.has(c.id))
    ) {
      setSelectedIds(new Set())
    } else {
      setSelectedIds(new Set(paginatedContracts.map((c) => c.id)))
    }
  }

  function toggleSelectId(id: string) {
    setSelectedIds((prev) => {
      const next = new Set(prev)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
  }

  // KPIs + contadores de archivadas y etiquetas operativas
  const stats = useMemo(() => {
    const total = contracts.length
    const occupied = contracts.filter((c) => c.status === 'Ocupado').length
    const available = contracts.filter((c) => c.status === 'Disponible').length
    const archived = contracts.filter((c) => isArchivedProperty(c)).length
    const incomplete = contracts.filter((c) => isContractIncompleteHelper(c)).length
    const audited = contracts.filter((c) => c.isAudited).length
    const pendingAudit = total - audited
    const auditPct = total > 0 ? Math.round((audited / total) * 100) : 0
    const totalMonthlyIncome = contracts.reduce((sum, c) => sum + (c.totalRent || c.baseRent || 0), 0)

    const tagCounts: Record<OperationalTagId, number> = {
      pending_balance: 0,
      incomplete_data: 0,
      has_work_orders: 0,
      audited: 0,
      missing_contract_date: 0,
      has_adjustment: 0,
    }
    for (const tag of OPERATIONAL_TAGS) {
      tagCounts[tag.id] = contracts.filter((c) => tag.matches(c)).length
    }

    return {
      total,
      occupied,
      available,
      archived,
      incomplete,
      audited,
      pendingAudit,
      auditPct,
      totalMonthlyIncome,
      tagCounts,
    }
  }, [contracts])

  const editingIndex = useMemo(() => {
    if (!editingContract) return -1
    return filteredContracts.findIndex((c) => c.id === editingContract.id)
  }, [editingContract, filteredContracts])

  // Handlers de guardado y borrado (lógica original 100% preservada)
  function handleSaved(updated: ContractItem) {
    setContracts((prev) => {
      const idx = prev.findIndex((c) => c.id === updated.id)
      if (idx >= 0) {
        const copy = [...prev]
        copy[idx] = { ...copy[idx], ...updated }
        return copy
      }
      return [updated, ...prev]
    })
    if (editingContract && updated.id === editingContract.id) {
      setEditingContract((prev) => (prev ? { ...prev, ...updated } : prev))
    }
    showMessage('Propiedad / Contrato guardado correctamente', 'success')
  }

  function handleSaveAndNext(updated: ContractItem) {
    const nextItem =
      editingIndex >= 0 && editingIndex < filteredContracts.length - 1
        ? filteredContracts[editingIndex + 1]
        : null

    setContracts((prev) => {
      const idx = prev.findIndex((c) => c.id === updated.id)
      if (idx >= 0) {
        const copy = [...prev]
        copy[idx] = { ...copy[idx], ...updated }
        return copy
      }
      return [updated, ...prev]
    })

    if (nextItem) {
      setEditingContract(nextItem)
      setModalInitialMode('edit')
      showMessage(
        `Guardado OK — Avanzando a ${formatPropertyHeadline(nextItem.building, nextItem.unitNumber)}`,
        'success'
      )
    } else {
      setEditingContract(null)
      showMessage('¡Última propiedad de la lista guardada!', 'success')
    }
  }

  function handleDelete(contractId: string, label: string) {
    setConfirmState({
      title: 'Eliminar registro de propiedad',
      description: `¿Estás seguro de eliminar el registro de ${label}? Esta acción eliminará también sus liquidaciones asociadas y no se puede deshacer.`,
      confirmLabel: 'Eliminar registro',
      variant: 'destructive',
      onConfirm: async () => {
        const res = await deleteContractRecord(contractId)
        if (res?.error) {
          showMessage(res.error, 'error')
        } else {
          setContracts((prev) => prev.filter((c) => c.id !== contractId))
          showMessage('Registro eliminado correctamente', 'success')
        }
      },
    })
  }

  // Exportar a Excel (F28: soporta exportar solo seleccionadas o vista filtrada completa)
  function exportToExcel(onlySelected = false) {
    const sourceContracts =
      onlySelected && selectedIds.size > 0
        ? contracts.filter((c) => selectedIds.has(c.id))
        : filteredContracts

    const exportData = sourceContracts.map((c) => {
      const totalAmount = c.latestVoucher?.totalMonth ?? c.totalRent
      const pendingBalance = c.latestVoucher?.pendingBalance ?? 0
      const paymentStatus =
        c.latestVoucher?.paymentStatus ?? (c.status === 'Disponible' ? 'Disponible' : 'Pendiente')

      return {
        EMPRESA: c.company?.code || '',
        'NOMBRE EMPRESA': c.company?.name || '',
        ASIGNATARIO: c.newAssignee || '',
        EDIFICIO: c.building,
        'N° UNIDAD': c.unitNumber,
        'TIPO INMUEBLE': c.propertyType,
        ROL: c.rol || '',
        BODEGA: c.storageNumber || '',
        ESTACIONAMIENTO: c.parkingNumber || '',
        ARRENDATARIO: c.tenantName,
        RUT: c.tenantRut || '',
        TELÉFONO: c.tenantPhone || '',
        CORREO: c.tenantEmail || '',
        'REPRESENTANTE LEGAL': c.legalRepName || '',
        'RUT REP. LEGAL': c.legalRepRut || '',
        'CELULAR REP. LEGAL': c.legalRepPhone || '',
        'CONTACTOS ADICIONALES': (c.additionalContacts || [])
          .map((ct) => [ct.name, ct.rut, ct.phone, ct.relation].filter(Boolean).join(' / '))
          .join(' | '),
        'FECHA CONTRATO': c.contractDate || '',
        RENOVACIÓN: c.renewalPeriod || '',
        'PRÓRROGA AUTOMÁTICA': c.autoRenewal !== false ? 'SÍ' : 'NO',
        'ARRIENDO BASE': c.baseRent,
        '% REAJUSTE': normalizePercentToDisplay(c.adjustmentPercentage),
        'REAJUSTE $': c.adjustmentAmount,
        'VALOR T': c.totalRent,
        'TOTAL A PAGAR': totalAmount,
        'SALDO PENDIENTE': pendingBalance,
        'ESTADO PROPIEDAD': c.status,
        'ESTADO DE PAGO': paymentStatus,
        GARANTÍA: c.guaranteeAmount || 0,
        'GASTOS COMUNES CARGO': c.expensesCharge || 0,
        'GASTOS COMUNES ABONO': c.expensesPayment || 0,
        'ARRIENDO ANTERIOR': c.previousRent || 0,
        'AVAL / CONTACTO': c.otherContactInfo || '',
        'RELACIÓN AVAL': c.guarantorRelation || '',
        'TELÉFONO AVAL': c.guarantorPhone || '',
        'CORREO AVAL': c.guarantorEmail || '',
      }
    })

    const ws = XLSX.utils.json_to_sheet(exportData)
    const wb = XLSX.utils.book_new()
    XLSX.utils.book_append_sheet(wb, ws, 'Maestro Arriendos')
    const dateStamp = new Date().toISOString().split('T')[0]
    const fileName =
      onlySelected && selectedIds.size > 0
        ? `Seleccion_Arriendos_NYS_${dateStamp}.xlsx`
        : `Maestro_Arriendos_NYS_${dateStamp}.xlsx`
    XLSX.writeFile(wb, fileName)
    showMessage(
      onlySelected && selectedIds.size > 0
        ? `Excel exportado exitosamente (${exportData.length} propiedades seleccionadas)`
        : `Excel exportado exitosamente (${exportData.length} registros)`,
      'success'
    )
  }

  const activeColumnsCount = Object.values(visibleColumns).filter(Boolean).length
  const activePreset = useMemo(() => detectMatchingPreset(visibleColumns), [visibleColumns])

  return (
    <div className="space-y-4">
      {/* ========================================================================= */}
      {/* 1. CABECERA Y ACCIONES PRINCIPALES */}
      {/* ========================================================================= */}
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="min-w-0">
          <h1 className="adm-page-title">Propiedades y Arriendos</h1>
          <p className="mt-0.5 text-[13px] text-[var(--adm-ink-secondary)]">
            Cartera operativa multi-sociedad ·{' '}
            <span className="adm-tabular font-semibold text-[var(--adm-ink)]">{stats.total}</span>{' '}
            propiedades registradas,{' '}
            <span className="adm-tabular font-semibold text-[var(--adm-success-ink)]">
              {stats.occupied}
            </span>{' '}
            con contrato activo
          </p>
        </div>

        {/* Acciones frecuentes accesibles sin ocultar en exceso */}
        <div className="flex shrink-0 flex-wrap items-center gap-2">
          <AdminPopover
            open={isActionsOpen}
            onOpenChange={setIsActionsOpen}
            align="end"
            trigger={
              <AdminButton
                type="button"
                variant="secondary"
                aria-expanded={isActionsOpen}
                aria-label="Más acciones de propiedades"
              >
                <MoreHorizontal className="size-4" aria-hidden="true" />
                <span>Acciones</span>
                <ChevronDown className="size-3.5 text-[var(--adm-ink-muted)]" aria-hidden="true" />
              </AdminButton>
            }
          >
            <div className="space-y-0.5">
              {selectedIds.size > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    exportToExcel(true)
                    setIsActionsOpen(false)
                  }}
                  className="adm-focus-ring flex w-full items-center gap-2.5 rounded-[var(--adm-radius-sm)] px-2.5 py-2 text-left text-[13px] font-semibold text-[var(--adm-brand-text)] hover:bg-[var(--adm-brand-tint)] cursor-pointer transition-colors"
                >
                  <Download className="size-4" aria-hidden="true" />
                  <span>Exportar seleccionadas ({selectedIds.size})</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => {
                  exportToExcel(false)
                  setIsActionsOpen(false)
                }}
                className="adm-focus-ring flex w-full items-center gap-2.5 rounded-[var(--adm-radius-sm)] px-2.5 py-2 text-left text-[13px] font-medium text-[var(--adm-ink)] hover:bg-[var(--adm-surface-hover)] cursor-pointer transition-colors"
              >
                <Download className="size-4 text-[var(--adm-success-ink)]" aria-hidden="true" />
                <span>Exportar vista filtrada ({filteredContracts.length})</span>
              </button>
              <Link
                href="/admin/datos"
                onClick={() => setIsActionsOpen(false)}
                className="adm-focus-ring flex w-full items-center gap-2.5 rounded-[var(--adm-radius-sm)] px-2.5 py-2 text-left text-[13px] font-medium text-[var(--adm-ink)] hover:bg-[var(--adm-surface-hover)] transition-colors"
              >
                <FileSpreadsheet
                  className="size-4 text-[var(--adm-brand-text)]"
                  aria-hidden="true"
                />
                <span>Carga / Migración Excel</span>
              </Link>
              <button
                type="button"
                onClick={() => {
                  toggleSelectAll()
                  setIsActionsOpen(false)
                }}
                className="adm-focus-ring flex w-full items-center gap-2.5 rounded-[var(--adm-radius-sm)] px-2.5 py-2 text-left text-[13px] font-medium text-[var(--adm-ink)] hover:bg-[var(--adm-surface-hover)] cursor-pointer transition-colors"
              >
                <Check className="size-4 text-[var(--adm-brand-text)]" aria-hidden="true" />
                <span>Seleccionar página actual</span>
              </button>
            </div>
          </AdminPopover>

          <AdminButton
            type="button"
            variant="secondary"
            onClick={() => exportToExcel(selectedIds.size > 0)}
            title={
              selectedIds.size > 0
                ? `Descargar ${selectedIds.size} propiedades seleccionadas en Excel`
                : `Descargar ${filteredContracts.length} propiedades filtradas en Excel`
            }
          >
            <Download className="size-4 text-[var(--adm-ink-secondary)]" aria-hidden="true" />
            <span>
              {selectedIds.size > 0 ? `Descargar Excel (${selectedIds.size})` : 'Descargar Excel'}
            </span>
          </AdminButton>

          {/* F3: Filtro funcional de Etiquetas Operativas */}
          <AdminPopover
            open={isTagsOpen}
            onOpenChange={setIsTagsOpen}
            align="end"
            trigger={
              <AdminButton
                type="button"
                variant={selectedTags.length > 0 ? 'primary' : 'subtle'}
                aria-expanded={isTagsOpen}
                aria-label="Filtrar por etiquetas operativas"
              >
                <Tag
                  className={cn(
                    'size-3.5',
                    selectedTags.length > 0 ? 'text-white' : 'text-[var(--adm-brand-text)]'
                  )}
                  aria-hidden="true"
                />
                <span>
                  {selectedTags.length > 0 ? `Etiquetas (${selectedTags.length})` : 'Etiquetas'}
                </span>
              </AdminButton>
            }
          >
            <div className="w-72 p-1.5 space-y-1">
              <div className="flex items-center justify-between border-b border-[var(--adm-border)] px-2 pb-1.5">
                <span className="text-[12px] font-semibold text-[var(--adm-ink)]">
                  Etiquetas operativas
                </span>
                {selectedTags.length > 0 && (
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedTags([])
                      setCurrentPage(1)
                    }}
                    className="adm-focus-ring text-[11px] font-semibold text-[var(--adm-brand-text)] hover:underline cursor-pointer"
                  >
                    Limpiar
                  </button>
                )}
              </div>
              {OPERATIONAL_TAGS.map((tag) => {
                const active = selectedTags.includes(tag.id)
                const count = stats.tagCounts[tag.id]
                return (
                  <button
                    key={tag.id}
                    type="button"
                    aria-pressed={active}
                    onClick={() => toggleOperationalTag(tag.id)}
                    className={cn(
                      'adm-focus-ring flex w-full items-start justify-between gap-2 rounded-[var(--adm-radius-sm)] px-2.5 py-2 text-left transition-colors cursor-pointer',
                      active
                        ? 'bg-[var(--adm-brand-tint)] text-[var(--adm-brand-tint-ink)]'
                        : 'text-[var(--adm-ink)] hover:bg-[var(--adm-surface-hover)]'
                    )}
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5 text-[12.5px] font-semibold">
                        <span
                          aria-hidden="true"
                          className={cn(
                            'inline-flex size-4 shrink-0 items-center justify-center rounded-[4px] border',
                            active
                              ? 'border-[var(--adm-brand)] bg-[var(--adm-brand)] text-white'
                              : 'border-[var(--adm-border-control)] bg-[var(--adm-surface)]'
                          )}
                        >
                          {active && <Check className="size-3" />}
                        </span>
                        <span className="truncate">{tag.label}</span>
                      </div>
                      <p className="mt-0.5 pl-5 text-[11px] text-[var(--adm-ink-secondary)] leading-snug">
                        {tag.description}
                      </p>
                    </div>
                    <span className="adm-tabular shrink-0 rounded-[var(--adm-radius-full)] bg-[var(--adm-surface-subtle)] px-2 py-0.5 text-[11px] font-semibold text-[var(--adm-ink-secondary)]">
                      {count}
                    </span>
                  </button>
                )
              })}
            </div>
          </AdminPopover>

          <AdminButton type="button" variant="primary" onClick={() => setIsCreating(true)}>
            <Plus className="size-4" aria-hidden="true" />
            <span>Crear propiedad</span>
          </AdminButton>
        </div>
      </div>

      {/* ========================================================================= */}
      {/* 2. INDICADORES SUPERIORES COMPACTOS (KPIs) */}
      {/* ========================================================================= */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <AdminKpiCard
          label="Cartera total"
          value={stats.total}
          meta={`${stats.occupied} ocup. · ${stats.available} disp.`}
          icon={<Building className="size-4" />}
        />
        <AdminKpiCard
          label="Canon mensual vigente"
          value={`$${Math.round(stats.totalMonthlyIncome).toLocaleString('es-CL')}`}
          meta="Base + reajustes"
          icon={<DollarSign className="size-4" />}
        />
        <AdminKpiCard
          label="Auditoría física"
          value={`${stats.audited} / ${stats.total}`}
          meta={`${stats.auditPct}% revisadas`}
          icon={<ClipboardCheck className="size-4" />}
          active={filterAudit === 'PENDIENTES'}
          onClick={() => {
            setFilterAudit((prev) => (prev === 'PENDIENTES' ? 'TODOS' : 'PENDIENTES'))
            setCurrentPage(1)
          }}
        />
        <AdminKpiCard
          label="Resultados en vista"
          value={filteredContracts.length}
          meta={
            filterIncompleteOnly
              ? 'Filtrando fichas incompletas'
              : stats.incomplete > 0
                ? `${stats.incomplete} con datos pendientes`
                : 'Fichas completas'
          }
          icon={<FileText className="size-4" />}
          active={filterIncompleteOnly}
          onClick={
            stats.incomplete > 0 || filterIncompleteOnly
              ? () => {
                  setFilterIncompleteOnly((prev) => !prev)
                  setCurrentPage(1)
                }
              : undefined
          }
        />
      </div>

      {/* ========================================================================= */}
      {/* 3. PANEL DE BÚSQUEDA, CONTROLES DE VISTA Y FILTROS EN CASCADA */}
      {/* ========================================================================= */}
      <section
        aria-label="Búsqueda y filtros de propiedades y arriendos"
        className="rounded-[var(--adm-radius-lg)] border border-[var(--adm-border)] bg-[var(--adm-surface)] p-4 shadow-[var(--adm-shadow-sm)] space-y-3.5"
      >
        {/* Franja 1: Buscador + Switch de vista + Densidad + Columnas + Ayuda */}
        <div className="flex flex-col gap-2.5 lg:flex-row lg:items-center lg:justify-between">
          <AdminSearchInput
            ref={searchInputRef}
            value={searchTerm}
            onChange={(val) => {
              setSearchTerm(val)
              setCurrentPage(1)
            }}
            onClear={() => setCurrentPage(1)}
            shortcutHint="/"
            placeholder="Buscar por edificio, unidad, arrendatario, RUT, ROL, teléfono o correo..."
            aria-label="Buscar propiedades y contratos"
            containerClassName="min-w-[240px] flex-1"
          />

          <div className="flex shrink-0 flex-wrap items-center gap-2">
            {/* Switch diferenciado Vista Propiedades | Vista Matriz */}
            <div
              role="group"
              aria-label="Modo de visualización de tabla"
              className="inline-flex items-center rounded-[var(--adm-radius-md)] border border-[var(--adm-border)] bg-[var(--adm-surface-subtle)] p-0.5"
            >
              <button
                type="button"
                aria-pressed={viewFormat === 'properties'}
                onClick={() => setViewFormat('properties')}
                className={cn(
                  'adm-focus-ring inline-flex items-center gap-1.5 h-8 px-3 rounded-[var(--adm-radius-sm)] text-[12px] font-semibold transition-colors cursor-pointer',
                  viewFormat === 'properties'
                    ? 'bg-[var(--adm-surface)] text-[var(--adm-ink)] shadow-[var(--adm-shadow-sm)]'
                    : 'text-[var(--adm-ink-secondary)] hover:text-[var(--adm-ink)]'
                )}
              >
                <LayoutList className="size-3.5" aria-hidden="true" />
                <span>Vista Propiedades</span>
              </button>
              <button
                type="button"
                aria-pressed={viewFormat === 'detailed'}
                onClick={() => setViewFormat('detailed')}
                className={cn(
                  'adm-focus-ring inline-flex items-center gap-1.5 h-8 px-3 rounded-[var(--adm-radius-sm)] text-[12px] font-semibold transition-colors cursor-pointer',
                  viewFormat === 'detailed'
                    ? 'bg-[var(--adm-surface)] text-[var(--adm-ink)] shadow-[var(--adm-shadow-sm)]'
                    : 'text-[var(--adm-ink-secondary)] hover:text-[var(--adm-ink)]'
                )}
              >
                <Table2 className="size-3.5" aria-hidden="true" />
                <span>Vista Matriz ({ALL_COLUMNS.length})</span>
              </button>
            </div>

            {/* Selector de densidad Cómoda (default) | Compacta */}
            <div
              role="group"
              aria-label="Densidad de filas de la tabla"
              className="inline-flex items-center rounded-[var(--adm-radius-md)] border border-[var(--adm-border)] bg-[var(--adm-surface-subtle)] p-0.5"
            >
              <AdminTooltip content="Densidad cómoda (predeterminada)" side="top">
                <button
                  type="button"
                  aria-label="Densidad cómoda"
                  aria-pressed={tableDensity === 'comfortable'}
                  onClick={() => setTableDensity('comfortable')}
                  className={cn(
                    'adm-focus-ring inline-flex items-center gap-1 h-8 px-2.5 rounded-[var(--adm-radius-sm)] text-[12px] font-medium transition-colors cursor-pointer',
                    tableDensity === 'comfortable'
                      ? 'bg-[var(--adm-surface)] text-[var(--adm-ink)] shadow-[var(--adm-shadow-sm)]'
                      : 'text-[var(--adm-ink-secondary)] hover:text-[var(--adm-ink)]'
                  )}
                >
                  <Rows3 className="size-3.5" aria-hidden="true" />
                  <span className="hidden sm:inline">Cómoda</span>
                </button>
              </AdminTooltip>
              <AdminTooltip content="Densidad compacta (más filas en pantalla)" side="top">
                <button
                  type="button"
                  aria-label="Densidad compacta"
                  aria-pressed={tableDensity === 'compact'}
                  onClick={() => setTableDensity('compact')}
                  className={cn(
                    'adm-focus-ring inline-flex items-center gap-1 h-8 px-2.5 rounded-[var(--adm-radius-sm)] text-[12px] font-medium transition-colors cursor-pointer',
                    tableDensity === 'compact'
                      ? 'bg-[var(--adm-surface)] text-[var(--adm-ink)] shadow-[var(--adm-shadow-sm)]'
                      : 'text-[var(--adm-ink-secondary)] hover:text-[var(--adm-ink)]'
                  )}
                >
                  <Rows4 className="size-3.5" aria-hidden="true" />
                  <span className="hidden sm:inline">Compacta</span>
                </button>
              </AdminTooltip>
            </div>

            {/* Personalizar Columnas */}
            <AdminButton
              type="button"
              variant="secondary"
              size="sm"
              onClick={() => setShowColumnModal(true)}
            >
              <SlidersHorizontal
                className="size-3.5 text-[var(--adm-brand-text)]"
                aria-hidden="true"
              />
              <span>
                Columnas ({activeColumnsCount}/{ALL_COLUMNS.length})
              </span>
            </AdminButton>

            {/* F3: Ver archivadas (Vendido / En Retiro) con filtro real */}
            <AdminButton
              type="button"
              variant={showArchived ? 'subtle' : 'ghost'}
              size="sm"
              onClick={() => {
                setShowArchived((prev) => !prev)
                setCurrentPage(1)
              }}
              aria-pressed={showArchived}
              title="Mostrar solo propiedades archivadas (Vendido o En Retiro)"
            >
              <Archive
                className={cn('size-3.5', showArchived && 'text-[var(--adm-brand-text)]')}
                aria-hidden="true"
              />
              <span>
                {showArchived
                  ? `Archivadas (${stats.archived})`
                  : `Ver archivadas (${stats.archived})`}
              </span>
            </AdminButton>

            {/* Ayuda contextual accesible */}
            <AdminPopover
              align="end"
              trigger={
                <AdminButton
                  type="button"
                  variant="ghost"
                  size="icon"
                  aria-label="Ayuda y atajos de teclado"
                >
                  <HelpCircle className="size-4" aria-hidden="true" />
                </AdminButton>
              }
            >
              <div className="w-72 p-2 space-y-2.5 text-[12px]">
                <div className="font-semibold text-[var(--adm-ink)] border-b border-[var(--adm-border)] pb-1.5">
                  Guía rápida — Propiedades y Arriendos
                </div>
                <ul className="space-y-1.5 text-[var(--adm-ink-secondary)] leading-snug">
                  <li>
                    <strong className="text-[var(--adm-ink)]">Vista Propiedades:</strong> resumen
                    ejecutivo de cartera con acceso directo a cada ficha.
                  </li>
                  <li>
                    <strong className="text-[var(--adm-ink)]">Vista Matriz:</strong> tabla completa
                    con presets, columnas congeladas y personalización de 25 campos.
                  </li>
                  <li>
                    <strong className="text-[var(--adm-ink)]">Atajos:</strong> pulsa{' '}
                    <kbd className="rounded border border-[var(--adm-border)] px-1 font-mono text-[11px]">
                      /
                    </kbd>{' '}
                    para enfocar el buscador;{' '}
                    <kbd className="rounded border border-[var(--adm-border)] px-1 font-mono text-[11px]">
                      Esc
                    </kbd>{' '}
                    cierra ventanas y paneles.
                  </li>
                </ul>
              </div>
            </AdminPopover>
          </div>
        </div>

        {/* Franja 2: 5 Filtros en cascada con <label htmlFor> accesibles */}
        <div className="grid grid-cols-1 gap-2.5 border-t border-[var(--adm-border-subtle)] pt-3 sm:grid-cols-2 lg:grid-cols-5">
          <div className="space-y-1">
            <label
              htmlFor="arriendos-filter-company"
              className="block text-[12px] font-medium text-[var(--adm-ink-secondary)]"
            >
              Empresa
            </label>
            <AdminSelect
              id="arriendos-filter-company"
              value={filterCompany}
              onChange={(e) => handleCompanyChange(e.target.value)}
            >
              <option value="TODAS">Todas las Empresas</option>
              {companies.map((c) => (
                <option key={c.id} value={c.code}>
                  {c.code} - {c.name}
                </option>
              ))}
            </AdminSelect>
          </div>

          <div className="space-y-1">
            <label
              htmlFor="arriendos-filter-building"
              className="block text-[12px] font-medium text-[var(--adm-ink-secondary)]"
            >
              Edificio
            </label>
            <AdminSelect
              id="arriendos-filter-building"
              value={filterBuilding}
              onChange={(e) => handleBuildingChange(e.target.value)}
            >
              <option value="TODOS">
                {filterCompany === 'TODAS'
                  ? 'Todos los Edificios'
                  : `Edificios (${availableBuildings.length})`}
              </option>
              {availableBuildings.map((b) => (
                <option key={b} value={b}>
                  {b}
                </option>
              ))}
            </AdminSelect>
          </div>

          <div className="space-y-1">
            <label
              htmlFor="arriendos-filter-type"
              className="block text-[12px] font-medium text-[var(--adm-ink-secondary)]"
            >
              Tipo Inmueble
            </label>
            <AdminSelect
              id="arriendos-filter-type"
              value={filterType}
              onChange={(e) => {
                setFilterType(e.target.value)
                setCurrentPage(1)
              }}
            >
              <option value="TODOS">Todos los Tipos ({availableTypes.length})</option>
              {availableTypes.map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
            </AdminSelect>
          </div>

          <div className="space-y-1">
            <label
              htmlFor="arriendos-filter-status"
              className="block text-[12px] font-medium text-[var(--adm-ink-secondary)]"
            >
              Estado Propiedad
            </label>
            <AdminSelect
              id="arriendos-filter-status"
              value={filterStatus}
              onChange={(e) => {
                setFilterStatus(e.target.value)
                setCurrentPage(1)
              }}
            >
              <option value="TODOS">Todos los Estados ({availableStatuses.length})</option>
              {availableStatuses.map((st) => (
                <option key={st} value={st}>
                  {st}
                </option>
              ))}
            </AdminSelect>
          </div>

          <div className="space-y-1">
            <label
              htmlFor="arriendos-filter-payment"
              className="block text-[12px] font-medium text-[var(--adm-ink-secondary)]"
            >
              Estado de Pago
            </label>
            <AdminSelect
              id="arriendos-filter-payment"
              value={filterPaymentStatus}
              onChange={(e) => {
                setFilterPaymentStatus(e.target.value)
                setCurrentPage(1)
              }}
            >
              <option value="TODOS">Todos los Pagos</option>
              <option value="Pagado">Pagado</option>
              <option value="Pendiente">Pendiente</option>
              <option value="Saldo a Favor">Saldo a Favor</option>
              <option value="Disponible">Disponible</option>
            </AdminSelect>
          </div>
        </div>

        {/* Franja 3: Auditoría Física + Presets de Vista Matriz + Limpiar filtros */}
        <div className="flex flex-col gap-3 border-t border-[var(--adm-border-subtle)] pt-3 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 text-[12px] font-semibold text-[var(--adm-ink-secondary)]">
              <ClipboardCheck
                className="size-4 text-[var(--adm-success-ink)]"
                aria-hidden="true"
              />
              <span>Auditoría Física:</span>
            </span>

            {(
              [
                { id: 'TODOS', label: `Todas (${stats.total})` },
                { id: 'PENDIENTES', label: `Pendientes (${stats.pendingAudit})` },
                { id: 'REVISADOS', label: `Revisadas (${stats.audited})` },
              ] as const
            ).map((pill) => {
              const isSelected = filterAudit === pill.id
              return (
                <button
                  key={pill.id}
                  type="button"
                  aria-pressed={isSelected}
                  onClick={() => {
                    setFilterAudit(pill.id)
                    setCurrentPage(1)
                  }}
                  className={cn(
                    'adm-focus-ring inline-flex items-center h-7 px-3 rounded-[var(--adm-radius-full)] text-[12px] font-semibold border transition-colors cursor-pointer',
                    isSelected
                      ? pill.id === 'REVISADOS'
                        ? 'bg-[var(--adm-success-ink)] text-white border-transparent'
                        : pill.id === 'PENDIENTES'
                          ? 'bg-[var(--adm-warning-solid-bg)] text-[var(--adm-warning-solid-ink)] border-transparent'
                          : 'bg-[var(--adm-brand)] text-[var(--adm-brand-foreground)] border-transparent'
                      : 'bg-[var(--adm-surface)] text-[var(--adm-ink-secondary)] border-[var(--adm-border)] hover:text-[var(--adm-ink)] hover:bg-[var(--adm-surface-hover)]'
                  )}
                >
                  {pill.label}
                </button>
              )
            })}

            {/* F31: Pill interactivo para filtrar propiedades con datos pendientes */}
            <button
              type="button"
              aria-pressed={filterIncompleteOnly}
              onClick={() => {
                setFilterIncompleteOnly((prev) => !prev)
                setCurrentPage(1)
              }}
              className={cn(
                'adm-focus-ring inline-flex items-center gap-1.5 h-7 px-3 rounded-[var(--adm-radius-full)] text-[12px] font-semibold border transition-colors cursor-pointer',
                filterIncompleteOnly
                  ? 'bg-[var(--adm-warning-solid-bg)] text-[var(--adm-warning-solid-ink)] border-transparent'
                  : 'bg-[var(--adm-surface)] text-[var(--adm-ink-secondary)] border-[var(--adm-border)] hover:text-[var(--adm-ink)] hover:bg-[var(--adm-surface-hover)]'
              )}
            >
              <AlertCircle className="size-3.5" aria-hidden="true" />
              <span>Datos pendientes ({stats.incomplete})</span>
            </button>

            {activeFilterCount > 0 && (
              <AdminButton
                type="button"
                variant="ghost"
                size="sm"
                onClick={clearAllFilters}
                className="text-[var(--adm-brand-text)]"
              >
                <FilterX className="size-3.5" aria-hidden="true" />
                <span>Limpiar filtros ({activeFilterCount})</span>
              </AdminButton>
            )}
          </div>

          <div className="flex items-center gap-3 min-w-[210px]">
            <div
              className="h-2 flex-1 overflow-hidden rounded-[var(--adm-radius-full)] bg-[var(--adm-surface-subtle)]"
              role="progressbar"
              aria-label="Progreso de auditoría física"
              aria-valuenow={stats.auditPct}
              aria-valuemin={0}
              aria-valuemax={100}
            >
              <div
                className="h-full rounded-[var(--adm-radius-full)] bg-[var(--adm-success-dot)] transition-[width] duration-200"
                style={{ width: `${stats.auditPct}%` }}
              />
            </div>
            <span className="adm-tabular shrink-0 text-[12px] font-semibold text-[var(--adm-ink)]">
              {stats.audited}/{stats.total} ({stats.auditPct}%)
            </span>
          </div>
        </div>
      </section>

      {/* ========================================================================= */}
      {/* 4. CONTENEDOR DE TABLA MAESTRA (VISTA PROPIEDADES O VISTA MATRIZ) */}
      {/* ========================================================================= */}
      <div className="space-y-2.5">
        {/* Sub-barra de tabla: Presets de Vista Matriz + Conteo + Por página */}
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between px-0.5">
          <div className="flex flex-wrap items-center gap-2 text-[13px] text-[var(--adm-ink-secondary)]">
            <span>
              Mostrando{' '}
              <strong className="adm-tabular font-semibold text-[var(--adm-ink)]">
                {rangeStart}–{rangeEnd}
              </strong>{' '}
              de{' '}
              <strong className="adm-tabular font-semibold text-[var(--adm-ink)]">
                {filteredContracts.length}
              </strong>{' '}
              propiedades
            </span>
            {selectedIds.size > 0 && (
              <div className="inline-flex flex-wrap items-center gap-1.5">
                <AdminBadge tone="brand" shape="pill">
                  {selectedIds.size} seleccionadas
                </AdminBadge>
                <AdminButton
                  type="button"
                  variant="subtle"
                  size="sm"
                  onClick={() => exportToExcel(true)}
                >
                  <Download className="size-3.5 text-[var(--adm-brand-text)]" aria-hidden="true" />
                  <span>Exportar selección</span>
                </AdminButton>
                <AdminButton
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => setSelectedIds(new Set())}
                  aria-label="Limpiar selección"
                >
                  <X className="size-3.5" aria-hidden="true" />
                  <span>Quitar selección</span>
                </AdminButton>
              </div>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {viewFormat === 'detailed' && (
              <div
                role="group"
                aria-label="Presets de columnas de Vista Matriz"
                className="inline-flex flex-wrap items-center gap-1"
              >
                <span className="adm-aux-text mr-1 font-medium">Presets:</span>
                {COLUMN_PRESETS.map((preset) => (
                  <button
                    key={preset.id}
                    type="button"
                    aria-pressed={activePreset === preset.id}
                    onClick={() => applyColumnPreset(preset.id)}
                    className={cn(
                      'adm-focus-ring h-7 px-2.5 rounded-[var(--adm-radius-sm)] text-[12px] font-medium border transition-colors cursor-pointer',
                      activePreset === preset.id
                        ? 'border-[var(--adm-brand-tint-border)] bg-[var(--adm-brand-tint)] text-[var(--adm-brand-tint-ink)] font-semibold'
                        : 'border-[var(--adm-border)] bg-[var(--adm-surface)] text-[var(--adm-ink-secondary)] hover:text-[var(--adm-ink)] hover:bg-[var(--adm-surface-hover)]'
                    )}
                  >
                    {preset.label}
                  </button>
                ))}
              </div>
            )}

            <div className="flex items-center gap-1.5 text-[12px] text-[var(--adm-ink-secondary)]">
              <label htmlFor="arriendos-page-size" className="font-medium">
                Por pág:
              </label>
              <AdminSelect
                id="arriendos-page-size"
                value={pageSize}
                onChange={(e) => {
                  setPageSize(Number(e.target.value))
                  setCurrentPage(1)
                }}
                containerClassName="w-[74px]"
                className="h-8 pl-2.5 pr-7 text-[13px]"
              >
                <option value={10}>10</option>
                <option value={25}>25</option>
                <option value={50}>50</option>
                <option value={100}>100</option>
              </AdminSelect>
            </div>
          </div>
        </div>

        {/* ===================================================================== */}
        {/* MODO A: VISTA PROPIEDADES (EJECUTIVA DIFERENCIADA) */}
        {/* ===================================================================== */}
        {viewFormat === 'properties' ? (
          <AdminTable density={tableDensity} maxHeightClassName="max-h-[68vh]">
            <AdminTableHeader>
              <tr>
                <AdminTableHead align="center" className="w-11">
                  <input
                    type="checkbox"
                    aria-label="Seleccionar todas las propiedades de esta página"
                    checked={
                      paginatedContracts.length > 0 &&
                      paginatedContracts.every((c) => selectedIds.has(c.id))
                    }
                    onChange={toggleSelectAll}
                    className="adm-focus-ring size-4 rounded border-[var(--adm-border-control)] accent-[var(--adm-brand)] cursor-pointer"
                  />
                </AdminTableHead>
                <AdminTableHead align="center" className="w-14">
                  Tipo
                </AdminTableHead>
                <AdminTableHead>Dirección</AdminTableHead>
                <AdminTableHead align="center" className="w-24">
                  Ficha
                </AdminTableHead>
                <AdminTableHead>Dueño</AdminTableHead>
                <AdminTableHead>Arrendatario</AdminTableHead>
                <AdminTableHead align="right">Monto</AdminTableHead>
                <AdminTableHead align="center">Estado</AdminTableHead>
              </tr>
            </AdminTableHeader>

            <AdminTableBody>
              {paginatedContracts.length === 0 ? (
                <tr>
                  <td colSpan={8} className="px-6 py-12 text-center">
                    <p className="text-[14px] font-medium text-[var(--adm-ink)]">
                      No se encontraron propiedades con los filtros aplicados.
                    </p>
                    <p className="mt-1 text-[13px] text-[var(--adm-ink-secondary)]">
                      Ajusta tu búsqueda o restablece los filtros para ver la cartera completa.
                    </p>
                    {/* F31: Pill interactivo para filtrar propiedades con datos pendientes */}
            <button
              type="button"
              aria-pressed={filterIncompleteOnly}
              onClick={() => {
                setFilterIncompleteOnly((prev) => !prev)
                setCurrentPage(1)
              }}
              className={cn(
                'adm-focus-ring inline-flex items-center gap-1.5 h-7 px-3 rounded-[var(--adm-radius-full)] text-[12px] font-semibold border transition-colors cursor-pointer',
                filterIncompleteOnly
                  ? 'bg-[var(--adm-warning-solid-bg)] text-[var(--adm-warning-solid-ink)] border-transparent'
                  : 'bg-[var(--adm-surface)] text-[var(--adm-ink-secondary)] border-[var(--adm-border)] hover:text-[var(--adm-ink)] hover:bg-[var(--adm-surface-hover)]'
              )}
            >
              <AlertCircle className="size-3.5" aria-hidden="true" />
              <span>Datos pendientes ({stats.incomplete})</span>
            </button>

            {activeFilterCount > 0 && (
                      <div className="mt-4">
                        <AdminButton type="button" variant="secondary" onClick={clearAllFilters}>
                          <FilterX className="size-4" aria-hidden="true" />
                          <span>Restablecer filtros</span>
                        </AdminButton>
                      </div>
                    )}
                  </td>
                </tr>
              ) : (
                paginatedContracts.map((c) => {
                  const isSelected = selectedIds.has(c.id)
                  const isSold = c.status === 'Vendido'
                  const isInWithdrawal = c.status === 'En Retiro'
                  const isVacant =
                    c.status === 'Disponible' ||
                    !c.tenantName ||
                    c.tenantName.toLowerCase().includes('sin arrendatario')
                  const isIncomplete = isContractIncomplete(c)
                  const voucherPaymentStatus = c.latestVoucher?.paymentStatus || ''
                  const paymentStatusLower = voucherPaymentStatus.toLowerCase()
                  const pendingBalance = c.latestVoucher?.pendingBalance ?? 0
                  const propertyTypeLower = (c.propertyType || '').toLowerCase()
                  const isParking =
                    propertyTypeLower.includes('estacion') || propertyTypeLower.includes('parking')
                  const isWarehouse =
                    propertyTypeLower.includes('bodega') || propertyTypeLower.includes('almacen')
                  const isOffice =
                    propertyTypeLower.includes('oficina') || propertyTypeLower.includes('edificio')

                  const headline = formatPropertyHeadline(c.building, c.unitNumber)

                  // F4: Estado real consolidado (nunca muestra AL DÍA si el voucher está Pendiente o Parcial)
                  const resolvedStatusBadge: {
                    label: string
                    tone: 'success' | 'warning' | 'danger' | 'info' | 'purple' | 'neutral'
                  } = isSold
                    ? { label: 'VENDIDO', tone: 'purple' }
                    : isVacant
                      ? { label: 'VACANTE', tone: 'neutral' }
                      : isInWithdrawal
                        ? { label: 'EN RETIRO', tone: 'warning' }
                        : paymentStatusLower === 'pagado'
                          ? { label: 'AL DÍA', tone: 'success' }
                          : paymentStatusLower === 'parcial'
                            ? { label: 'PAGO PARCIAL', tone: 'warning' }
                            : paymentStatusLower === 'saldo a favor'
                              ? { label: 'SALDO A FAVOR', tone: 'info' }
                              : paymentStatusLower.includes('expirado') ||
                                  paymentStatusLower.includes('atrasado') ||
                                  paymentStatusLower.includes('mora')
                                ? { label: 'PAGO ATRASADO', tone: 'danger' }
                                : paymentStatusLower === 'pendiente'
                                  ? { label: 'PENDIENTE', tone: 'danger' }
                                  : { label: 'SIN LIQUIDAR', tone: 'neutral' }

                  return (
                    <AdminTableRow key={c.id} selected={isSelected}>
                      <AdminTableCell align="center">
                        <input
                          type="checkbox"
                          aria-label={`Seleccionar ${headline}`}
                          checked={isSelected}
                          onChange={() => toggleSelectId(c.id)}
                          className="adm-focus-ring size-4 rounded border-[var(--adm-border-control)] accent-[var(--adm-brand)] cursor-pointer"
                        />
                      </AdminTableCell>

                      <AdminTableCell align="center">
                        <AdminTooltip content={c.propertyType || 'Propiedad'} side="top">
                          <div className="mx-auto flex size-8 items-center justify-center rounded-[var(--adm-radius-md)] border border-[var(--adm-info-border)] bg-[var(--adm-info-bg)] text-[var(--adm-info-ink)]">
                            {isWarehouse ? (
                              <Warehouse className="size-4" aria-hidden="true" />
                            ) : isParking ? (
                              <Car className="size-4" aria-hidden="true" />
                            ) : isOffice ? (
                              <Building2 className="size-4" aria-hidden="true" />
                            ) : (
                              <Home className="size-4" aria-hidden="true" />
                            )}
                          </div>
                        </AdminTooltip>
                      </AdminTableCell>

                      <AdminTableCell>
                        <button
                          type="button"
                          onClick={() => {
                            setEditingContract(c)
                            setModalInitialMode('view')
                          }}
                          className="adm-focus-ring text-left font-semibold text-[var(--adm-ink)] hover:text-[var(--adm-brand-text)] transition-colors cursor-pointer rounded-[var(--adm-radius-xs)]"
                        >
                          {headline}
                        </button>
                        <div
                          className={cn(
                            'mt-0.5 text-[12px]',
                            c.address?.trim()
                              ? 'text-[var(--adm-ink-secondary)]'
                              : 'italic text-[var(--adm-ink-muted)]'
                          )}
                        >
                          {c.address?.trim() || 'Sin dirección registrada'}
                        </div>
                        <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                          {isIncomplete ? (
                            <AdminBadge
                              tone="warning"
                              shape="soft"
                              title="Falta completar RUT, teléfono, fecha de contrato o ROL"
                            >
                              <AlertCircle className="size-3" aria-hidden="true" />
                              <span>Datos pendientes</span>
                            </AdminBadge>
                          ) : (
                            !isVacant &&
                            !isSold && (
                              <AdminBadge tone="success" shape="pill">
                                Ficha completa
                              </AdminBadge>
                            )
                          )}
                          {c.isAudited && (
                            <AdminBadge
                              tone="success"
                              shape="soft"
                              title={
                                c.auditedAt
                                  ? `Revisado el ${new Date(c.auditedAt).toLocaleDateString('es-CL')}${c.auditedBy ? ` por ${c.auditedBy}` : ''}`
                                  : 'Contrato físico revisado'
                              }
                            >
                              <ClipboardCheck className="size-3.5" aria-hidden="true" />
                              <span>Revisado</span>
                            </AdminBadge>
                          )}
                          {c.workOrders && c.workOrders.length > 0 && (
                            <AdminBadge
                              tone="brand"
                              shape="soft"
                              title={`${c.workOrders.length} Orden(es) de Trabajo vinculadas`}
                            >
                              <Wrench className="size-3" aria-hidden="true" />
                              <span>{c.workOrders.length} OT</span>
                            </AdminBadge>
                          )}
                        </div>
                      </AdminTableCell>

                      <AdminTableCell align="center">
                        <div className="flex items-center justify-center gap-1">
                          <AdminTooltip content="Ver ficha completa" side="top">
                            <AdminButton
                              type="button"
                              variant="ghost"
                              size="icon"
                              aria-label={`Ver ficha de ${headline}`}
                              onClick={() => {
                                setEditingContract(c)
                                setModalInitialMode('view')
                              }}
                            >
                              <FileText className="size-4" aria-hidden="true" />
                            </AdminButton>
                          </AdminTooltip>
                          <AdminTooltip content="Editar ficha" side="top">
                            <AdminButton
                              type="button"
                              variant="ghost"
                              size="icon"
                              aria-label={`Editar ficha de ${headline}`}
                              className="text-[var(--adm-brand-text)] hover:bg-[var(--adm-brand-tint)]"
                              onClick={() => {
                                setEditingContract(c)
                                setModalInitialMode('edit')
                              }}
                            >
                              <Pencil className="size-4" aria-hidden="true" />
                            </AdminButton>
                          </AdminTooltip>
                        </div>
                      </AdminTableCell>

                      <AdminTableCell>
                        <div
                          className={cn(
                            'font-medium line-clamp-1',
                            c.company?.name
                              ? 'text-[var(--adm-ink)]'
                              : 'italic text-[var(--adm-ink-muted)]'
                          )}
                        >
                          {c.company?.name || 'Sin empresa asignada'}
                        </div>
                        <div className="adm-mono mt-0.5 text-[12px] text-[var(--adm-ink-secondary)]">
                          {c.company?.code || 'Sin código'}
                        </div>
                      </AdminTableCell>

                      <AdminTableCell>
                        <div className="font-medium text-[var(--adm-ink)] line-clamp-1">
                          {isVacant ? 'Sin arrendatario' : c.tenantName}
                        </div>
                        <div className="adm-mono mt-0.5 text-[12px] text-[var(--adm-ink-secondary)]">
                          {isVacant ? '—' : c.tenantRut || 'Sin RUT'}
                        </div>
                      </AdminTableCell>

                      <AdminTableCell align="right" numeric>
                        <span className="font-semibold text-[var(--adm-ink)]">
                          {isVacant
                            ? 'Sin monto'
                            : c.totalRent
                              ? `$${c.totalRent.toLocaleString('es-CL')}`
                              : '$0'}
                        </span>
                      </AdminTableCell>

                      <AdminTableCell align="center">
                        <div className="flex flex-col items-center gap-1">
                          <AdminBadge tone={resolvedStatusBadge.tone} shape="pill" dot>
                            {resolvedStatusBadge.label}
                          </AdminBadge>
                          {!isVacant && !isSold && pendingBalance > 0 && (
                            <span className="adm-tabular text-[11px] font-medium text-[var(--adm-warning-ink)]">
                              Saldo: ${Math.round(pendingBalance).toLocaleString('es-CL')}
                            </span>
                          )}
                        </div>
                      </AdminTableCell>
                    </AdminTableRow>
                  )
                })
              )}
            </AdminTableBody>
          </AdminTable>
        ) : (
          /* ===================================================================== */
          /* MODO B: VISTA MATRIZ (COMPLETA CON COLUMNAS CONGELADAS Y PORTALES) */
          /* ===================================================================== */
          <AdminTable density={tableDensity} maxHeightClassName="max-h-[68vh]">
            <AdminTableHeader>
              <tr>
                {visibleColumns.inmueble && (
                  <AdminTableHead sticky="left" className="min-w-[210px]">
                    Inmueble / Unidad
                  </AdminTableHead>
                )}
                {visibleColumns.tipo && <AdminTableHead>Tipo</AdminTableHead>}
                {visibleColumns.rol && <AdminTableHead>ROL</AdminTableHead>}
                {visibleColumns.bodega && <AdminTableHead>Bodega</AdminTableHead>}
                {visibleColumns.estacionamiento && <AdminTableHead>Est.</AdminTableHead>}
                {visibleColumns.empresa && <AdminTableHead>Empresa</AdminTableHead>}
                {visibleColumns.arrendatario && (
                  <AdminTableHead className="min-w-[180px]">Arrendatario</AdminTableHead>
                )}
                {visibleColumns.rut && <AdminTableHead>RUT</AdminTableHead>}
                {visibleColumns.telefono && <AdminTableHead>Teléfono</AdminTableHead>}
                {visibleColumns.correo && <AdminTableHead>Correo</AdminTableHead>}
                {visibleColumns.aval && <AdminTableHead>Aval / Contacto</AdminTableHead>}
                {visibleColumns.fechaContrato && <AdminTableHead>Fecha Contrato</AdminTableHead>}
                {visibleColumns.renovacion && <AdminTableHead>Renovación</AdminTableHead>}
                {visibleColumns.arriendoBase && (
                  <AdminTableHead align="right">Arriendo Base</AdminTableHead>
                )}
                {visibleColumns.reajustePorc && (
                  <AdminTableHead align="right">% Reajuste</AdminTableHead>
                )}
                {visibleColumns.reajusteMonto && (
                  <AdminTableHead align="right">Reajuste $</AdminTableHead>
                )}
                {visibleColumns.valorT && (
                  <AdminTableHead align="right" className="text-[var(--adm-ink)]">
                    Valor T
                  </AdminTableHead>
                )}
                {visibleColumns.total && (
                  <AdminTableHead align="right" className="text-[var(--adm-brand-text)]">
                    Total a Pagar
                  </AdminTableHead>
                )}
                {visibleColumns.saldoPendiente && (
                  <AdminTableHead align="right">Saldo Pendiente</AdminTableHead>
                )}
                {visibleColumns.garantia && <AdminTableHead align="right">Garantía</AdminTableHead>}
                {visibleColumns.gastosComunes && (
                  <AdminTableHead align="right">G. Comunes</AdminTableHead>
                )}
                {visibleColumns.arriendoAnterior && (
                  <AdminTableHead align="right">Arr. Anterior</AdminTableHead>
                )}
                {visibleColumns.estadoPropiedad && (
                  <AdminTableHead align="center">Estado Inmueble</AdminTableHead>
                )}
                {visibleColumns.estadoPago && (
                  <AdminTableHead align="center">Estado Pago</AdminTableHead>
                )}
                {visibleColumns.acciones && (
                  <AdminTableHead align="center" sticky="right">
                    Acciones
                  </AdminTableHead>
                )}
              </tr>
            </AdminTableHeader>

            <AdminTableBody>
              {paginatedContracts.length === 0 ? (
                <tr>
                  <td colSpan={activeColumnsCount || 1} className="px-6 py-12 text-center">
                    <p className="text-[14px] font-medium text-[var(--adm-ink)]">
                      No se encontraron propiedades que coincidan con los filtros aplicados.
                    </p>
                    {/* F31: Pill interactivo para filtrar propiedades con datos pendientes */}
            <button
              type="button"
              aria-pressed={filterIncompleteOnly}
              onClick={() => {
                setFilterIncompleteOnly((prev) => !prev)
                setCurrentPage(1)
              }}
              className={cn(
                'adm-focus-ring inline-flex items-center gap-1.5 h-7 px-3 rounded-[var(--adm-radius-full)] text-[12px] font-semibold border transition-colors cursor-pointer',
                filterIncompleteOnly
                  ? 'bg-[var(--adm-warning-solid-bg)] text-[var(--adm-warning-solid-ink)] border-transparent'
                  : 'bg-[var(--adm-surface)] text-[var(--adm-ink-secondary)] border-[var(--adm-border)] hover:text-[var(--adm-ink)] hover:bg-[var(--adm-surface-hover)]'
              )}
            >
              <AlertCircle className="size-3.5" aria-hidden="true" />
              <span>Datos pendientes ({stats.incomplete})</span>
            </button>

            {activeFilterCount > 0 && (
                      <div className="mt-4">
                        <AdminButton type="button" variant="secondary" onClick={clearAllFilters}>
                          <FilterX className="size-4" aria-hidden="true" />
                          <span>Restablecer filtros</span>
                        </AdminButton>
                      </div>
                    )}
                  </td>
                </tr>
              ) : (
                paginatedContracts.map((c) => {
                  const isIncomplete = isContractIncomplete(c)
                  const totalPayable = c.latestVoucher?.totalMonth ?? c.totalRent
                  const pendingBalance = c.latestVoucher?.pendingBalance ?? 0
                  const paymentStatus =
                    c.latestVoucher?.paymentStatus ??
                    (c.status === 'Disponible'
                      ? 'Disponible'
                      : c.status === 'Vendido'
                        ? 'Vendido'
                        : 'Pendiente')
                  const isInactiveRow = c.status === 'Disponible' || c.status === 'Vendido'
                  const headline = formatPropertyHeadline(c.building, c.unitNumber)

                  return (
                    <AdminTableRow
                      key={c.id}
                      className={isInactiveRow ? 'bg-[var(--adm-surface-subtle)]/40' : undefined}
                    >
                      {visibleColumns.inmueble && (
                        <AdminTableCell
                          sticky="left"
                          className={
                            isInactiveRow ? 'bg-[var(--adm-surface-subtle)]' : undefined
                          }
                        >
                          <button
                            type="button"
                            onClick={() => {
                              setEditingContract(c)
                              setModalInitialMode('view')
                            }}
                            className="adm-focus-ring text-left font-semibold text-[var(--adm-ink)] hover:text-[var(--adm-brand-text)] transition-colors cursor-pointer rounded-[var(--adm-radius-xs)] flex items-center gap-1.5 flex-wrap"
                          >
                            {c.building && <span>{c.building}</span>}
                            <span className="text-[var(--adm-brand-text)] font-bold">
                              N° {c.unitNumber}
                            </span>
                          </button>
                          <div className="mt-1 flex flex-wrap items-center gap-1.5 text-[12px] text-[var(--adm-ink-secondary)]">
                            <span className="rounded-[var(--adm-radius-xs)] bg-[var(--adm-surface-subtle)] border border-[var(--adm-border)] px-1.5 py-0.5 text-[11px] font-medium">
                              {c.propertyType}
                            </span>
                            {c.rol && <span className="adm-mono text-[11px]">ROL {c.rol}</span>}
                            {c.isAudited && (
                              <span className="inline-flex items-center gap-0.5 text-[11px] font-semibold text-[var(--adm-success-ink)]">
                                <ClipboardCheck className="size-3" aria-hidden="true" />
                                <span>Rev.</span>
                              </span>
                            )}
                            {c.workOrders && c.workOrders.length > 0 && (
                              <span className="inline-flex items-center gap-0.5 text-[11px] font-semibold text-[var(--adm-brand-text)]">
                                <Wrench className="size-3" aria-hidden="true" />
                                <span>{c.workOrders.length} OT</span>
                              </span>
                            )}
                          </div>
                        </AdminTableCell>
                      )}

                      {visibleColumns.tipo && (
                        <AdminTableCell>
                          <AdminBadge tone="neutral">{c.propertyType}</AdminBadge>
                        </AdminTableCell>
                      )}

                      {visibleColumns.rol && (
                        <AdminTableCell className="adm-mono whitespace-nowrap text-[12px]">
                          {c.rol || <span className="text-[var(--adm-ink-muted)]">—</span>}
                        </AdminTableCell>
                      )}

                      {visibleColumns.bodega && (
                        <AdminTableCell className="whitespace-nowrap">
                          {c.storageNumber ? (
                            `Bod. ${c.storageNumber}`
                          ) : (
                            <span className="text-[var(--adm-ink-muted)]">—</span>
                          )}
                        </AdminTableCell>
                      )}

                      {visibleColumns.estacionamiento && (
                        <AdminTableCell className="whitespace-nowrap">
                          {c.parkingNumber ? (
                            `Est. ${c.parkingNumber}`
                          ) : (
                            <span className="text-[var(--adm-ink-muted)]">—</span>
                          )}
                        </AdminTableCell>
                      )}

                      {visibleColumns.empresa && (
                        <AdminTableCell>
                          <AdminBadge tone="neutral">{c.company?.code || 'JR'}</AdminBadge>
                          {c.newAssignee && (
                            <div
                              className="adm-aux-text mt-1 max-w-[130px] truncate"
                              title={c.newAssignee}
                            >
                              {c.newAssignee}
                            </div>
                          )}
                        </AdminTableCell>
                      )}

                      {visibleColumns.arrendatario && (
                        <AdminTableCell>
                          <div className="flex items-center gap-1.5 font-medium text-[var(--adm-ink)]">
                            <span className="line-clamp-1">{c.tenantName}</span>
                            {isIncomplete && (
                              <AdminTooltip content="Ficha con datos incompletos" side="top">
                                <span
                                  aria-label="Ficha con datos incompletos"
                                  className="size-2 rounded-full bg-[var(--adm-warning-dot)] shrink-0"
                                />
                              </AdminTooltip>
                            )}
                          </div>
                          {c.tenantRut && (
                            <div className="adm-mono mt-0.5 text-[12px] text-[var(--adm-ink-secondary)]">
                              {c.tenantRut}
                            </div>
                          )}
                        </AdminTableCell>
                      )}

                      {visibleColumns.rut && (
                        <AdminTableCell className="adm-mono whitespace-nowrap text-[12px]">
                          {c.tenantRut || <span className="text-[var(--adm-ink-muted)]">—</span>}
                        </AdminTableCell>
                      )}

                      {visibleColumns.telefono && (
                        <AdminTableCell className="whitespace-nowrap text-[12px]">
                          {c.tenantPhone ? (
                            <span className="inline-flex items-center gap-1.5">
                              <Phone
                                className="size-3.5 text-[var(--adm-ink-muted)] shrink-0"
                                aria-hidden="true"
                              />
                              <span className="adm-tabular">{c.tenantPhone}</span>
                            </span>
                          ) : (
                            <span className="text-[var(--adm-ink-muted)]">—</span>
                          )}
                        </AdminTableCell>
                      )}

                      {visibleColumns.correo && (
                        <AdminTableCell className="text-[12px]">
                          {c.tenantEmail ? (
                            <span
                              className="inline-flex items-center gap-1.5 text-[var(--adm-ink-secondary)] max-w-[190px] truncate"
                              title={c.tenantEmail}
                            >
                              <Mail className="size-3.5 shrink-0" aria-hidden="true" />
                              <span className="truncate">{c.tenantEmail}</span>
                            </span>
                          ) : (
                            <span className="text-[var(--adm-ink-muted)]">—</span>
                          )}
                        </AdminTableCell>
                      )}

                      {visibleColumns.aval && (
                        <AdminTableCell className="text-[12px]">
                          {c.otherContactInfo || c.guarantorRelation ? (
                            <div>
                              <div className="font-medium text-[var(--adm-ink)]">
                                {c.otherContactInfo || 'Contacto'}
                              </div>
                              <div className="adm-aux-text">
                                {c.guarantorRelation} {c.guarantorPhone}
                              </div>
                            </div>
                          ) : (
                            <span className="text-[var(--adm-ink-muted)]">—</span>
                          )}
                        </AdminTableCell>
                      )}

                      {visibleColumns.fechaContrato && (
                        <AdminTableCell className="whitespace-nowrap">
                          {c.contractDate ? (
                            <span className="adm-mono rounded-[var(--adm-radius-xs)] bg-[var(--adm-surface-subtle)] border border-[var(--adm-border)] px-2 py-0.5 text-[12px] text-[var(--adm-ink)]">
                              {c.contractDate}
                            </span>
                          ) : (
                            <span className="adm-aux-text">Sin fecha</span>
                          )}
                        </AdminTableCell>
                      )}

                      {visibleColumns.renovacion && (
                        <AdminTableCell className="whitespace-nowrap text-[12px] text-[var(--adm-ink-secondary)]">
                          {c.renewalPeriod || '1 AÑO'}
                        </AdminTableCell>
                      )}

                      {visibleColumns.arriendoBase && (
                        <AdminTableCell align="right" numeric>
                          ${c.baseRent.toLocaleString('es-CL')}
                        </AdminTableCell>
                      )}

                      {visibleColumns.reajustePorc && (
                        <AdminTableCell
                          align="right"
                          numeric
                          className="text-[var(--adm-ink-secondary)]"
                        >
                          {c.adjustmentPercentage
                            ? `${normalizePercentToDisplay(c.adjustmentPercentage).toLocaleString('es-CL', { maximumFractionDigits: 2 })}%`
                            : '—'}
                        </AdminTableCell>
                      )}

                      {visibleColumns.reajusteMonto && (
                        <AdminTableCell
                          align="right"
                          numeric
                          className="text-[var(--adm-ink-secondary)]"
                        >
                          {c.adjustmentAmount
                            ? `$${c.adjustmentAmount.toLocaleString('es-CL')}`
                            : '—'}
                        </AdminTableCell>
                      )}

                      {visibleColumns.valorT && (
                        <AdminTableCell align="right" numeric className="font-semibold">
                          ${c.totalRent.toLocaleString('es-CL')}
                        </AdminTableCell>
                      )}

                      {visibleColumns.total && (
                        <AdminTableCell
                          align="right"
                          numeric
                          className="font-bold text-[var(--adm-brand-text)]"
                        >
                          ${totalPayable.toLocaleString('es-CL')}
                        </AdminTableCell>
                      )}

                      {visibleColumns.saldoPendiente && (
                        <AdminTableCell align="right" numeric className="font-semibold">
                          {pendingBalance === 0 ? (
                            <span className="text-[var(--adm-success-ink)]">$0</span>
                          ) : pendingBalance < 0 ? (
                            <span
                              className="text-[var(--adm-info-ink)]"
                              title="Saldo a favor"
                            >
                              -${Math.abs(pendingBalance).toLocaleString('es-CL')}
                            </span>
                          ) : (
                            <span
                              className="text-[var(--adm-warning-ink)]"
                              title="Saldo pendiente de pago"
                            >
                              ${pendingBalance.toLocaleString('es-CL')}
                            </span>
                          )}
                        </AdminTableCell>
                      )}

                      {visibleColumns.garantia && (
                        <AdminTableCell
                          align="right"
                          numeric
                          className="text-[var(--adm-ink-secondary)]"
                        >
                          {c.guaranteeAmount
                            ? `$${c.guaranteeAmount.toLocaleString('es-CL')}`
                            : '—'}
                        </AdminTableCell>
                      )}

                      {visibleColumns.gastosComunes && (
                        <AdminTableCell
                          align="right"
                          numeric
                          className="text-[var(--adm-ink-secondary)]"
                        >
                          {c.expensesCharge
                            ? `$${c.expensesCharge.toLocaleString('es-CL')}`
                            : '—'}
                        </AdminTableCell>
                      )}

                      {visibleColumns.arriendoAnterior && (
                        <AdminTableCell
                          align="right"
                          numeric
                          className="text-[var(--adm-ink-secondary)]"
                        >
                          {c.previousRent
                            ? `$${c.previousRent.toLocaleString('es-CL')}`
                            : '—'}
                        </AdminTableCell>
                      )}

                      {visibleColumns.estadoPropiedad && (
                        <AdminTableCell align="center">
                          <AdminPopover
                            open={statusMenuContractId === c.id}
                            onOpenChange={(open) => setStatusMenuContractId(open ? c.id : null)}
                            align="center"
                            trigger={
                              <button
                                type="button"
                                aria-label={`Cambiar estado de ${headline} (actual: ${c.status})`}
                                aria-expanded={statusMenuContractId === c.id}
                                className="adm-focus-ring inline-flex items-center gap-1 rounded-[var(--adm-radius-full)] cursor-pointer"
                              >
                                <AdminBadge tone={getPropertyStatusTone(c.status)} shape="pill" dot>
                                  <span>{c.status}</span>
                                  <ChevronDown className="size-3 opacity-75" aria-hidden="true" />
                                </AdminBadge>
                              </button>
                            }
                          >
                            <div className="w-56 space-y-1">
                              <div className="px-2.5 py-1 text-[11px] font-semibold uppercase tracking-[0.04em] text-[var(--adm-ink-muted)] border-b border-[var(--adm-border)]">
                                Cambiar Estado
                              </div>
                              {[
                                {
                                  id: 'Ocupado',
                                  label: 'Ocupado',
                                  desc: 'Contrato y arrendatario activo',
                                  dot: 'bg-[var(--adm-success-dot)]',
                                },
                                {
                                  id: 'Disponible',
                                  label: 'Disponible',
                                  desc: 'Vacante / Limpia para arriendo',
                                  dot: 'bg-[var(--adm-info-dot)]',
                                },
                                {
                                  id: 'Vendido',
                                  label: 'Vendido',
                                  desc: 'Inmueble vendido / enajenado',
                                  dot: 'bg-[var(--adm-purple-dot)]',
                                },
                                {
                                  id: 'En Retiro',
                                  label: 'En Retiro',
                                  desc: 'Fuera de uso / remodelación',
                                  dot: 'bg-[var(--adm-warning-dot)]',
                                },
                              ].map((item) => (
                                <button
                                  key={item.id}
                                  type="button"
                                  onClick={() => handleQuickStatusChange(c, item.id)}
                                  className={cn(
                                    'adm-focus-ring flex w-full items-start gap-2.5 rounded-[var(--adm-radius-sm)] px-2.5 py-2 text-left transition-colors cursor-pointer',
                                    c.status === item.id
                                      ? 'bg-[var(--adm-brand-tint)] text-[var(--adm-brand-tint-ink)] font-semibold'
                                      : 'hover:bg-[var(--adm-surface-hover)] text-[var(--adm-ink)]'
                                  )}
                                >
                                  <span
                                    aria-hidden="true"
                                    className={cn('mt-1.5 size-2 rounded-full shrink-0', item.dot)}
                                  />
                                  <div className="min-w-0">
                                    <div className="text-[13px] font-semibold leading-tight">
                                      {item.label}
                                    </div>
                                    <div className="adm-aux-text mt-0.5 leading-tight">
                                      {item.desc}
                                    </div>
                                  </div>
                                </button>
                              ))}
                            </div>
                          </AdminPopover>
                        </AdminTableCell>
                      )}

                      {visibleColumns.estadoPago && (
                        <AdminTableCell align="center">
                          <AdminBadge tone={getPaymentStatusTone(paymentStatus)} shape="pill" dot>
                            {paymentStatus}
                          </AdminBadge>
                        </AdminTableCell>
                      )}

                      {visibleColumns.acciones && (
                        <AdminTableCell
                          align="center"
                          sticky="right"
                          className={
                            isInactiveRow ? 'bg-[var(--adm-surface-subtle)]' : undefined
                          }
                        >
                          <div className="flex items-center justify-center gap-1">
                            <AdminTooltip content="Ver ficha" side="top">
                              <AdminButton
                                type="button"
                                variant="ghost"
                                size="icon"
                                aria-label={`Ver ficha de ${headline}`}
                                onClick={() => {
                                  setEditingContract(c)
                                  setModalInitialMode('view')
                                }}
                              >
                                <FileText className="size-4" aria-hidden="true" />
                              </AdminButton>
                            </AdminTooltip>

                            <AdminTooltip content="Editar ficha" side="top">
                              <AdminButton
                                type="button"
                                variant="ghost"
                                size="icon"
                                aria-label={`Editar ficha de ${headline}`}
                                className="text-[var(--adm-brand-text)] hover:bg-[var(--adm-brand-tint)]"
                                onClick={() => {
                                  setEditingContract(c)
                                  setModalInitialMode('edit')
                                }}
                              >
                                <Pencil className="size-4" aria-hidden="true" />
                              </AdminButton>
                            </AdminTooltip>

                            {isSuperadmin && (
                              <AdminTooltip content="Eliminar propiedad" side="top">
                                <AdminButton
                                  type="button"
                                  variant="destructive-ghost"
                                  size="icon"
                                  aria-label={`Eliminar ${headline}`}
                                  onClick={() => handleDelete(c.id, headline)}
                                >
                                  <Trash2 className="size-4" aria-hidden="true" />
                                </AdminButton>
                              </AdminTooltip>
                            )}
                          </div>
                        </AdminTableCell>
                      )}
                    </AdminTableRow>
                  )
                })
              )}
            </AdminTableBody>
          </AdminTable>
        )}

        {/* Paginación accesible */}
        {totalPages > 1 && (
          <nav
            aria-label="Paginación de propiedades"
            className="flex flex-wrap items-center justify-between gap-3 rounded-[var(--adm-radius-lg)] border border-[var(--adm-border)] bg-[var(--adm-surface)] px-4 py-2.5 text-[13px]"
          >
            <span className="text-[var(--adm-ink-secondary)]">
              Página{' '}
              <strong className="adm-tabular font-semibold text-[var(--adm-ink)]">
                {safeCurrentPage}
              </strong>{' '}
              de{' '}
              <strong className="adm-tabular font-semibold text-[var(--adm-ink)]">
                {totalPages}
              </strong>
            </span>

            <div className="flex items-center gap-1">
              <AdminButton
                type="button"
                variant="secondary"
                size="icon"
                disabled={safeCurrentPage === 1}
                aria-label="Primera página"
                onClick={() => setCurrentPage(1)}
              >
                <ChevronsLeft className="size-4" aria-hidden="true" />
              </AdminButton>
              <AdminButton
                type="button"
                variant="secondary"
                size="icon"
                disabled={safeCurrentPage === 1}
                aria-label="Página anterior"
                onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
              >
                <ChevronLeft className="size-4" aria-hidden="true" />
              </AdminButton>

              <span className="adm-tabular px-3 text-[13px] font-semibold text-[var(--adm-ink)]">
                {safeCurrentPage} / {totalPages}
              </span>

              <AdminButton
                type="button"
                variant="secondary"
                size="icon"
                disabled={safeCurrentPage === totalPages}
                aria-label="Página siguiente"
                onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
              >
                <ChevronRight className="size-4" aria-hidden="true" />
              </AdminButton>
              <AdminButton
                type="button"
                variant="secondary"
                size="icon"
                disabled={safeCurrentPage === totalPages}
                aria-label="Última página"
                onClick={() => setCurrentPage(totalPages)}
              >
                <ChevronsRight className="size-4" aria-hidden="true" />
              </AdminButton>
            </div>
          </nav>
        )}
      </div>

      {/* ========================================================================= */}
      {/* 5. DIÁLOGO ACCESIBLE DE PERSONALIZACIÓN DE COLUMNAS */}
      {/* ========================================================================= */}
      <AdminDialog
        open={showColumnModal}
        onOpenChange={setShowColumnModal}
        title="Personalizar columnas de Vista Matriz"
        description="Selecciona los campos visibles. Tus preferencias se guardan automáticamente en este navegador."
        size="lg"
        footer={
          <div className="flex w-full items-center justify-between gap-3">
            <span className="text-[13px] text-[var(--adm-ink-secondary)]">
              <strong className="adm-tabular font-semibold text-[var(--adm-ink)]">
                {activeColumnsCount}
              </strong>{' '}
              de {ALL_COLUMNS.length} columnas activas
            </span>
            <AdminButton type="button" variant="primary" onClick={() => setShowColumnModal(false)}>
              Aplicar y cerrar
            </AdminButton>
          </div>
        }
      >
        <div className="space-y-5">
          {/* Presets rápidos + Acciones */}
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--adm-border)] pb-3">
            <div className="flex flex-wrap items-center gap-1.5">
              {COLUMN_PRESETS.map((preset) => (
                <AdminButton
                  key={preset.id}
                  type="button"
                  size="sm"
                  variant={activePreset === preset.id ? 'primary' : 'subtle'}
                  onClick={() => applyColumnPreset(preset.id)}
                >
                  {preset.label}
                </AdminButton>
              ))}
            </div>
            <div className="flex flex-wrap items-center gap-1.5">
              <AdminButton
                type="button"
                variant="secondary"
                size="sm"
                onClick={() => setAllColumns(true)}
              >
                Todas
              </AdminButton>
              <AdminButton
                type="button"
                variant="secondary"
                size="sm"
                onClick={() => setAllColumns(false)}
              >
                Ninguna
              </AdminButton>
              <AdminButton type="button" variant="ghost" size="sm" onClick={resetColumns}>
                <RotateCcw className="size-3.5" aria-hidden="true" />
                <span>Restaurar</span>
              </AdminButton>
            </div>
          </div>

          {(['Inmueble', 'Arrendatario', 'Contrato', 'Valores', 'Estados'] as const).map(
            (groupName) => {
              const groupCols = ALL_COLUMNS.filter((c) => c.group === groupName)

              return (
                <div key={groupName} className="space-y-2">
                  <h3 className="text-[12px] font-semibold uppercase tracking-[0.04em] text-[var(--adm-brand-text)]">
                    {groupName}
                  </h3>
                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 md:grid-cols-3">
                    {groupCols.map((col) => {
                      const isChecked = !!visibleColumns[col.key]

                      return (
                        <label
                          key={col.key}
                          className={cn(
                            'adm-focus-ring flex items-center gap-2.5 rounded-[var(--adm-radius-md)] border px-3 py-2 text-[13px] cursor-pointer transition-colors',
                            isChecked
                              ? 'border-[var(--adm-brand-tint-border)] bg-[var(--adm-brand-tint)] text-[var(--adm-ink)] font-medium'
                              : 'border-[var(--adm-border)] bg-[var(--adm-surface)] text-[var(--adm-ink-secondary)] hover:border-[var(--adm-border-control)]'
                          )}
                        >
                          <input
                            type="checkbox"
                            checked={isChecked}
                            onChange={() => toggleColumn(col.key)}
                            className="size-4 rounded border-[var(--adm-border-control)] accent-[var(--adm-brand)] cursor-pointer"
                          />
                          <span className="truncate">{col.label}</span>
                        </label>
                      )
                    })}
                  </div>
                </div>
              )
            }
          )}
        </div>
      </AdminDialog>

      {/* ========================================================================= */}
      {/* 6. DIÁLOGO DE CONFIRMACIÓN ACCESIBLE (REEMPLAZA window.confirm) */}
      {/* ========================================================================= */}
      <AdminConfirmDialog
        open={Boolean(confirmState)}
        onOpenChange={(open) => {
          if (!open && !isConfirmLoading) setConfirmState(null)
        }}
        title={confirmState?.title || ''}
        description={confirmState?.description || ''}
        confirmLabel={confirmState?.confirmLabel || 'Confirmar'}
        variant={confirmState?.variant || 'warning'}
        loading={isConfirmLoading}
        onConfirm={async () => {
          if (!confirmState) return
          setIsConfirmLoading(true)
          try {
            await confirmState.onConfirm()
          } finally {
            setIsConfirmLoading(false)
            setConfirmState(null)
          }
        }}
      />

      {/* ========================================================================= */}
      {/* 7. FICHA DE PROPIEDAD / CONTRATO (PANEL LATERAL EVALUABLE / MODAL) */}
      {/* ========================================================================= */}
      {(editingContract || isCreating) && (
        <ContractEditModal
          key={editingContract?.id || 'new-contract'}
          contract={editingContract}
          companies={companies}
          managementCompanies={managementCompanies}
          buildings={buildings}
          initialMode={isCreating ? 'edit' : modalInitialMode}
          initialTab={modalInitialTab}
          currentIndex={editingIndex >= 0 ? editingIndex : undefined}
          totalCount={editingIndex >= 0 ? filteredContracts.length : undefined}
          onNavigatePrev={
            editingIndex > 0
              ? () => setEditingContract(filteredContracts[editingIndex - 1])
              : undefined
          }
          onNavigateNext={
            editingIndex >= 0 && editingIndex < filteredContracts.length - 1
              ? () => setEditingContract(filteredContracts[editingIndex + 1])
              : undefined
          }
          onSaveAndNext={editingIndex >= 0 ? handleSaveAndNext : undefined}
          onClose={() => {
            setEditingContract(null)
            setIsCreating(false)
            setModalInitialTab('inmueble')
          }}
          onSaved={handleSaved}
        />
      )}
    </div>
  )
}
