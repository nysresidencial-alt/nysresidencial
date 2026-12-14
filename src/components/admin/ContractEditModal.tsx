'use client'

import React, { useMemo, useRef, useState } from 'react'
import {
  X,
  Save,
  Building,
  User,
  DollarSign,
  Calendar,
  AlertCircle,
  Pencil,
  Phone,
  Mail,
  Home,
  FileText,
  CheckCircle2,
  Tag,
  Warehouse,
  Car,
  Receipt,
  Users,
  ShieldCheck,
  ChevronRight,
  ChevronLeft,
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
} from '@/lib/rent-adjustments'
import {
  WorkOrderPdfData,
  downloadWorkOrderPdf,
  formatWorkOrderDate,
  formatWorkOrderMoney,
} from '@/lib/work-order-pdf'
import { WorkOrderPreviewModal } from './WorkOrderPreviewModal'

export interface ContractWorkOrderSummary extends WorkOrderPdfData {
  id: string
  status: string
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
  onSaveAndNext?: (contract: any) => void
  onClose: () => void
  onSaved: (contract: any) => void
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
  initialValue,
  valueRef,
  onCommit,
  placeholder,
  rows = 2,
  className,
}: {
  initialValue: string
  valueRef: React.MutableRefObject<string>
  onCommit: (val: string) => void
  placeholder?: string
  rows?: number
  className?: string
}) {
  const [localValue, setLocalValue] = useState(initialValue)

  return (
    <textarea
      value={localValue}
      onChange={(e) => {
        const next = e.target.value
        valueRef.current = next
        setLocalValue(next)
      }}
      onBlur={() => onCommit(valueRef.current)}
      placeholder={placeholder}
      rows={rows}
      className={className}
    />
  )
})

const LegalRepSection = React.memo(function LegalRepSection({
  initialValue,
  valueRef,
  onCommit,
}: {
  initialValue: LegalRepDraft
  valueRef: React.MutableRefObject<LegalRepDraft>
  onCommit: (val: LegalRepDraft) => void
}) {
  const [draft, setDraft] = useState<LegalRepDraft>(initialValue)

  function updateField(field: keyof LegalRepDraft, val: string) {
    setDraft((prev) => {
      const next = { ...prev, [field]: val }
      valueRef.current = next
      return next
    })
  }

  function handleBlur() {
    onCommit(valueRef.current)
  }

  return (
    <div className="p-4 rounded-2xl bg-muted/20 border border-border space-y-3.5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1">
        <span className="text-xs font-bold uppercase tracking-wider text-primary flex items-center gap-1.5">
          <Briefcase className="w-3.5 h-3.5" />
          <span>Representante Legal de la Empresa</span>
        </span>
        <span className="text-[11px] text-muted-foreground">
          Opcional — cuando el arrendatario es empresa o sociedad
        </span>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="space-y-1.5">
          <label className="text-xs font-semibold text-foreground">Nombre Representante Legal</label>
          <input
            type="text"
            value={draft.name}
            onChange={(e) => updateField('name', e.target.value)}
            onBlur={handleBlur}
            placeholder="Ej: María José Ahumada Barros"
            className="w-full py-2 px-3 text-sm bg-background border border-border rounded-xl text-foreground focus:ring-2 focus:ring-primary/20"
          />
        </div>

        <div className="space-y-1.5">
          <label className="text-xs font-semibold text-foreground">RUT Representante Legal</label>
          <input
            type="text"
            value={draft.rut}
            onChange={(e) => updateField('rut', e.target.value)}
            onBlur={handleBlur}
            placeholder="Ej: 12.345.678-9"
            className="w-full py-2 px-3 text-sm bg-background border border-border rounded-xl text-foreground font-mono focus:ring-2 focus:ring-primary/20"
          />
        </div>

        <div className="space-y-1.5">
          <label className="text-xs font-semibold text-foreground">Número de Celular</label>
          <input
            type="text"
            value={draft.phone}
            onChange={(e) => updateField('phone', e.target.value)}
            onBlur={handleBlur}
            placeholder="Ej: +56 9 1234 5678"
            className="w-full py-2 px-3 text-sm bg-background border border-border rounded-xl text-foreground focus:ring-2 focus:ring-primary/20"
          />
        </div>
      </div>
    </div>
  )
})

