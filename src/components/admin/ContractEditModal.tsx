'use client'

import React, { useEffect, useId, useMemo, useRef, useState, useSyncExternalStore } from 'react'
import {
  Save,
  Building,
  User,
  DollarSign,
  Calendar,
  AlertCircle,
  Pencil,
  Phone,
  Home,
  CheckCircle2,
  Users,
  ChevronRight,
  ChevronLeft,
  ChevronDown,
  Clock,
  Info,
  Wrench,
  Eye,
  Download,
  ClipboardCheck,
  Loader2,
  Briefcase,
  Plus,
  Trash2,
  PanelRight,
  Maximize2,
  Calculator,
  Mail,
} from 'lucide-react'
import { DatePickerField } from '@/components/ui/DatePickerField'
import { ComboboxCustom } from '@/components/ui/ComboboxCustom'
import {
  updateContractRecord,
  createContractRecord,
  toggleContractAudit,
  ContractFormData,
} from '@/app/admin/arriendos/actions'
import {
  AdditionalContact,
  normalizeAdditionalContacts,
} from '@/lib/contract-contacts'
import {
  getClassificationCode,
  normalizeAdjustmentCategory,
  normalizePercentToDisplay,
} from '@/lib/rent-adjustments'
import {
  WorkOrderPdfData,
  downloadWorkOrderPdf,
  formatWorkOrderDate,
  formatWorkOrderMoney,
} from '@/lib/work-order-pdf'
import {
  BudgetPdfData,
  formatBudgetClp,
  formatBudgetDate,
  generateBudgetPdf,
} from '@/lib/budget-pdf'
import { WorkOrderPreviewModal } from './WorkOrderPreviewModal'
import {
  AdminBadge,
  AdminButton,
  AdminConfirmDialog,
  AdminDrawer,
  AdminFormField,
  AdminInput,
  AdminSelect,
  AdminTooltip,
  useAdminToast,
  type AdminBadgeProps,
} from '@/components/admin/ui'
import { cn } from '@/lib/utils'

type AdminBadgeTone = NonNullable<AdminBadgeProps['tone']>

export interface ContractWorkOrderSummary extends WorkOrderPdfData {
  id: string
  status: string
  createdAt?: string
  updatedAt?: string
}

export interface ContractBudgetSummary extends BudgetPdfData {
  id: string
  createdAt?: string
  updatedAt?: string
}

export interface ContractItem {
  id: string
  companyId: string | null
  managementCompanyId?: string | null
  managementCompany?: {
    id: string
    name: string
    rut: string | null
    email?: string | null
    phone?: string | null
  } | null
  newAssignee: string | null
  building: string
  unitNumber: string
  propertyType: string
  rol: string | null
  address: string | null
  storageNumber: string | null
  parkingNumber: string | null
  contractDate: string | null
  contractEndDate?: string | null
  renewalPeriod: string | null
  autoRenewal?: boolean
  noticeDays?: number
  status: string
  tenantName: string
  tenantRut: string | null
  tenantPhone: string | null
  tenantEmail: string | null
  otherContactInfo: string | null
  legalRepName?: string | null
  legalRepRut?: string | null
  legalRepPhone?: string | null
  additionalContacts?: AdditionalContact[] | null
  guarantorName?: string | null
  guarantorRut?: string | null
  guarantorRelation: string | null
  guarantorPhone: string | null
  guarantorEmail: string | null
  baseRent: number
  adjustmentType?: string | null
  adjustmentFrequency?: string | null
  paymentDueDay?: number | null
  adjustmentPercentage: number
  adjustmentAmount: number
  totalRent: number
  guaranteeAmount: number | null
  expensesCharge: number | null
  expensesPayment: number | null
  previousRent: number | null
  isAudited?: boolean
  auditedAt?: string | Date | null
  auditedBy?: string | null
  auditNotes?: string | null
  company?: {
    id: string
    code: string
    name: string
  } | null
  latestVoucher?: {
    receiptNumber?: string | null
    invoiceNumber?: string | null
    totalMonth: number
    pendingBalance: number
    paymentStatus: string
    month: string
    year: number
    paymentDate: string | null
  } | null
  workOrders?: ContractWorkOrderSummary[]
  budgets?: ContractBudgetSummary[]
}

interface ContractEditModalProps {
  contract: ContractItem | null // null para crear nuevo
  companies: { id: string; code: string; name: string }[]
  managementCompanies?: { id: string; name: string; rut: string | null }[]
  buildings: string[]
  initialMode?: 'view' | 'edit'
  initialTab?: 'inmueble' | 'arrendatario' | 'valores'
  currentIndex?: number
  totalCount?: number
  onNavigatePrev?: () => void
  onNavigateNext?: () => void
  onSaveAndNext?: (contract: ContractItem) => void
  onClose: () => void
  onSaved: (contract: ContractItem) => void
}

function parseClp(val: string | number | null | undefined): number {
  if (typeof val === 'number') return Math.max(0, Math.round(val))
  if (!val) return 0
  const digits = String(val).replace(/\D/g, '')
  if (!digits) return 0
  return parseInt(digits, 10) || 0
}

function formatClpInput(val: number | string | null | undefined): string {
  const num = parseClp(val)
  if (!num) return ''
  return num.toLocaleString('es-CL')
}

function formatContractHeadline(building?: string | null, unitNumber?: string | null): string {
  const cleanBuilding = (building || '').trim()
  const cleanUnit = (unitNumber || '').trim()
  if (cleanBuilding && cleanUnit) return `${cleanBuilding} — N° ${cleanUnit}`
  if (cleanBuilding) return cleanBuilding
  if (cleanUnit) return `N° ${cleanUnit}`
  return 'Propiedad sin denominación'
}

function getPropertyStatusBadgeVariant(status?: string | null, isVacant?: boolean): AdminBadgeTone {
  const s = (status || '').toLowerCase()
  if (s === 'disponible' || isVacant) return 'info'
  if (s === 'vendido') return 'purple'
  if (s === 'en retiro') return 'warning'
  return 'success'
}

function getPaymentStatusBadgeVariant(status?: string | null): AdminBadgeTone {
  const s = (status || '').toLowerCase()
  if (s === 'pagado') return 'success'
  if (s === 'parcial') return 'warning'
  if (s === 'pendiente') return 'danger'
  return 'neutral'
}

const PRESENTATION_STORAGE_KEY = 'nys-admin-contract-presentation'
const PRESENTATION_EVENT = 'nys-admin-contract-presentation-change'

function subscribePresentation(callback: () => void) {
  if (typeof window === 'undefined') return () => {}
  const handler = () => callback()
  window.addEventListener('storage', handler)
  window.addEventListener(PRESENTATION_EVENT, handler)
  return () => {
    window.removeEventListener('storage', handler)
    window.removeEventListener(PRESENTATION_EVENT, handler)
  }
}

function readPresentation(): 'drawer' | 'modal' {
  if (typeof window === 'undefined') return 'drawer'
  try {
    return localStorage.getItem(PRESENTATION_STORAGE_KEY) === 'modal' ? 'modal' : 'drawer'
  } catch {
    return 'drawer'
  }
}

const ADJUSTMENT_TYPE_OPTIONS = [
  { value: 'Tasa', label: 'Por Tasa (Semestral — Ene / Jul)' },
  { value: 'IPC_SEMESTRAL', label: 'Por IPC — Semestral (Cada 6 meses)' },
  { value: 'IPC_ANUAL', label: 'Por IPC — Anual (Cada 12 meses)' },
  { value: 'IPC', label: 'Por IPC (Sin frecuencia definida)' },
  { value: 'UF', label: 'En UF' },
  { value: 'Sin Reajuste', label: 'Sin Reajuste' },
]

const ADJUSTMENT_FREQUENCIES = [
  'Cada 3 meses',
  'Cada 6 meses',
  'Cada 12 meses',
  'Otro',
]

const PROPERTY_TYPES = [
  'Departamento',
  'Local Comercial',
  'Oficina',
  'Bodega',
  'Estacionamiento',
  'Casas',
]

const STATUS_OPTIONS = [
  'Ocupado',
  'Disponible',
  'Vendido',
  'En Retiro',
]

const RENEWAL_OPTIONS = [
  '6 MESES',
  '1 AÑO',
  '1 AÑO Y 10 DÍAS',
  '1 AÑO Y 15 DÍAS',
  '1 AÑO Y 22 DÍAS',
  '2 AÑOS',
  'INDEFINIDO',
]

interface LegalRepDraft {
  name: string
  rut: string
  phone: string
}

const EMPTY_CONTACT: AdditionalContact = {
  name: '',
  rut: '',
  phone: '',
  relation: '',
}

const FastTextarea = React.memo(function FastTextarea({
  id,
  initialValue,
  valueRef,
  onCommit,
  onMutate,
  placeholder,
  rows = 2,
  className,
}: {
  id?: string
  initialValue: string
  valueRef: React.MutableRefObject<string>
  onCommit: (val: string) => void
  onMutate?: () => void
  placeholder?: string
  rows?: number
  className?: string
}) {
  const [localValue, setLocalValue] = useState(initialValue)

  return (
    <textarea
      id={id}
      value={localValue}
      onChange={(e) => {
        const next = e.target.value
        valueRef.current = next
        setLocalValue(next)
        onMutate?.()
      }}
      onBlur={() => onCommit(valueRef.current)}
      placeholder={placeholder}
      rows={rows}
      className={className}
    />
  )
})

const LegalRepSection = React.memo(function LegalRepSection({
  idPrefix,
  initialValue,
  valueRef,
  onCommit,
  onMutate,
}: {
  idPrefix: string
  initialValue: LegalRepDraft
  valueRef: React.MutableRefObject<LegalRepDraft>
  onCommit: (val: LegalRepDraft) => void
  onMutate?: () => void
}) {
  const [draft, setDraft] = useState<LegalRepDraft>(initialValue)

  function updateField(field: keyof LegalRepDraft, val: string) {
    setDraft((prev) => {
      const next = { ...prev, [field]: val }
      valueRef.current = next
      return next
    })
    onMutate?.()
  }

  function handleBlur() {
    onCommit(valueRef.current)
  }

  return (
    <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
      <AdminFormField label="Nombre Representante Legal" id={`${idPrefix}-legal-name`}>
        <AdminInput
          id={`${idPrefix}-legal-name`}
          type="text"
          value={draft.name}
          onChange={(e) => updateField('name', e.target.value)}
          onBlur={handleBlur}
          placeholder="Ej: María José Ahumada Barros"
        />
      </AdminFormField>

      <AdminFormField label="RUT Representante Legal" id={`${idPrefix}-legal-rut`}>
        <AdminInput
          id={`${idPrefix}-legal-rut`}
          type="text"
          value={draft.rut}
          onChange={(e) => updateField('rut', e.target.value)}
          onBlur={handleBlur}
          placeholder="Ej: 12.345.678-9"
          className="adm-mono"
        />
      </AdminFormField>

      <AdminFormField label="Número de Celular" id={`${idPrefix}-legal-phone`}>
        <AdminInput
          id={`${idPrefix}-legal-phone`}
          type="text"
          value={draft.phone}
          onChange={(e) => updateField('phone', e.target.value)}
          onBlur={handleBlur}
          placeholder="Ej: +56 9 1234 5678"
        />
      </AdminFormField>
    </div>
  )
})

const AdditionalContactsSection = React.memo(function AdditionalContactsSection({
  idPrefix,
  initialContacts,
  contactsRef,
  onCommit,
  onMutate,
}: {
  idPrefix: string
  initialContacts: AdditionalContact[]
  contactsRef: React.MutableRefObject<AdditionalContact[]>
  onCommit: (val: AdditionalContact[]) => void
  onMutate?: () => void
}) {
  const [contacts, setContacts] = useState<AdditionalContact[]>(() =>
    initialContacts.length > 0 ? initialContacts : [{ ...EMPTY_CONTACT }]
  )

  function syncContacts(next: AdditionalContact[]) {
    contactsRef.current = next
    setContacts(next)
    onCommit(next)
    onMutate?.()
  }

  function updateContact(index: number, field: keyof AdditionalContact, val: string) {
    setContacts((prev) => {
      const next = prev.map((item, idx) => (idx === index ? { ...item, [field]: val } : item))
      contactsRef.current = next
      return next
    })
    onMutate?.()
  }

  function handleBlur() {
    onCommit(contactsRef.current)
  }

  function addContact() {
    syncContacts([...contacts, { ...EMPTY_CONTACT }])
  }

  function removeContact(index: number) {
    if (contacts.length <= 1) {
      syncContacts([{ ...EMPTY_CONTACT }])
      return
    }
    syncContacts(contacts.filter((_, idx) => idx !== index))
  }

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-[12px] text-[var(--adm-ink-secondary)]">
          Personas de contacto operativas de la propiedad (independientes del representante legal).
        </p>

        <AdminButton
          type="button"
          variant="subtle"
          size="sm"
          onClick={addContact}
          title="Añadir otro contacto"
        >
          <Plus className="size-3.5 text-[var(--adm-brand-text)]" aria-hidden="true" />
          <span>Agregar contacto</span>
        </AdminButton>
      </div>

      <div className="space-y-3">
        {contacts.map((contact, index) => (
          <div
            key={index}
            className="space-y-2.5 rounded-[var(--adm-radius-md)] border border-[var(--adm-border)] bg-[var(--adm-surface)] p-3.5"
          >
            <div className="flex items-center justify-between">
              <span className="text-[12px] font-semibold text-[var(--adm-ink-secondary)]">
                Contacto #{index + 1}
              </span>
              <button
                type="button"
                onClick={() => removeContact(index)}
                className="adm-focus-ring inline-flex items-center gap-1 rounded-[var(--adm-radius-xs)] px-1.5 py-0.5 text-[12px] font-medium text-[var(--adm-ink-secondary)] hover:text-[var(--adm-danger-ink)] transition-colors cursor-pointer"
                title={contacts.length > 1 ? 'Eliminar contacto' : 'Limpiar contacto'}
              >
                <Trash2 className="size-3.5" aria-hidden="true" />
                <span>{contacts.length > 1 ? 'Quitar' : 'Limpiar'}</span>
              </button>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <AdminFormField label="Nombre" id={`${idPrefix}-contact-${index}-name`}>
                <AdminInput
                  id={`${idPrefix}-contact-${index}-name`}
                  type="text"
                  value={contact.name}
                  onChange={(e) => updateContact(index, 'name', e.target.value)}
                  onBlur={handleBlur}
                  placeholder="Nombre completo"
                />
              </AdminFormField>

              <AdminFormField label="RUT" id={`${idPrefix}-contact-${index}-rut`}>
                <AdminInput
                  id={`${idPrefix}-contact-${index}-rut`}
                  type="text"
                  value={contact.rut}
                  onChange={(e) => updateContact(index, 'rut', e.target.value)}
                  onBlur={handleBlur}
                  placeholder="12.345.678-9"
                  className="adm-mono"
                />
              </AdminFormField>

              <AdminFormField label="Número de Celular" id={`${idPrefix}-contact-${index}-phone`}>
                <AdminInput
                  id={`${idPrefix}-contact-${index}-phone`}
                  type="text"
                  value={contact.phone}
                  onChange={(e) => updateContact(index, 'phone', e.target.value)}
                  onBlur={handleBlur}
                  placeholder="+56 9 1234 5678"
                />
              </AdminFormField>

              <AdminFormField
                label="Relación con Arrendatario"
                id={`${idPrefix}-contact-${index}-relation`}
              >
                <AdminInput
                  id={`${idPrefix}-contact-${index}-relation`}
                  type="text"
                  value={contact.relation}
                  onChange={(e) => updateContact(index, 'relation', e.target.value)}
                  onBlur={handleBlur}
                  placeholder="Ej: Encargado, Socio..."
                />
              </AdminFormField>
            </div>
          </div>
        ))}
      </div>

      <button
        type="button"
        onClick={addContact}
        className="adm-focus-ring inline-flex w-full items-center justify-center gap-1.5 rounded-[var(--adm-radius-md)] border border-dashed border-[var(--adm-border-control)] py-2 text-[12px] font-semibold text-[var(--adm-ink-secondary)] hover:border-[var(--adm-brand-text)] hover:bg-[var(--adm-brand-tint)] hover:text-[var(--adm-brand-tint-ink)] transition-colors cursor-pointer"
      >
        <Plus className="size-3.5" aria-hidden="true" />
        <span>Añadir otro contacto</span>
      </button>
    </div>
  )
})

