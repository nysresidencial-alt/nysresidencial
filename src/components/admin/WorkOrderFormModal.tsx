'use client'

import React, { useState, useMemo, useRef, useEffect } from 'react'
import {
  X,
  Search,
  Building2,
  UserCheck,
  Calculator,
  RotateCcw,
  Save,
  Download,
  Loader2,
  Landmark,
  Sparkles,
  Check,
  Wrench,
  Plus,
  Trash2,
} from 'lucide-react'
import { createWorkOrder, updateWorkOrder, WorkOrderInput } from '@/app/admin/ordenes-trabajo/actions'
import {
  downloadWorkOrderPdf,
  formatWorkOrderMoney,
  formatLaborDetail,
  resolveWorkOrderTasks,
  WorkOrderTask,
} from '@/lib/work-order-pdf'

export interface ContractSuggestion {
  id: string
  building: string
  unitNumber: string
  propertyType: string
  address: string | null
  status: string
  tenantName: string
  newAssignee: string | null
  assigneeRut: string | null
  isOwnerActive: boolean
  company: {
    id: string
    code: string
    name: string
    rut: string | null
    landlordName: string | null
  } | null
}

export interface OwnerCompanySuggestion {
  id: string
  code: string
  name: string
  rut: string | null
  landlordName: string | null
}

export interface PropertyOwnerSuggestion {
  id: string
  name: string
  rut: string | null
  isCompany: boolean
  companyName: string | null
  isActive: boolean
}

export interface MaintenanceProviderItem {
  id: string
  name: string
  rut: string | null
  bankName: string | null
  accountType: string | null
  accountNumber: string | null
  email: string | null
  phone: string | null
  specialty: string | null
  createdAt: string
  updatedAt: string
}

export interface WorkOrderItem {
  id: string
  orderNumber: number
  status: string
  startDate: string | null
  endDate: string | null
  contractId: string | null
  ownerName: string
  propertyName: string
  unitLabel: string
  unitNumber: string | null
  billedTo: string | null
  billedToRut: string | null
  description: string
  tasks?: WorkOrderTask[] | null
  materialsCost: number
  laborCost: number
  laborDetail: string | null
  totalCost: number
  providerId: string | null
  providerName: string | null
  providerRut: string | null
  bankName: string | null
  accountType: string | null
  accountNumber: string | null
  providerEmail: string | null
  tenantName: string | null
  observations: string | null
  createdBy: string | null
  createdAt: string
  updatedAt: string
}

interface WorkOrderFormModalProps {
  mode: 'create' | 'edit' | 'duplicate'
  initialOrder?: WorkOrderItem | null
  suggestedNextNumber: number
  contracts: ContractSuggestion[]
  ownerCompanies: OwnerCompanySuggestion[]
  propertyOwners: PropertyOwnerSuggestion[]
  providers: MaintenanceProviderItem[]
  onClose: () => void
  onSaved: (
    savedOrder: WorkOrderItem,
    savedProvider: MaintenanceProviderItem | null,
    isNew: boolean
  ) => void
}

const CHILEAN_BANKS = [
  'BANCO ESTADO',
  'BANCO DE CHILE',
  'BANCO SANTANDER',
  'BANCO BCI',
  'BANCO FALABELLA',
  'BANCO ITAU',
  'BANCO SCOTIABANK',
  'BANCO BICE',
  'BANCO SECURITY',
  'BANCO CONSORCIO',
  'BANCO INTERNACIONAL',
  'MERCADO PAGO',
  'TENPO',
  'COOPEUCH',
]

const ACCOUNT_TYPES = [
  'CUENTA CORRIENTE',
  'CUENTA VISTA',
  'CUENTA RUT',
  'CUENTA DE AHORRO',
]

const UNIT_LABELS = ['CASA', 'DEPTO', 'BODEGA', 'LOCAL', 'ESTAC.', 'OFICINA']

function mapPropertyTypeToUnitLabel(propertyType: string | null | undefined): string {
  const t = (propertyType || '').toLowerCase()
  if (t.includes('casa')) return 'CASA'
  if (t.includes('depto') || t.includes('departamento')) return 'DEPTO'
  if (t.includes('bodega')) return 'BODEGA'
  if (t.includes('local')) return 'LOCAL'
  if (t.includes('estac')) return 'ESTAC.'
  if (t.includes('oficina')) return 'OFICINA'
  return 'CASA'
}

function getTodayIso(): string {
  const now = new Date()
  const y = now.getFullYear()
  const m = String(now.getMonth() + 1).padStart(2, '0')
  const d = String(now.getDate()).padStart(2, '0')
  return `${y}-${m}-${d}`
}

function isPlaceholderTenant(name: string | null | undefined): boolean {
  if (!name) return true
  const lower = name.trim().toLowerCase()
  return (
    !lower ||
    ['disponible', 'vendido', 'por asignar', 'sin arrendatario', '-', 'n/a'].includes(lower)
  )
}

function parseMoneyInput(val: string | number | null | undefined): number {
  if (typeof val === 'number') return Math.max(0, Math.round(val))
  if (!val) return 0
  const digits = String(val).replace(/\D/g, '')
  if (!digits) return 0
  return parseInt(digits, 10) || 0
}

function formatMoneyInput(val: number | string | null | undefined): string {
  const num = parseMoneyInput(val)
  if (!num) return ''
  return num.toLocaleString('es-CL')
}

interface TaskDraft {
  uid: string
  description: string
  materialsCost: string
  laborCost: string
  laborDetail: string
  subtotal: string
  isSubtotalManual: boolean
}