const AdditionalContactsSection = React.memo(function AdditionalContactsSection({
  initialContacts,
  contactsRef,
  onCommit,
}: {
  initialContacts: AdditionalContact[]
  contactsRef: React.MutableRefObject<AdditionalContact[]>
  onCommit: (val: AdditionalContact[]) => void
}) {
  const [contacts, setContacts] = useState<AdditionalContact[]>(() =>
    initialContacts.length > 0 ? initialContacts : [{ ...EMPTY_CONTACT }]
  )

  function syncContacts(next: AdditionalContact[]) {
    contactsRef.current = next
    setContacts(next)
    onCommit(next)
  }

  function updateContact(index: number, field: keyof AdditionalContact, val: string) {
    setContacts((prev) => {
      const next = prev.map((item, idx) => (idx === index ? { ...item, [field]: val } : item))
      contactsRef.current = next
      return next
    })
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
    <div className="p-4 rounded-2xl bg-muted/20 border border-border space-y-3.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <span className="text-xs font-bold uppercase tracking-wider text-primary flex items-center gap-1.5">
            <Users className="w-3.5 h-3.5" />
            <span>Datos de Contacto</span>
          </span>
          <span className="text-[11px] text-muted-foreground block mt-0.5">
            Personas de contacto de la propiedad (no necesariamente la representante legal)
          </span>
        </div>

        <button
          type="button"
          onClick={addContact}
          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-primary/10 hover:bg-primary/20 text-primary border border-primary/25 text-xs font-bold transition-colors cursor-pointer"
          title="Añadir otro contacto"
        >
          <Plus className="w-3.5 h-3.5" />
          <span>Agregar contacto</span>
        </button>
      </div>

      <div className="space-y-3">
        {contacts.map((contact, index) => (
          <div
            key={index}
            className="p-3 rounded-xl bg-background border border-border/80 space-y-2.5"
          >
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
                Contacto #{index + 1}
              </span>
              <button
                type="button"
                onClick={() => removeContact(index)}
                className="inline-flex items-center gap-1 text-[11px] font-semibold text-muted-foreground hover:text-destructive transition-colors cursor-pointer"
                title={contacts.length > 1 ? 'Eliminar contacto' : 'Limpiar contacto'}
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>{contacts.length > 1 ? 'Quitar' : 'Limpiar'}</span>
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              <div className="space-y-1">
                <label className="text-xs font-semibold text-foreground">Nombre</label>
                <input
                  type="text"
                  value={contact.name}
                  onChange={(e) => updateContact(index, 'name', e.target.value)}
                  onBlur={handleBlur}
                  placeholder="Nombre completo"
                  className="w-full py-2 px-3 text-sm bg-card border border-border rounded-xl text-foreground focus:ring-2 focus:ring-primary/20"
                />
              </div>

              <div className="space-y-1">
                <label className="text-xs font-semibold text-foreground">RUT</label>
                <input
                  type="text"
                  value={contact.rut}
                  onChange={(e) => updateContact(index, 'rut', e.target.value)}
                  onBlur={handleBlur}
                  placeholder="12.345.678-9"
                  className="w-full py-2 px-3 text-sm bg-card border border-border rounded-xl text-foreground font-mono focus:ring-2 focus:ring-primary/20"
                />
              </div>

              <div className="space-y-1">
                <label className="text-xs font-semibold text-foreground">Número de Celular</label>
                <input
                  type="text"
                  value={contact.phone}
                  onChange={(e) => updateContact(index, 'phone', e.target.value)}
                  onBlur={handleBlur}
                  placeholder="+56 9 1234 5678"
                  className="w-full py-2 px-3 text-sm bg-card border border-border rounded-xl text-foreground focus:ring-2 focus:ring-primary/20"
                />
              </div>

              <div className="space-y-1">
                <label className="text-xs font-semibold text-foreground">Relación con Arrendatario</label>
                <input
                  type="text"
                  value={contact.relation}
                  onChange={(e) => updateContact(index, 'relation', e.target.value)}
                  onBlur={handleBlur}
                  placeholder="Ej: Encargado, Socio, Familiar..."
                  className="w-full py-2 px-3 text-sm bg-card border border-border rounded-xl text-foreground focus:ring-2 focus:ring-primary/20"
                />
              </div>
            </div>
          </div>
        ))}
      </div>

      <button
        type="button"
        onClick={addContact}
        className="w-full py-2 rounded-xl border border-dashed border-border hover:border-primary/50 hover:bg-primary/5 text-xs font-semibold text-muted-foreground hover:text-primary inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
      >
        <Plus className="w-3.5 h-3.5" />
        <span>Añadir otro contacto</span>
      </button>
    </div>
  )
})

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
  const isEditing = Boolean(contract)
  const [mode, setMode] = useState<'view' | 'edit'>(
    initialMode || (isEditing ? 'view' : 'edit')
  )
  const [previewWorkOrder, setPreviewWorkOrder] = useState<ContractWorkOrderSummary | null>(null)
  const [isTogglingAudit, setIsTogglingAudit] = useState(false)

  // Inmueble
  const [companyId, setCompanyId] = useState(contract?.companyId || companies[0]?.id || '')
  const [managementCompanyId, setManagementCompanyId] = useState(contract?.managementCompanyId || '')
  const [building, setBuilding] = useState(contract?.building || buildings[0] || 'AMALFI')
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

  // Aval / Garantía
  const [guarantorName, setGuarantorName] = useState(contract?.guarantorName || '')
  const [guarantorRut, setGuarantorRut] = useState(contract?.guarantorRut || '')
  const [guarantorRelation, setGuarantorRelation] = useState(contract?.guarantorRelation || '')
  const [guarantorPhone, setGuarantorPhone] = useState(contract?.guarantorPhone || '')
  const [guarantorEmail, setGuarantorEmail] = useState(contract?.guarantorEmail || '')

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
  const [adjustmentPercent, setAdjustmentPercent] = useState(
    contract?.adjustmentPercentage !== undefined ? contract.adjustmentPercentage.toString() : '0'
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

  // Recalcular reajuste y total
  function handleRecalculate() {
    const base = parseClp(baseRent)
    const pct = parseFloat(adjustmentPercent) || 0
    let adj = parseClp(adjustmentAmount)

    if (pct > 0) {
      adj = Math.round(base * pct)
      setAdjustmentAmount(formatClpInput(adj))
    }

    const tot = base + adj
    setTotalRent(formatClpInput(tot))
  }

  async function handleQuickAuditToggle(nextAudited: boolean) {
    if (!contract) return
    setIsTogglingAudit(true)
    const res = await toggleContractAudit(contract.id, nextAudited)
    setIsTogglingAudit(false)
    if (res?.success) {
      setIsAudited(Boolean(res.isAudited))
      onSaved({
        ...contract,
        isAudited: res.isAudited,
        auditedAt: res.auditedAt,
        auditedBy: res.auditedBy,
        auditNotes: res.auditNotes,
      })
    }
  }

  async function performSave(advanceNext: boolean) {
    setIsSaving(true)
    setError(null)

    if (!building.trim()) {
      setError('El edificio o denominación del inmueble es obligatorio.')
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
    if (isVacantOrSold && (!finalTenantName || ['disponible', 'vendido', 'por asignar', ''].includes(finalTenantName.toLowerCase()))) {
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
      adjustmentPercentage: parseFloat(adjustmentPercent) || 0,
      adjustmentAmount: parseClp(adjustmentAmount),
      totalRent: parseClp(totalRent),
      guaranteeAmount: guaranteeAmount.trim() ? parseClp(guaranteeAmount) : null,
      expensesCharge: expensesCharge.trim() ? parseClp(expensesCharge) : null,
      expensesPayment: expensesPayment.trim() ? parseClp(expensesPayment) : null,
      previousRent: previousRent.trim() ? parseClp(previousRent) : null,
      isAudited,
      auditNotes: auditNotes.trim() || null,
    }

    let res: any
    if (isEditing && contract) {
      res = await updateContractRecord(contract.id, payload)
    } else {
      res = await createContractRecord(payload)
    }

    setIsSaving(false)

    if (res?.error) {
      setError(res.error)
    } else {
      const mergedSaved = {
        ...contract,
        ...res.contract,
        additionalContacts: normalizeAdditionalContacts(res.contract?.additionalContacts),
        workOrders: contract?.workOrders || [],
      }
      resetDraftRefsFromContract(mergedSaved)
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

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4">
      <div className="fixed inset-0 bg-black/60" aria-hidden="true" />
      <div className="relative z-10 bg-card border border-border w-full max-w-4xl max-h-[92vh] rounded-3xl shadow-2xl flex flex-col overflow-hidden">
        
        {/* ======================================================== */}
        {/* HEADER */}
        {/* ======================================================== */}
        <div className="px-6 py-4 border-b border-border flex items-center justify-between bg-muted/20">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-primary/10 text-primary flex items-center justify-center font-bold shrink-0">
              <Building className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-base sm:text-lg font-black text-foreground leading-tight">
                  {contract
                    ? `${contract.building} ${contract.unitNumber ? `— N° ${contract.unitNumber}` : ''}`
                    : 'Nueva Propiedad / Contrato'}
                </h2>
                {contract && (
                  <span
                    className={`text-[10px] font-extrabold uppercase px-2 py-0.5 rounded-full border ${
                      isVacant
                        ? 'bg-amber-500/10 text-amber-600 dark:text-amber-400 border-amber-500/30'
                        : 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/30'
                    }`}
                  >
                    {contract.status || (isVacant ? 'Disponible' : 'Ocupado')}
                  </span>
                )}
              </div>
              <p className="text-xs text-muted-foreground mt-0.5">
                {contract?.company?.name || 'Inversiones NyS'} • Tipo: {contract?.propertyType || propertyType}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 flex-wrap justify-end">
            {/* Navegación rápida entre propiedades (Auditoría) */}
            {contract && totalCount && totalCount > 1 && (
              <div className="inline-flex items-center gap-1 px-1.5 py-1 rounded-full bg-background border border-border text-xs">
                <button
                  type="button"
                  onClick={onNavigatePrev}
                  disabled={!onNavigatePrev || currentIndex === 0}
                  className="p-1 rounded-full hover:bg-muted text-muted-foreground hover:text-foreground disabled:opacity-30 disabled:cursor-not-allowed cursor-pointer"
                  title="Propiedad anterior"
                >
                  <ChevronLeft className="w-3.5 h-3.5" />
                </button>
                <span className="px-1.5 text-[11px] font-bold text-muted-foreground tabular-nums">
                  {(currentIndex ?? 0) + 1} / {totalCount}
                </span>
                <button
                  type="button"
                  onClick={onNavigateNext}
                  disabled={!onNavigateNext || (currentIndex ?? 0) >= totalCount - 1}
                  className="p-1 rounded-full hover:bg-muted text-muted-foreground hover:text-foreground disabled:opacity-30 disabled:cursor-not-allowed cursor-pointer"
                  title="Siguiente propiedad"
                >
                  <ChevronRight className="w-3.5 h-3.5" />
                </button>
              </div>
            )}

            {/* Botón de alternar a modo Edición / Vista */}
            {contract && mode === 'view' && (
              <button
                type="button"
                onClick={() => setMode('edit')}
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-primary/10 text-primary hover:bg-primary hover:text-primary-foreground font-bold text-xs border border-primary/20 transition-all cursor-pointer shadow-xs"
                title="Editar datos de la propiedad"
              >
                <Pencil className="w-3.5 h-3.5" />
                <span>Editar Ficha</span>
              </button>
            )}

            {contract && mode === 'edit' && (
              <button
                type="button"
                onClick={() => setMode('view')}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-muted text-muted-foreground hover:text-foreground font-semibold text-xs border border-border transition-all cursor-pointer"
                title="Volver a la vista de ficha"
              >
                <span>Ver Ficha</span>
              </button>
            )}

            <button
              type="button"
              onClick={onClose}
              className="p-2 text-muted-foreground hover:text-foreground hover:bg-muted rounded-full transition-colors cursor-pointer"
              title="Cerrar ventana"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* ======================================================== */}
        {/* MODO VISTA: FICHA ELEGANTE DE LA PROPIEDAD */}
        {/* ======================================================== */}
        {mode === 'view' && contract && (
          <div className="flex-1 overflow-y-auto p-5 sm:p-6 space-y-6">
            
            {/* Banner Superior de Resumen Económico */}
            <div className="p-4 sm:p-5 rounded-2xl bg-gradient-to-r from-primary/10 via-background to-muted/40 border border-primary/20 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
              <div>
                <span className="text-[11px] font-bold text-muted-foreground uppercase tracking-wider block">
                  Valor Arriendo Mensual (Valor T)
                </span>
                <div className="text-2xl sm:text-3xl font-black text-foreground mt-0.5">
                  ${Math.round(contract.totalRent || 0).toLocaleString('es-CL')}
                </div>
                <div className="text-xs text-muted-foreground flex items-center gap-2 mt-1">
                  <span>Base: ${Math.round(contract.baseRent || 0).toLocaleString('es-CL')}</span>
                  {contract.adjustmentAmount > 0 && (
                    <>
                      <span>•</span>
                      <span className="text-emerald-600 dark:text-emerald-400 font-semibold">
                        +${Math.round(contract.adjustmentAmount).toLocaleString('es-CL')} (
                        {contract.adjustmentPercentage > 1
                          ? `${contract.adjustmentPercentage.toLocaleString('es-CL', { maximumFractionDigits: 2 })}%`
                          : `${(contract.adjustmentPercentage * 100).toLocaleString('es-CL', { maximumFractionDigits: 2 })}%`}{' '}
                        reajuste)
                      </span>
                    </>
                  )}
                </div>
              </div>

              <div className="flex flex-wrap sm:flex-col items-start sm:items-end gap-1.5">
                <div className="text-xs text-muted-foreground">
                  Mes: <strong className="text-foreground">{contract.latestVoucher?.month || 'Actual'}</strong>
                </div>
                {contract.latestVoucher?.receiptNumber && (
                  <div className="text-xs text-muted-foreground">
                    N° Recibo: <strong className="text-foreground">{contract.latestVoucher.receiptNumber}</strong>
                  </div>
                )}
                {contract.latestVoucher?.invoiceNumber && (
                  <div className="text-xs text-muted-foreground">
                    Factura: <strong className="text-foreground">{contract.latestVoucher.invoiceNumber}</strong>
                  </div>
                )}
              </div>
            </div>

            {/* Banner de Estado de Auditoría contra Contrato Físico */}
            <div
              className={`p-3.5 rounded-2xl border flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                contract.isAudited
                  ? 'bg-emerald-500/10 border-emerald-500/30'
                  : 'bg-amber-500/5 border-amber-500/25'
              }`}
            >
              <div className="flex items-start gap-2.5">
                <ClipboardCheck
                  className={`w-4 h-4 mt-0.5 shrink-0 ${
                    contract.isAudited ? 'text-emerald-600 dark:text-emerald-400' : 'text-amber-600 dark:text-amber-400'
                  }`}
                />
                <div className="text-xs">
                  <div className="font-bold text-foreground">
                    {contract.isAudited
                      ? 'Contrato físico revisado y validado'
                      : 'Pendiente de revisión contra contrato físico'}
                  </div>
                  {contract.isAudited && (contract.auditedAt || contract.auditedBy) && (
                    <div className="text-[11px] text-muted-foreground mt-0.5">
                      {contract.auditedAt
                        ? `Revisado el ${new Date(contract.auditedAt).toLocaleDateString('es-CL')}`
                        : ''}
                      {contract.auditedBy ? ` por ${contract.auditedBy}` : ''}
                    </div>
                  )}
                  {contract.auditNotes && (
                    <div className="text-[11px] text-foreground/90 mt-1 italic">
                      Nota auditoría: &ldquo;{contract.auditNotes}&rdquo;
                    </div>
                  )}
                </div>
              </div>

              <button
                type="button"
                disabled={isTogglingAudit}
                onClick={() => handleQuickAuditToggle(!contract.isAudited)}
                className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-xs font-bold transition-colors cursor-pointer shrink-0 disabled:opacity-50 ${
                  contract.isAudited
                    ? 'bg-background border border-border text-muted-foreground hover:text-foreground'
                    : 'bg-emerald-600 hover:bg-emerald-700 text-white shadow-xs'
                }`}
              >
                {isTogglingAudit ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <CheckCircle2 className="w-3.5 h-3.5" />
                )}
                <span>{contract.isAudited ? 'Desmarcar Revisión' : 'Marcar como Revisado'}</span>
              </button>
            </div>

            {/* Cuadrícula de Secciones de la Ficha */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              
              {/* SECCIÓN 1: DATOS DEL INMUEBLE */}
              <div className="bg-card border border-border rounded-2xl p-5 shadow-2xs space-y-3.5">
                <div className="flex items-center gap-2 text-primary font-bold text-xs uppercase tracking-wider pb-2 border-b border-border">
                  <Home className="w-4 h-4 shrink-0" />
                  <span>1. Inmueble y Ubicación</span>
                </div>

                <div className="grid grid-cols-2 gap-3 text-xs">
                  <div>
                    <span className="text-muted-foreground block text-[11px]">Edificio:</span>
                    <strong className="text-foreground text-sm font-semibold">{contract.building}</strong>
                  </div>
                  <div>
                    <span className="text-muted-foreground block text-[11px]">N° Unidad / Depto:</span>
                    <strong className="text-foreground text-sm font-semibold">{contract.unitNumber || 'S/N'}</strong>
                  </div>
                  <div>
                    <span className="text-muted-foreground block text-[11px]">Tipo Inmueble:</span>
                    <span className="text-foreground font-medium">{contract.propertyType}</span>
                  </div>
                  <div>
                    <span className="text-muted-foreground block text-[11px]">ROL:</span>
                    <span className="text-foreground font-mono font-medium">{contract.rol || 'Sin ROL'}</span>
                  </div>
                  <div>
                    <span className="text-muted-foreground block text-[11px]">Bodega N°:</span>
                    <span className="text-foreground font-medium">{contract.storageNumber || 'Sin bodega'}</span>
                  </div>
                  <div>
                    <span className="text-muted-foreground block text-[11px]">Estacionamiento N°:</span>
                    <span className="text-foreground font-medium">{contract.parkingNumber || 'Sin estacionamiento'}</span>
                  </div>
                  <div className="col-span-2 pt-1 border-t border-border/50">
                    <span className="text-muted-foreground block text-[11px]">Empresa Propietaria:</span>
                    <span className="text-foreground font-semibold">
                      {contract.company?.name || 'Inversiones NyS'} {contract.company?.code ? `(${contract.company.code})` : ''}
                    </span>
                  </div>
                  <div className="col-span-2">
                    <span className="text-muted-foreground block text-[11px]">Empresa Administradora (Correos y Vouchers):</span>
                    <span className="text-foreground font-semibold">
                      {contract.managementCompany?.name ||
                        managementCompanies.find((m) => m.id === contract.managementCompanyId)?.name ||
                        'Sin asignar (usa predeterminada)'}
                    </span>
                  </div>
                  {contract.address && (
                    <div className="col-span-2">
                      <span className="text-muted-foreground block text-[11px]">Dirección:</span>
                      <span className="text-foreground">{contract.address}</span>
                    </div>
                  )}
                </div>
              </div>

              {/* SECCIÓN 2: CONTRATO Y PERÍODO */}
              <div className="bg-card border border-border rounded-2xl p-5 shadow-2xs space-y-3.5">
                <div className="flex items-center gap-2 text-primary font-bold text-xs uppercase tracking-wider pb-2 border-b border-border">
                  <Calendar className="w-4 h-4 shrink-0" />
                  <span>2. Contrato y Vigencia</span>
                </div>

                <div className="grid grid-cols-2 gap-3 text-xs">
                  <div>
                    <span className="text-muted-foreground block text-[11px]">Fecha Contrato (Inicio):</span>
                    <span className="text-foreground font-semibold">{contract.contractDate || 'No registrada'}</span>
                  </div>
                  <div>
                    <span className="text-muted-foreground block text-[11px]">Fecha Término Pactada:</span>
                    <span className="text-foreground font-semibold">{contract.contractEndDate || 'Calculada por período'}</span>
                  </div>
                  <div>
                    <span className="text-muted-foreground block text-[11px]">Período Renovación:</span>
                    <span className="text-foreground font-semibold">{contract.renewalPeriod || '1 AÑO'}</span>
                  </div>
                  <div>
                    <span className="text-muted-foreground block text-[11px]">Días Aviso Término:</span>
                    <span className="text-foreground font-semibold">{contract.noticeDays ?? 30} días</span>
                  </div>
                  <div>
                    <span className="text-muted-foreground block text-[11px]">Alerta Preventiva Sistema:</span>
                    <span className="text-amber-600 dark:text-amber-400 font-semibold">{(contract.noticeDays ?? 30) + 5} días antes</span>
                  </div>
                  <div>
                    <span className="text-muted-foreground block text-[11px]">Estado Propiedad:</span>
                    <span className="text-foreground font-medium">{contract.status}</span>
                  </div>
                  <div>
                    <span className="text-muted-foreground block text-[11px]">Nuevo Asignatario:</span>
                    <span className="text-foreground font-medium">{contract.newAssignee || 'No asignado'}</span>
                  </div>
                  <div>
                    <span className="text-muted-foreground block text-[11px]">N° Recibo Vigente:</span>
                    <span className="text-foreground font-mono font-medium">{contract.latestVoucher?.receiptNumber || 'Sin recibo'}</span>
                  </div>
                  <div>
                    <span className="text-muted-foreground block text-[11px]">Factura Vigente:</span>
                    <span className="text-foreground font-mono font-medium">{contract.latestVoucher?.invoiceNumber || 'Sin factura'}</span>
                  </div>
                  <div className="col-span-2 pt-1 border-t border-border/50">
                    <span className="text-muted-foreground block text-[11px]">Mes Vigente:</span>
                    <span className="text-foreground font-semibold">{contract.latestVoucher?.month || 'No liquidado'}</span>
                  </div>
                </div>
              </div>

              {/* SECCIÓN 3: VALORES FINANCIEROS Y REAJUSTES */}
              <div className="bg-card border border-border rounded-2xl p-5 shadow-2xs space-y-3.5">
                <div className="flex items-center gap-2 text-primary font-bold text-xs uppercase tracking-wider pb-2 border-b border-border">
                  <DollarSign className="w-4 h-4 shrink-0" />
                  <span>3. Valores y Reajustes</span>
                </div>

                <div className="grid grid-cols-2 gap-3 text-xs">
                  <div>
                    <span className="text-muted-foreground block text-[11px]">Arriendo 2026 (Base):</span>
                    <span className="text-foreground font-semibold">${contract.baseRent.toLocaleString('es-CL')}</span>
                  </div>
                  <div>
                    <span className="text-muted-foreground block text-[11px]">% Reajuste:</span>
                    <span className="text-foreground font-semibold">
                      {contract.adjustmentPercentage > 1
                        ? `${contract.adjustmentPercentage.toLocaleString('es-CL', { maximumFractionDigits: 2 })}%`
                        : `${(contract.adjustmentPercentage * 100).toLocaleString('es-CL', { maximumFractionDigits: 2 })}%`}
                    </span>
                  </div>
                  <div>
                    <span className="text-muted-foreground block text-[11px]">Reajuste ($):</span>
                    <span className="text-foreground font-semibold">
                      ${Math.round(contract.adjustmentAmount || 0).toLocaleString('es-CL')}
                    </span>
                  </div>
                  <div>
                    <span className="text-muted-foreground block text-[11px]">Valor T (Reajustado):</span>
                    <span className="text-primary font-black text-sm">
                      ${Math.round(contract.totalRent || 0).toLocaleString('es-CL')}
                    </span>
                  </div>
                  <div>
                    <span className="text-muted-foreground block text-[11px]">Arriendo 20252 (Anterior):</span>
                    <span className="text-foreground">{contract.previousRent ? `$${contract.previousRent.toLocaleString('es-CL')}` : '-'}</span>
                  </div>
                  <div>
                    <span className="text-muted-foreground block text-[11px]">Garantía:</span>
                    <span className="text-foreground">{contract.guaranteeAmount ? `$${contract.guaranteeAmount.toLocaleString('es-CL')}` : '-'}</span>
                  </div>
                  <div>
                    <span className="text-muted-foreground block text-[11px]">Tipo / Frecuencia Reajuste:</span>
                    <span className="text-foreground font-semibold">
                      {contract.adjustmentType || contract.adjustmentFrequency
                        ? [
                            contract.adjustmentType === 'Tasa'
                              ? 'Por Tasa'
                              : contract.adjustmentType,
                            contract.adjustmentFrequency,
                          ]
                            .filter(Boolean)
                            .join(' · ')
                        : 'Sin definir'}
                    </span>
                  </div>
                  <div>
                    <span className="text-muted-foreground block text-[11px]">Día Límite de Pago:</span>
                    <span className="text-foreground font-semibold">
                      {contract.paymentDueDay ? `Día ${contract.paymentDueDay} de cada mes` : 'Sin definir'}
                    </span>
                  </div>
                  <div className="col-span-2 pt-1 border-t border-border/50">
                    <span className="text-muted-foreground block text-[11px]">Gastos Comunes:</span>
                    <span className="text-foreground">
                      {contract.expensesCharge || contract.expensesPayment
                        ? `Cargo: $${contract.expensesCharge || 0} / Abono: $${contract.expensesPayment || 0}`
                        : 'No aplica'}
                    </span>
                  </div>
                </div>
              </div>

              {/* SECCIÓN 4: ARRENDATARIO Y CONTACTOS */}
              <div className="bg-card border border-border rounded-2xl p-5 shadow-2xs space-y-3.5">
                <div className="flex items-center gap-2 text-primary font-bold text-xs uppercase tracking-wider pb-2 border-b border-border">
                  <User className="w-4 h-4 shrink-0" />
                  <span>4. Arrendatario y Contactos</span>
                </div>

                <div className="space-y-3 text-xs">
                  <div>
                    <span className="text-muted-foreground block text-[11px]">Arrendatario / Titular:</span>
                    <strong className="text-foreground text-sm font-semibold block">{contract.tenantName}</strong>
                    {contract.tenantRut && (
                      <span className="text-[11px] text-muted-foreground font-mono">RUT: {contract.tenantRut}</span>
                    )}
                  </div>

                  <div className="grid grid-cols-2 gap-3 pt-2 border-t border-border/50">
                    <div>
                      <span className="text-muted-foreground block text-[11px]">Teléfono Arrendatario:</span>
                      {contract.tenantPhone ? (
                        <a
                          href={`tel:${contract.tenantPhone}`}
                          className="text-primary font-semibold hover:underline flex items-center gap-1"
                        >
                          <Phone className="w-3 h-3 shrink-0" />
                          <span>{contract.tenantPhone}</span>
                        </a>
                      ) : (
                        <span className="text-muted-foreground">Sin teléfono</span>
                      )}
                    </div>

                    <div>
                      <span className="text-muted-foreground block text-[11px]">Correo Arrendatario:</span>
                      {contract.tenantEmail ? (
                        <a
                          href={`mailto:${contract.tenantEmail}`}
                          className="text-primary font-semibold hover:underline truncate block"
                          title={contract.tenantEmail}
                        >
                          {contract.tenantEmail}
                        </a>
                      ) : (
                        <span className="text-muted-foreground">Sin correo</span>
                      )}
                    </div>
                  </div>

                  {contract.otherContactInfo && (
                    <div className="pt-2 border-t border-border/50 space-y-2">
                      <span className="text-muted-foreground block text-[11px]">Otros Datos de Contacto / Notas:</span>
                      <p className="text-foreground">
                        {contract.otherContactInfo
                          .split('\n')
                          .filter((l) => !l.includes('Historial previo'))
                          .join('\n') || 'Sin notas adicionales'}
                      </p>

                      {/* Historial de arrendatarios anteriores */}
                      {contract.otherContactInfo.includes('Historial previo') && (
                        <div className="mt-2 p-3 rounded-xl bg-muted/40 border border-border space-y-1.5">
                          <div className="flex items-center gap-1.5 text-xs font-bold text-muted-foreground uppercase tracking-wider">
                            <Clock className="w-3.5 h-3.5 text-primary" />
                            <span>Historial de Arrendatarios Anteriores</span>
                          </div>
                          <div className="space-y-1">
                            {contract.otherContactInfo
                              .split('\n')
                              .filter((l) => l.includes('Historial previo'))
                              .map((line, idx) => (
                                <div key={idx} className="p-2 rounded-lg bg-card border border-border/60 text-xs text-foreground">
                                  {line.replace(/^\[|\]$/g, '')}
                                </div>
                              ))}
                          </div>
                        </div>
                      )}
                    </div>
                  )}

                  {/* Representante Legal de la Empresa */}
                  <div className="pt-2 border-t border-border/50 bg-muted/20 p-2.5 rounded-xl">
                    <span className="text-[11px] font-bold text-muted-foreground uppercase tracking-wider flex items-center gap-1.5 mb-1.5">
                      <Briefcase className="w-3 h-3 text-primary" />
                      <span>Representante Legal</span>
                    </span>
                    {contract.legalRepName || contract.legalRepRut || contract.legalRepPhone ? (
                      <div className="grid grid-cols-2 gap-2 text-[11px]">
                        <div className="col-span-2">
                          <span className="text-muted-foreground block">Nombre:</span>
                          <span className="font-semibold text-foreground">{contract.legalRepName || 'No registrado'}</span>
                        </div>
                        <div>
                          <span className="text-muted-foreground block">RUT:</span>
                          <span className="font-mono font-semibold text-foreground">{contract.legalRepRut || 'Sin RUT'}</span>
                        </div>
                        <div>
                          <span className="text-muted-foreground block">Celular:</span>
                          {contract.legalRepPhone ? (
                            <a
                              href={`tel:${contract.legalRepPhone}`}
                              className="text-primary font-semibold hover:underline inline-flex items-center gap-1"
                            >
                              <Phone className="w-3 h-3 shrink-0" />
                              <span>{contract.legalRepPhone}</span>
                            </a>
                          ) : (
                            <span className="text-muted-foreground">Sin celular</span>
                          )}
                        </div>
                      </div>
                    ) : (
                      <span className="text-[11px] text-muted-foreground">No registrado</span>
                    )}
                  </div>

                  {/* Datos de Contacto (personas de contacto de la propiedad) */}
                  <div className="pt-2 border-t border-border/50 bg-muted/20 p-2.5 rounded-xl">
                    <span className="text-[11px] font-bold text-muted-foreground uppercase tracking-wider flex items-center gap-1.5 mb-1.5">
                      <Users className="w-3 h-3 text-primary" />
                      <span>Datos de Contacto</span>
                    </span>
                    {contract.additionalContacts && contract.additionalContacts.length > 0 ? (
                      <div className="space-y-2">
                        {contract.additionalContacts.map((ct, idx) => (
                          <div
                            key={idx}
                            className="p-2 rounded-lg bg-card border border-border/60 grid grid-cols-2 gap-1.5 text-[11px]"
                          >
                            <div>
                              <span className="text-muted-foreground block">Nombre:</span>
                              <span className="font-semibold text-foreground">{ct.name || 'Sin nombre'}</span>
                            </div>
                            <div>
                              <span className="text-muted-foreground block">Relación:</span>
                              <span className="font-semibold text-foreground">{ct.relation || 'No especificada'}</span>
                            </div>
                            <div>
                              <span className="text-muted-foreground block">RUT:</span>
                              <span className="font-mono font-semibold text-foreground">{ct.rut || 'Sin RUT'}</span>
                            </div>
                            <div>
                              <span className="text-muted-foreground block">Celular:</span>
                              {ct.phone ? (
                                <a
                                  href={`tel:${ct.phone}`}
                                  className="text-primary font-semibold hover:underline inline-flex items-center gap-1"
                                >
                                  <Phone className="w-3 h-3 shrink-0" />
                                  <span>{ct.phone}</span>
                                </a>
                              ) : (
                                <span className="text-muted-foreground">Sin celular</span>
                              )}
                            </div>
                          </div>
                        ))}
                      </div>
                    ) : (
                      <span className="text-[11px] text-muted-foreground">Sin contactos registrados</span>
                    )}
                  </div>

                  {/* Datos de Aval / Codeudor */}
                  <div className="pt-2 border-t border-border/50 bg-muted/20 p-2.5 rounded-xl">
                    <span className="text-[11px] font-bold text-muted-foreground uppercase tracking-wider block mb-1.5">
                      Aval / Codeudor
                    </span>
                    <div className="grid grid-cols-2 gap-2 text-[11px]">
                      <div>
                        <span className="text-muted-foreground block">Nombre Aval:</span>
                        <span className="font-semibold text-foreground">{contract.guarantorName || 'No registrado'}</span>
                      </div>
                      <div>
                        <span className="text-muted-foreground block">RUT Aval:</span>
                        <span className="font-mono font-semibold text-foreground">{contract.guarantorRut || 'Sin RUT'}</span>
                      </div>
                      <div>
                        <span className="text-muted-foreground block">Relación:</span>
                        <span className="font-semibold text-foreground">{contract.guarantorRelation || 'No especificada'}</span>
                      </div>
                      <div>
                        <span className="text-muted-foreground block">Teléfono:</span>
                        <span className="font-semibold text-foreground">{contract.guarantorPhone || 'Sin teléfono'}</span>
                      </div>
                      <div className="col-span-2">
                        <span className="text-muted-foreground block">Correo:</span>
                        <span className="text-foreground">{contract.guarantorEmail || 'Sin correo'}</span>
                      </div>
                    </div>
                  </div>
                </div>
              </div>

            </div>

            {/* SECCIÓN 5: HISTORIAL DE MANTENCIONES (ÓRDENES DE TRABAJO ADOSADAS) */}
            <div className="bg-card border border-border rounded-2xl p-5 shadow-2xs space-y-3.5">
              <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-border">
                <div className="flex items-center gap-2 text-primary font-bold text-xs uppercase tracking-wider">
                  <Wrench className="w-4 h-4 shrink-0" />
                  <span>
                    5. Historial de Mantenciones / Órdenes de Trabajo ({contract.workOrders?.length || 0})
                  </span>
                </div>
                {contract.workOrders && contract.workOrders.length > 0 && (
                  <span className="text-xs font-bold text-foreground bg-muted/50 px-2.5 py-1 rounded-lg border border-border">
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
                <p className="text-xs text-muted-foreground py-2">
                  No hay Órdenes de Trabajo vinculadas a esta propiedad todavía. Cuando Mantención cree una OT seleccionando esta propiedad desde el buscador, aparecerá automáticamente aquí con su PDF descargable.
                </p>
              ) : (
                <div className="divide-y divide-border border border-border rounded-xl overflow-hidden">
                  {contract.workOrders.map((wo) => (
                    <div
                      key={wo.id}
                      className="p-3 bg-background hover:bg-muted/30 transition-colors flex flex-wrap items-center justify-between gap-3 text-xs"
                    >
                      <div className="min-w-0 flex-1 space-y-0.5">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="px-2 py-0.5 rounded-md bg-primary/10 text-primary font-black text-[11px]">
                            OT N° {wo.orderNumber}
                          </span>
                          <span className="text-[11px] font-semibold text-muted-foreground">
                            {formatWorkOrderDate(wo.startDate) || 'Sin fecha'}
                          </span>
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-bold border border-border bg-muted/50 text-foreground">
                            {wo.status}
                          </span>
                        </div>
                        <div className="font-semibold text-foreground line-clamp-2">
                          {wo.description}
                        </div>
                        <div className="text-[11px] text-muted-foreground">
                          {wo.providerName ? `Maestro: ${wo.providerName}` : 'Sin maestro asignado'}
                          {wo.billedTo ? ` · Cargo: ${wo.billedTo}` : ''}
                        </div>
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        <span className="font-black text-sm text-foreground mr-1">
                          {formatWorkOrderMoney(wo.totalCost)}
                        </span>
                        <button
                          type="button"
                          onClick={() => setPreviewWorkOrder(wo)}
                          className="p-1.5 rounded-lg border border-border bg-card hover:bg-primary/10 hover:text-primary transition-colors cursor-pointer"
                          title="Ver Orden de Trabajo"
                        >
                          <Eye className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => downloadWorkOrderPdf(wo)}
                          className="p-1.5 rounded-lg border border-border bg-card hover:bg-emerald-500/10 hover:text-emerald-600 transition-colors cursor-pointer"
                          title="Descargar PDF"
                        >
                          <Download className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Footer de Ficha */}
            <div className="pt-4 border-t border-border flex items-center justify-between">
              <span className="text-xs text-muted-foreground">
                ID de registro: <code className="font-mono text-[10px]">{contract.id}</code>
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={onClose}
                  className="px-4 py-2 text-xs font-semibold text-muted-foreground hover:text-foreground transition-colors cursor-pointer"
                >
                  Cerrar
                </button>
                <button
                  type="button"
                  onClick={() => setMode('edit')}
                  className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl bg-primary text-primary-foreground font-bold text-xs hover:bg-primary/90 transition-all shadow-md cursor-pointer"
                >
                  <Pencil className="w-3.5 h-3.5" />
                  <span>Modificar Datos (Lápiz)</span>
                </button>
              </div>
            </div>

          </div>
        )}

        {/* ======================================================== */}
        {/* MODO EDICIÓN: FORMULARIO INTERACTIVO */}
        {/* ======================================================== */}
        {mode === 'edit' && (
          <>
            {/* Pestañas de Edición */}
            <div className="flex border-b border-border bg-muted/10 px-6 gap-2 pt-2">
              <button
                type="button"
                onClick={() => setActiveTab('inmueble')}
                className={`flex items-center gap-2 px-4 py-2.5 text-xs font-bold border-b-2 transition-all cursor-pointer ${
                  activeTab === 'inmueble'
                    ? 'border-primary text-primary bg-background rounded-t-xl shadow-sm'
                    : 'border-transparent text-muted-foreground hover:text-foreground'
                }`}
              >
                <Building className="w-3.5 h-3.5" />
                <span>1. Inmueble y Ubicación</span>
              </button>

              <button
                type="button"
                onClick={() => setActiveTab('arrendatario')}
                className={`flex items-center gap-2 px-4 py-2.5 text-xs font-bold border-b-2 transition-all cursor-pointer ${
                  activeTab === 'arrendatario'
                    ? 'border-primary text-primary bg-background rounded-t-xl shadow-sm'
                    : 'border-transparent text-muted-foreground hover:text-foreground'
                }`}
              >
                <User className="w-3.5 h-3.5" />
                <span>2. Arrendatario y Contactos</span>
              </button>

              <button
                type="button"
                onClick={() => setActiveTab('valores')}
                className={`flex items-center gap-2 px-4 py-2.5 text-xs font-bold border-b-2 transition-all cursor-pointer ${
                  activeTab === 'valores'
                    ? 'border-primary text-primary bg-background rounded-t-xl shadow-sm'
                    : 'border-transparent text-muted-foreground hover:text-foreground'
                }`}
              >
                <DollarSign className="w-3.5 h-3.5" />
                <span>3. Valores y Condiciones</span>
              </button>
            </div>

            {/* Formulario */}
            <form onSubmit={handleSave} className="flex-1 overflow-y-auto p-6 space-y-6">
              {error && (
                <div className="p-3.5 rounded-xl bg-destructive/10 border border-destructive/20 text-destructive text-sm flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <span>{error}</span>
                </div>
              )}

              {/* Selector Principal y Prominente de Estado de la Propiedad */}
              <div className="p-4 rounded-2xl bg-muted/25 border border-border space-y-2.5">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1">
                  <span className="text-xs font-bold uppercase tracking-wider text-primary flex items-center gap-1.5">
                    <Building className="w-3.5 h-3.5" />
                    <span>Estado de la Propiedad</span>
                  </span>
                  <span className="text-[11px] text-muted-foreground">
                    Define la disponibilidad del inmueble y el flujo de cobro
                  </span>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  {[
                    { id: 'Ocupado', label: 'Ocupado', desc: 'Contrato y arrendatario activo', color: 'border-emerald-500/40 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300', dot: 'bg-emerald-500' },
                    { id: 'Disponible', label: 'Disponible', desc: 'Vacante / Lista para arriendo', color: 'border-blue-500/40 bg-blue-500/10 text-blue-700 dark:text-blue-300', dot: 'bg-blue-500' },
                    { id: 'Vendido', label: 'Vendido', desc: 'Propiedad enajenada / vendida', color: 'border-purple-500/40 bg-purple-500/10 text-purple-700 dark:text-purple-300', dot: 'bg-purple-500' },
                    { id: 'En Retiro', label: 'En Retiro', desc: 'En mantención o término', color: 'border-amber-500/40 bg-amber-500/10 text-amber-700 dark:text-amber-300', dot: 'bg-amber-500' },
                  ].map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => {
                        setStatus(item.id)
                        if (item.id === 'Ocupado') {
                          if (['disponible', 'vendido', 'por asignar', ''].includes(tenantName.toLowerCase().trim())) {
                            setTenantName('')
                            setActiveTab('arrendatario')
                          }
                        }
                      }}
                      className={`p-2.5 rounded-xl border text-left transition-all cursor-pointer ${
                        status === item.id
                          ? `${item.color} ring-2 ring-primary/40 font-bold shadow-xs`
                          : 'border-border bg-card hover:bg-muted/60 text-muted-foreground'
                      }`}
                    >
                      <div className="flex items-center gap-1.5 text-xs font-bold">
                        <span className={`w-2 h-2 rounded-full ${item.dot} shrink-0`} />
                        <span>{item.label}</span>
                      </div>
                      <div className="text-[10px] opacity-75 leading-tight mt-0.5">{item.desc}</div>
                    </button>
                  ))}
                </div>

                {/* Avisos dinámicos */}
                {(status === 'Disponible' || status === 'Vendido') && (
                  <div className="text-xs p-2.5 rounded-xl bg-blue-500/10 text-blue-700 dark:text-blue-300 border border-blue-500/20 flex items-start gap-2">
                    <Info className="w-4 h-4 shrink-0 mt-0.5" />
                    <span>
                      La propiedad quedará guardada como <strong>{status.toUpperCase()}</strong>. Si tenía un arrendatario activo ({tenantName || 'registrado'}), este se archivará automáticamente en el historial de la ficha para mantener los registros limpios.
                    </span>
                  </div>
                )}

                {status === 'Ocupado' && (!tenantName.trim() || ['disponible', 'vendido', 'por asignar'].includes(tenantName.toLowerCase().trim())) && (
                  <div className="text-xs p-2.5 rounded-xl bg-amber-500/10 text-amber-700 dark:text-amber-300 border border-amber-500/20 flex items-start gap-2">
                    <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                    <span>
                      Para una propiedad <strong>OCUPADA</strong>, recuerda ingresar el nombre, RUT y contacto del nuevo arrendatario en la pestaña <strong>2. Arrendatario</strong>.
                    </span>
                  </div>
                )}
              </div>

              {/* TAB 1: INMUEBLE */}
              {activeTab === 'inmueble' && (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="space-y-1.5">
                    <label className="text-xs font-semibold text-foreground">Empresa Propietaria</label>
                    <select
                      value={companyId}
                      onChange={(e) => setCompanyId(e.target.value)}
                      className="w-full py-2 px-3 text-sm bg-background border border-border rounded-xl text-foreground focus:ring-2 focus:ring-primary/20"
                    >
                      {companies.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.name} ({c.code})
                        </option>
                      ))}
                    </select>
                  </div>

                  {managementCompanies.length > 0 && (
                    <div className="space-y-1.5">
                      <label className="text-xs font-semibold text-foreground">Empresa Administradora</label>
                      <select
                        value={managementCompanyId}
                        onChange={(e) => setManagementCompanyId(e.target.value)}
                        className="w-full py-2 px-3 text-sm bg-background border border-border rounded-xl text-foreground focus:ring-2 focus:ring-primary/20"
                      >
                        <option value="">-- Predeterminada --</option>
                        {managementCompanies.map((m) => (
                          <option key={m.id} value={m.id}>
                            {m.name}
                          </option>
                        ))}
                      </select>
                    </div>
                  )}

                  <ComboboxCustom
                    label="Edificio / Inmueble"
                    value={building}
                    onChange={setBuilding}
                    options={buildings}
                    placeholder="Selecciona o escribe edificio..."
                    required
                  />

                  <div className="space-y-1.5">
                    <label className="text-xs font-semibold text-foreground">Unidad / N° Depto / Local</label>
                    <input
                      type="text"
                      value={unitNumber}
                      onChange={(e) => setUnitNumber(e.target.value)}
                      placeholder="Ej: 402, 101, Local 3"
                      className="w-full py-2 px-3 text-sm bg-background border border-border rounded-xl text-foreground focus:ring-2 focus:ring-primary/20"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <label className="text-xs font-semibold text-foreground">Tipo de Inmueble</label>
                    <select
                      value={propertyType}
                      onChange={(e) => setPropertyType(e.target.value)}
                      className="w-full py-2 px-3 text-sm bg-background border border-border rounded-xl text-foreground focus:ring-2 focus:ring-primary/20"
                    >
                      {PROPERTY_TYPES.map((t) => (
                        <option key={t} value={t}>
                          {t}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="space-y-1.5">
                    <label className="text-xs font-semibold text-foreground">ROL</label>
                    <input
                      type="text"
                      value={rol}
                      onChange={(e) => setRol(e.target.value)}
                      placeholder="Ej: 1193-213"
                      className="w-full py-2 px-3 text-sm bg-background border border-border rounded-xl text-foreground font-mono focus:ring-2 focus:ring-primary/20"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <label className="text-xs font-semibold text-foreground">Bodega N°</label>
                    <input
                      type="text"
                      value={storageNumber}
                      onChange={(e) => setStorageNumber(e.target.value)}
                      placeholder="Ej: B-12"
                      className="w-full py-2 px-3 text-sm bg-background border border-border rounded-xl text-foreground focus:ring-2 focus:ring-primary/20"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <label className="text-xs font-semibold text-foreground">Estacionamiento N°</label>
                    <input
                      type="text"
                      value={parkingNumber}
                      onChange={(e) => setParkingNumber(e.target.value)}
                      placeholder="Ej: E-45"
                      className="w-full py-2 px-3 text-sm bg-background border border-border rounded-xl text-foreground focus:ring-2 focus:ring-primary/20"
                    />
                  </div>

                  <div className="space-y-1.5 md:col-span-2">
                    <label className="text-xs font-semibold text-foreground">Dirección Específica</label>
                    <input
                      type="text"
                      value={address}
                      onChange={(e) => setAddress(e.target.value)}
                      placeholder="Ej: 1 Norte Nº 925, Talca"
                      className="w-full py-2 px-3 text-sm bg-background border border-border rounded-xl text-foreground focus:ring-2 focus:ring-primary/20"
                    />
                  </div>
                </div>
              )}

              {/* TAB 2: ARRENDATARIO Y CONTACTOS */}
              {activeTab === 'arrendatario' && (
                <div className="space-y-5">
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div className="space-y-1.5 md:col-span-2">
                      <label className="text-xs font-semibold text-foreground">Nombre Arrendatario / Titular *</label>
                      <input
                        type="text"
                        value={tenantName}
                        onChange={(e) => setTenantName(e.target.value)}
                        placeholder="Ej: Juan Pérez González (o Disponible)"
                        required
                        className="w-full py-2 px-3 text-sm bg-background border border-border rounded-xl text-foreground font-semibold focus:ring-2 focus:ring-primary/20"
                      />
                    </div>

                    <div className="space-y-1.5">
                      <label className="text-xs font-semibold text-foreground">RUT Arrendatario</label>
                      <input
                        type="text"
                        value={tenantRut}
                        onChange={(e) => setTenantRut(e.target.value)}
                        placeholder="Ej: 12.345.678-9"
                        className="w-full py-2 px-3 text-sm bg-background border border-border rounded-xl text-foreground font-mono focus:ring-2 focus:ring-primary/20"
                      />
                    </div>

                    <div className="space-y-1.5">
                      <label className="text-xs font-semibold text-foreground">Teléfono Arrendatario</label>
                      <input
                        type="text"
                        value={tenantPhone}
                        onChange={(e) => setTenantPhone(e.target.value)}
                        placeholder="Ej: +56 9 1234 5678"
                        className="w-full py-2 px-3 text-sm bg-background border border-border rounded-xl text-foreground focus:ring-2 focus:ring-primary/20"
                      />
                    </div>

                    <div className="space-y-1.5 md:col-span-2">
                      <label className="text-xs font-semibold text-foreground">Correo Arrendatario</label>
                      <input
                        type="email"
                        value={tenantEmail}
                        onChange={(e) => setTenantEmail(e.target.value)}
                        placeholder="arrendatario@correo.cl"
                        className="w-full py-2 px-3 text-sm bg-background border border-border rounded-xl text-foreground focus:ring-2 focus:ring-primary/20"
                      />
                    </div>

                    <div className="space-y-1.5 md:col-span-2">
                      <label className="text-xs font-semibold text-foreground">Otros Datos de Contacto / Notas</label>
                      <FastTextarea
                        initialValue={otherContactInfo}
                        valueRef={otherContactInfoRef}
                        onCommit={setOtherContactInfo}
                        placeholder="Dirección laboral, referencias, notas adicionales..."
                        rows={2}
                        className="w-full py-2 px-3 text-sm bg-background border border-border rounded-xl text-foreground focus:ring-2 focus:ring-primary/20"
                      />
                    </div>

                    {/* Tarjeta de Historial de Arrendatarios Anteriores */}
                    {previousTenantHistoryLines.length > 0 && (
                      <div className="p-3.5 rounded-2xl bg-muted/40 border border-border space-y-2 md:col-span-2">
                        <div className="flex items-center gap-1.5 text-xs font-bold text-muted-foreground uppercase tracking-wider">
                          <Clock className="w-3.5 h-3.5 text-primary" />
                          <span>Historial de Arrendatarios Anteriores (Archivado Automático)</span>
                        </div>
                        <div className="space-y-1.5 text-xs">
                          {previousTenantHistoryLines.map((line, idx) => (
                            <div key={idx} className="p-2.5 rounded-xl bg-card border border-border/70 text-foreground">
                              {line.replace(/^\[|\]$/g, '')}
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Sección Representante Legal de la Empresa */}
                  <LegalRepSection
                    initialValue={legalRep}
                    valueRef={legalRepRef}
                    onCommit={setLegalRep}
                  />

                  {/* Sección Datos de Contacto (separada de Representante Legal, con botón + para añadir múltiples contactos) */}
                  <AdditionalContactsSection
                    initialContacts={additionalContacts}
                    contactsRef={additionalContactsRef}
                    onCommit={setAdditionalContacts}
                  />

                  {/* Sección Aval */}
                  <div className="p-4 rounded-2xl bg-muted/20 border border-border space-y-4">
                    <span className="text-xs font-bold uppercase tracking-wider text-primary">
                      Aval / Codeudor
                    </span>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <div className="space-y-1.5">
                        <label className="text-xs font-semibold text-foreground">Nombre Completo del Aval / Codeudor</label>
                        <input
                          type="text"
                          value={guarantorName}
                          onChange={(e) => setGuarantorName(e.target.value)}
                          placeholder="Ej: Juan Pérez González"
                          className="w-full py-2 px-3 text-sm bg-background border border-border rounded-xl text-foreground focus:ring-2 focus:ring-primary/20"
                        />
                      </div>

                      <div className="space-y-1.5">
                        <label className="text-xs font-semibold text-foreground">RUT del Aval</label>
                        <input
                          type="text"
                          value={guarantorRut}
                          onChange={(e) => setGuarantorRut(e.target.value)}
                          placeholder="Ej: 12.345.678-9"
                          className="w-full py-2 px-3 text-sm bg-background border border-border rounded-xl text-foreground focus:ring-2 focus:ring-primary/20"
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                      <div className="space-y-1.5">
                        <label className="text-xs font-semibold text-foreground">Relación con Arrendatario</label>
                        <input
                          type="text"
                          value={guarantorRelation}
                          onChange={(e) => setGuarantorRelation(e.target.value)}
                          placeholder="Ej: Aval, Cónyuge, Padre..."
                          className="w-full py-2 px-3 text-sm bg-background border border-border rounded-xl text-foreground focus:ring-2 focus:ring-primary/20"
                        />
                      </div>

                      <div className="space-y-1.5">
                        <label className="text-xs font-semibold text-foreground">Teléfono Contacto</label>
                        <input
                          type="text"
                          value={guarantorPhone}
                          onChange={(e) => setGuarantorPhone(e.target.value)}
                          placeholder="+56 9 8765 4321"
                          className="w-full py-2 px-3 text-sm bg-background border border-border rounded-xl text-foreground focus:ring-2 focus:ring-primary/20"
                        />
                      </div>

                      <div className="space-y-1.5">
                        <label className="text-xs font-semibold text-foreground">Correo Contacto</label>
                        <input
                          type="email"
                          value={guarantorEmail}
                          onChange={(e) => setGuarantorEmail(e.target.value)}
                          placeholder="aval@correo.cl"
                          className="w-full py-2 px-3 text-sm bg-background border border-border rounded-xl text-foreground focus:ring-2 focus:ring-primary/20"
                        />
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {/* TAB 3: VALORES Y CONDICIONES */}
              {activeTab === 'valores' && (
                <div className="space-y-6">
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                    <DatePickerField
                      label="Fecha de Contrato (Inicio)"
                      value={contractDate}
                      onChange={setContractDate}
                      placeholder="DD/MM/AAAA"
                    />

                    <DatePickerField
                      label="Fecha Término (Pactada)"
                      value={contractEndDate}
                      onChange={setContractEndDate}
                      placeholder="DD/MM/AAAA"
                    />

                    <ComboboxCustom
                      label="Período de Renovación"
                      value={renewalPeriod}
                      onChange={setRenewalPeriod}
                      options={RENEWAL_OPTIONS}
                      placeholder="Selecciona período..."
                    />

                    <div className="space-y-1.5">
                      <label className="text-xs font-semibold text-foreground flex items-center justify-between">
                        <span>Aviso Término (Leasity)</span>
                        <span className="text-[10px] text-amber-600 dark:text-amber-400 font-bold">+5d holgura</span>
                      </label>
                      <select
                        value={noticeDays}
                        onChange={(e) => setNoticeDays(Number(e.target.value))}
                        className="w-full py-2 px-3 text-xs bg-background border border-border rounded-xl text-foreground font-semibold focus:ring-2 focus:ring-primary/20 cursor-pointer"
                      >
                        <option value={30}>30 días (Alerta a los 35d)</option>
                        <option value={60}>60 días (Alerta a los 65d)</option>
                        <option value={90}>90 días (Alerta a los 95d)</option>
                        <option value={120}>120 días (Alerta a los 125d)</option>
                      </select>
                      <span className="text-[10px] text-muted-foreground block leading-tight">
                        Aviso contractual pactado
                      </span>
                    </div>

                    <ComboboxCustom
                      label="Estado de la Propiedad"
                      value={status}
                      onChange={setStatus}
                      options={STATUS_OPTIONS}
                      placeholder="Selecciona estado..."
                    />

                    <div className="space-y-1.5">
                      <label className="text-xs font-semibold text-foreground">Tipo de Reajuste</label>
                      <select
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
                        className="w-full py-2 px-3 text-xs bg-background border border-border rounded-xl text-foreground font-semibold focus:ring-2 focus:ring-primary/20 cursor-pointer"
                      >
                        <option value="">-- Sin definir --</option>
                        {ADJUSTMENT_TYPE_OPTIONS.map((t) => (
                          <option key={t.value} value={t.value}>
                            {t.label}
                          </option>
                        ))}
                      </select>
                      <span className="text-[10px] text-muted-foreground block leading-tight">
                        Categoriza este contrato en el módulo de Reajustes
                      </span>
                    </div>

                    <div className="space-y-1.5">
                      <label className="text-xs font-semibold text-foreground">Frecuencia de Reajuste</label>
                      <select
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
                        className="w-full py-2 px-3 text-xs bg-background border border-border rounded-xl text-foreground font-semibold focus:ring-2 focus:ring-primary/20 cursor-pointer"
                      >
                        <option value="">-- Sin definir --</option>
                        {ADJUSTMENT_FREQUENCIES.map((f) => (
                          <option key={f} value={f}>
                            {f}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="space-y-1.5">
                      <label className="text-xs font-semibold text-foreground">Día Límite de Pago</label>
                      <input
                        type="number"
                        min={1}
                        max={31}
                        value={paymentDueDay}
                        onChange={(e) => setPaymentDueDay(e.target.value)}
                        placeholder="Ej: 5"
                        className="w-full py-2 px-3 text-sm bg-background border border-border rounded-xl text-foreground focus:ring-2 focus:ring-primary/20"
                      />
                    </div>
                  </div>

                  {/* Checkbox Prórroga Automática */}
                  <div className="flex items-center gap-2 p-3 rounded-xl bg-muted/40 border border-border">
                    <input
                      type="checkbox"
                      id="autoRenewalCheckbox"
                      checked={autoRenewal}
                      onChange={(e) => setAutoRenewal(e.target.checked)}
                      className="w-4 h-4 rounded border-border text-primary focus:ring-primary/20 cursor-pointer"
                    />
                    <label htmlFor="autoRenewalCheckbox" className="text-xs font-bold text-foreground cursor-pointer select-none">
                      <span>Renovación Automática / Prórroga Tácita Sucesiva</span>
                      <span className="block text-[11px] font-normal text-muted-foreground mt-0.5">
                        Si está activo, el contrato se prorroga automáticamente por cada período cumplido y entra en alerta &ldquo;Por Vencer&rdquo; {noticeDays + 5} días antes del término de cada ciclo ({noticeDays} días contractuales + 5 días de holgura operativa).
                      </span>
                    </label>
                  </div>

                  {/* Valores Financieros */}
                  <div className="bg-muted/20 p-4 rounded-2xl border border-border space-y-4">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold uppercase tracking-wider text-primary">
                        Valores de Arriendo y Reajustes
                      </span>
                      <button
                        type="button"
                        onClick={handleRecalculate}
                        className="text-xs font-semibold text-primary hover:underline cursor-pointer"
                      >
                        ⚡ Calcular Reajuste y Total
                      </button>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-4">
                      <div className="space-y-1.5">
                        <label className="text-xs font-semibold text-foreground">Arriendo 2026 / Base ($)</label>
                        <div className="relative">
                          <span className="absolute left-3 top-1/2 -translate-y-1/2 text-sm font-semibold text-muted-foreground select-none">$</span>
                          <input
                            type="text"
                            inputMode="numeric"
                            value={baseRent}
                            onChange={(e) => setBaseRent(formatClpInput(e.target.value))}
                            placeholder="0"
                            className="w-full py-2 pl-7 pr-3 text-sm tabular-nums bg-background border border-border rounded-xl text-foreground font-semibold focus:ring-2 focus:ring-primary/20"
                          />
                        </div>
                      </div>

                      <div className="space-y-1.5">
                        <label className="text-xs font-semibold text-foreground">% Reajuste (ej: 0.03 = 3%)</label>
                        <input
                          type="number"
                          step="0.0001"
                          value={adjustmentPercent}
                          onChange={(e) => setAdjustmentPercent(e.target.value)}
                          className="w-full py-2 px-3 text-sm bg-background border border-border rounded-xl text-foreground focus:ring-2 focus:ring-primary/20"
                        />
                      </div>

                      <div className="space-y-1.5">
                        <label className="text-xs font-semibold text-foreground">Monto Reajuste ($)</label>
                        <div className="relative">
                          <span className="absolute left-3 top-1/2 -translate-y-1/2 text-sm font-semibold text-muted-foreground select-none">$</span>
                          <input
                            type="text"
                            inputMode="numeric"
                            value={adjustmentAmount}
                            onChange={(e) => setAdjustmentAmount(formatClpInput(e.target.value))}
                            placeholder="0"
                            className="w-full py-2 pl-7 pr-3 text-sm tabular-nums bg-background border border-border rounded-xl text-foreground focus:ring-2 focus:ring-primary/20"
                          />
                        </div>
                      </div>

                      <div className="space-y-1.5">
                        <label className="text-xs font-semibold text-foreground">Total Arriendo / Valor T ($)</label>
                        <div className="relative">
                          <span className="absolute left-3 top-1/2 -translate-y-1/2 text-sm font-black text-primary select-none">$</span>
                          <input
                            type="text"
                            inputMode="numeric"
                            value={totalRent}
                            onChange={(e) => setTotalRent(formatClpInput(e.target.value))}
                            placeholder="0"
                            className="w-full py-2 pl-7 pr-3 text-sm tabular-nums bg-primary/10 border border-primary/30 rounded-xl text-primary font-black focus:ring-2 focus:ring-primary/20"
                          />
                        </div>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-4 pt-2 border-t border-border">
                      <div className="space-y-1.5">
                        <label className="text-xs font-semibold text-foreground">Monto Garantía ($)</label>
                        <div className="relative">
                          <span className="absolute left-3 top-1/2 -translate-y-1/2 text-sm font-semibold text-muted-foreground select-none">$</span>
                          <input
                            type="text"
                            inputMode="numeric"
                            value={guaranteeAmount}
                            onChange={(e) => setGuaranteeAmount(formatClpInput(e.target.value))}
                            placeholder="Opcional"
                            className="w-full py-2 pl-7 pr-3 text-sm tabular-nums bg-background border border-border rounded-xl text-foreground focus:ring-2 focus:ring-primary/20"
                          />
                        </div>
                      </div>

                      <div className="space-y-1.5">
                        <label className="text-xs font-semibold text-foreground">Gastos Comunes Cargo ($)</label>
                        <div className="relative">
                          <span className="absolute left-3 top-1/2 -translate-y-1/2 text-sm font-semibold text-muted-foreground select-none">$</span>
                          <input
                            type="text"
                            inputMode="numeric"
                            value={expensesCharge}
                            onChange={(e) => setExpensesCharge(formatClpInput(e.target.value))}
                            placeholder="Opcional"
                            className="w-full py-2 pl-7 pr-3 text-sm tabular-nums bg-background border border-border rounded-xl text-foreground focus:ring-2 focus:ring-primary/20"
                          />
                        </div>
                      </div>

                      <div className="space-y-1.5">
                        <label className="text-xs font-semibold text-foreground">Gastos Comunes Abono ($)</label>
                        <div className="relative">
                          <span className="absolute left-3 top-1/2 -translate-y-1/2 text-sm font-semibold text-muted-foreground select-none">$</span>
                          <input
                            type="text"
                            inputMode="numeric"
                            value={expensesPayment}
                            onChange={(e) => setExpensesPayment(formatClpInput(e.target.value))}
                            placeholder="Opcional"
                            className="w-full py-2 pl-7 pr-3 text-sm tabular-nums bg-background border border-border rounded-xl text-foreground focus:ring-2 focus:ring-primary/20"
                          />
                        </div>
                      </div>

                      <div className="space-y-1.5">
                        <label className="text-xs font-semibold text-foreground">Arriendo Anterior / 20252 ($)</label>
                        <div className="relative">
                          <span className="absolute left-3 top-1/2 -translate-y-1/2 text-sm font-semibold text-muted-foreground select-none">$</span>
                          <input
                            type="text"
                            inputMode="numeric"
                            value={previousRent}
                            onChange={(e) => setPreviousRent(formatClpInput(e.target.value))}
                            placeholder="Opcional"
                            className="w-full py-2 pl-7 pr-3 text-sm tabular-nums bg-background border border-border rounded-xl text-foreground focus:ring-2 focus:ring-primary/20"
                          />
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {/* Control de Auditoría Física (visible en todas las pestañas) */}
              <div
                className={`p-3.5 rounded-2xl border space-y-2.5 transition-colors ${
                  isAudited
                    ? 'bg-emerald-500/10 border-emerald-500/30'
                    : 'bg-muted/25 border-border'
                }`}
              >
                <div className="flex flex-col sm:flex-row sm:items-center gap-3">
                  <label className="inline-flex items-center gap-2.5 cursor-pointer select-none shrink-0">
                    <input
                      type="checkbox"
                      checked={isAudited}
                      onChange={(e) => setIsAudited(e.target.checked)}
                      className="w-4 h-4 rounded border-border text-emerald-600 focus:ring-emerald-500/30 cursor-pointer"
                    />
                    <span className="text-xs font-bold text-foreground flex items-center gap-1.5">
                      <ClipboardCheck className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                      <span>Marcar contrato como Revisado / Auditado contra físico</span>
                    </span>
                  </label>

                  <input
                    type="text"
                    value={auditNotes}
                    onChange={(e) => setAuditNotes(e.target.value)}
                    placeholder="Nota rápida de auditoría (opcional: ej. OK, falta anexo...)"
                    className="flex-1 py-1.5 px-3 text-xs bg-background border border-border rounded-xl text-foreground focus:ring-2 focus:ring-primary/20"
                  />
                </div>
              </div>

              {/* Footer del Modal en Edición */}
              <div className="pt-4 border-t border-border flex flex-wrap items-center justify-between gap-3">
                <button
                  type="button"
                  onClick={() => {
                    if (isEditing) {
                      resetDraftRefsFromContract(contract)
                      setMode('view')
                    } else {
                      onClose()
                    }
                  }}
                  className="px-4 py-2 text-sm font-semibold text-muted-foreground hover:text-foreground transition-colors cursor-pointer"
                >
                  {isEditing ? 'Cancelar y Volver a Ficha' : 'Cancelar'}
                </button>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="submit"
                    disabled={isSaving}
                    className="inline-flex items-center gap-2 px-5 py-2.5 bg-primary/10 text-primary border border-primary/30 font-bold text-xs sm:text-sm rounded-xl hover:bg-primary/20 transition-all cursor-pointer disabled:opacity-50"
                  >
                    <Save className="w-4 h-4" />
                    <span>{isSaving ? 'Guardando...' : (isEditing ? 'Guardar Cambios' : 'Crear Propiedad')}</span>
                  </button>

                  {isEditing && onSaveAndNext && totalCount && (currentIndex ?? 0) < totalCount - 1 && (
                    <button
                      type="button"
                      disabled={isSaving}
                      onClick={() => performSave(true)}
                      className="inline-flex items-center gap-1.5 px-5 py-2.5 bg-primary text-primary-foreground font-bold text-xs sm:text-sm rounded-xl hover:bg-primary/90 transition-all shadow-md cursor-pointer disabled:opacity-50"
                    >
                      <span>{isSaving ? 'Guardando...' : 'Guardar y Siguiente'}</span>
                      <ChevronRight className="w-4 h-4" />
                    </button>
                  )}
                </div>
              </div>
            </form>
          </>
        )}

      </div>

      {/* Modal de Vista Previa / PDF de Orden de Trabajo vinculada */}
      {previewWorkOrder && (
        <WorkOrderPreviewModal
          order={previewWorkOrder}
          onClose={() => setPreviewWorkOrder(null)}
        />
      )}
    </div>
  )
}