function CollapsibleSection({
  title,
  subtitle,
  icon,
  badgeText,
  badgeVariant = 'neutral',
  open,
  onToggle,
  children,
}: {
  title: string
  subtitle?: string
  icon: React.ReactNode
  badgeText?: string
  badgeVariant?: AdminBadgeTone
  open: boolean
  onToggle: () => void
  children: React.ReactNode
}) {
  return (
    <div className="rounded-[var(--adm-radius-lg)] border border-[var(--adm-border)] bg-[var(--adm-surface-subtle)] overflow-hidden">
      <button
        type="button"
        onClick={onToggle}
        aria-expanded={open}
        className="adm-focus-ring flex w-full items-center justify-between gap-3 px-4 py-3 text-left transition-colors hover:bg-[var(--adm-surface-hover)] cursor-pointer"
      >
        <div className="flex min-w-0 items-center gap-2.5">
          <span className="text-[var(--adm-brand-text)] shrink-0" aria-hidden="true">
            {icon}
          </span>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-[13px] font-semibold text-[var(--adm-ink)]">{title}</span>
              {badgeText && <AdminBadge tone={badgeVariant}>{badgeText}</AdminBadge>}
            </div>
            {subtitle && (
              <span className="block text-[11px] text-[var(--adm-ink-muted)] mt-0.5">
                {subtitle}
              </span>
            )}
          </div>
        </div>
        <ChevronDown
          aria-hidden="true"
          className={cn(
            'size-4 shrink-0 text-[var(--adm-ink-secondary)] transition-transform duration-150',
            open && 'rotate-180'
          )}
        />
      </button>

      {/* Mantener siempre montado (hidden en vez de desmontar) para no perder drafts/refs */}
      <div
        className={cn(
          'border-t border-[var(--adm-border)] bg-[var(--adm-surface)] p-4',
          !open && 'hidden'
        )}
      >
        {children}
      </div>
    </div>
  )
}

function ViewField({
  label,
  value,
  mono = false,
  emphasis = false,
  colSpan2 = false,
  className,
}: {
  label: string
  value: React.ReactNode
  mono?: boolean
  emphasis?: boolean
  colSpan2?: boolean
  className?: string
}) {
  return (
    <div className={cn(colSpan2 && 'col-span-2', className)}>
      <span className="block text-[12px] font-medium text-[var(--adm-ink-secondary)]">
        {label}
      </span>
      <div
        className={cn(
          'mt-0.5 text-[13.5px] text-[var(--adm-ink)]',
          emphasis ? 'font-semibold' : 'font-medium',
          mono && 'adm-mono'
        )}
      >
        {value}
      </div>
    </div>
  )
}