function makeEmptyTask(): TaskDraft {
  return {
    uid: `t_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    description: '',
    materialsCost: '',
    laborCost: '',
    laborDetail: '',
    subtotal: '',
    isSubtotalManual: false,
  }
}

export function WorkOrderFormModal({
  mode,
  initialOrder,
  suggestedNextNumber,
  contracts,
  ownerCompanies,
  propertyOwners,
  providers,
  onClose,
  onSaved,
}: WorkOrderFormModalProps) {
  const isEdit = mode === 'edit' && Boolean(initialOrder?.id)

  // Campos del formulario (exactos de la Orden de Trabajo)
  const [orderNumber, setOrderNumber] = useState<string>(
    isEdit && initialOrder ? String(initialOrder.orderNumber) : String(suggestedNextNumber)
  )
  const [status, setStatus] = useState<string>(
    isEdit && initialOrder ? initialOrder.status : 'En Proceso'
  )
  const [startDate, setStartDate] = useState<string>(
    isEdit && initialOrder ? initialOrder.startDate || '' : getTodayIso()
  )
  const [endDate, setEndDate] = useState<string>(
    isEdit && initialOrder ? initialOrder.endDate || '' : ''
  )

  const [contractId, setContractId] = useState<string | null>(initialOrder?.contractId || null)
  const [ownerName, setOwnerName] = useState<string>((initialOrder?.ownerName || '').toUpperCase())
  const [propertyName, setPropertyName] = useState<string>((initialOrder?.propertyName || '').toUpperCase())
  const [unitLabel, setUnitLabel] = useState<string>((initialOrder?.unitLabel || 'CASA').toUpperCase())
  const [unitNumber, setUnitNumber] = useState<string>((initialOrder?.unitNumber || '').toUpperCase())
  const [billedTo, setBilledTo] = useState<string>((initialOrder?.billedTo || '').toUpperCase())
  const [billedToRut, setBilledToRut] = useState<string>((initialOrder?.billedToRut || '').toUpperCase())

  const [tasks, setTasks] = useState<TaskDraft[]>(() => {
    if (initialOrder) {
      const resolved = resolveWorkOrderTasks(initialOrder)
      return resolved.map((t, idx) => {
        const expected = Math.round((t.materialsCost || 0) + (t.laborCost || 0))
        const sub = t.subtotal !== undefined ? Math.round(t.subtotal) : expected
        return {
          uid: `init_${idx}_${Date.now()}`,
          description: (t.description || '').toUpperCase(),
          materialsCost: formatMoneyInput(t.materialsCost),
          laborCost: formatMoneyInput(t.laborCost),
          laborDetail: (t.laborDetail || '').toUpperCase(),
          subtotal: formatMoneyInput(sub),
          isSubtotalManual: sub !== expected,
        }
      })
    }
    return [makeEmptyTask()]
  })

  const [totalCost, setTotalCost] = useState<string>(
    initialOrder ? formatMoneyInput(initialOrder.totalCost) : ''
  )
  const [isTotalManual, setIsTotalManual] = useState<boolean>(() => {
    if (!initialOrder) return false
    const resolved = resolveWorkOrderTasks(initialOrder)
    const expected = resolved.reduce(
      (sum, t) =>
        sum + (t.subtotal !== undefined ? Math.round(t.subtotal) : Math.round((t.materialsCost || 0) + (t.laborCost || 0))),
      0
    )
    return Math.round(initialOrder.totalCost || 0) !== expected
  })

  const [providerId, setProviderId] = useState<string | null>(initialOrder?.providerId || null)
  const [providerName, setProviderName] = useState<string>((initialOrder?.providerName || '').toUpperCase())
  const [providerRut, setProviderRut] = useState<string>((initialOrder?.providerRut || '').toUpperCase())
  const [bankName, setBankName] = useState<string>((initialOrder?.bankName || '').toUpperCase())
  const [accountType, setAccountType] = useState<string>((initialOrder?.accountType || '').toUpperCase())
  const [accountNumber, setAccountNumber] = useState<string>((initialOrder?.accountNumber || '').toUpperCase())
  const [providerEmail, setProviderEmail] = useState<string>((initialOrder?.providerEmail || '').toLowerCase())
  const [saveProvider, setSaveProvider] = useState<boolean>(true)

  const [tenantName, setTenantName] = useState<string>((initialOrder?.tenantName || '').toUpperCase())
  const [observations, setObservations] = useState<string>((initialOrder?.observations || '').toUpperCase())

  // Búsqueda inteligente de propiedades desde BD
  const [propertySearch, setPropertySearch] = useState<string>('')
  const [showPropDropdown, setShowPropDropdown] = useState<boolean>(false)
  const propDropdownRef = useRef<HTMLDivElement | null>(null)

  // Búsqueda rápida de Compra o Cargo (empresas + propietarios)
  const [showBillingDropdown, setShowBillingDropdown] = useState<boolean>(false)
  const billingDropdownRef = useRef<HTMLDivElement | null>(null)

  // Autocompletado inline en el campo TRABAJO REALIZADO POR
  const [showProviderDropdown, setShowProviderDropdown] = useState<boolean>(false)
  const providerDropdownRef = useRef<HTMLDivElement | null>(null)

  const [isSaving, setIsSaving] = useState<boolean>(false)
  const [error, setError] = useState<string | null>(null)

  // Cerrar dropdowns al hacer clic fuera
  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      if (propDropdownRef.current && !propDropdownRef.current.contains(e.target as Node)) {
        setShowPropDropdown(false)
      }
      if (billingDropdownRef.current && !billingDropdownRef.current.contains(e.target as Node)) {
        setShowBillingDropdown(false)
      }
      if (providerDropdownRef.current && !providerDropdownRef.current.contains(e.target as Node)) {
        setShowProviderDropdown(false)
      }
    }
    document.addEventListener('mousedown', handleClickOutside)
    return () => document.removeEventListener('mousedown', handleClickOutside)
  }, [])

  // Totales agregados de todas las tareas
  const parsedMaterials = useMemo(
    () => tasks.reduce((sum, t) => sum + parseMoneyInput(t.materialsCost), 0),
    [tasks]
  )
  const parsedLabor = useMemo(
    () => tasks.reduce((sum, t) => sum + parseMoneyInput(t.laborCost), 0),
    [tasks]
  )
  const autoSumTotal = useMemo(
    () =>
      tasks.reduce((sum, t) => {
        const sub = t.isSubtotalManual
          ? parseMoneyInput(t.subtotal)
          : parseMoneyInput(t.materialsCost) + parseMoneyInput(t.laborCost)
        return sum + sub
      }, 0),
    [tasks]
  )
  const parsedTotal = parseMoneyInput(totalCost)

  function syncGrandTotal(nextTasks: TaskDraft[], forceAuto = false) {
    if (!isTotalManual || forceAuto) {
      const sum = nextTasks.reduce((acc, t) => {
        const sub = t.isSubtotalManual
          ? parseMoneyInput(t.subtotal)
          : parseMoneyInput(t.materialsCost) + parseMoneyInput(t.laborCost)
        return acc + sub
      }, 0)
      setTotalCost(formatMoneyInput(sum))
      if (forceAuto) setIsTotalManual(false)
    }
  }

  function updateTaskField(
    uid: string,
    field: 'description' | 'materialsCost' | 'laborCost' | 'laborDetail' | 'subtotal',
    rawVal: string
  ) {
    setTasks((prev) => {
      const next = prev.map((t) => {
        if (t.uid !== uid) return t
        if (field === 'description' || field === 'laborDetail') {
          return { ...t, [field]: rawVal.toUpperCase() }
        }
        if (field === 'materialsCost') {
          const matNum = parseMoneyInput(rawVal)
          const labNum = parseMoneyInput(t.laborCost)
          const nextSub = t.isSubtotalManual ? t.subtotal : formatMoneyInput(matNum + labNum)
          return { ...t, materialsCost: formatMoneyInput(matNum), subtotal: nextSub }
        }
        if (field === 'laborCost') {
          const labNum = parseMoneyInput(rawVal)
          const matNum = parseMoneyInput(t.materialsCost)
          const nextSub = t.isSubtotalManual ? t.subtotal : formatMoneyInput(matNum + labNum)
          return { ...t, laborCost: formatMoneyInput(labNum), subtotal: nextSub }
        }
        // subtotal manual
        const subNum = parseMoneyInput(rawVal)
        const expected = parseMoneyInput(t.materialsCost) + parseMoneyInput(t.laborCost)
        return {
          ...t,
          subtotal: formatMoneyInput(subNum),
          isSubtotalManual: subNum !== expected,
        }
      })
      syncGrandTotal(next)
      return next
    })
  }

  function handleAddTask() {
    setTasks((prev) => {
      const next = [...prev, makeEmptyTask()]
      syncGrandTotal(next)
      return next
    })
  }

  function handleRemoveTask(uid: string) {
    setTasks((prev) => {
      if (prev.length <= 1) return prev
      const next = prev.filter((t) => t.uid !== uid)
      syncGrandTotal(next)
      return next
    })
  }

  function handleTotalChange(val: string) {
    const num = parseMoneyInput(val)
    setTotalCost(formatMoneyInput(num))
    setIsTotalManual(num !== autoSumTotal)
  }

  function handleResetTotalToAuto() {
    setTotalCost(formatMoneyInput(autoSumTotal))
    setIsTotalManual(false)
  }

  // Filtrado de propiedades BD
  const filteredContracts = useMemo(() => {
    const q = propertySearch.trim().toLowerCase()
    if (!q) return contracts.slice(0, 12)
    return contracts
      .filter((c) => {
        const haystack = [
          c.building,
          c.unitNumber,
          c.propertyType,
          c.address,
          c.newAssignee,
          c.tenantName,
          c.company?.name,
        ]
          .filter(Boolean)
          .join(' ')
          .toLowerCase()
        return haystack.includes(q)
      })
      .slice(0, 15)
  }, [contracts, propertySearch])

  // Opciones combinadas para "Compra o Cargo" (empresas + propietarios con RUT)
  const billingOptions = useMemo(() => {
    const list: Array<{ label: string; rut: string; tag: string }> = []
    const seen = new Set<string>()

    for (const c of ownerCompanies) {
      const key = c.name.trim().toUpperCase()
      if (!seen.has(key)) {
        seen.add(key)
        list.push({ label: c.name.toUpperCase(), rut: c.rut || '', tag: 'Empresa' })
      }
    }
    for (const o of propertyOwners) {
      const key = o.name.trim().toUpperCase()
      if (!seen.has(key)) {
        seen.add(key)
        list.push({
          label: o.name.toUpperCase(),
          rut: o.rut || '',
          tag: o.isCompany ? 'Empresa' : 'Propietario',
        })
      }
    }
    return list
  }, [ownerCompanies, propertyOwners])

  const filteredBillingOptions = useMemo(() => {
    const q = billedTo.trim().toLowerCase()
    if (!q) return billingOptions.slice(0, 10)
    return billingOptions
      .filter((b) => b.label.toLowerCase().includes(q) || b.rut.toLowerCase().includes(q))
      .slice(0, 10)
  }, [billingOptions, billedTo])

  const filteredProviders = useMemo(() => {
    const q = providerName.trim().toLowerCase()
    if (!q) return providers.slice(0, 10)
    return providers
      .filter((p) => {
        const haystack = [p.name, p.rut, p.bankName, p.specialty, p.email]
          .filter(Boolean)
          .join(' ')
          .toLowerCase()
        return haystack.includes(q)
      })
      .slice(0, 10)
  }, [providers, providerName])

  // Aplicar sugerencia de propiedad de la BD
  function handleSelectContract(c: ContractSuggestion) {
    setContractId(c.id)
    const resolvedOwner = (c.newAssignee || c.company?.landlordName || c.company?.name || '').trim()
    if (resolvedOwner) setOwnerName(resolvedOwner.toUpperCase())
    setPropertyName((c.building || '').toUpperCase())
    setUnitLabel(mapPropertyTypeToUnitLabel(c.propertyType))
    setUnitNumber((c.unitNumber || '').toUpperCase())

    // Arrendatario solo si está ocupado y no es placeholder
    if (c.status === 'Ocupado' && !isPlaceholderTenant(c.tenantName)) {
      setTenantName(c.tenantName.toUpperCase())
    } else {
      setTenantName('')
    }

    // Sugerir Compra o Cargo con la empresa mandante o el propietario si aún está vacío
    if (!billedTo.trim()) {
      if (c.company?.name) {
        setBilledTo(c.company.name.toUpperCase())
        if (c.company.rut) setBilledToRut(c.company.rut)
      } else if (resolvedOwner) {
        setBilledTo(resolvedOwner.toUpperCase())
        if (c.assigneeRut) setBilledToRut(c.assigneeRut)
      }
    }

    setPropertySearch(`${c.building} · ${c.propertyType} ${c.unitNumber}`)
    setShowPropDropdown(false)
  }

  // Aplicar sugerencia de maestro guardado
  function handleSelectProvider(p: MaintenanceProviderItem) {
    setProviderId(p.id)
    setProviderName((p.name || '').toUpperCase())
    setProviderRut((p.rut || '').toUpperCase())
    setBankName((p.bankName || '').toUpperCase())
    setAccountType((p.accountType || '').toUpperCase())
    setAccountNumber((p.accountNumber || '').toUpperCase())
    setProviderEmail((p.email || '').toLowerCase())
    setShowProviderDropdown(false)
  }

  async function submitOrder(andDownloadPdf: boolean) {
    setError(null)
    if (!propertyName.trim()) {
      setError('Debes indicar el nombre de la PROPIEDAD.')
      return
    }

    const cleanedTasks: WorkOrderTask[] = tasks
      .map((t) => {
        const mat = parseMoneyInput(t.materialsCost)
        const lab = parseMoneyInput(t.laborCost)
        const sub = t.isSubtotalManual ? parseMoneyInput(t.subtotal) : mat + lab
        return {
          description: t.description.trim().toUpperCase(),
          materialsCost: mat,
          laborCost: lab,
          laborDetail: t.laborDetail.trim().toUpperCase() || null,
          subtotal: sub,
        }
      })
      .filter((t) => t.description.length > 0)

    if (cleanedTasks.length === 0) {
      setError('Debes indicar la DESCRIPCIÓN de al menos una tarea.')
      return
    }

    const primaryDesc =
      cleanedTasks.length === 1
        ? cleanedTasks[0].description
        : cleanedTasks.map((t, i) => `${i + 1}. ${t.description}`).join('\n')

    setIsSaving(true)
    const payload: WorkOrderInput = {
      orderNumber: parseInt(orderNumber, 10) || suggestedNextNumber,
      status,
      startDate: startDate || null,
      endDate: endDate || null,
      contractId,
      ownerName: ownerName.trim().toUpperCase(),
      propertyName: propertyName.trim().toUpperCase(),
      unitLabel: unitLabel.trim().toUpperCase() || 'CASA',
      unitNumber: unitNumber.trim().toUpperCase() || null,
      billedTo: billedTo.trim().toUpperCase() || null,
      billedToRut: billedToRut.trim().toUpperCase() || null,
      description: primaryDesc,
      tasks: cleanedTasks,
      materialsCost: parsedMaterials,
      laborCost: parsedLabor,
      laborDetail: cleanedTasks[0].laborDetail,
      totalCost: parsedTotal,
      providerId,
      providerName: providerName.trim().toUpperCase() || null,
      providerRut: providerRut.trim().toUpperCase() || null,
      bankName: bankName.trim().toUpperCase() || null,
      accountType: accountType.trim().toUpperCase() || null,
      accountNumber: accountNumber.trim().toUpperCase() || null,
      providerEmail: providerEmail.trim().toLowerCase() || null,
      tenantName: tenantName.trim().toUpperCase() || null,
      observations: observations.trim().toUpperCase() || null,
      saveProvider,
    }

    const res =
      isEdit && initialOrder
        ? await updateWorkOrder(initialOrder.id, payload)
        : await createWorkOrder(payload)

    setIsSaving(false)

    if (!res.success || !res.order) {
      setError(res.error || 'Ocurrió un error al guardar la orden de trabajo.')
      return
    }

    if (andDownloadPdf) {
      downloadWorkOrderPdf(res.order)
    }

    onSaved(res.order, res.savedProvider || null, !isEdit)
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-2 sm:p-4 overflow-y-auto">
      <div className="bg-card border border-border rounded-2xl w-full max-w-4xl max-h-[94vh] flex flex-col shadow-2xl overflow-hidden animate-in fade-in zoom-in-95 duration-200">
        {/* Header del Modal */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-border bg-muted/30">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-primary/10 border border-primary/20 flex items-center justify-center text-primary">
              <Wrench className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base sm:text-lg font-bold text-foreground">
                {isEdit
                  ? `Editar Orden de Trabajo N° ${initialOrder?.orderNumber}`
                  : mode === 'duplicate'
                    ? `Duplicar Orden de Trabajo (Nueva N° ${orderNumber})`
                    : 'Nueva Orden de Trabajo'}
              </h2>
              <p className="text-xs text-muted-foreground">
                Los campos coinciden exactamente con el documento PDF oficial
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-xl hover:bg-muted text-muted-foreground hover:text-foreground transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Contenido scrollable del formulario */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-6">
          {error && (
            <div className="p-3.5 rounded-xl bg-destructive/10 border border-destructive/25 text-destructive text-xs font-semibold">
              {error}
            </div>
          )}

          {/* BUSCADOR INTELIGENTE DE PROPIEDAD EN LA BD */}
          <div
            ref={propDropdownRef}
            className="relative bg-primary/5 border border-primary/20 rounded-2xl p-4"
          >
            <div className="flex items-center gap-2 mb-2">
              <Sparkles className="w-4 h-4 text-primary" />
              <span className="text-xs font-bold uppercase tracking-wider text-primary">
                Autocompletar desde Base de Datos de Propiedades (Opcional)
              </span>
            </div>
            <div className="relative">
              <Search className="w-4 h-4 text-muted-foreground absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={propertySearch}
                onFocus={() => setShowPropDropdown(true)}
                onChange={(e) => {
                  setPropertySearch(e.target.value)
                  setShowPropDropdown(true)
                }}
                placeholder="Buscar por edificio, villa, N° unidad, propietario o arrendatario..."
                className="w-full pl-9 pr-4 py-2.5 text-sm bg-background border border-border rounded-xl text-foreground focus:outline-none focus:ring-2 focus:ring-primary/30"
              />
            </div>

            {showPropDropdown && filteredContracts.length > 0 && (
              <div className="absolute left-4 right-4 mt-1.5 bg-popover border border-border rounded-xl shadow-xl z-30 max-h-64 overflow-y-auto divide-y divide-border/50">
                {filteredContracts.map((c) => {
                  const ownerText = c.newAssignee || c.company?.name || 'Sin propietario'
                  return (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => handleSelectContract(c)}
                      className="w-full text-left px-3.5 py-2.5 hover:bg-muted/60 transition-colors flex items-center justify-between gap-3 cursor-pointer"
                    >
                      <div className="min-w-0">
                        <div className="text-xs font-bold text-foreground truncate">
                          {c.building} · {c.propertyType} {c.unitNumber}
                        </div>
                        <div className="text-[11px] text-muted-foreground truncate">
                          Prop: {ownerText}
                          {c.status === 'Ocupado' && !isPlaceholderTenant(c.tenantName)
                            ? ` · Arrend: ${c.tenantName}`
                            : ` · (${c.status})`}
                        </div>
                      </div>
                      <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-primary/10 text-primary shrink-0">
                        Usar
                      </span>
                    </button>
                  )
                })}
              </div>
            )}
          </div>

          {/* SECCIÓN 1: CORRELATIVO, ESTADO Y FECHAS */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
            <div className="space-y-1.5">
              <label className="text-xs font-bold text-foreground">
                N° Orden de Trabajo *
              </label>
              <input
                type="number"
                min={1}
                value={orderNumber}
                onChange={(e) => setOrderNumber(e.target.value)}
                className="w-full px-3 py-2 text-sm font-black text-primary bg-primary/5 border border-primary/30 rounded-xl focus:outline-none focus:ring-2 focus:ring-primary/30"
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-foreground">Estado</label>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value)}
                className="w-full px-3 py-2 text-sm bg-background border border-border rounded-xl text-foreground focus:outline-none focus:ring-2 focus:ring-primary/30"
              >
                <option value="Borrador">Borrador</option>
                <option value="En Proceso">En Proceso</option>
                <option value="Terminada">Terminada</option>
                <option value="Pagada">Pagada</option>
                <option value="Anulada">Anulada</option>
              </select>
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-foreground">FECHA / INICIO</label>
              <input
                type="date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                className="w-full px-3 py-2 text-sm bg-background border border-border rounded-xl text-foreground focus:outline-none focus:ring-2 focus:ring-primary/30"
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-foreground">FECHA / TERM.</label>
              <input
                type="date"
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
                className="w-full px-3 py-2 text-sm bg-background border border-border rounded-xl text-foreground focus:outline-none focus:ring-2 focus:ring-primary/30"
              />
            </div>
          </div>

          {/* SECCIÓN 2: DATOS DE LA PROPIEDAD Y CARGO */}
          <div className="bg-muted/20 border border-border rounded-2xl p-4 space-y-4">
            <div className="flex items-center gap-2">
              <Building2 className="w-4 h-4 text-primary" />
              <span className="text-xs font-bold uppercase tracking-wider text-foreground">
                1. Propiedad, Propietario y Cargo
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-foreground">PROPIETARIO</label>
                <input
                  type="text"
                  list="owners-datalist"
                  value={ownerName}
                  onChange={(e) => setOwnerName(e.target.value.toUpperCase())}
                  placeholder="ej: ANA MARIA BUSTOS"
                  className="w-full px-3 py-2 text-sm uppercase bg-background border border-border rounded-xl text-foreground focus:outline-none focus:ring-2 focus:ring-primary/30"
                />
                <datalist id="owners-datalist">
                  {propertyOwners.map((o) => (
                    <option key={o.id} value={o.name.toUpperCase()} />
                  ))}
                </datalist>
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-foreground">PROPIEDAD *</label>
                <input
                  type="text"
                  value={propertyName}
                  onChange={(e) => setPropertyName(e.target.value.toUpperCase())}
                  placeholder="ej: VILLA LOS CONDORES / AMALFI"
                  className="w-full px-3 py-2 text-sm uppercase bg-background border border-border rounded-xl text-foreground focus:outline-none focus:ring-2 focus:ring-primary/30"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-12 gap-4">
              <div className="sm:col-span-3 space-y-1.5">
                <label className="text-xs font-semibold text-foreground">Tipo Unidad</label>
                <input
                  type="text"
                  list="unit-labels-datalist"
                  value={unitLabel}
                  onChange={(e) => setUnitLabel(e.target.value.toUpperCase())}
                  placeholder="CASA / DEPTO"
                  className="w-full px-3 py-2 text-sm uppercase bg-background border border-border rounded-xl text-foreground focus:outline-none focus:ring-2 focus:ring-primary/30"
                />
                <datalist id="unit-labels-datalist">
                  {UNIT_LABELS.map((lbl) => (
                    <option key={lbl} value={lbl} />
                  ))}
                </datalist>
              </div>

              <div className="sm:col-span-3 space-y-1.5">
                <label className="text-xs font-semibold text-foreground">
                  N° ({unitLabel || 'CASA'})
                </label>
                <input
                  type="text"
                  value={unitNumber}
                  onChange={(e) => setUnitNumber(e.target.value.toUpperCase())}
                  placeholder="ej: 795 / E-502"
                  className="w-full px-3 py-2 text-sm uppercase bg-background border border-border rounded-xl text-foreground focus:outline-none focus:ring-2 focus:ring-primary/30"
                />
              </div>

              <div ref={billingDropdownRef} className="sm:col-span-4 space-y-1.5 relative">
                <label className="text-xs font-semibold text-foreground">COMPRA O CARGO</label>
                <input
                  type="text"
                  value={billedTo}
                  onFocus={() => setShowBillingDropdown(true)}
                  onChange={(e) => {
                    setBilledTo(e.target.value.toUpperCase())
                    setShowBillingDropdown(true)
                  }}
                  placeholder="ej: SUNRISE LIMITADA"
                  className="w-full px-3 py-2 text-sm uppercase bg-background border border-border rounded-xl text-foreground focus:outline-none focus:ring-2 focus:ring-primary/30"
                />
                {showBillingDropdown && filteredBillingOptions.length > 0 && (
                  <div className="absolute left-0 right-0 mt-1 bg-popover border border-border rounded-xl shadow-xl z-30 max-h-48 overflow-y-auto divide-y divide-border/50">
                    {filteredBillingOptions.map((opt, idx) => (
                      <button
                        key={`${opt.label}-${idx}`}
                        type="button"
                        onClick={() => {
                          setBilledTo(opt.label.toUpperCase())
                          if (opt.rut) setBilledToRut(opt.rut.toUpperCase())
                          setShowBillingDropdown(false)
                        }}
                        className="w-full text-left px-3 py-2 hover:bg-muted/60 text-xs flex items-center justify-between gap-2 cursor-pointer"
                      >
                        <span className="font-semibold text-foreground truncate">{opt.label}</span>
                        {opt.rut && (
                          <span className="text-[11px] text-muted-foreground shrink-0">
                            {opt.rut}
                          </span>
                        )}
                      </button>
                    ))}
                  </div>
                )}
              </div>

              <div className="sm:col-span-2 space-y-1.5">
                <label className="text-xs font-semibold text-foreground">RUT Cargo</label>
                <input
                  type="text"
                  value={billedToRut}
                  onChange={(e) => setBilledToRut(e.target.value.toUpperCase())}
                  placeholder="76727136-0"
                  className="w-full px-3 py-2 text-sm uppercase bg-background border border-border rounded-xl text-foreground focus:outline-none focus:ring-2 focus:ring-primary/30"
                />
              </div>
            </div>
          </div>

          {/* SECCIÓN 3: DESCRIPCIÓN Y COSTOS (1 O MÚLTIPLES TAREAS) */}
          <div className="bg-muted/20 border border-border rounded-2xl p-4 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Calculator className="w-4 h-4 text-primary" />
                <span className="text-xs font-bold uppercase tracking-wider text-foreground">
                  2. Descripción de {tasks.length > 1 ? `las Tareas (${tasks.length})` : 'la Tarea'} y Costos
                </span>
              </div>
              {isTotalManual && (
                <button
                  type="button"
                  onClick={handleResetTotalToAuto}
                  className="inline-flex items-center gap-1 text-xs font-semibold text-primary hover:underline cursor-pointer"
                >
                  <RotateCcw className="w-3 h-3" />
                  Recalcular suma ({formatWorkOrderMoney(autoSumTotal)})
                </button>
              )}
            </div>

            <div className="space-y-4">
              {tasks.map((task, idx) => {
                const isMulti = tasks.length > 1
                return (
                  <div
                    key={task.uid}
                    className={
                      isMulti
                        ? 'p-3.5 rounded-xl bg-background/60 border border-border/80 space-y-3'
                        : 'space-y-3'
                    }
                  >
                    {isMulti && (
                      <div className="flex items-center justify-between">
                        <span className="text-[11px] font-bold uppercase tracking-wider text-primary">
                          Tarea {idx + 1}
                        </span>
                        <button
                          type="button"
                          onClick={() => handleRemoveTask(task.uid)}
                          className="inline-flex items-center gap-1 text-[11px] text-muted-foreground hover:text-destructive transition-colors cursor-pointer"
                          title="Quitar tarea"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          <span>Quitar</span>
                        </button>
                      </div>
                    )}

                    <div className="space-y-1.5">
                      <label className="text-xs font-semibold text-foreground">
                        {isMulti ? `DESCRIPCION TAREA ${idx + 1} *` : 'DESCRIPCION *'}
                      </label>
                      <textarea
                        rows={isMulti ? 2 : 3}
                        value={task.description}
                        onChange={(e) => updateTaskField(task.uid, 'description', e.target.value)}
                        placeholder="ej: CAMBIO Y REPARACION DE TECHUMBRE Y CANALETAS."
                        className="w-full px-3 py-2 text-sm uppercase bg-background border border-border rounded-xl text-foreground focus:outline-none focus:ring-2 focus:ring-primary/30 resize-y"
                      />
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-12 gap-3.5">
                      <div className="sm:col-span-3 space-y-1.5">
                        <label className="text-xs font-semibold text-foreground">MATERIALES ($)</label>
                        <div className="relative">
                          <span className="absolute left-3 top-1/2 -translate-y-1/2 text-sm font-semibold text-muted-foreground select-none">
                            $
                          </span>
                          <input
                            type="text"
                            inputMode="numeric"
                            value={task.materialsCost}
                            onChange={(e) => updateTaskField(task.uid, 'materialsCost', e.target.value)}
                            placeholder="0"
                            className="w-full pl-7 pr-3 py-2 text-sm font-semibold tabular-nums bg-background border border-border rounded-xl text-foreground focus:outline-none focus:ring-2 focus:ring-primary/30"
                          />
                        </div>
                      </div>

                      <div className="sm:col-span-3 space-y-1.5">
                        <label className="text-xs font-semibold text-foreground">MANO DE OBRA ($)</label>
                        <div className="relative">
                          <span className="absolute left-3 top-1/2 -translate-y-1/2 text-sm font-semibold text-muted-foreground select-none">
                            $
                          </span>
                          <input
                            type="text"
                            inputMode="numeric"
                            value={task.laborCost}
                            onChange={(e) => updateTaskField(task.uid, 'laborCost', e.target.value)}
                            placeholder="0"
                            className="w-full pl-7 pr-3 py-2 text-sm font-semibold tabular-nums bg-background border border-border rounded-xl text-foreground focus:outline-none focus:ring-2 focus:ring-primary/30"
                          />
                        </div>
                      </div>

                      <div className="sm:col-span-3 space-y-1.5">
                        <label className="text-xs font-semibold text-foreground">
                          Detalle Mano de Obra
                        </label>
                        <input
                          type="text"
                          value={task.laborDetail}
                          onChange={(e) => updateTaskField(task.uid, 'laborDetail', e.target.value)}
                          placeholder="ej: $10.000 X M²"
                          className="w-full px-3 py-2 text-sm uppercase bg-background border border-border rounded-xl text-foreground focus:outline-none focus:ring-2 focus:ring-primary/30"
                        />
                        {task.laborDetail.trim() && (
                          <p className="text-[11px] text-muted-foreground">
                            En PDF:{' '}
                            <span className="font-semibold">
                              {formatLaborDetail(task.laborDetail)}
                            </span>
                          </p>
                        )}
                      </div>

                      {/* Si es 1 sola tarea, el 4to campo es el TOTAL directo; si hay 2+, es SUBTOTAL de esta tarea */}
                      {!isMulti ? (
                        <div className="sm:col-span-3 space-y-1.5">
                          <label className="text-xs font-bold text-primary flex items-center justify-between">
                            <span>TOTAL ($)</span>
                            {isTotalManual ? (
                              <span className="text-[10px] font-semibold text-amber-500">Manual</span>
                            ) : (
                              <span className="text-[10px] font-medium text-muted-foreground">Auto</span>
                            )}
                          </label>
                          <div className="relative">
                            <span className="absolute left-3 top-1/2 -translate-y-1/2 text-sm font-black text-primary select-none">
                              $
                            </span>
                            <input
                              type="text"
                              inputMode="numeric"
                              value={totalCost}
                              onChange={(e) => handleTotalChange(e.target.value)}
                              placeholder="0"
                              className="w-full pl-7 pr-3 py-2 text-sm font-black tabular-nums bg-primary/10 border border-primary/30 rounded-xl text-primary focus:outline-none focus:ring-2 focus:ring-primary/30"
                            />
                          </div>
                        </div>
                      ) : (
                        <div className="sm:col-span-3 space-y-1.5">
                          <label className="text-xs font-semibold text-foreground flex items-center justify-between">
                            <span>SUBTOTAL ($)</span>
                            <span className="text-[10px] text-muted-foreground">
                              {task.isSubtotalManual ? 'Manual' : 'Auto'}
                            </span>
                          </label>
                          <div className="relative">
                            <span className="absolute left-3 top-1/2 -translate-y-1/2 text-sm font-bold text-muted-foreground select-none">
                              $
                            </span>
                            <input
                              type="text"
                              inputMode="numeric"
                              value={task.subtotal}
                              onChange={(e) => updateTaskField(task.uid, 'subtotal', e.target.value)}
                              placeholder="0"
                              className="w-full pl-7 pr-3 py-2 text-sm font-bold tabular-nums bg-muted/40 border border-border rounded-xl text-foreground focus:outline-none focus:ring-2 focus:ring-primary/30"
                            />
                          </div>
                        </div>
                      )}
                    </div>
                  </div>
                )
              })}
            </div>

            {/* Botón discreto + para añadir otra tarea + Total General si hay más de 1 tarea */}
            <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
              <button
                type="button"
                onClick={handleAddTask}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-muted-foreground hover:text-primary border border-dashed border-border hover:border-primary/50 rounded-xl bg-background/50 hover:bg-primary/5 transition-colors cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Añadir otra tarea</span>
              </button>

              {tasks.length > 1 && (
                <div className="flex items-center gap-3 ml-auto">
                  <div className="text-right text-[11px] text-muted-foreground hidden sm:block">
                    <div>Mat: {formatWorkOrderMoney(parsedMaterials)}</div>
                    <div>M.O.: {formatWorkOrderMoney(parsedLabor)}</div>
                  </div>
                  <div className="w-44 space-y-1">
                    <label className="text-[11px] font-bold text-primary flex items-center justify-between">
                      <span>TOTAL GENERAL ($)</span>
                      {isTotalManual ? (
                        <span className="text-[10px] font-semibold text-amber-500">Manual</span>
                      ) : (
                        <span className="text-[10px] font-medium text-muted-foreground">Auto</span>
                      )}
                    </label>
                    <div className="relative">
                      <span className="absolute left-3 top-1/2 -translate-y-1/2 text-sm font-black text-primary select-none">
                        $
                      </span>
                      <input
                        type="text"
                        inputMode="numeric"
                        value={totalCost}
                        onChange={(e) => handleTotalChange(e.target.value)}
                        placeholder="0"
                        className="w-full pl-7 pr-3 py-1.5 text-sm font-black tabular-nums bg-primary/10 border border-primary/30 rounded-xl text-primary focus:outline-none focus:ring-2 focus:ring-primary/30"
                      />
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* SECCIÓN 4: TRABAJO REALIZADO POR Y DATOS BANCARIOS */}
          <div className="bg-muted/20 border border-border rounded-2xl p-4 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Landmark className="w-4 h-4 text-primary" />
                <span className="text-xs font-bold uppercase tracking-wider text-foreground">
                  3. Maestro / Contratista y Datos Bancarios
                </span>
              </div>
              {providers.length > 0 && (
                <span className="inline-flex items-center gap-1.5 text-[11px] text-muted-foreground">
                  <UserCheck className="w-3.5 h-3.5 text-primary" />
                  Escribe en &quot;TRABAJO REALIZADO POR&quot; para ver sugerencias ({providers.length} guardados)
                </span>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-12 gap-4">
              <div ref={providerDropdownRef} className="sm:col-span-8 space-y-1.5 relative">
                <label className="text-xs font-semibold text-foreground">
                  TRABAJO REALIZADO POR
                </label>
                <input
                  type="text"
                  value={providerName}
                  onFocus={() => {
                    if (providers.length > 0) setShowProviderDropdown(true)
                  }}
                  onChange={(e) => {
                    setProviderName(e.target.value.toUpperCase())
                    if (providerId) setProviderId(null)
                    if (providers.length > 0) setShowProviderDropdown(true)
                  }}
                  placeholder="ej: TONY EDUARDO CHACON RINCON"
                  className="w-full px-3 py-2 text-sm uppercase bg-background border border-border rounded-xl text-foreground focus:outline-none focus:ring-2 focus:ring-primary/30"
                />
                {showProviderDropdown && filteredProviders.length > 0 && (
                  <div className="absolute left-0 right-0 mt-1 bg-popover border border-border rounded-xl shadow-xl z-30 max-h-56 overflow-y-auto divide-y divide-border/50">
                    <div className="px-3 py-1.5 bg-muted/40 text-[10px] font-bold uppercase tracking-wider text-muted-foreground flex items-center justify-between">
                      <span>Maestros guardados (clic para autocompletar)</span>
                      <button
                        type="button"
                        onClick={() => setShowProviderDropdown(false)}
                        className="text-muted-foreground hover:text-foreground cursor-pointer"
                      >
                        Cerrar
                      </button>
                    </div>
                    {filteredProviders.map((p) => (
                      <button
                        key={p.id}
                        type="button"
                        onClick={() => handleSelectProvider(p)}
                        className="w-full text-left px-3.5 py-2.5 hover:bg-muted/60 transition-colors flex items-center justify-between gap-3 cursor-pointer"
                      >
                        <div className="min-w-0">
                          <div className="text-xs font-bold text-foreground truncate uppercase">
                            {p.name}
                          </div>
                          <div className="text-[11px] text-muted-foreground truncate">
                            {[p.rut, p.bankName, p.accountNumber].filter(Boolean).join(' · ')}
                          </div>
                        </div>
                        <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-primary/10 text-primary shrink-0">
                          Usar
                        </span>
                      </button>
                    ))}
                  </div>
                )}
              </div>

              <div className="sm:col-span-4 space-y-1.5">
                <label className="text-xs font-semibold text-foreground">RUT Maestro</label>
                <input
                  type="text"
                  value={providerRut}
                  onChange={(e) => setProviderRut(e.target.value.toUpperCase())}
                  placeholder="ej: 27 010 650-1"
                  className="w-full px-3 py-2 text-sm uppercase bg-background border border-border rounded-xl text-foreground focus:outline-none focus:ring-2 focus:ring-primary/30"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-foreground">BANCO</label>
                <input
                  type="text"
                  list="banks-datalist"
                  value={bankName}
                  onChange={(e) => setBankName(e.target.value.toUpperCase())}
                  placeholder="ej: BANCO FALABELLA"
                  className="w-full px-3 py-2 text-sm uppercase bg-background border border-border rounded-xl text-foreground focus:outline-none focus:ring-2 focus:ring-primary/30"
                />
                <datalist id="banks-datalist">
                  {CHILEAN_BANKS.map((b) => (
                    <option key={b} value={b} />
                  ))}
                </datalist>
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-foreground">TIPO DE CUENTA</label>
                <input
                  type="text"
                  list="account-types-datalist"
                  value={accountType}
                  onChange={(e) => setAccountType(e.target.value.toUpperCase())}
                  placeholder="ej: CUENTA CORRIENTE"
                  className="w-full px-3 py-2 text-sm uppercase bg-background border border-border rounded-xl text-foreground focus:outline-none focus:ring-2 focus:ring-primary/30"
                />
                <datalist id="account-types-datalist">
                  {ACCOUNT_TYPES.map((t) => (
                    <option key={t} value={t} />
                  ))}
                </datalist>
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-foreground">N° CUENTA</label>
                <input
                  type="text"
                  value={accountNumber}
                  onChange={(e) => setAccountNumber(e.target.value.toUpperCase())}
                  placeholder="ej: 1-584-231759-0"
                  className="w-full px-3 py-2 text-sm uppercase bg-background border border-border rounded-xl text-foreground focus:outline-none focus:ring-2 focus:ring-primary/30"
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-foreground">CORREO</label>
                <input
                  type="email"
                  value={providerEmail}
                  onChange={(e) => setProviderEmail(e.target.value.toLowerCase())}
                  placeholder="ej: tonyec72@gmail.com"
                  className="w-full px-3 py-2 text-sm lowercase bg-background border border-border rounded-xl text-foreground focus:outline-none focus:ring-2 focus:ring-primary/30"
                />
              </div>
            </div>

            {providerName.trim() && (
              <label className="inline-flex items-center gap-2 text-xs text-muted-foreground cursor-pointer select-none pt-1">
                <input
                  type="checkbox"
                  checked={saveProvider}
                  onChange={(e) => setSaveProvider(e.target.checked)}
                  className="rounded border-border text-primary focus:ring-primary"
                />
                <Check className="w-3.5 h-3.5 text-emerald-500" />
                <span>
                  Guardar o actualizar los datos bancarios de este maestro en el directorio para
                  futuras órdenes
                </span>
              </label>
            )}
          </div>

          {/* SECCIÓN 5: ARRENDATARIO Y OBSERVACIONES */}
          <div className="grid grid-cols-1 sm:grid-cols-12 gap-4">
            <div className="sm:col-span-5 space-y-1.5">
              <label className="text-xs font-semibold text-foreground">ARRENDATARIO</label>
              <input
                type="text"
                value={tenantName}
                onChange={(e) => setTenantName(e.target.value.toUpperCase())}
                placeholder="ej: SYLVIA RODRIGUEZ"
                className="w-full px-3 py-2 text-sm uppercase bg-background border border-border rounded-xl text-foreground focus:outline-none focus:ring-2 focus:ring-primary/30"
              />
            </div>

            <div className="sm:col-span-7 space-y-1.5">
              <label className="text-xs font-semibold text-foreground">OBSERVACIONES</label>
              <textarea
                rows={2}
                value={observations}
                onChange={(e) => setObservations(e.target.value.toUpperCase())}
                placeholder="Notas adicionales, garantías, indicaciones de acceso..."
                className="w-full px-3 py-2 text-sm uppercase bg-background border border-border rounded-xl text-foreground focus:outline-none focus:ring-2 focus:ring-primary/30 resize-y"
              />
            </div>
          </div>
        </div>

        {/* Footer de acciones */}
        <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-4 border-t border-border bg-muted/30">
          <div className="text-xs text-muted-foreground">
            Total Orden:{' '}
            <span className="text-sm font-black text-foreground">
              {formatWorkOrderMoney(parsedTotal)}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              disabled={isSaving}
              className="px-4 py-2 text-xs font-semibold rounded-xl border border-border bg-background hover:bg-muted text-foreground transition-colors cursor-pointer"
            >
              Cancelar
            </button>
            <button
              type="button"
              onClick={() => submitOrder(false)}
              disabled={isSaving}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-bold rounded-xl border border-primary/40 bg-primary/10 text-primary hover:bg-primary/20 transition-colors cursor-pointer disabled:opacity-50"
            >
              {isSaving ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5" />}
              Guardar Orden
            </button>
            <button
              type="button"
              onClick={() => submitOrder(true)}
              disabled={isSaving}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-bold rounded-xl bg-primary text-primary-foreground hover:bg-primary/90 shadow-sm transition-colors cursor-pointer disabled:opacity-50"
            >
              {isSaving ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Download className="w-3.5 h-3.5" />
              )}
              Guardar y Descargar PDF
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}