export function ContractEditModal({
  contract,
  companies,
  managementCompanies = [],
  buildings,
  initialMode,
  initialTab,
  currentIndex,
  totalCount,
  onNavigatePrev,
  onNavigateNext,
  onSaveAndNext,
  onClose,
  onSaved,
}: ContractEditModalProps) {
  const idPrefix = useId()
  const formId = `${idPrefix}-contract-edit-form`
  const isEditing = Boolean(contract)
  const { notify } = useAdminToast()

  // Alternativa reversible: Panel lateral amplio (predeterminado) vs Modal clásico centrado
  const presentation = useSyncExternalStore(
    subscribePresentation,
    readPresentation,
    () => 'drawer' as const
  )

  function setPresentation(next: 'drawer' | 'modal') {
    try {
      localStorage.setItem(PRESENTATION_STORAGE_KEY, next)
    } catch {
      // Ignorar
    }
    window.dispatchEvent(new Event(PRESENTATION_EVENT))
  }

  const [mode, setMode] = useState<'view' | 'edit'>(
    initialMode || (isEditing ? 'view' : 'edit')
  )
  const [previewWorkOrder, setPreviewWorkOrder] = useState<ContractWorkOrderSummary | null>(null)
  const [isTogglingAudit, setIsTogglingAudit] = useState(false)
  const [auditError, setAuditError] = useState<string | null>(null)

  // Versión para remount limpio de subformularios memoizados al descartar cambios
  const [draftVersion, setDraftVersion] = useState(0)

  // Inmueble (preserva building vacío en edición sin sobrescribir con buildings[0])
  const [companyId, setCompanyId] = useState(contract?.companyId || companies[0]?.id || '')
  const [managementCompanyId, setManagementCompanyId] = useState(contract?.managementCompanyId || '')
  const [building, setBuilding] = useState(contract ? (contract.building ?? '') : '')
  const [unitNumber, setUnitNumber] = useState(contract?.unitNumber || '')
  const [propertyType, setPropertyType] = useState(contract?.propertyType || 'Departamento')
  const [rol, setRol] = useState(contract?.rol || '')
  const [address, setAddress] = useState(contract?.address || '')
  const [storageNumber, setStorageNumber] = useState(contract?.storageNumber || '')
  const [parkingNumber, setParkingNumber] = useState(contract?.parkingNumber || '')

  // Arrendatario
  const [tenantName, setTenantName] = useState(contract?.tenantName || '')
  const [tenantRut, setTenantRut] = useState(contract?.tenantRut || '')
  const [tenantPhone, setTenantPhone] = useState(contract?.tenantPhone || '')
  const [tenantEmail, setTenantEmail] = useState(contract?.tenantEmail || '')
  const [otherContactInfo, setOtherContactInfo] = useState(contract?.otherContactInfo || '')
  const otherContactInfoRef = useRef<string>(contract?.otherContactInfo || '')

  // Representante legal y contactos adicionales (se sincronizan en blur/guardar para evitar re-renders por tecla / INP)
  const [legalRep, setLegalRep] = useState<LegalRepDraft>(() => ({
    name: contract?.legalRepName || '',
    rut: contract?.legalRepRut || '',
    phone: contract?.legalRepPhone || '',
  }))
  const legalRepRef = useRef<LegalRepDraft>({
    name: contract?.legalRepName || '',
    rut: contract?.legalRepRut || '',
    phone: contract?.legalRepPhone || '',
  })
  const [additionalContacts, setAdditionalContacts] = useState<AdditionalContact[]>(() =>
    normalizeAdditionalContacts(contract?.additionalContacts)
  )
  const additionalContactsRef = useRef<AdditionalContact[]>(
    normalizeAdditionalContacts(contract?.additionalContacts)
  )

  const previousTenantHistoryLines = useMemo(() => {
    const raw = contract?.otherContactInfo || ''
    if (!raw.includes('Historial previo')) return []
    return raw.split('\n').filter((l) => l.includes('Historial previo'))
  }, [contract?.otherContactInfo])

  // Aval / Garantía
  const [guarantorName, setGuarantorName] = useState(contract?.guarantorName || '')
  const [guarantorRut, setGuarantorRut] = useState(contract?.guarantorRut || '')
  const [guarantorRelation, setGuarantorRelation] = useState(contract?.guarantorRelation || '')
  const [guarantorPhone, setGuarantorPhone] = useState(contract?.guarantorPhone || '')
  const [guarantorEmail, setGuarantorEmail] = useState(contract?.guarantorEmail || '')

  // Secciones colapsables opcionales en Tab 2 (abiertas si ya tienen datos, cerradas si están vacías)
  const [openLegalRep, setOpenLegalRep] = useState<boolean>(() =>
    Boolean(contract?.legalRepName || contract?.legalRepRut || contract?.legalRepPhone)
  )
  const [openAdditionalContacts, setOpenAdditionalContacts] = useState<boolean>(() =>
    normalizeAdditionalContacts(contract?.additionalContacts).length > 0
  )
  const [openGuarantor, setOpenGuarantor] = useState<boolean>(() =>
    Boolean(
      contract?.guarantorName ||
        contract?.guarantorRut ||
        contract?.guarantorRelation ||
        contract?.guarantorPhone ||
        contract?.guarantorEmail
    )
  )

  // Contrato
  const [contractDate, setContractDate] = useState(contract?.contractDate || '')
  const [contractEndDate, setContractEndDate] = useState(contract?.contractEndDate || '')
  const [renewalPeriod, setRenewalPeriod] = useState(contract?.renewalPeriod || '1 AÑO')
  const [autoRenewal, setAutoRenewal] = useState(contract?.autoRenewal ?? true)
  const [noticeDays, setNoticeDays] = useState<number>(contract?.noticeDays ?? 30)
  const [status, setStatus] = useState(contract?.status || 'Ocupado')
  const [newAssignee, setNewAssignee] = useState(contract?.newAssignee || '')

  // Valores y Reajuste (formateados con puntos de miles)
  const [baseRent, setBaseRent] = useState(formatClpInput(contract?.baseRent))
  const [adjustmentType, setAdjustmentType] = useState<string>(() => {
    const code = getClassificationCode(contract?.adjustmentType, contract?.adjustmentFrequency)
    return code
  })
  const [adjustmentFrequency, setAdjustmentFrequency] = useState(contract?.adjustmentFrequency || '')
  const [paymentDueDay, setPaymentDueDay] = useState(
    contract?.paymentDueDay ? String(contract.paymentDueDay) : ''
  )
  // F9: mostrar y editar % Reajuste como porcentaje legible (ej: 3 = 3%, se guarda como 0.03 en BD)
  const [adjustmentPercent, setAdjustmentPercent] = useState(() =>
    String(normalizePercentToDisplay(contract?.adjustmentPercentage))
  )
  const [adjustmentAmount, setAdjustmentAmount] = useState(formatClpInput(contract?.adjustmentAmount))
  const [totalRent, setTotalRent] = useState(formatClpInput(contract?.totalRent))
  const [guaranteeAmount, setGuaranteeAmount] = useState(formatClpInput(contract?.guaranteeAmount))
  const [expensesCharge, setExpensesCharge] = useState(formatClpInput(contract?.expensesCharge))
  const [expensesPayment, setExpensesPayment] = useState(formatClpInput(contract?.expensesPayment))
  const [previousRent, setPreviousRent] = useState(formatClpInput(contract?.previousRent))

  // Control de auditoría contra contrato físico
  const [isAudited, setIsAudited] = useState<boolean>(Boolean(contract?.isAudited))
  const [auditNotes, setAuditNotes] = useState<string>(contract?.auditNotes || '')

  const [activeTab, setActiveTab] = useState<'inmueble' | 'arrendatario' | 'valores'>(
    initialTab || 'inmueble'
  )
  const [isSaving, setIsSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)

  // Detección de cambios sin guardar (isDirty) + confirmación antes de descartar
  const [hasDraftMutation, setHasDraftMutation] = useState(false)
  const [pendingDiscardAction, setPendingDiscardAction] = useState<{
    description: string
    onConfirm: () => void
  } | null>(null)

  const markDraftMutated = useMemo(
    () => () => setHasDraftMutation((prev) => (prev ? prev : true)),
    []
  )

  const currentSnapshot = useMemo(
    () =>
      JSON.stringify({
        companyId,
        managementCompanyId,
        building,
        unitNumber,
        propertyType,
        rol,
        address,
        storageNumber,
        parkingNumber,
        tenantName,
        tenantRut,
        tenantPhone,
        tenantEmail,
        otherContactInfo,
        legalRep,
        additionalContacts,
        guarantorName,
        guarantorRut,
        guarantorRelation,
        guarantorPhone,
        guarantorEmail,
        contractDate,
        contractEndDate,
        renewalPeriod,
        autoRenewal,
        noticeDays,
        status,
        newAssignee,
        baseRent,
        adjustmentType,
        adjustmentFrequency,
        paymentDueDay,
        adjustmentPercent,
        adjustmentAmount,
        totalRent,
        guaranteeAmount,
        expensesCharge,
        expensesPayment,
        previousRent,
        isAudited,
        auditNotes,
      }),
    [
      companyId,
      managementCompanyId,
      building,
      unitNumber,
      propertyType,
      rol,
      address,
      storageNumber,
      parkingNumber,
      tenantName,
      tenantRut,
      tenantPhone,
      tenantEmail,
      otherContactInfo,
      legalRep,
      additionalContacts,
      guarantorName,
      guarantorRut,
      guarantorRelation,
      guarantorPhone,
      guarantorEmail,
      contractDate,
      contractEndDate,
      renewalPeriod,
      autoRenewal,
      noticeDays,
      status,
      newAssignee,
      baseRent,
      adjustmentType,
      adjustmentFrequency,
      paymentDueDay,
      adjustmentPercent,
      adjustmentAmount,
      totalRent,
      guaranteeAmount,
      expensesCharge,
      expensesPayment,
      previousRent,
      isAudited,
      auditNotes,
    ]
  )

  const [savedSnapshot, setSavedSnapshot] = useState<string>(currentSnapshot)
  const isDirty = mode === 'edit' && (hasDraftMutation || currentSnapshot !== savedSnapshot)

  function resetDraftRefsFromContract(source?: ContractItem | null) {
    const nextOther = source?.otherContactInfo || ''
    const nextLegalRep: LegalRepDraft = {
      name: source?.legalRepName || '',
      rut: source?.legalRepRut || '',
      phone: source?.legalRepPhone || '',
    }
    const nextContacts = normalizeAdditionalContacts(source?.additionalContacts)

    otherContactInfoRef.current = nextOther
    setOtherContactInfo(nextOther)
    legalRepRef.current = nextLegalRep
    setLegalRep(nextLegalRep)
    additionalContactsRef.current = nextContacts
    setAdditionalContacts(nextContacts)
  }

  function resetAllFieldsFromContract(source?: ContractItem | null) {
    const nextCompanyId = source?.companyId || companies[0]?.id || ''
    const nextMgmtId = source?.managementCompanyId || ''
    const nextBuilding = source ? (source.building ?? '') : ''
    const nextUnit = source?.unitNumber || ''
    const nextType = source?.propertyType || 'Departamento'
    const nextRol = source?.rol || ''
    const nextAddress = source?.address || ''
    const nextStorage = source?.storageNumber || ''
    const nextParking = source?.parkingNumber || ''

    const nextTenantName = source?.tenantName || ''
    const nextTenantRut = source?.tenantRut || ''
    const nextTenantPhone = source?.tenantPhone || ''
    const nextTenantEmail = source?.tenantEmail || ''
    const nextOther = source?.otherContactInfo || ''
    const nextLegalRep: LegalRepDraft = {
      name: source?.legalRepName || '',
      rut: source?.legalRepRut || '',
      phone: source?.legalRepPhone || '',
    }
    const nextContacts = normalizeAdditionalContacts(source?.additionalContacts)

    const nextGName = source?.guarantorName || ''
    const nextGRut = source?.guarantorRut || ''
    const nextGRel = source?.guarantorRelation || ''
    const nextGPhone = source?.guarantorPhone || ''
    const nextGEmail = source?.guarantorEmail || ''

    const nextContractDate = source?.contractDate || ''
    const nextContractEndDate = source?.contractEndDate || ''
    const nextRenewal = source?.renewalPeriod || '1 AÑO'
    const nextAutoRenewal = source?.autoRenewal ?? true
    const nextNoticeDays = source?.noticeDays ?? 30
    const nextStatus = source?.status || 'Ocupado'
    const nextAssignee = source?.newAssignee || ''

    const nextBaseRent = formatClpInput(source?.baseRent)
    const nextAdjType = getClassificationCode(source?.adjustmentType, source?.adjustmentFrequency)
    const nextAdjFreq = source?.adjustmentFrequency || ''
    const nextDueDay = source?.paymentDueDay ? String(source.paymentDueDay) : ''
    const nextAdjPct = String(normalizePercentToDisplay(source?.adjustmentPercentage))
    const nextAdjAmt = formatClpInput(source?.adjustmentAmount)
    const nextTotalRent = formatClpInput(source?.totalRent)
    const nextGuarantee = formatClpInput(source?.guaranteeAmount)
    const nextExpCharge = formatClpInput(source?.expensesCharge)
    const nextExpPay = formatClpInput(source?.expensesPayment)
    const nextPrevRent = formatClpInput(source?.previousRent)

    const nextAudited = Boolean(source?.isAudited)
    const nextAuditNotes = source?.auditNotes || ''

    setCompanyId(nextCompanyId)
    setManagementCompanyId(nextMgmtId)
    setBuilding(nextBuilding)
    setUnitNumber(nextUnit)
    setPropertyType(nextType)
    setRol(nextRol)
    setAddress(nextAddress)
    setStorageNumber(nextStorage)
    setParkingNumber(nextParking)

    setTenantName(nextTenantName)
    setTenantRut(nextTenantRut)
    setTenantPhone(nextTenantPhone)
    setTenantEmail(nextTenantEmail)
    otherContactInfoRef.current = nextOther
    setOtherContactInfo(nextOther)
    legalRepRef.current = nextLegalRep
    setLegalRep(nextLegalRep)
    additionalContactsRef.current = nextContacts
    setAdditionalContacts(nextContacts)

    setGuarantorName(nextGName)
    setGuarantorRut(nextGRut)
    setGuarantorRelation(nextGRel)
    setGuarantorPhone(nextGPhone)
    setGuarantorEmail(nextGEmail)

    setContractDate(nextContractDate)
    setContractEndDate(nextContractEndDate)
    setRenewalPeriod(nextRenewal)
    setAutoRenewal(nextAutoRenewal)
    setNoticeDays(nextNoticeDays)
    setStatus(nextStatus)
    setNewAssignee(nextAssignee)

    setBaseRent(nextBaseRent)
    setAdjustmentType(nextAdjType)
    setAdjustmentFrequency(nextAdjFreq)
    setPaymentDueDay(nextDueDay)
    setAdjustmentPercent(nextAdjPct)
    setAdjustmentAmount(nextAdjAmt)
    setTotalRent(nextTotalRent)
    setGuaranteeAmount(nextGuarantee)
    setExpensesCharge(nextExpCharge)
    setExpensesPayment(nextExpPay)
    setPreviousRent(nextPrevRent)

    setIsAudited(nextAudited)
    setAuditNotes(nextAuditNotes)
    setError(null)
    setHasDraftMutation(false)
    setDraftVersion((v) => v + 1)

    setSavedSnapshot(
      JSON.stringify({
        companyId: nextCompanyId,
        managementCompanyId: nextMgmtId,
        building: nextBuilding,
        unitNumber: nextUnit,
        propertyType: nextType,
        rol: nextRol,
        address: nextAddress,
        storageNumber: nextStorage,
        parkingNumber: nextParking,
        tenantName: nextTenantName,
        tenantRut: nextTenantRut,
        tenantPhone: nextTenantPhone,
        tenantEmail: nextTenantEmail,
        otherContactInfo: nextOther,
        legalRep: nextLegalRep,
        additionalContacts: nextContacts,
        guarantorName: nextGName,
        guarantorRut: nextGRut,
        guarantorRelation: nextGRel,
        guarantorPhone: nextGPhone,
        guarantorEmail: nextGEmail,
        contractDate: nextContractDate,
        contractEndDate: nextContractEndDate,
        renewalPeriod: nextRenewal,
        autoRenewal: nextAutoRenewal,
        noticeDays: nextNoticeDays,
        status: nextStatus,
        newAssignee: nextAssignee,
        baseRent: nextBaseRent,
        adjustmentType: nextAdjType,
        adjustmentFrequency: nextAdjFreq,
        paymentDueDay: nextDueDay,
        adjustmentPercent: nextAdjPct,
        adjustmentAmount: nextAdjAmt,
        totalRent: nextTotalRent,
        guaranteeAmount: nextGuarantee,
        expensesCharge: nextExpCharge,
        expensesPayment: nextExpPay,
        previousRent: nextPrevRent,
        isAudited: nextAudited,
        auditNotes: nextAuditNotes,
      })
    )
  }

  function requestGuardedAction(description: string, action: () => void) {
    if (isDirty) {
      setPendingDiscardAction({
        description,
        onConfirm: () => {
          setPendingDiscardAction(null)
          action()
        },
      })
      return
    }
    action()
  }

  // Atajos de teclado Alt+← y Alt+→ para revisión consecutiva entre propiedades
  const navActionsRef = useRef({
    onNavigatePrev,
    onNavigateNext,
    currentIndex,
    totalCount,
    isDirty,
    previewOpen: Boolean(previewWorkOrder),
    confirmOpen: Boolean(pendingDiscardAction),
  })
  useEffect(() => {
    navActionsRef.current = {
      onNavigatePrev,
      onNavigateNext,
      currentIndex,
      totalCount,
      isDirty,
      previewOpen: Boolean(previewWorkOrder),
      confirmOpen: Boolean(pendingDiscardAction),
    }
  })

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (!event.altKey) return
      const state = navActionsRef.current
      if (state.previewOpen || state.confirmOpen) return
      if (!state.totalCount || state.totalCount <= 1) return

      if (event.key === 'ArrowLeft' && state.onNavigatePrev && (state.currentIndex ?? 0) > 0) {
        event.preventDefault()
        if (state.isDirty) {
          setPendingDiscardAction({
            description:
              'Tienes modificaciones sin guardar. Si pasas a la propiedad anterior, estos cambios se perderán.',
            onConfirm: () => {
              setPendingDiscardAction(null)
              state.onNavigatePrev?.()
            },
          })
        } else {
          state.onNavigatePrev()
        }
      } else if (
        event.key === 'ArrowRight' &&
        state.onNavigateNext &&
        (state.currentIndex ?? 0) < state.totalCount - 1
      ) {
        event.preventDefault()
        if (state.isDirty) {
          setPendingDiscardAction({
            description:
              'Tienes modificaciones sin guardar. Si pasas a la siguiente propiedad, estos cambios se perderán.',
            onConfirm: () => {
              setPendingDiscardAction(null)
              state.onNavigateNext?.()
            },
          })
        } else {
          state.onNavigateNext()
        }
      }
    }

    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [])

  // F9/F20: Recalcular reajuste y total usando porcentaje legible (3 = 3% -> 0.03)
  function handleRecalculate() {
    const base = parseClp(baseRent)
    const pct = parseFloat(adjustmentPercent) || 0
    let adj = parseClp(adjustmentAmount)

    if (pct > 0) {
      adj = Math.round(base * (pct / 100))
      setAdjustmentAmount(formatClpInput(adj))
    }

    const tot = base + adj
    setTotalRent(formatClpInput(tot))
  }

  function handleBaseRentChange(rawValue: string) {
    const formatted = formatClpInput(rawValue)
    setBaseRent(formatted)
    const base = parseClp(formatted)
    const pct = parseFloat(adjustmentPercent) || 0
    const adj = pct > 0 ? Math.round(base * (pct / 100)) : parseClp(adjustmentAmount)
    if (pct > 0) {
      setAdjustmentAmount(formatClpInput(adj))
    }
    setTotalRent(formatClpInput(base + adj))
  }

  function handleAdjustmentPercentChange(rawValue: string) {
    setAdjustmentPercent(rawValue)
    const base = parseClp(baseRent)
    const pct = parseFloat(rawValue)
    if (Number.isFinite(pct) && pct >= 0) {
      const adj = pct > 0 ? Math.round(base * (pct / 100)) : 0
      setAdjustmentAmount(formatClpInput(adj))
      setTotalRent(formatClpInput(base + adj))
    }
  }

  function handleAdjustmentAmountChange(rawValue: string) {
    const formatted = formatClpInput(rawValue)
    setAdjustmentAmount(formatted)
    const base = parseClp(baseRent)
    const adj = parseClp(formatted)
    setTotalRent(formatClpInput(base + adj))
  }

  // F2: Feedback explícito ante error o excepción en auditoría rápida
  async function handleQuickAuditToggle(nextAudited: boolean) {
    if (!contract) return
    setIsTogglingAudit(true)
    setAuditError(null)
    try {
      const res = await toggleContractAudit(contract.id, nextAudited)
      if (res?.success) {
        setIsAudited(Boolean(res.isAudited))
        onSaved({
          ...contract,
          isAudited: res.isAudited,
          auditedAt: res.auditedAt,
          auditedBy: res.auditedBy,
          auditNotes: res.auditNotes,
        })
      } else {
        const msg =
          ('error' in res && res.error) || 'No se pudo actualizar el estado de auditoría.'
        setAuditError(msg)
        notify(msg, 'error')
      }
    } catch (err) {
      const msg =
        err instanceof Error
          ? err.message
          : 'Error inesperado al actualizar el estado de auditoría.'
      setAuditError(msg)
      notify(msg, 'error')
    } finally {
      setIsTogglingAudit(false)
    }
  }

  async function performSave(advanceNext: boolean) {
    setIsSaving(true)
    setError(null)

    if (!building.trim() && !unitNumber.trim()) {
      setError('Debes ingresar al menos el edificio o el número de unidad del inmueble.')
      setActiveTab('inmueble')
      setIsSaving(false)
      return
    }

    const isVacantOrSold = status === 'Disponible' || status === 'Vendido'

    if (status === 'Ocupado') {
      const isPlaceholder =
        !tenantName.trim() ||
        ['disponible', 'vendido', 'por asignar', 'sin arrendatario'].includes(
          tenantName.toLowerCase().trim()
        )
      if (isPlaceholder) {
        setError(
          'Para marcar una propiedad como Ocupada, debes registrar el nombre del nuevo arrendatario en la pestaña Arrendatario.'
        )
        setActiveTab('arrendatario')
        setIsSaving(false)
        return
      }
    }

    let finalTenantName = tenantName.trim()
    if (
      isVacantOrSold &&
      (!finalTenantName ||
        ['disponible', 'vendido', 'por asignar', ''].includes(finalTenantName.toLowerCase()))
    ) {
      finalTenantName = status === 'Vendido' ? 'VENDIDO' : 'DISPONIBLE'
    }

    const payload: ContractFormData = {
      companyId: companyId || null,
      managementCompanyId: managementCompanyId || null,
      building: building.trim(),
      unitNumber: unitNumber.trim(),
      propertyType: propertyType.trim(),
      rol: rol.trim() || null,
      address: address.trim() || null,
      storageNumber: storageNumber.trim() || null,
      parkingNumber: parkingNumber.trim() || null,
      contractDate: contractDate.trim() || null,
      contractEndDate: contractEndDate.trim() || null,
      renewalPeriod: renewalPeriod.trim() || null,
      autoRenewal,
      noticeDays: Number(noticeDays) || 30,
      status: status.trim(),
      newAssignee: newAssignee.trim() || null,
      tenantName: finalTenantName,
      tenantRut: tenantRut.trim() || null,
      tenantPhone: tenantPhone.trim() || null,
      tenantEmail: tenantEmail.trim() || null,
      otherContactInfo: otherContactInfoRef.current.trim() || null,
      legalRepName: legalRepRef.current.name.trim() || null,
      legalRepRut: legalRepRef.current.rut.trim() || null,
      legalRepPhone: legalRepRef.current.phone.trim() || null,
      additionalContacts: normalizeAdditionalContacts(additionalContactsRef.current),
      guarantorName: guarantorName.trim() || null,
      guarantorRut: guarantorRut.trim() || null,
      guarantorRelation: guarantorRelation.trim() || null,
      guarantorPhone: guarantorPhone.trim() || null,
      guarantorEmail: guarantorEmail.trim() || null,
      baseRent: parseClp(baseRent),
      adjustmentType:
        adjustmentType === 'IPC_SEMESTRAL' || adjustmentType === 'IPC_ANUAL'
          ? 'IPC'
          : adjustmentType.trim() || null,
      adjustmentFrequency:
        adjustmentType === 'IPC_SEMESTRAL'
          ? 'Cada 6 meses'
          : adjustmentType === 'IPC_ANUAL'
            ? 'Cada 12 meses'
            : adjustmentFrequency.trim() || null,
      paymentDueDay: paymentDueDay ? parseInt(paymentDueDay, 10) || null : null,
      adjustmentPercentage:
        Math.round((((parseFloat(adjustmentPercent) || 0) / 100) * 1000000)) / 1000000,
      adjustmentAmount: parseClp(adjustmentAmount),
      totalRent: parseClp(totalRent),
      guaranteeAmount: guaranteeAmount.trim() ? parseClp(guaranteeAmount) : null,
      expensesCharge: expensesCharge.trim() ? parseClp(expensesCharge) : null,
      expensesPayment: expensesPayment.trim() ? parseClp(expensesPayment) : null,
      previousRent: previousRent.trim() ? parseClp(previousRent) : null,
      isAudited,
      auditNotes: auditNotes.trim() || null,
    }

    const res =
      isEditing && contract
        ? await updateContractRecord(contract.id, payload)
        : await createContractRecord(payload)

    setIsSaving(false)

    if ('error' in res && res.error) {
      setError(res.error)
    } else if ('contract' in res && res.contract) {
      const mergedSaved = {
        ...contract,
        ...res.contract,
        additionalContacts: normalizeAdditionalContacts(res.contract.additionalContacts),
        workOrders: contract?.workOrders || [],
        budgets: contract?.budgets || [],
      } as ContractItem
      resetDraftRefsFromContract(mergedSaved)
      setHasDraftMutation(false)
      setSavedSnapshot(currentSnapshot)
      if (advanceNext && onSaveAndNext) {
        onSaveAndNext(mergedSaved)
      } else {
        onSaved(mergedSaved)
        if (isEditing) {
          setMode('view')
        } else {
          onClose()
        }
      }
    }
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault()
    await performSave(false)
  }

  const isVacant =
    contract?.status === 'Disponible' ||
    !contract?.tenantName ||
    contract.tenantName.toLowerCase().includes('disponible') ||
    contract.tenantName.toLowerCase().includes('sin arrendatario')

  const headline = contract
    ? formatContractHeadline(contract.building, contract.unitNumber)
    : 'Nueva Propiedad / Contrato'

  const hasSaveAndNext = Boolean(
    isEditing && onSaveAndNext && totalCount && (currentIndex ?? 0) < totalCount - 1
  )

  const filledContactsCount = normalizeAdditionalContacts(additionalContacts).length
  const hasLegalRepData = Boolean(legalRep.name || legalRep.rut || legalRep.phone)
  const hasGuarantorData = Boolean(
    guarantorName || guarantorRut || guarantorRelation || guarantorPhone || guarantorEmail
  )

  // Header Actions: navegación consecutiva + toggle Lectura/Edición + toggle Panel/Modal reversible
  const headerActions = (
    <>
      {/* Navegación rápida entre propiedades (Auditoría consecutiva) */}
      {contract && totalCount && totalCount > 1 && (
        <div
          role="group"
          aria-label="Navegar entre propiedades filtradas"
          className="inline-flex items-center rounded-[var(--adm-radius-md)] border border-[var(--adm-border)] bg-[var(--adm-surface-subtle)] p-0.5"
        >
          <AdminTooltip content="Propiedad anterior (Alt + ←)" side="bottom">
            <button
              type="button"
              onClick={() =>
                requestGuardedAction(
                  'Tienes modificaciones sin guardar. Si pasas a la propiedad anterior, estos cambios se perderán.',
                  () => onNavigatePrev?.()
                )
              }
              disabled={!onNavigatePrev || currentIndex === 0}
              aria-label="Propiedad anterior"
              className="adm-focus-ring inline-flex size-7 items-center justify-center rounded-[var(--adm-radius-sm)] text-[var(--adm-ink-secondary)] hover:bg-[var(--adm-surface)] hover:text-[var(--adm-ink)] disabled:opacity-35 disabled:cursor-not-allowed cursor-pointer transition-colors"
            >
              <ChevronLeft className="size-4" aria-hidden="true" />
            </button>
          </AdminTooltip>
          <span className="adm-tabular px-2 text-[12px] font-semibold text-[var(--adm-ink-secondary)]">
            {(currentIndex ?? 0) + 1} / {totalCount}
          </span>
          <AdminTooltip content="Siguiente propiedad (Alt + →)" side="bottom">
            <button
              type="button"
              onClick={() =>
                requestGuardedAction(
                  'Tienes modificaciones sin guardar. Si pasas a la siguiente propiedad, estos cambios se perderán.',
                  () => onNavigateNext?.()
                )
              }
              disabled={!onNavigateNext || (currentIndex ?? 0) >= totalCount - 1}
              aria-label="Siguiente propiedad"
              className="adm-focus-ring inline-flex size-7 items-center justify-center rounded-[var(--adm-radius-sm)] text-[var(--adm-ink-secondary)] hover:bg-[var(--adm-surface)] hover:text-[var(--adm-ink)] disabled:opacity-35 disabled:cursor-not-allowed cursor-pointer transition-colors"
            >
              <ChevronRight className="size-4" aria-hidden="true" />
            </button>
          </AdminTooltip>
        </div>
      )}

      {/* Alternar modo Lectura / Edición */}
      {contract && mode === 'view' && (
        <AdminButton
          type="button"
          variant="subtle"
          size="sm"
          onClick={() => setMode('edit')}
          title="Editar datos de la propiedad"
        >
          <Pencil className="size-3.5 text-[var(--adm-brand-text)]" aria-hidden="true" />
          <span>Editar ficha</span>
        </AdminButton>
      )}

      {contract && mode === 'edit' && (
        <AdminButton
          type="button"
          variant="secondary"
          size="sm"
          onClick={() =>
            requestGuardedAction(
              'Tienes modificaciones sin guardar. Si vuelves al modo lectura, estos cambios se descartarán.',
              () => {
                resetAllFieldsFromContract(contract)
                setMode('view')
              }
            )
          }
          title="Volver a la vista de ficha"
        >
          <Eye className="size-3.5" aria-hidden="true" />
          <span>Ver ficha</span>
        </AdminButton>
      )}

      {/* Conmutador reversible Panel lateral ↔ Modal clásico */}
      <AdminTooltip
        content={
          presentation === 'drawer'
            ? 'Cambiar a modal clásico centrado (alternativa reversible)'
            : 'Cambiar a panel lateral amplio'
        }
        side="bottom"
      >
        <AdminButton
          type="button"
          variant="ghost"
          size="icon"
          aria-label={
            presentation === 'drawer'
              ? 'Cambiar a vista de modal clásico'
              : 'Cambiar a vista de panel lateral amplio'
          }
          onClick={() => setPresentation(presentation === 'drawer' ? 'modal' : 'drawer')}
        >
          {presentation === 'drawer' ? (
            <Maximize2 className="size-4" aria-hidden="true" />
          ) : (
            <PanelRight className="size-4" aria-hidden="true" />
          )}
        </AdminButton>
      </AdminTooltip>
    </>
  )

  // Subheader fijo con pestañas de edición
  const editTabsSubheader =
    mode === 'edit' ? (
      <div
        role="tablist"
        aria-label="Secciones de edición de la propiedad"
        className="flex items-center gap-1 overflow-x-auto pt-1.5"
      >
        {[
          { id: 'inmueble' as const, label: '1. Inmueble y Ubicación', icon: Building },
          { id: 'arrendatario' as const, label: '2. Arrendatario y Contactos', icon: User },
          { id: 'valores' as const, label: '3. Valores y Condiciones', icon: DollarSign },
        ].map((tab) => {
          const Icon = tab.icon
          const selected = activeTab === tab.id
          return (
            <button
              key={tab.id}
              id={`${idPrefix}-tab-${tab.id}`}
              type="button"
              role="tab"
              aria-selected={selected}
              aria-controls={`${idPrefix}-panel-${tab.id}`}
              onClick={() => setActiveTab(tab.id)}
              className={cn(
                'adm-focus-ring inline-flex shrink-0 items-center gap-2 border-b-2 px-3.5 py-2.5 text-[13px] font-semibold transition-colors cursor-pointer rounded-t-[var(--adm-radius-sm)]',
                selected
                  ? 'border-[var(--adm-brand)] bg-[var(--adm-surface)] text-[var(--adm-brand-text)]'
                  : 'border-transparent text-[var(--adm-ink-secondary)] hover:text-[var(--adm-ink)]'
              )}
            >
              <Icon className="size-3.5 shrink-0" aria-hidden="true" />
              <span>{tab.label}</span>
            </button>
          )
        })}
      </div>
    ) : undefined

  // Footer fijo (siempre visible sin necesidad de scrollear)
  const footerContent =
    mode === 'view' && contract ? (
      <>
        <span className="adm-aux-text">
          ID de registro: <code className="adm-mono">{contract.id}</code>
        </span>
        <div className="flex items-center gap-2">
          <AdminButton type="button" variant="secondary" onClick={onClose}>
            Cerrar
          </AdminButton>
          <AdminButton type="button" variant="primary" onClick={() => setMode('edit')}>
            <Pencil className="size-3.5" aria-hidden="true" />
            <span>Editar ficha</span>
          </AdminButton>
        </div>
      </>
    ) : (
      <>
        <AdminButton
          type="button"
          variant="ghost"
          disabled={isSaving}
          onClick={() => {
            if (isEditing) {
              requestGuardedAction(
                'Tienes modificaciones sin guardar. Si cancelas, se restaurarán los datos guardados previamente.',
                () => {
                  resetAllFieldsFromContract(contract)
                  setMode('view')
                }
              )
            } else {
              requestGuardedAction(
                'Tienes datos ingresados sin guardar. ¿Seguro que deseas descartar esta nueva propiedad?',
                () => onClose()
              )
            }
          }}
        >
          {isEditing ? 'Cancelar y volver a ficha' : 'Cancelar'}
        </AdminButton>

        <div className="flex flex-wrap items-center gap-2">
          <AdminButton
            type="submit"
            form={formId}
            variant={hasSaveAndNext ? 'secondary' : 'primary'}
            loading={isSaving}
          >
            <Save className="size-4" aria-hidden="true" />
            <span>{isEditing ? 'Guardar cambios' : 'Crear propiedad'}</span>
          </AdminButton>

          {hasSaveAndNext && (
            <AdminButton
              type="button"
              variant="primary"
              loading={isSaving}
              onClick={() => performSave(true)}
            >
              <span>Guardar y siguiente</span>
              <ChevronRight className="size-4" aria-hidden="true" />
            </AdminButton>
          )}
        </div>
      </>
    )

  return (
    <>
      <AdminDrawer
        open={true}
        presentation={presentation}
        size="wide"
        onBeforeClose={() => {
          if (previewWorkOrder || pendingDiscardAction) return false
          if (isDirty) {
            setPendingDiscardAction({
              description:
                'Tienes modificaciones sin guardar en esta ficha. Si cierras ahora, se perderán los cambios realizados.',
              onConfirm: () => {
                setPendingDiscardAction(null)
                onClose()
              },
            })
            return false
          }
          return true
        }}
        onOpenChange={(nextOpen) => {
          if (!nextOpen) onClose()
        }}
        title={
          <span className="flex flex-wrap items-center gap-2">
            <span className="inline-flex size-8 shrink-0 items-center justify-center rounded-[var(--adm-radius-md)] border border-[var(--adm-brand-tint-border)] bg-[var(--adm-brand-tint)] text-[var(--adm-brand-text)]">
              <Building className="size-4" aria-hidden="true" />
            </span>
            <span className="truncate">{headline}</span>
            {contract && (
              <AdminBadge tone={getPropertyStatusBadgeVariant(contract.status, isVacant)} dot>
                {contract.status || (isVacant ? 'Disponible' : 'Ocupado')}
              </AdminBadge>
            )}
            {isDirty && (
              <AdminBadge tone="warning" dot>
                Cambios sin guardar
              </AdminBadge>
            )}
          </span>
        }
        subtitle={
          <span>
            {contract?.company?.name || 'Sin empresa asignada'} · Tipo:{' '}
            {contract?.propertyType || propertyType}
          </span>
        }
        headerActions={headerActions}
        subheader={editTabsSubheader}
        footer={footerContent}
      >
        {/* ======================================================== */}
        {/* MODO VISTA: FICHA INTEGRAL DE LA PROPIEDAD               */}
        {/* ======================================================== */}
        {mode === 'view' && contract && (
          <div className="space-y-5">
            {/* Banner Superior de Resumen Económico y Recaudación (Stripe-inspired) */}
            <div className="rounded-[var(--adm-radius-lg)] border border-[var(--adm-brand-tint-border)] bg-[var(--adm-brand-tint)] p-4 sm:p-5">
              <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-start">
                <div>
                  <span className="block text-[12px] font-semibold uppercase tracking-[0.04em] text-[var(--adm-brand-tint-ink)]">
                    Valor Arriendo Mensual (Valor T)
                  </span>
                  <div className="adm-tabular mt-1 text-[28px] font-bold leading-tight tracking-[-0.02em] text-[var(--adm-ink)]">
                    ${Math.round(contract.totalRent || 0).toLocaleString('es-CL')}
                  </div>
                  <div className="adm-tabular mt-1.5 flex flex-wrap items-center gap-2 text-[13px] text-[var(--adm-ink-secondary)]">
                    <span>
                      Base: <strong className="text-[var(--adm-ink)]">${Math.round(contract.baseRent || 0).toLocaleString('es-CL')}</strong>
                    </span>
                    {contract.adjustmentAmount > 0 && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="font-semibold text-[var(--adm-success-ink)]">
                          +${Math.round(contract.adjustmentAmount).toLocaleString('es-CL')} (
                          {normalizePercentToDisplay(contract.adjustmentPercentage).toLocaleString('es-CL', {
                            maximumFractionDigits: 2,
                          })}
                          % reajuste)
                        </span>
                      </>
                    )}
                  </div>
                </div>

                {/* Estado de pago, saldo pendiente y metadatos del voucher vigente */}
                <div className="flex flex-col items-start gap-2 sm:items-end">
                  <div className="flex flex-wrap items-center gap-2">
                    {contract.latestVoucher?.paymentStatus && (
                      <AdminBadge
                        tone={getPaymentStatusBadgeVariant(contract.latestVoucher.paymentStatus)}
                        dot
                      >
                        Pago: {contract.latestVoucher.paymentStatus}
                      </AdminBadge>
                    )}
                    {contract.latestVoucher && (
                      <span className="adm-tabular rounded-[var(--adm-radius-sm)] border border-[var(--adm-border)] bg-[var(--adm-surface)] px-2.5 py-1 text-[12px] font-semibold text-[var(--adm-ink)]">
                        Saldo pendiente:{' '}
                        <span
                          className={
                            contract.latestVoucher.pendingBalance > 0
                              ? 'text-[var(--adm-warning-ink)]'
                              : 'text-[var(--adm-success-ink)]'
                          }
                        >
                          ${Math.round(contract.latestVoucher.pendingBalance || 0).toLocaleString('es-CL')}
                        </span>
                      </span>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[12px] text-[var(--adm-ink-secondary)]">
                    <span>
                      Mes: <strong className="text-[var(--adm-ink)]">{contract.latestVoucher?.month || 'Actual'}</strong>
                    </span>
                    {contract.latestVoucher?.receiptNumber && (
                      <span>
                        Recibo:{' '}
                        <strong className="adm-mono text-[var(--adm-ink)]">
                          {contract.latestVoucher.receiptNumber}
                        </strong>
                      </span>
                    )}
                    {contract.latestVoucher?.invoiceNumber && (
                      <span>
                        Factura:{' '}
                        <strong className="adm-mono text-[var(--adm-ink)]">
                          {contract.latestVoucher.invoiceNumber}
                        </strong>
                      </span>
                    )}
                  </div>
                </div>
              </div>
            </div>

            {/* Banner de Estado de Auditoría contra Contrato Físico */}
            <div
              className={cn(
                'flex flex-col justify-between gap-3 rounded-[var(--adm-radius-lg)] border p-3.5 sm:flex-row sm:items-center',
                contract.isAudited
                  ? 'border-[var(--adm-success-border)] bg-[var(--adm-success-bg)]'
                  : 'border-[var(--adm-warning-border)] bg-[var(--adm-warning-bg)]'
              )}
            >
              <div className="flex items-start gap-2.5">
                <ClipboardCheck
                  aria-hidden="true"
                  className={cn(
                    'mt-0.5 size-4 shrink-0',
                    contract.isAudited
                      ? 'text-[var(--adm-success-ink)]'
                      : 'text-[var(--adm-warning-ink)]'
                  )}
                />
                <div className="text-[13px]">
                  <div className="font-semibold text-[var(--adm-ink)]">
                    {contract.isAudited
                      ? 'Contrato físico revisado y validado'
                      : 'Pendiente de revisión contra contrato físico'}
                  </div>
                  {contract.isAudited && (contract.auditedAt || contract.auditedBy) && (
                    <div className="mt-0.5 text-[12px] text-[var(--adm-ink-secondary)]">
                      {contract.auditedAt
                        ? `Revisado el ${new Date(contract.auditedAt).toLocaleDateString('es-CL')}`
                        : ''}
                      {contract.auditedBy ? ` por ${contract.auditedBy}` : ''}
                    </div>
                  )}
                  {contract.auditNotes && (
                    <div className="mt-1 text-[12px] italic text-[var(--adm-ink)]">
                      Nota auditoría: &ldquo;{contract.auditNotes}&rdquo;
                    </div>
                  )}
                </div>
              </div>

              <AdminButton
                type="button"
                variant={contract.isAudited ? 'secondary' : 'primary'}
                size="sm"
                disabled={isTogglingAudit}
                onClick={() => handleQuickAuditToggle(!contract.isAudited)}
                className="shrink-0"
              >
                {isTogglingAudit ? (
                  <Loader2 className="size-3.5 animate-spin" aria-hidden="true" />
                ) : (
                  <CheckCircle2 className="size-3.5" aria-hidden="true" />
                )}
                <span>{contract.isAudited ? 'Desmarcar revisión' : 'Marcar como revisado'}</span>
              </AdminButton>
            </div>

            {auditError && (
              <div
                role="alert"
                className="flex items-start gap-2 rounded-[var(--adm-radius-md)] border border-[var(--adm-danger-border)] bg-[var(--adm-danger-bg)] p-3 text-[13px] font-medium text-[var(--adm-danger-ink)]"
              >
                <AlertCircle className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
                <span>{auditError}</span>
              </div>
            )}

            {/* Cuadrícula 2x2 de Secciones de la Ficha */}
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              {/* SECCIÓN 1: INMUEBLE */}
              <section className="space-y-3.5 rounded-[var(--adm-radius-lg)] border border-[var(--adm-border)] bg-[var(--adm-surface)] p-4 shadow-[var(--adm-shadow-sm)]">
                <h3 className="flex items-center gap-2 border-b border-[var(--adm-border)] pb-2.5 text-[12px] font-bold uppercase tracking-[0.04em] text-[var(--adm-brand-text)]">
                  <Home className="size-4 shrink-0" aria-hidden="true" />
                  <span>1. Inmueble y Ubicación</span>
                </h3>

                <div className="grid grid-cols-2 gap-3">
                  <ViewField label="Edificio" value={contract.building || 'Sin edificio'} emphasis />
                  <ViewField label="N° Unidad / Depto" value={contract.unitNumber || 'S/N'} emphasis />
                  <ViewField label="Tipo Inmueble" value={contract.propertyType} />
                  <ViewField label="ROL" value={contract.rol || 'Sin ROL'} mono />
                  <ViewField label="Bodega N°" value={contract.storageNumber || 'Sin bodega'} />
                  <ViewField
                    label="Estacionamiento N°"
                    value={contract.parkingNumber || 'Sin estacionamiento'}
                  />
                  <ViewField
                    colSpan2
                    className="border-t border-[var(--adm-border-subtle)] pt-2.5"
                    label="Empresa Propietaria"
                    emphasis
                    value={
                      contract.company?.name
                        ? `${contract.company.name}${contract.company.code ? ` (${contract.company.code})` : ''}`
                        : 'Sin empresa asignada'
                    }
                  />
                  <ViewField
                    colSpan2
                    label="Empresa Administradora (Correos y Vouchers)"
                    emphasis
                    value={
                      contract.managementCompany?.name ||
                      managementCompanies.find((m) => m.id === contract.managementCompanyId)?.name ||
                      'Sin asignar (usa predeterminada)'
                    }
                  />
                  {contract.address && <ViewField colSpan2 label="Dirección" value={contract.address} />}
                </div>
              </section>

              {/* SECCIÓN 2: CONTRATO Y VIGENCIA */}
              <section className="space-y-3.5 rounded-[var(--adm-radius-lg)] border border-[var(--adm-border)] bg-[var(--adm-surface)] p-4 shadow-[var(--adm-shadow-sm)]">
                <h3 className="flex items-center gap-2 border-b border-[var(--adm-border)] pb-2.5 text-[12px] font-bold uppercase tracking-[0.04em] text-[var(--adm-brand-text)]">
                  <Calendar className="size-4 shrink-0" aria-hidden="true" />
                  <span>2. Contrato y Vigencia</span>
                </h3>

                <div className="grid grid-cols-2 gap-3">
                  <ViewField
                    label="Fecha Contrato (Inicio)"
                    value={contract.contractDate || 'No registrada'}
                    mono
                    emphasis
                  />
                  <ViewField
                    label="Fecha Término Pactada"
                    value={contract.contractEndDate || 'Calculada por período'}
                    mono
                    emphasis
                  />
                  <ViewField label="Período Renovación" value={contract.renewalPeriod || '1 AÑO'} emphasis />
                  <ViewField
                    label="Días Aviso Término"
                    value={`${contract.noticeDays ?? 30} días`}
                    emphasis
                  />
                  <ViewField
                    label="Alerta Preventiva Sistema"
                    value={
                      <span className="font-semibold text-[var(--adm-warning-ink)]">
                        {(contract.noticeDays ?? 30) + 5} días antes
                      </span>
                    }
                  />
                  <ViewField label="Estado Propiedad" value={contract.status} />
                  <ViewField label="Nuevo Asignatario" value={contract.newAssignee || 'No asignado'} />
                  <ViewField
                    label="N° Recibo Vigente"
                    value={contract.latestVoucher?.receiptNumber || 'Sin recibo'}
                    mono
                  />
                  <ViewField
                    label="Factura Vigente"
                    value={contract.latestVoucher?.invoiceNumber || 'Sin factura'}
                    mono
                  />
                  <ViewField
                    colSpan2
                    className="border-t border-[var(--adm-border-subtle)] pt-2.5"
                    label="Mes Vigente"
                    value={contract.latestVoucher?.month || 'No liquidado'}
                    emphasis
                  />
                </div>
              </section>

              {/* SECCIÓN 3: VALORES Y REAJUSTES */}
              <section className="space-y-3.5 rounded-[var(--adm-radius-lg)] border border-[var(--adm-border)] bg-[var(--adm-surface)] p-4 shadow-[var(--adm-shadow-sm)]">
                <h3 className="flex items-center gap-2 border-b border-[var(--adm-border)] pb-2.5 text-[12px] font-bold uppercase tracking-[0.04em] text-[var(--adm-brand-text)]">
                  <DollarSign className="size-4 shrink-0" aria-hidden="true" />
                  <span>3. Valores y Reajustes</span>
                </h3>

                <div className="grid grid-cols-2 gap-3">
                  <ViewField
                    label="Arriendo 2026 (Base)"
                    value={`$${contract.baseRent.toLocaleString('es-CL')}`}
                    mono
                    emphasis
                  />
                  <ViewField
                    label="% Reajuste"
                    mono
                    emphasis
                    value={`${normalizePercentToDisplay(contract.adjustmentPercentage).toLocaleString('es-CL', { maximumFractionDigits: 2 })}%`}
                  />
                  <ViewField
                    label="Reajuste ($)"
                    value={`$${Math.round(contract.adjustmentAmount || 0).toLocaleString('es-CL')}`}
                    mono
                    emphasis
                  />
                  <ViewField
                    label="Valor T (Reajustado)"
                    value={
                      <span className="adm-tabular text-[15px] font-bold text-[var(--adm-brand-text)]">
                        ${Math.round(contract.totalRent || 0).toLocaleString('es-CL')}
                      </span>
                    }
                  />
                  <ViewField
                    label="Arriendo Anterior"
                    value={contract.previousRent ? `$${contract.previousRent.toLocaleString('es-CL')}` : '—'}
                    mono
                  />
                  <ViewField
                    label="Garantía"
                    value={contract.guaranteeAmount ? `$${contract.guaranteeAmount.toLocaleString('es-CL')}` : '—'}
                    mono
                  />
                  <ViewField
                    label="Tipo / Frecuencia Reajuste"
                    emphasis
                    value={
                      contract.adjustmentType || contract.adjustmentFrequency
                        ? [
                            contract.adjustmentType === 'Tasa'
                              ? 'Por Tasa'
                              : contract.adjustmentType,
                            contract.adjustmentFrequency,
                          ]
                            .filter(Boolean)
                            .join(' · ')
                        : 'Sin definir'
                    }
                  />
                  <ViewField
                    label="Día Límite de Pago"
                    emphasis
                    value={
                      contract.paymentDueDay
                        ? `Día ${contract.paymentDueDay} de cada mes`
                        : 'Sin definir'
                    }
                  />
                  <ViewField
                    colSpan2
                    className="border-t border-[var(--adm-border-subtle)] pt-2.5"
                    label="Gastos Comunes"
                    value={
                      contract.expensesCharge || contract.expensesPayment
                        ? `Cargo: $${(contract.expensesCharge || 0).toLocaleString('es-CL')} · Abono: $${(contract.expensesPayment || 0).toLocaleString('es-CL')}`
                        : 'No aplica'
                    }
                  />
                </div>
              </section>

              {/* SECCIÓN 4: ARRENDATARIO Y CONTACTOS */}
              <section className="space-y-3.5 rounded-[var(--adm-radius-lg)] border border-[var(--adm-border)] bg-[var(--adm-surface)] p-4 shadow-[var(--adm-shadow-sm)]">
                <h3 className="flex items-center gap-2 border-b border-[var(--adm-border)] pb-2.5 text-[12px] font-bold uppercase tracking-[0.04em] text-[var(--adm-brand-text)]">
                  <User className="size-4 shrink-0" aria-hidden="true" />
                  <span>4. Arrendatario y Contactos</span>
                </h3>

                <div className="space-y-3">
                  <div>
                    <span className="block text-[12px] font-medium text-[var(--adm-ink-secondary)]">
                      Arrendatario / Titular
                    </span>
                    <strong className="mt-0.5 block text-[14px] font-semibold text-[var(--adm-ink)]">
                      {contract.tenantName}
                    </strong>
                    {contract.tenantRut && (
                      <span className="adm-mono text-[12px] text-[var(--adm-ink-secondary)]">
                        RUT: {contract.tenantRut}
                      </span>
                    )}
                  </div>

                  <div className="grid grid-cols-1 gap-3 border-t border-[var(--adm-border-subtle)] pt-2.5 sm:grid-cols-2">
                    <div>
                      <span className="block text-[12px] font-medium text-[var(--adm-ink-secondary)]">
                        Teléfono
                      </span>
                      {contract.tenantPhone ? (
                        <a
                          href={`tel:${contract.tenantPhone}`}
                          className="adm-focus-ring mt-0.5 inline-flex items-center gap-1.5 text-[13px] font-semibold text-[var(--adm-brand-text)] hover:underline"
                        >
                          <Phone className="size-3.5 shrink-0" aria-hidden="true" />
                          <span>{contract.tenantPhone}</span>
                        </a>
                      ) : (
                        <span className="mt-0.5 block text-[13px] text-[var(--adm-ink-muted)]">
                          Sin teléfono
                        </span>
                      )}
                    </div>

                    <div className="min-w-0">
                      <span className="block text-[12px] font-medium text-[var(--adm-ink-secondary)]">
                        Correo
                      </span>
                      {contract.tenantEmail ? (
                        <a
                          href={`mailto:${contract.tenantEmail}`}
                          className="adm-focus-ring mt-0.5 inline-flex max-w-full items-center gap-1.5 text-[13px] font-semibold text-[var(--adm-brand-text)] hover:underline"
                          title={contract.tenantEmail}
                        >
                          <Mail className="size-3.5 shrink-0" aria-hidden="true" />
                          <span className="truncate">{contract.tenantEmail}</span>
                        </a>
                      ) : (
                        <span className="mt-0.5 block text-[13px] text-[var(--adm-ink-muted)]">
                          Sin correo
                        </span>
                      )}
                    </div>
                  </div>

                  {contract.otherContactInfo && (
                    <div className="space-y-2 border-t border-[var(--adm-border-subtle)] pt-2.5">
                      <span className="block text-[12px] font-medium text-[var(--adm-ink-secondary)]">
                        Otros Datos de Contacto / Notas
                      </span>
                      <p className="text-[13px] text-[var(--adm-ink)] whitespace-pre-line">
                        {contract.otherContactInfo
                          .split('\n')
                          .filter((l) => !l.includes('Historial previo'))
                          .join('\n') || 'Sin notas adicionales'}
                      </p>

                      {contract.otherContactInfo.includes('Historial previo') && (
                        <div className="space-y-1.5 rounded-[var(--adm-radius-md)] border border-[var(--adm-border)] bg-[var(--adm-surface-subtle)] p-3">
                          <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-[var(--adm-ink-secondary)]">
                            <Clock className="size-3.5 text-[var(--adm-brand-text)]" aria-hidden="true" />
                            <span>Historial de Arrendatarios Anteriores</span>
                          </div>
                          <div className="space-y-1">
                            {contract.otherContactInfo
                              .split('\n')
                              .filter((l) => l.includes('Historial previo'))
                              .map((line, idx) => (
                                <div
                                  key={idx}
                                  className="rounded-[var(--adm-radius-sm)] border border-[var(--adm-border)] bg-[var(--adm-surface)] px-2.5 py-1.5 text-[12px] text-[var(--adm-ink)]"
                                >
                                  {line.replace(/^\[|\]$/g, '')}
                                </div>
                              ))}
                          </div>
                        </div>
                      )}
                    </div>
                  )}

                  {/* Representante Legal */}
                  <div className="rounded-[var(--adm-radius-md)] border border-[var(--adm-border)] bg-[var(--adm-surface-subtle)] p-3">
                    <span className="mb-1.5 flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-[var(--adm-ink-secondary)]">
                      <Briefcase className="size-3 text-[var(--adm-brand-text)]" aria-hidden="true" />
                      <span>Representante Legal</span>
                    </span>
                    {contract.legalRepName || contract.legalRepRut || contract.legalRepPhone ? (
                      <div className="grid grid-cols-2 gap-2 text-[12px]">
                        <div className="col-span-2">
                          <span className="block text-[11px] text-[var(--adm-ink-muted)]">Nombre</span>
                          <span className="font-semibold text-[var(--adm-ink)]">
                            {contract.legalRepName || 'No registrado'}
                          </span>
                        </div>
                        <div>
                          <span className="block text-[11px] text-[var(--adm-ink-muted)]">RUT</span>
                          <span className="adm-mono font-semibold text-[var(--adm-ink)]">
                            {contract.legalRepRut || 'Sin RUT'}
                          </span>
                        </div>
                        <div>
                          <span className="block text-[11px] text-[var(--adm-ink-muted)]">Celular</span>
                          {contract.legalRepPhone ? (
                            <a
                              href={`tel:${contract.legalRepPhone}`}
                              className="inline-flex items-center gap-1 font-semibold text-[var(--adm-brand-text)] hover:underline"
                            >
                              <Phone className="size-3 shrink-0" aria-hidden="true" />
                              <span>{contract.legalRepPhone}</span>
                            </a>
                          ) : (
                            <span className="text-[var(--adm-ink-muted)]">Sin celular</span>
                          )}
                        </div>
                      </div>
                    ) : (
                      <span className="text-[12px] text-[var(--adm-ink-muted)]">No registrado</span>
                    )}
                  </div>

                  {/* Datos de Contacto Adicionales */}
                  <div className="rounded-[var(--adm-radius-md)] border border-[var(--adm-border)] bg-[var(--adm-surface-subtle)] p-3">
                    <span className="mb-1.5 flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-[var(--adm-ink-secondary)]">
                      <Users className="size-3 text-[var(--adm-brand-text)]" aria-hidden="true" />
                      <span>Datos de Contacto</span>
                    </span>
                    {contract.additionalContacts && contract.additionalContacts.length > 0 ? (
                      <div className="space-y-2">
                        {contract.additionalContacts.map((ct, idx) => (
                          <div
                            key={idx}
                            className="grid grid-cols-2 gap-2 rounded-[var(--adm-radius-sm)] border border-[var(--adm-border)] bg-[var(--adm-surface)] p-2.5 text-[12px]"
                          >
                            <div>
                              <span className="block text-[11px] text-[var(--adm-ink-muted)]">Nombre</span>
                              <span className="font-semibold text-[var(--adm-ink)]">
                                {ct.name || 'Sin nombre'}
                              </span>
                            </div>
                            <div>
                              <span className="block text-[11px] text-[var(--adm-ink-muted)]">Relación</span>
                              <span className="font-semibold text-[var(--adm-ink)]">
                                {ct.relation || 'No especificada'}
                              </span>
                            </div>
                            <div>
                              <span className="block text-[11px] text-[var(--adm-ink-muted)]">RUT</span>
                              <span className="adm-mono font-semibold text-[var(--adm-ink)]">
                                {ct.rut || 'Sin RUT'}
                              </span>
                            </div>
                            <div>
                              <span className="block text-[11px] text-[var(--adm-ink-muted)]">Celular</span>
                              {ct.phone ? (
                                <a
                                  href={`tel:${ct.phone}`}
                                  className="inline-flex items-center gap-1 font-semibold text-[var(--adm-brand-text)] hover:underline"
                                >
                                  <Phone className="size-3 shrink-0" aria-hidden="true" />
                                  <span>{ct.phone}</span>
                                </a>
                              ) : (
                                <span className="text-[var(--adm-ink-muted)]">Sin celular</span>
                              )}
                            </div>
                          </div>
                        ))}
                      </div>
                    ) : (
                      <span className="text-[12px] text-[var(--adm-ink-muted)]">
                        Sin contactos registrados
                      </span>
                    )}
                  </div>

                  {/* Aval / Codeudor */}
                  <div className="rounded-[var(--adm-radius-md)] border border-[var(--adm-border)] bg-[var(--adm-surface-subtle)] p-3">
                    <span className="mb-1.5 block text-[11px] font-bold uppercase tracking-wider text-[var(--adm-ink-secondary)]">
                      Aval / Codeudor
                    </span>
                    <div className="grid grid-cols-2 gap-2 text-[12px]">
                      <div>
                        <span className="block text-[11px] text-[var(--adm-ink-muted)]">Nombre Aval</span>
                        <span className="font-semibold text-[var(--adm-ink)]">
                          {contract.guarantorName || 'No registrado'}
                        </span>
                      </div>
                      <div>
                        <span className="block text-[11px] text-[var(--adm-ink-muted)]">RUT Aval</span>
                        <span className="adm-mono font-semibold text-[var(--adm-ink)]">
                          {contract.guarantorRut || 'Sin RUT'}
                        </span>
                      </div>
                      <div>
                        <span className="block text-[11px] text-[var(--adm-ink-muted)]">Relación</span>
                        <span className="font-semibold text-[var(--adm-ink)]">
                          {contract.guarantorRelation || 'No especificada'}
                        </span>
                      </div>
                      <div>
                        <span className="block text-[11px] text-[var(--adm-ink-muted)]">Teléfono</span>
                        <span className="font-semibold text-[var(--adm-ink)]">
                          {contract.guarantorPhone || 'Sin teléfono'}
                        </span>
                      </div>
                      <div className="col-span-2">
                        <span className="block text-[11px] text-[var(--adm-ink-muted)]">Correo</span>
                        <span className="text-[var(--adm-ink)]">
                          {contract.guarantorEmail || 'Sin correo'}
                        </span>
                      </div>
                    </div>
                  </div>
                </div>
              </section>
            </div>

            {/* SECCIÓN 5: HISTORIAL DE MANTENCIONES / ÓRDENES DE TRABAJO */}
            <section className="space-y-3.5 rounded-[var(--adm-radius-lg)] border border-[var(--adm-border)] bg-[var(--adm-surface)] p-4 shadow-[var(--adm-shadow-sm)]">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--adm-border)] pb-2.5">
                <h3 className="flex items-center gap-2 text-[12px] font-bold uppercase tracking-[0.04em] text-[var(--adm-brand-text)]">
                  <Wrench className="size-4 shrink-0" aria-hidden="true" />
                  <span>
                    5. Historial de Mantenciones / Órdenes de Trabajo ({contract.workOrders?.length || 0})
                  </span>
                </h3>
                {contract.workOrders && contract.workOrders.length > 0 && (
                  <span className="adm-tabular rounded-[var(--adm-radius-sm)] border border-[var(--adm-border)] bg-[var(--adm-surface-subtle)] px-2.5 py-1 text-[12px] font-semibold text-[var(--adm-ink)]">
                    Total mantenciones:{' '}
                    {formatWorkOrderMoney(
                      contract.workOrders
                        .filter((wo) => wo.status !== 'Anulada')
                        .reduce((sum, wo) => sum + (Number(wo.totalCost) || 0), 0)
                    )}
                  </span>
                )}
              </div>

              {!contract.workOrders || contract.workOrders.length === 0 ? (
                <p className="py-1.5 text-[13px] text-[var(--adm-ink-secondary)]">
                  No hay Órdenes de Trabajo vinculadas a esta propiedad todavía. Cuando Mantención
                  cree una OT seleccionando esta propiedad desde el buscador, aparecerá
                  automáticamente aquí con su PDF descargable.
                </p>
              ) : (
                <div className="divide-y divide-[var(--adm-border)] overflow-hidden rounded-[var(--adm-radius-md)] border border-[var(--adm-border)]">
                  {contract.workOrders.map((wo) => (
                    <div
                      key={wo.id}
                      className="flex flex-wrap items-center justify-between gap-3 bg-[var(--adm-surface)] p-3 transition-colors hover:bg-[var(--adm-surface-row-hover)]"
                    >
                      <div className="min-w-0 flex-1 space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <AdminBadge tone="brand">OT N° {wo.orderNumber}</AdminBadge>
                          <span className="adm-mono text-[12px] text-[var(--adm-ink-secondary)]">
                            {formatWorkOrderDate(wo.startDate) || 'Sin fecha'}
                          </span>
                          <AdminBadge tone="neutral">{wo.status}</AdminBadge>
                        </div>
                        <div className="line-clamp-2 text-[13px] font-semibold text-[var(--adm-ink)]">
                          {wo.description}
                        </div>
                        <div className="text-[12px] text-[var(--adm-ink-secondary)]">
                          {wo.providerName ? `Maestro: ${wo.providerName}` : 'Sin maestro asignado'}
                          {wo.billedTo ? ` · Cargo: ${wo.billedTo}` : ''}
                        </div>
                      </div>

                      <div className="flex shrink-0 items-center gap-1.5">
                        <span className="adm-tabular mr-1.5 text-[14px] font-bold text-[var(--adm-ink)]">
                          {formatWorkOrderMoney(wo.totalCost)}
                        </span>
                        <AdminTooltip content="Ver Orden de Trabajo" side="top">
                          <AdminButton
                            type="button"
                            variant="secondary"
                            size="icon"
                            aria-label={`Ver Orden de Trabajo ${wo.orderNumber}`}
                            onClick={() => setPreviewWorkOrder(wo)}
                          >
                            <Eye className="size-4" aria-hidden="true" />
                          </AdminButton>
                        </AdminTooltip>
                        <AdminTooltip content="Descargar PDF" side="top">
                          <AdminButton
                            type="button"
                            variant="secondary"
                            size="icon"
                            aria-label={`Descargar PDF de Orden de Trabajo ${wo.orderNumber}`}
                            onClick={() => downloadWorkOrderPdf(wo)}
                          >
                            <Download className="size-4" aria-hidden="true" />
                          </AdminButton>
                        </AdminTooltip>
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {/* Presupuestos de Mantención vinculados */}
              <div className="pt-2 border-t border-[var(--adm-border)] space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-[12px] font-bold uppercase tracking-[0.04em] text-[var(--adm-ink-secondary)]">
                    Presupuestos vinculados ({contract.budgets?.length || 0})
                  </span>
                  {contract.budgets && contract.budgets.length > 0 && (
                    <span className="adm-tabular text-[12px] font-semibold text-[var(--adm-ink)]">
                      Aprobados: ${' '}
                      {formatBudgetClp(
                        contract.budgets
                          .filter((b) => b.status === 'Aprobado')
                          .reduce((sum, b) => sum + (Number(b.grandTotal) || 0), 0)
                      )}
                    </span>
                  )}
                </div>

                {!contract.budgets || contract.budgets.length === 0 ? (
                  <p className="text-[12px] text-[var(--adm-ink-secondary)]">
                    No hay presupuestos vinculados a esta propiedad todavía.
                  </p>
                ) : (
                  <div className="divide-y divide-[var(--adm-border)] overflow-hidden rounded-[var(--adm-radius-md)] border border-[var(--adm-border)]">
                    {contract.budgets.map((b) => (
                      <div
                        key={b.id}
                        className="flex flex-wrap items-center justify-between gap-3 bg-[var(--adm-surface)] p-3 hover:bg-[var(--adm-surface-row-hover)]"
                      >
                        <div className="min-w-0 flex-1 space-y-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <AdminBadge tone="brand">Presupuesto #{String(b.budgetNumber).padStart(2, '0')}</AdminBadge>
                            <span className="adm-mono text-[12px] text-[var(--adm-ink-secondary)]">
                              {formatBudgetDate(b.reportDate)}
                            </span>
                            <AdminBadge
                              tone={
                                b.status === 'Aprobado'
                                  ? 'success'
                                  : b.status === 'Rechazado'
                                  ? 'danger'
                                  : 'warning'
                              }
                            >
                              {b.status}
                            </AdminBadge>
                          </div>
                          <div className="text-[12px] text-[var(--adm-ink-secondary)]">
                            {b.items?.length || 0} ítems
                            {b.laborDetail ? ` · Mano de obra: ${b.laborDetail}` : ''}
                          </div>
                        </div>
                        <div className="flex shrink-0 items-center gap-1.5">
                          <span className="adm-tabular mr-1.5 text-[14px] font-bold text-[var(--adm-ink)]">
                            $ {formatBudgetClp(b.grandTotal)}
                          </span>
                          <AdminTooltip content="Descargar PDF de Presupuesto" side="top">
                            <AdminButton
                              type="button"
                              variant="secondary"
                              size="icon"
                              aria-label={`Descargar PDF de Presupuesto ${b.budgetNumber}`}
                              onClick={() => {
                                const doc = generateBudgetPdf(b)
                                doc.save(
                                  `Presupuesto_${String(b.budgetNumber).padStart(2, '0')}_${b.propertyName}.pdf`
                                )
                              }}
                            >
                              <Download className="size-4" aria-hidden="true" />
                            </AdminButton>
                          </AdminTooltip>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </section>
          </div>
        )}

        {/* ======================================================== */}
        {/* MODO EDICIÓN: FORMULARIO ESTRUCTURADO Y ACCESIBLE        */}
        {/* ======================================================== */}
        {mode === 'edit' && (
          <form id={formId} onSubmit={handleSave} className="space-y-5">
            {error && (
              <div
                role="alert"
                className="flex items-start gap-2.5 rounded-[var(--adm-radius-md)] border border-[var(--adm-danger-border)] bg-[var(--adm-danger-bg)] p-3.5 text-[13.5px] font-medium text-[var(--adm-danger-ink)]"
              >
                <AlertCircle className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
                <span>{error}</span>
              </div>
            )}

            {/* Selector Principal de Estado de la Propiedad */}
            <section
              aria-label="Estado operativo de la propiedad"
              className="space-y-3 rounded-[var(--adm-radius-lg)] border border-[var(--adm-border)] bg-[var(--adm-surface-subtle)] p-4"
            >
              <div className="flex flex-col justify-between gap-1 sm:flex-row sm:items-center">
                <span className="flex items-center gap-1.5 text-[12px] font-bold uppercase tracking-[0.04em] text-[var(--adm-brand-text)]">
                  <Building className="size-3.5" aria-hidden="true" />
                  <span>Estado de la Propiedad</span>
                </span>
                <span className="adm-aux-text">
                  Define la disponibilidad del inmueble y el flujo de cobro
                </span>
              </div>

              <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                {[
                  {
                    id: 'Ocupado',
                    label: 'Ocupado',
                    desc: 'Contrato y arrendatario activo',
                    activeClass:
                      'border-[var(--adm-success-border)] bg-[var(--adm-success-bg)] text-[var(--adm-success-ink)] ring-1 ring-[var(--adm-success-dot)]',
                    dotClass: 'bg-[var(--adm-success-dot)]',
                  },
                  {
                    id: 'Disponible',
                    label: 'Disponible',
                    desc: 'Vacante · Lista para arriendo',
                    activeClass:
                      'border-[var(--adm-info-border)] bg-[var(--adm-info-bg)] text-[var(--adm-info-ink)] ring-1 ring-[var(--adm-info-dot)]',
                    dotClass: 'bg-[var(--adm-info-dot)]',
                  },
                  {
                    id: 'Vendido',
                    label: 'Vendido',
                    desc: 'Propiedad enajenada / vendida',
                    activeClass:
                      'border-[var(--adm-purple-border)] bg-[var(--adm-purple-bg)] text-[var(--adm-purple-ink)] ring-1 ring-[var(--adm-purple-dot)]',
                    dotClass: 'bg-[var(--adm-purple-dot)]',
                  },
                  {
                    id: 'En Retiro',
                    label: 'En Retiro',
                    desc: 'En mantención o término',
                    activeClass:
                      'border-[var(--adm-warning-border)] bg-[var(--adm-warning-bg)] text-[var(--adm-warning-ink)] ring-1 ring-[var(--adm-warning-dot)]',
                    dotClass: 'bg-[var(--adm-warning-dot)]',
                  },
                ].map((item) => {
                  const isActive = status === item.id
                  return (
                    <button
                      key={item.id}
                      type="button"
                      aria-pressed={isActive}
                      onClick={() => {
                        setStatus(item.id)
                        if (item.id === 'Ocupado') {
                          if (
                            ['disponible', 'vendido', 'por asignar', ''].includes(
                              tenantName.toLowerCase().trim()
                            )
                          ) {
                            setTenantName('')
                            setActiveTab('arrendatario')
                          }
                        }
                      }}
                      className={cn(
                        'adm-focus-ring rounded-[var(--adm-radius-md)] border p-2.5 text-left transition-all cursor-pointer',
                        isActive
                          ? item.activeClass
                          : 'border-[var(--adm-border)] bg-[var(--adm-surface)] text-[var(--adm-ink-secondary)] hover:bg-[var(--adm-surface-hover)] hover:text-[var(--adm-ink)]'
                      )}
                    >
                      <div className="flex items-center gap-1.5 text-[13px] font-semibold">
                        <span
                          aria-hidden="true"
                          className={cn('size-2 shrink-0 rounded-full', item.dotClass)}
                        />
                        <span>{item.label}</span>
                      </div>
                      <div className="mt-0.5 text-[11px] leading-snug opacity-85">{item.desc}</div>
                    </button>
                  )
                })}
              </div>

              {(status === 'Disponible' || status === 'Vendido') && (
                <div className="flex items-start gap-2 rounded-[var(--adm-radius-md)] border border-[var(--adm-info-border)] bg-[var(--adm-info-bg)] p-3 text-[12.5px] text-[var(--adm-info-ink)]">
                  <Info className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
                  <span>
                    La propiedad quedará guardada como <strong>{status.toUpperCase()}</strong>. Si
                    tenía un arrendatario activo ({tenantName || 'registrado'}), este se archivará
                    automáticamente en el historial de la ficha para mantener los registros limpios.
                  </span>
                </div>
              )}

              {status === 'Ocupado' &&
                (!tenantName.trim() ||
                  ['disponible', 'vendido', 'por asignar'].includes(
                    tenantName.toLowerCase().trim()
                  )) && (
                  <div className="flex items-start gap-2 rounded-[var(--adm-radius-md)] border border-[var(--adm-warning-border)] bg-[var(--adm-warning-bg)] p-3 text-[12.5px] text-[var(--adm-warning-ink)]">
                    <AlertCircle className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
                    <span>
                      Para una propiedad <strong>OCUPADA</strong>, recuerda ingresar el nombre, RUT
                      y contacto del nuevo arrendatario en la pestaña{' '}
                      <strong>2. Arrendatario y Contactos</strong>.
                    </span>
                  </div>
                )}
            </section>

            {/* TAB 1: INMUEBLE Y UBICACIÓN */}
            {activeTab === 'inmueble' && (
              <div
                id={`${idPrefix}-panel-inmueble`}
                role="tabpanel"
                aria-labelledby={`${idPrefix}-tab-inmueble`}
                className="rounded-[var(--adm-radius-lg)] border border-[var(--adm-border)] bg-[var(--adm-surface)] p-4 sm:p-5"
              >
                <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                  <AdminFormField label="Empresa Propietaria" id={`${idPrefix}-company`}>
                    <AdminSelect
                      id={`${idPrefix}-company`}
                      value={companyId}
                      onChange={(e) => setCompanyId(e.target.value)}
                    >
                      {companies.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.name} ({c.code})
                        </option>
                      ))}
                    </AdminSelect>
                  </AdminFormField>

                  {managementCompanies.length > 0 && (
                    <AdminFormField
                      label="Empresa Administradora"
                      id={`${idPrefix}-management-company`}
                    >
                      <AdminSelect
                        id={`${idPrefix}-management-company`}
                        value={managementCompanyId}
                        onChange={(e) => setManagementCompanyId(e.target.value)}
                      >
                        <option value="">-- Predeterminada --</option>
                        {managementCompanies.map((m) => (
                          <option key={m.id} value={m.id}>
                            {m.name}
                          </option>
                        ))}
                      </AdminSelect>
                    </AdminFormField>
                  )}

                  <ComboboxCustom
                    id={`${idPrefix}-building`}
                    label="Edificio / Inmueble"
                    value={building}
                    onChange={setBuilding}
                    options={buildings}
                    placeholder="Selecciona o escribe edificio..."
                    required={!unitNumber.trim()}
                  />

                  <AdminFormField
                    label="Unidad / N° Depto / Local"
                    id={`${idPrefix}-unit-number`}
                  >
                    <AdminInput
                      id={`${idPrefix}-unit-number`}
                      type="text"
                      value={unitNumber}
                      onChange={(e) => setUnitNumber(e.target.value)}
                      placeholder="Ej: 402, 101, Local 3"
                    />
                  </AdminFormField>

                  <AdminFormField label="Tipo de Inmueble" id={`${idPrefix}-property-type`}>
                    <AdminSelect
                      id={`${idPrefix}-property-type`}
                      value={propertyType}
                      onChange={(e) => setPropertyType(e.target.value)}
                    >
                      {PROPERTY_TYPES.map((t) => (
                        <option key={t} value={t}>
                          {t}
                        </option>
                      ))}
                    </AdminSelect>
                  </AdminFormField>

                  <AdminFormField label="ROL" id={`${idPrefix}-rol`}>
                    <AdminInput
                      id={`${idPrefix}-rol`}
                      type="text"
                      value={rol}
                      onChange={(e) => setRol(e.target.value)}
                      placeholder="Ej: 1193-213"
                      className="adm-mono"
                    />
                  </AdminFormField>

                  <AdminFormField label="Bodega N°" id={`${idPrefix}-storage`}>
                    <AdminInput
                      id={`${idPrefix}-storage`}
                      type="text"
                      value={storageNumber}
                      onChange={(e) => setStorageNumber(e.target.value)}
                      placeholder="Ej: B-12"
                    />
                  </AdminFormField>

                  <AdminFormField label="Estacionamiento N°" id={`${idPrefix}-parking`}>
                    <AdminInput
                      id={`${idPrefix}-parking`}
                      type="text"
                      value={parkingNumber}
                      onChange={(e) => setParkingNumber(e.target.value)}
                      placeholder="Ej: E-45"
                    />
                  </AdminFormField>

                  <AdminFormField
                    label="Dirección Específica"
                    id={`${idPrefix}-address`}
                    className="md:col-span-2"
                  >
                    <AdminInput
                      id={`${idPrefix}-address`}
                      type="text"
                      value={address}
                      onChange={(e) => setAddress(e.target.value)}
                      placeholder="Ej: 1 Norte Nº 925, Talca"
                    />
                  </AdminFormField>
                </div>
              </div>
            )}

            {/* TAB 2: ARRENDATARIO Y CONTACTOS */}
            {activeTab === 'arrendatario' && (
              <div
                id={`${idPrefix}-panel-arrendatario`}
                role="tabpanel"
                aria-labelledby={`${idPrefix}-tab-arrendatario`}
                className="space-y-4"
              >
                {/* Titular principal (siempre abierto) */}
                <div className="space-y-4 rounded-[var(--adm-radius-lg)] border border-[var(--adm-border)] bg-[var(--adm-surface)] p-4 sm:p-5">
                  <div className="flex items-center gap-2 border-b border-[var(--adm-border)] pb-2.5 text-[12px] font-bold uppercase tracking-[0.04em] text-[var(--adm-brand-text)]">
                    <User className="size-4 shrink-0" aria-hidden="true" />
                    <span>Datos del Arrendatario / Titular</span>
                  </div>

                  <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                    <AdminFormField
                      label="Nombre Arrendatario / Titular"
                      id={`${idPrefix}-tenant-name`}
                      required
                      className="md:col-span-2"
                    >
                      <AdminInput
                        id={`${idPrefix}-tenant-name`}
                        type="text"
                        value={tenantName}
                        onChange={(e) => setTenantName(e.target.value)}
                        placeholder="Ej: Juan Pérez González (o Disponible)"
                        required
                        className="font-semibold"
                      />
                    </AdminFormField>

                    <AdminFormField label="RUT Arrendatario" id={`${idPrefix}-tenant-rut`}>
                      <AdminInput
                        id={`${idPrefix}-tenant-rut`}
                        type="text"
                        value={tenantRut}
                        onChange={(e) => setTenantRut(e.target.value)}
                        placeholder="Ej: 12.345.678-9"
                        className="adm-mono"
                      />
                    </AdminFormField>

                    <AdminFormField
                      label="Teléfono Arrendatario"
                      id={`${idPrefix}-tenant-phone`}
                    >
                      <AdminInput
                        id={`${idPrefix}-tenant-phone`}
                        type="text"
                        value={tenantPhone}
                        onChange={(e) => setTenantPhone(e.target.value)}
                        placeholder="Ej: +56 9 1234 5678"
                      />
                    </AdminFormField>

                    <AdminFormField
                      label="Correo Arrendatario"
                      id={`${idPrefix}-tenant-email`}
                      className="md:col-span-2"
                    >
                      <AdminInput
                        id={`${idPrefix}-tenant-email`}
                        type="email"
                        value={tenantEmail}
                        onChange={(e) => setTenantEmail(e.target.value)}
                        placeholder="arrendatario@correo.cl"
                      />
                    </AdminFormField>

                    <AdminFormField
                      label="Otros Datos de Contacto / Notas"
                      id={`${idPrefix}-other-contact`}
                      className="md:col-span-2"
                    >
                      <FastTextarea
                        key={`other-${draftVersion}`}
                        id={`${idPrefix}-other-contact`}
                        initialValue={otherContactInfo}
                        valueRef={otherContactInfoRef}
                        onCommit={setOtherContactInfo}
                        onMutate={markDraftMutated}
                        placeholder="Dirección laboral, referencias, notas adicionales..."
                        rows={2}
                        className="adm-focus-ring w-full rounded-[var(--adm-radius-md)] border border-[var(--adm-border-control)] bg-[var(--adm-surface)] px-3 py-2 text-[14px] text-[var(--adm-ink)] placeholder:text-[var(--adm-ink-muted)] hover:border-[var(--adm-border-control-hover)] focus-visible:border-[var(--adm-focus-ring)] transition-colors"
                      />
                    </AdminFormField>

                    {previousTenantHistoryLines.length > 0 && (
                      <div className="space-y-2 rounded-[var(--adm-radius-md)] border border-[var(--adm-border)] bg-[var(--adm-surface-subtle)] p-3.5 md:col-span-2">
                        <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-[var(--adm-ink-secondary)]">
                          <Clock className="size-3.5 text-[var(--adm-brand-text)]" aria-hidden="true" />
                          <span>Historial de Arrendatarios Anteriores (Archivado Automático)</span>
                        </div>
                        <div className="space-y-1.5 text-[12px]">
                          {previousTenantHistoryLines.map((line, idx) => (
                            <div
                              key={idx}
                              className="rounded-[var(--adm-radius-sm)] border border-[var(--adm-border)] bg-[var(--adm-surface)] px-3 py-2 text-[var(--adm-ink)]"
                            >
                              {line.replace(/^\[|\]$/g, '')}
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                </div>

                {/* Acordeón 1: Representante Legal (mantiene estado/ref montado al colapsar) */}
                <CollapsibleSection
                  title="Representante Legal de la Empresa"
                  subtitle="Opcional — cuando el arrendatario es empresa o sociedad"
                  icon={<Briefcase className="size-4" />}
                  badgeText={hasLegalRepData ? 'Completado' : 'Opcional'}
                  badgeVariant={hasLegalRepData ? 'success' : 'neutral'}
                  open={openLegalRep}
                  onToggle={() => setOpenLegalRep((v) => !v)}
                >
                  <LegalRepSection
                    key={`legal-${draftVersion}`}
                    idPrefix={idPrefix}
                    initialValue={legalRep}
                    valueRef={legalRepRef}
                    onCommit={setLegalRep}
                    onMutate={markDraftMutated}
                  />
                </CollapsibleSection>

                {/* Acordeón 2: Contactos adicionales */}
                <CollapsibleSection
                  title="Datos de Contacto Adicionales"
                  subtitle="Personas de contacto de la propiedad con soporte múltiple"
                  icon={<Users className="size-4" />}
                  badgeText={
                    filledContactsCount > 0 ? `${filledContactsCount} registrados` : 'Opcional'
                  }
                  badgeVariant={filledContactsCount > 0 ? 'info' : 'neutral'}
                  open={openAdditionalContacts}
                  onToggle={() => setOpenAdditionalContacts((v) => !v)}
                >
                  <AdditionalContactsSection
                    key={`contacts-${draftVersion}`}
                    idPrefix={idPrefix}
                    initialContacts={additionalContacts}
                    contactsRef={additionalContactsRef}
                    onCommit={setAdditionalContacts}
                    onMutate={markDraftMutated}
                  />
                </CollapsibleSection>

                {/* Acordeón 3: Aval / Codeudor */}
                <CollapsibleSection
                  title="Aval / Codeudor"
                  subtitle="Datos de respaldo y contacto del aval contractual"
                  icon={<User className="size-4" />}
                  badgeText={hasGuarantorData ? 'Completado' : 'Opcional'}
                  badgeVariant={hasGuarantorData ? 'success' : 'neutral'}
                  open={openGuarantor}
                  onToggle={() => setOpenGuarantor((v) => !v)}
                >
                  <div className="space-y-4">
                    <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                      <AdminFormField
                        label="Nombre Completo del Aval / Codeudor"
                        id={`${idPrefix}-guarantor-name`}
                      >
                        <AdminInput
                          id={`${idPrefix}-guarantor-name`}
                          type="text"
                          value={guarantorName}
                          onChange={(e) => setGuarantorName(e.target.value)}
                          placeholder="Ej: Juan Pérez González"
                        />
                      </AdminFormField>

                      <AdminFormField label="RUT del Aval" id={`${idPrefix}-guarantor-rut`}>
                        <AdminInput
                          id={`${idPrefix}-guarantor-rut`}
                          type="text"
                          value={guarantorRut}
                          onChange={(e) => setGuarantorRut(e.target.value)}
                          placeholder="Ej: 12.345.678-9"
                          className="adm-mono"
                        />
                      </AdminFormField>
                    </div>

                    <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
                      <AdminFormField
                        label="Relación con Arrendatario"
                        id={`${idPrefix}-guarantor-relation`}
                      >
                        <AdminInput
                          id={`${idPrefix}-guarantor-relation`}
                          type="text"
                          value={guarantorRelation}
                          onChange={(e) => setGuarantorRelation(e.target.value)}
                          placeholder="Ej: Aval, Cónyuge, Padre..."
                        />
                      </AdminFormField>

                      <AdminFormField
                        label="Teléfono Contacto"
                        id={`${idPrefix}-guarantor-phone`}
                      >
                        <AdminInput
                          id={`${idPrefix}-guarantor-phone`}
                          type="text"
                          value={guarantorPhone}
                          onChange={(e) => setGuarantorPhone(e.target.value)}
                          placeholder="+56 9 8765 4321"
                        />
                      </AdminFormField>

                      <AdminFormField
                        label="Correo Contacto"
                        id={`${idPrefix}-guarantor-email`}
                      >
                        <AdminInput
                          id={`${idPrefix}-guarantor-email`}
                          type="email"
                          value={guarantorEmail}
                          onChange={(e) => setGuarantorEmail(e.target.value)}
                          placeholder="aval@correo.cl"
                        />
                      </AdminFormField>
                    </div>
                  </div>
                </CollapsibleSection>
              </div>
            )}

            {/* TAB 3: VALORES Y CONDICIONES (3 sub-tarjetas ordenadas) */}
            {activeTab === 'valores' && (
              <div
                id={`${idPrefix}-panel-valores`}
                role="tabpanel"
                aria-labelledby={`${idPrefix}-tab-valores`}
                className="space-y-4"
              >
                {/* Sub-tarjeta 1: Vigencia y Renovación */}
                <section className="space-y-4 rounded-[var(--adm-radius-lg)] border border-[var(--adm-border)] bg-[var(--adm-surface)] p-4 sm:p-5">
                  <div className="flex items-center gap-2 border-b border-[var(--adm-border)] pb-2.5 text-[12px] font-bold uppercase tracking-[0.04em] text-[var(--adm-brand-text)]">
                    <Calendar className="size-4 shrink-0" aria-hidden="true" />
                    <span>Vigencia y Renovación</span>
                  </div>

                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
                    <DatePickerField
                      id={`${idPrefix}-contract-date`}
                      label="Fecha de Contrato (Inicio)"
                      value={contractDate}
                      onChange={setContractDate}
                      placeholder="DD/MM/AAAA"
                    />

                    <DatePickerField
                      id={`${idPrefix}-contract-end-date`}
                      label="Fecha Término (Pactada)"
                      value={contractEndDate}
                      onChange={setContractEndDate}
                      placeholder="DD/MM/AAAA"
                    />

                    <ComboboxCustom
                      id={`${idPrefix}-renewal-period`}
                      label="Período de Renovación"
                      value={renewalPeriod}
                      onChange={setRenewalPeriod}
                      options={RENEWAL_OPTIONS}
                      placeholder="Selecciona período..."
                    />

                    <AdminFormField
                      label="Plazo Aviso Término"
                      id={`${idPrefix}-notice-days`}
                      hint={`Aviso contractual pactado (+5d holgura → alerta a los ${noticeDays + 5}d)`}
                    >
                      <AdminSelect
                        id={`${idPrefix}-notice-days`}
                        value={noticeDays}
                        onChange={(e) => setNoticeDays(Number(e.target.value))}
                      >
                        <option value={30}>30 días (Alerta a los 35d)</option>
                        <option value={60}>60 días (Alerta a los 65d)</option>
                        <option value={90}>90 días (Alerta a los 95d)</option>
                        <option value={120}>120 días (Alerta a los 125d)</option>
                      </AdminSelect>
                    </AdminFormField>

                    {/* F18: Selector estricto de estado canónico (evita texto libre inconsistente) */}
                    <AdminFormField
                      label="Estado de la Propiedad"
                      id={`${idPrefix}-status-select`}
                    >
                      <AdminSelect
                        id={`${idPrefix}-status-select`}
                        value={status}
                        onChange={(e) => setStatus(e.target.value)}
                      >
                        {!STATUS_OPTIONS.includes(status) && status.trim() !== '' && (
                          <option value={status}>{status} (heredado)</option>
                        )}
                        {STATUS_OPTIONS.map((opt) => (
                          <option key={opt} value={opt}>
                            {opt}
                          </option>
                        ))}
                      </AdminSelect>
                    </AdminFormField>

                    <AdminFormField label="Nuevo Asignatario" id={`${idPrefix}-new-assignee`}>
                      <AdminInput
                        id={`${idPrefix}-new-assignee`}
                        type="text"
                        value={newAssignee}
                        onChange={(e) => setNewAssignee(e.target.value)}
                        placeholder="Opcional"
                      />
                    </AdminFormField>
                  </div>

                  {/* Checkbox Prórroga Automática */}
                  <div className="flex items-start gap-2.5 rounded-[var(--adm-radius-md)] border border-[var(--adm-border)] bg-[var(--adm-surface-subtle)] p-3.5">
                    <input
                      type="checkbox"
                      id={`${idPrefix}-auto-renewal`}
                      checked={autoRenewal}
                      onChange={(e) => setAutoRenewal(e.target.checked)}
                      className="mt-0.5 size-4 rounded border-[var(--adm-border-control)] accent-[var(--adm-brand)] cursor-pointer"
                    />
                    <label
                      htmlFor={`${idPrefix}-auto-renewal`}
                      className="cursor-pointer select-none text-[13px] font-semibold text-[var(--adm-ink)]"
                    >
                      <span>Renovación Automática / Prórroga Tácita Sucesiva</span>
                      <span className="mt-0.5 block text-[12px] font-normal text-[var(--adm-ink-secondary)]">
                        Si está activo, el contrato se prorroga automáticamente por cada período
                        cumplido y entra en alerta &ldquo;Por Vencer&rdquo; {noticeDays + 5} días
                        antes del término de cada ciclo ({noticeDays} días contractuales + 5 días de
                        holgura operativa).
                      </span>
                    </label>
                  </div>
                </section>

                {/* Sub-tarjeta 2: Reglas de Reajuste y Pago */}
                <section className="space-y-4 rounded-[var(--adm-radius-lg)] border border-[var(--adm-border)] bg-[var(--adm-surface)] p-4 sm:p-5">
                  <div className="flex items-center gap-2 border-b border-[var(--adm-border)] pb-2.5 text-[12px] font-bold uppercase tracking-[0.04em] text-[var(--adm-brand-text)]">
                    <Clock className="size-4 shrink-0" aria-hidden="true" />
                    <span>Reglas de Reajuste y Pago</span>
                  </div>

                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                    <AdminFormField
                      label="Tipo de Reajuste"
                      id={`${idPrefix}-adjustment-type`}
                      hint="Categoriza este contrato en el módulo de Reajustes"
                    >
                      <AdminSelect
                        id={`${idPrefix}-adjustment-type`}
                        value={adjustmentType}
                        onChange={(e) => {
                          const val = e.target.value
                          setAdjustmentType(val)
                          if (val === 'Tasa' || val === 'IPC_SEMESTRAL') {
                            setAdjustmentFrequency('Cada 6 meses')
                          } else if (val === 'IPC_ANUAL') {
                            setAdjustmentFrequency('Cada 12 meses')
                          } else if (val === 'Sin Reajuste') {
                            setAdjustmentFrequency('')
                          }
                        }}
                      >
                        <option value="">-- Sin definir --</option>
                        {ADJUSTMENT_TYPE_OPTIONS.map((t) => (
                          <option key={t.value} value={t.value}>
                            {t.label}
                          </option>
                        ))}
                      </AdminSelect>
                    </AdminFormField>

                    <AdminFormField
                      label="Frecuencia de Reajuste"
                      id={`${idPrefix}-adjustment-frequency`}
                    >
                      <AdminSelect
                        id={`${idPrefix}-adjustment-frequency`}
                        value={adjustmentFrequency}
                        onChange={(e) => {
                          const nextFreq = e.target.value
                          setAdjustmentFrequency(nextFreq)
                          const cat = normalizeAdjustmentCategory(
                            adjustmentType.startsWith('IPC') ? 'IPC' : adjustmentType
                          )
                          if (cat === 'IPC') {
                            if (nextFreq === 'Cada 6 meses') setAdjustmentType('IPC_SEMESTRAL')
                            else if (nextFreq === 'Cada 12 meses') setAdjustmentType('IPC_ANUAL')
                            else setAdjustmentType('IPC')
                          }
                        }}
                      >
                        <option value="">-- Sin definir --</option>
                        {ADJUSTMENT_FREQUENCIES.map((f) => (
                          <option key={f} value={f}>
                            {f}
                          </option>
                        ))}
                      </AdminSelect>
                    </AdminFormField>

                    <AdminFormField
                      label="Día Límite de Pago"
                      id={`${idPrefix}-payment-due-day`}
                      hint="Día del mes (1 al 31)"
                    >
                      <AdminInput
                        id={`${idPrefix}-payment-due-day`}
                        type="number"
                        min={1}
                        max={31}
                        value={paymentDueDay}
                        onChange={(e) => setPaymentDueDay(e.target.value)}
                        placeholder="Ej: 5"
                        className="adm-tabular"
                      />
                    </AdminFormField>
                  </div>
                </section>

                {/* Sub-tarjeta 3: Valores de Arriendo, Garantía y Gastos Comunes */}
                <section className="space-y-4 rounded-[var(--adm-radius-lg)] border border-[var(--adm-border)] bg-[var(--adm-surface)] p-4 sm:p-5">
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--adm-border)] pb-2.5">
                    <span className="flex items-center gap-2 text-[12px] font-bold uppercase tracking-[0.04em] text-[var(--adm-brand-text)]">
                      <DollarSign className="size-4 shrink-0" aria-hidden="true" />
                      <span>Valores de Arriendo, Garantía y Gastos Comunes</span>
                    </span>
                    <AdminButton
                      type="button"
                      variant="subtle"
                      size="sm"
                      onClick={handleRecalculate}
                    >
                      <Calculator className="size-3.5 text-[var(--adm-brand-text)]" aria-hidden="true" />
                      <span>Calcular reajuste y total</span>
                    </AdminButton>
                  </div>

                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
                    <AdminFormField label="Arriendo 2026 / Base ($)" id={`${idPrefix}-base-rent`}>
                      <div className="relative">
                        <span
                          aria-hidden="true"
                          className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[14px] font-semibold text-[var(--adm-ink-muted)]"
                        >
                          $
                        </span>
                        <AdminInput
                          id={`${idPrefix}-base-rent`}
                          type="text"
                          inputMode="numeric"
                          value={baseRent}
                          onChange={(e) => handleBaseRentChange(e.target.value)}
                          placeholder="0"
                          className="adm-tabular pl-7 font-semibold"
                        />
                      </div>
                    </AdminFormField>

                    <AdminFormField
                      label="% Reajuste (%)"
                      id={`${idPrefix}-adjustment-percent`}
                      hint="Ej: 3 para 3% (recalcula automático)"
                    >
                      <div className="relative">
                        <AdminInput
                          id={`${idPrefix}-adjustment-percent`}
                          type="number"
                          min={0}
                          step="0.01"
                          value={adjustmentPercent}
                          onChange={(e) => handleAdjustmentPercentChange(e.target.value)}
                          className="adm-tabular pr-7"
                        />
                        <span
                          aria-hidden="true"
                          className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-[13px] font-semibold text-[var(--adm-ink-muted)]"
                        >
                          %
                        </span>
                      </div>
                    </AdminFormField>

                    <AdminFormField
                      label="Monto Reajuste ($)"
                      id={`${idPrefix}-adjustment-amount`}
                    >
                      <div className="relative">
                        <span
                          aria-hidden="true"
                          className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[14px] font-semibold text-[var(--adm-ink-muted)]"
                        >
                          $
                        </span>
                        <AdminInput
                          id={`${idPrefix}-adjustment-amount`}
                          type="text"
                          inputMode="numeric"
                          value={adjustmentAmount}
                          onChange={(e) => handleAdjustmentAmountChange(e.target.value)}
                          placeholder="0"
                          className="adm-tabular pl-7"
                        />
                      </div>
                    </AdminFormField>

                    <AdminFormField
                      label="Total Arriendo / Valor T ($)"
                      id={`${idPrefix}-total-rent`}
                    >
                      <div className="relative">
                        <span
                          aria-hidden="true"
                          className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[14px] font-bold text-[var(--adm-brand-text)]"
                        >
                          $
                        </span>
                        <AdminInput
                          id={`${idPrefix}-total-rent`}
                          type="text"
                          inputMode="numeric"
                          value={totalRent}
                          onChange={(e) => setTotalRent(formatClpInput(e.target.value))}
                          placeholder="0"
                          className="adm-tabular pl-7 font-bold border-[var(--adm-brand-tint-border)] bg-[var(--adm-brand-tint)] text-[var(--adm-brand-tint-ink)]"
                        />
                      </div>
                    </AdminFormField>
                  </div>

                  <div className="grid grid-cols-1 gap-4 border-t border-[var(--adm-border-subtle)] pt-4 sm:grid-cols-2 lg:grid-cols-4">
                    <AdminFormField
                      label="Monto Garantía ($)"
                      id={`${idPrefix}-guarantee-amount`}
                    >
                      <div className="relative">
                        <span
                          aria-hidden="true"
                          className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[14px] font-semibold text-[var(--adm-ink-muted)]"
                        >
                          $
                        </span>
                        <AdminInput
                          id={`${idPrefix}-guarantee-amount`}
                          type="text"
                          inputMode="numeric"
                          value={guaranteeAmount}
                          onChange={(e) => setGuaranteeAmount(formatClpInput(e.target.value))}
                          placeholder="Opcional"
                          className="adm-tabular pl-7"
                        />
                      </div>
                    </AdminFormField>

                    <AdminFormField
                      label="Gastos Comunes Cargo ($)"
                      id={`${idPrefix}-expenses-charge`}
                    >
                      <div className="relative">
                        <span
                          aria-hidden="true"
                          className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[14px] font-semibold text-[var(--adm-ink-muted)]"
                        >
                          $
                        </span>
                        <AdminInput
                          id={`${idPrefix}-expenses-charge`}
                          type="text"
                          inputMode="numeric"
                          value={expensesCharge}
                          onChange={(e) => setExpensesCharge(formatClpInput(e.target.value))}
                          placeholder="Opcional"
                          className="adm-tabular pl-7"
                        />
                      </div>
                    </AdminFormField>

                    <AdminFormField
                      label="Gastos Comunes Abono ($)"
                      id={`${idPrefix}-expenses-payment`}
                    >
                      <div className="relative">
                        <span
                          aria-hidden="true"
                          className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[14px] font-semibold text-[var(--adm-ink-muted)]"
                        >
                          $
                        </span>
                        <AdminInput
                          id={`${idPrefix}-expenses-payment`}
                          type="text"
                          inputMode="numeric"
                          value={expensesPayment}
                          onChange={(e) => setExpensesPayment(formatClpInput(e.target.value))}
                          placeholder="Opcional"
                          className="adm-tabular pl-7"
                        />
                      </div>
                    </AdminFormField>

                    <AdminFormField
                      label="Arriendo Anterior ($)"
                      id={`${idPrefix}-previous-rent`}
                    >
                      <div className="relative">
                        <span
                          aria-hidden="true"
                          className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[14px] font-semibold text-[var(--adm-ink-muted)]"
                        >
                          $
                        </span>
                        <AdminInput
                          id={`${idPrefix}-previous-rent`}
                          type="text"
                          inputMode="numeric"
                          value={previousRent}
                          onChange={(e) => setPreviousRent(formatClpInput(e.target.value))}
                          placeholder="Opcional"
                          className="adm-tabular pl-7"
                        />
                      </div>
                    </AdminFormField>
                  </div>
                </section>
              </div>
            )}

            {/* Control de Auditoría Física (siempre accesible en las 3 pestañas) */}
            <div
              className={cn(
                'rounded-[var(--adm-radius-lg)] border p-3.5 transition-colors',
                isAudited
                  ? 'border-[var(--adm-success-border)] bg-[var(--adm-success-bg)]'
                  : 'border-[var(--adm-border)] bg-[var(--adm-surface-subtle)]'
              )}
            >
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
                <label
                  htmlFor={`${idPrefix}-audit-checkbox`}
                  className="inline-flex shrink-0 cursor-pointer select-none items-center gap-2.5"
                >
                  <input
                    id={`${idPrefix}-audit-checkbox`}
                    type="checkbox"
                    checked={isAudited}
                    onChange={(e) => setIsAudited(e.target.checked)}
                    className="size-4 rounded border-[var(--adm-border-control)] accent-[var(--adm-success-dot)] cursor-pointer"
                  />
                  <span className="flex items-center gap-1.5 text-[13px] font-semibold text-[var(--adm-ink)]">
                    <ClipboardCheck
                      className="size-4 text-[var(--adm-success-ink)]"
                      aria-hidden="true"
                    />
                    <span>Marcar contrato como revisado contra físico</span>
                  </span>
                </label>

                <AdminInput
                  id={`${idPrefix}-audit-notes`}
                  type="text"
                  aria-label="Nota rápida de auditoría"
                  value={auditNotes}
                  onChange={(e) => setAuditNotes(e.target.value)}
                  placeholder="Nota rápida de auditoría (opcional: ej. OK, falta anexo...)"
                  className="flex-1 text-[13px]"
                />
              </div>
            </div>
          </form>
        )}
      </AdminDrawer>

      {/* Diálogo accesible para confirmar descarte de cambios sin guardar */}
      <AdminConfirmDialog
        open={Boolean(pendingDiscardAction)}
        onOpenChange={(open) => {
          if (!open) setPendingDiscardAction(null)
        }}
        title="Tienes cambios sin guardar"
        description={
          pendingDiscardAction?.description ||
          'Si continúas sin guardar, se perderán las modificaciones realizadas en esta ficha.'
        }
        cancelLabel="Seguir editando"
        confirmLabel="Descartar cambios"
        variant="warning"
        onConfirm={() => {
          pendingDiscardAction?.onConfirm()
        }}
      />

      {/* Modal de Vista Previa / PDF de Orden de Trabajo vinculada (capa superior al Drawer) */}
      {previewWorkOrder && (
        <div data-admin-nested-overlay="true" className="fixed inset-0 z-[70] isolate">
          <WorkOrderPreviewModal
            order={previewWorkOrder}
            onClose={() => setPreviewWorkOrder(null)}
          />
        </div>
      )}
    </>
  )
}
