'use client'

import React, { useMemo, useState } from 'react'
import Link from 'next/link'
import {
  Mail,
  Search,
  CheckCircle2,
  AlertCircle,
  Edit2,
  Check,
  X,
  FileText,
  Send,
  Loader2,
  Building,
  Phone,
  ShieldCheck,
  RotateCcw,
  Save,
  Copy,
  Plus,
  Trash2,
  UploadCloud,
  Star,
  FlaskConical,
  Rocket,
  Receipt,
  TrendingUp,
  Briefcase,
  Users,
  ExternalLink,
} from 'lucide-react'
import { createClient } from '@/utils/supabase/client'
import {
  assignContractManagementCompany,
  bulkAssignManagementCompany,
  deleteManagementCompany,
  saveEmailConfig,
  saveManagementCompany,
  sendTestEmailAction,
  setDefaultManagementCompany,
  updateTenantContact,
} from '@/app/admin/correos/actions'
import {
  DEFAULT_EMAIL_CONFIG,
  EmailConfigData,
  FALLBACK_MANAGEMENT_COMPANY,
  ManagementCompanyInfo,
} from '@/lib/email-config-types'
import { buildVoucherEmail } from '@/lib/voucher-email-template'
import { buildReajusteEmail } from '@/lib/reajuste-email-template'

export interface TenantContractItem {
  id: string
  building: string
  unitNumber: string
  propertyType: string
  status: string
  tenantName: string
  tenantRut: string | null
  tenantPhone: string | null
  tenantEmail: string | null
  managementCompanyId: string | null
  company: {
    id: string
    code: string
    name: string
  } | null
}

interface CorreosManagerProps {
  initialContracts: TenantContractItem[]
  initialConfig?: EmailConfigData
  initialManagementCompanies?: ManagementCompanyInfo[]
}

type MainTab = 'administraciones' | 'directorio' | 'plantillas' | 'configuracion'
type TemplateKind = 'voucher' | 'reajuste'

const VOUCHER_VARS = [
  { tag: '{ARRENDATARIO}', label: 'Arrendatario' },
  { tag: '{EDIFICIO}', label: 'Edificio' },
  { tag: '{UNIDAD}', label: 'Unidad' },
  { tag: '{MES}', label: 'Mes' },
  { tag: '{ANO}', label: 'Año' },
  { tag: '{MONTO}', label: 'Monto' },
  { tag: '{RECIBO}', label: 'N° Recibo' },
  { tag: '{FECHA}', label: 'Fecha Pago' },
  { tag: '{ADMINISTRACION}', label: 'Administración' },
]

const REAJUSTE_VARS = [
  { tag: '{ARRENDATARIO}', label: 'Arrendatario' },
  { tag: '{EDIFICIO}', label: 'Edificio' },
  { tag: '{UNIDAD}', label: 'Unidad' },
  { tag: '{PERIODO}', label: 'Período' },
  { tag: '{FECHA}', label: 'Fecha Vigencia' },
  { tag: '{TASA}', label: 'Tasa Aplicada' },
  { tag: '{TASA_BASE}', label: 'Tasa Base' },
  { tag: '{MESES}', label: 'Meses (Proporcional)' },
  { tag: '{MONTO_ANTERIOR}', label: 'Canon Anterior' },
  { tag: '{MONTO_REAJUSTE}', label: 'Monto Reajuste' },
  { tag: '{NUEVO_MONTO}', label: 'Nuevo Canon' },
  { tag: '{ADMINISTRACION}', label: 'Administración' },
]

export function CorreosManager({
  initialContracts,
  initialConfig,
  initialManagementCompanies = [],
}: CorreosManagerProps) {
  const [contracts, setContracts] = useState<TenantContractItem[]>(initialContracts)
  const [managementCompanies, setManagementCompanies] = useState<ManagementCompanyInfo[]>(
    initialManagementCompanies
  )
  const [config, setConfig] = useState<EmailConfigData>(initialConfig || DEFAULT_EMAIL_CONFIG)

  const [activeTab, setActiveTab] = useState<MainTab>('administraciones')
  const [templateKind, setTemplateKind] = useState<TemplateKind>('voucher')
  const [previewReajusteProportional, setPreviewReajusteProportional] = useState(false)

  // Administración seleccionada para previsualizar correos
  const [previewMgmtId, setPreviewMgmtId] = useState<string>(
    initialManagementCompanies.find((m) => m.isDefault)?.id ||
      initialManagementCompanies[0]?.id ||
      ''
  )

  // Feedback banner
  const [feedback, setFeedback] = useState<{ text: string; type: 'success' | 'error' } | null>(null)
  const [copiedVar, setCopiedVar] = useState<string | null>(null)

  // Modal de creación / edición de Administración
  const [editingMgmt, setEditingMgmt] = useState<ManagementCompanyInfo | null>(null)
  const [isMgmtModalOpen, setIsMgmtModalOpen] = useState(false)
  const [mgmtName, setMgmtName] = useState('')
  const [mgmtRut, setMgmtRut] = useState('')
  const [mgmtEmail, setMgmtEmail] = useState('')
  const [mgmtPhone, setMgmtPhone] = useState('')
  const [mgmtAddress, setMgmtAddress] = useState('')
  const [mgmtLogoUrl, setMgmtLogoUrl] = useState('')
  const [mgmtIsDefault, setMgmtIsDefault] = useState(false)
  const [isSavingMgmt, setIsSavingMgmt] = useState(false)
  const [isUploadingLogo, setIsUploadingLogo] = useState(false)

  // Filtros y selección en Asignación / Directorio
  const [searchTerm, setSearchTerm] = useState('')
  const [filterEmailStatus, setFilterEmailStatus] = useState<'todos' | 'con_correo' | 'sin_correo'>('todos')
  const [filterMgmtId, setFilterMgmtId] = useState<string>('TODAS')
  const [filterBuilding, setFilterBuilding] = useState<string>('TODOS')
  const [selectedContractIds, setSelectedContractIds] = useState<Set<string>>(new Set())
  const [bulkTargetMgmtId, setBulkTargetMgmtId] = useState<string>(
    initialManagementCompanies[0]?.id || ''
  )
  const [isBulkAssigning, setIsBulkAssigning] = useState(false)
  const [assigningRowId, setAssigningRowId] = useState<string | null>(null)

  // Edición inline de correo/teléfono en directorio
  const [editingContactId, setEditingContactId] = useState<string | null>(null)
  const [editEmail, setEditEmail] = useState('')
  const [editPhone, setEditPhone] = useState('')
  const [isSavingContact, setIsSavingContact] = useState(false)

  // Guardado de plantillas / modo envío
  const [isSavingConfig, setIsSavingConfig] = useState(false)
  const [isSendingTest, setIsSendingTest] = useState(false)

  function showMessage(text: string, type: 'success' | 'error' = 'success') {
    setFeedback({ text, type })
  }

  const defaultManagement = useMemo(
    () =>
      managementCompanies.find((m) => m.isDefault) ||
      managementCompanies[0] ||
      FALLBACK_MANAGEMENT_COMPANY,
    [managementCompanies]
  )

  const managementMap = useMemo(() => {
    const map = new Map<string, ManagementCompanyInfo>()
    for (const m of managementCompanies) map.set(m.id, m)
    return map
  }, [managementCompanies])

  // Conteo en vivo de contratos por administración
  const assignmentCounts = useMemo(() => {
    const counts = new Map<string, number>()
    let unassigned = 0
    for (const c of contracts) {
      if (c.managementCompanyId && managementMap.has(c.managementCompanyId)) {
        counts.set(c.managementCompanyId, (counts.get(c.managementCompanyId) || 0) + 1)
      } else {
        unassigned++
      }
    }
    return { counts, unassigned }
  }, [contracts, managementMap])

  const buildings = useMemo(() => {
    const set = new Set<string>()
    for (const c of contracts) if (c.building) set.add(c.building)
    return Array.from(set).sort()
  }, [contracts])

  const filteredContracts = useMemo(() => {
    const q = searchTerm.trim().toLowerCase()
    return contracts.filter((c) => {
      const hasEmail = Boolean(c.tenantEmail && c.tenantEmail.trim())
      if (filterEmailStatus === 'con_correo' && !hasEmail) return false
      if (filterEmailStatus === 'sin_correo' && hasEmail) return false

      if (filterMgmtId === 'SIN_ASIGNAR' && c.managementCompanyId) return false
      if (filterMgmtId !== 'TODAS' && filterMgmtId !== 'SIN_ASIGNAR' && c.managementCompanyId !== filterMgmtId) {
        return false
      }

      if (filterBuilding !== 'TODOS' && c.building !== filterBuilding) return false

      if (q) {
        const hay = `${c.building} ${c.unitNumber} ${c.tenantName} ${c.tenantRut || ''} ${c.tenantEmail || ''} ${c.company?.name || ''} ${c.company?.code || ''}`.toLowerCase()
        if (!hay.includes(q)) return false
      }
      return true
    })
  }, [contracts, filterEmailStatus, filterMgmtId, filterBuilding, searchTerm])

  // Administración activa en vista previa
  const previewManagement = useMemo(() => {
    return (
      managementCompanies.find((m) => m.id === previewMgmtId) ||
      defaultManagement
    )
  }, [managementCompanies, previewMgmtId, defaultManagement])

  // HTML en vivo de la vista previa (exactamente igual al que se envía por SMTP)
  const liveEmailPreview = useMemo(() => {
    if (templateKind === 'reajuste') {
      const rate = previewReajusteProportional ? 1.5 : 3
      const prevRent = 500000
      const delta = Math.round(prevRent * (rate / 100))
      return buildReajusteEmail({
        config,
        management: previewManagement,
        tenantName: 'Inés Urrutia Pinto',
        tenantEmail: 'cliente@ejemplo.cl',
        building: 'LIBERTADOR',
        unitNumber: 'D-201',
        periodLabel: 'Enero 2027',
        effectiveDate: '2027-01-01',
        previousRent: prevRent,
        adjustmentAmount: delta,
        newRent: prevRent + delta,
        appliedRate: rate,
        baseRate: 3,
        ruleApplied: previewReajusteProportional ? 'Proporcional (3m → 1.5%)' : 'Completa (3%)',
        monthsElapsed: previewReajusteProportional ? 3 : 12,
        isTestMode: config.isTestMode,
        testEmailTarget: config.testEmail,
      })
    }

    return buildVoucherEmail({
      config,
      management: previewManagement,
      receiptNumber: '540',
      tenantName: 'Inés Urrutia Pinto',
      tenantEmail: 'cliente@ejemplo.cl',
      building: 'LIBERTADOR',
      unitNumber: 'D-201',
      month: 'Noviembre',
      year: 2026,
      totalAmount: 303773,
      paymentDate: new Date().toLocaleDateString('es-CL'),
      isTestMode: config.isTestMode,
      testEmailTarget: config.testEmail,
    })
  }, [templateKind, previewReajusteProportional, config, previewManagement])

  // ============================================================================
  // HANDLERS: ADMINISTRACIONES
  // ============================================================================
  function openCreateMgmtModal() {
    setEditingMgmt(null)
    setMgmtName('')
    setMgmtRut('')
    setMgmtEmail('')
    setMgmtPhone('')
    setMgmtAddress('')
    setMgmtLogoUrl('')
    setMgmtIsDefault(managementCompanies.length === 0)
    setIsMgmtModalOpen(true)
  }

  function openEditMgmtModal(m: ManagementCompanyInfo) {
    setEditingMgmt(m)
    setMgmtName(m.name)
    setMgmtRut(m.rut || '')
    setMgmtEmail(m.email || '')
    setMgmtPhone(m.phone || '')
    setMgmtAddress(m.address || '')
    setMgmtLogoUrl(m.logoUrl || '')
    setMgmtIsDefault(m.isDefault)
    setIsMgmtModalOpen(true)
  }

  async function handleLogoFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    if (!file) return

    if (!file.type.startsWith('image/')) {
      showMessage('Selecciona un archivo de imagen válido (PNG, JPG o WebP)', 'error')
      return
    }
    if (file.size > 2 * 1024 * 1024) {
      showMessage('El logo no debe superar los 2 MB', 'error')
      return
    }

    setIsUploadingLogo(true)
    try {
      const supabase = createClient()
      const ext = file.name.split('.').pop()?.toLowerCase() || 'png'
      const safeExt = ['png', 'jpg', 'jpeg', 'webp'].includes(ext) ? ext : 'png'
      const randomHash = Math.random().toString(36).substring(2, 10)
      const filePath = `logos/${randomHash}_${Date.now()}.${safeExt}`

      const { error } = await supabase.storage
        .from('properties')
        .upload(filePath, file, {
          cacheControl: '31536000',
          upsert: true,
          contentType: file.type || `image/${safeExt}`,
        })

      if (error) {
        showMessage(`Error al subir el logo: ${error.message}`, 'error')
      } else {
        const { data: pub } = supabase.storage.from('properties').getPublicUrl(filePath)
        if (pub?.publicUrl) {
          setMgmtLogoUrl(pub.publicUrl)
          showMessage('Logo subido correctamente')
        }
      }
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Error subiendo logo'
      showMessage(msg, 'error')
    } finally {
      setIsUploadingLogo(false)
      e.target.value = ''
    }
  }

  async function handleSaveMgmt(e: React.FormEvent) {
    e.preventDefault()
    if (!mgmtName.trim()) {
      showMessage('El nombre de la administración es obligatorio', 'error')
      return
    }

    setIsSavingMgmt(true)
    const res = await saveManagementCompany({
      id: editingMgmt?.id,
      name: mgmtName,
      rut: mgmtRut,
      logoUrl: mgmtLogoUrl,
      email: mgmtEmail,
      phone: mgmtPhone,
      address: mgmtAddress,
      isDefault: mgmtIsDefault,
    })
    setIsSavingMgmt(false)

    if (res?.error || !res?.company) {
      showMessage(res?.error || 'Error al guardar la administración', 'error')
      return
    }

    const saved = res.company
    setManagementCompanies((prev) => {
      const withoutTarget = prev
        .filter((item) => item.id !== saved.id)
        .map((item) => (saved.isDefault ? { ...item, isDefault: false } : item))
      return [...withoutTarget, saved].sort((a, b) => {
        if (a.isDefault !== b.isDefault) return a.isDefault ? -1 : 1
        return a.name.localeCompare(b.name)
      })
    })

    if (!previewMgmtId) setPreviewMgmtId(saved.id)
    if (!bulkTargetMgmtId) setBulkTargetMgmtId(saved.id)

    setIsMgmtModalOpen(false)
    showMessage(
      editingMgmt
        ? `Administración "${saved.name}" actualizada`
        : `Administración "${saved.name}" creada`
    )
  }

  async function handleSetDefaultMgmt(id: string, name: string) {
    const res = await setDefaultManagementCompany(id)
    if (res?.error) {
      showMessage(res.error, 'error')
      return
    }
    setManagementCompanies((prev) =>
      prev
        .map((m) => ({ ...m, isDefault: m.id === id }))
        .sort((a, b) => {
          if (a.isDefault !== b.isDefault) return a.isDefault ? -1 : 1
          return a.name.localeCompare(b.name)
        })
    )
    showMessage(`"${name}" marcada como administración predeterminada`)
  }

  async function handleDeleteMgmt(m: ManagementCompanyInfo) {
    const count = assignmentCounts.counts.get(m.id) || 0
    const warn =
      count > 0
        ? `Tiene ${count} arriendo(s) asignado(s), que quedarán sin asignación explícita (usarán la predeterminada).`
        : 'No tiene arriendos asignados.'
    if (!confirm(`¿Eliminar la administración "${m.name}"? ${warn}`)) return

    const res = await deleteManagementCompany(m.id)
    if (res?.error) {
      showMessage(res.error, 'error')
      return
    }

    setManagementCompanies((prev) => prev.filter((item) => item.id !== m.id))
    setContracts((prev) =>
      prev.map((c) => (c.managementCompanyId === m.id ? { ...c, managementCompanyId: null } : c))
    )
    showMessage(`Administración "${m.name}" eliminada`)
  }

  // ============================================================================
  // HANDLERS: ASIGNACIÓN Y DIRECTORIO
  // ============================================================================
  async function handleAssignRow(contractId: string, nextMgmtId: string) {
    setAssigningRowId(contractId)
    const val = nextMgmtId || null
    const res = await assignContractManagementCompany(contractId, val)
    setAssigningRowId(null)

    if (res?.error) {
      showMessage(res.error, 'error')
      return
    }

    setContracts((prev) =>
      prev.map((c) => (c.id === contractId ? { ...c, managementCompanyId: val } : c))
    )
    const name = val ? managementMap.get(val)?.name : 'Sin asignar'
    showMessage(`Arriendo asignado a: ${name}`)
  }

  async function handleBulkAssign() {
    if (selectedContractIds.size === 0) return
    setIsBulkAssigning(true)
    const ids = Array.from(selectedContractIds)
    const targetVal = bulkTargetMgmtId === '__CLEAR__' ? null : bulkTargetMgmtId || null
    const res = await bulkAssignManagementCompany(ids, targetVal)
    setIsBulkAssigning(false)

    if (res?.error) {
      showMessage(res.error, 'error')
      return
    }

    setContracts((prev) =>
      prev.map((c) =>
        selectedContractIds.has(c.id) ? { ...c, managementCompanyId: targetVal } : c
      )
    )
    setSelectedContractIds(new Set())
    const label = targetVal ? managementMap.get(targetVal)?.name || 'Administración' : 'Sin asignar'
    showMessage(`${res.count || ids.length} arriendo(s) asignado(s) a "${label}"`)
  }

  function toggleSelectContract(id: string) {
    setSelectedContractIds((prev) => {
      const next = new Set(prev)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
  }

  function toggleSelectAllFiltered() {
    const ids = filteredContracts.map((c) => c.id)
    const allSelected = ids.length > 0 && ids.every((id) => selectedContractIds.has(id))
    setSelectedContractIds(allSelected ? new Set() : new Set(ids))
  }

  async function handleSaveTenantContact(contractId: string) {
    setIsSavingContact(true)
    const res = await updateTenantContact(contractId, {
      tenantEmail: editEmail,
      tenantPhone: editPhone,
    })
    setIsSavingContact(false)

    if (res?.error) {
      showMessage(res.error, 'error')
      return
    }

    setContracts((prev) =>
      prev.map((c) =>
        c.id === contractId
          ? {
              ...c,
              tenantEmail: editEmail.trim() ? editEmail.trim().toLowerCase() : null,
              tenantPhone: editPhone.trim() ? editPhone.trim() : null,
            }
          : c
      )
    )
    setEditingContactId(null)
    showMessage('Datos de contacto del arrendatario actualizados')
  }

  // ============================================================================
  // HANDLERS: PLANTILLAS Y MODO DE ENVÍO
  // ============================================================================
  async function handleSaveConfig(patch?: Partial<EmailConfigData>) {
    setIsSavingConfig(true)
    const nextPayload = patch ? { ...config, ...patch } : config
    const res = await saveEmailConfig(nextPayload)
    setIsSavingConfig(false)

    if (!res.success || !res.config) {
      showMessage(res.error || 'Error al guardar la configuración', 'error')
      return
    }

    setConfig(res.config)
    showMessage('Configuración de notificaciones guardada')
  }

  async function handleSendTestEmail() {
    const target = config.testEmail?.trim() || 'administracion@sunrisechile.cl'
    setIsSendingTest(true)
    const siteOrigin = typeof window !== 'undefined' ? window.location.origin : undefined
    const res = await sendTestEmailAction(target, {
      templateType: templateKind,
      managementCompanyId: previewManagement.id !== 'default-fallback' ? previewManagement.id : null,
      siteOrigin,
    })
    setIsSendingTest(false)

    if (res?.error) {
      showMessage(res.error, 'error')
    } else {
      showMessage(res?.message || `Correo de prueba enviado a ${target}`)
    }
  }

  function copyVar(tag: string) {
    if (navigator?.clipboard) {
      navigator.clipboard.writeText(tag)
      setCopiedVar(tag)
      setTimeout(() => setCopiedVar(null), 1500)
    }
  }

  const totalWithEmail = useMemo(
    () => contracts.filter((c) => Boolean(c.tenantEmail?.trim())).length,
    [contracts]
  )

  return (
    <div className="space-y-6">
      {/* ============================================================ */}
      {/* 1. CABECERA UNIFICADA DE NOTIFICACIONES */}
      {/* ============================================================ */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-2xl bg-primary/10 text-primary flex items-center justify-center shrink-0">
            <Mail className="w-5 h-5" />
          </div>
          <div>
            <h1 className="text-xl sm:text-2xl font-black tracking-tight text-foreground">
              Notificaciones
            </h1>
            <p className="text-xs text-muted-foreground">
              Centro unificado de correos para Vouchers y Reajustes, empresas administradoras y asignación de arriendos.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <span
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold border ${
              config.isTestMode
                ? 'bg-amber-500/10 text-amber-700 dark:text-amber-300 border-amber-500/30'
                : 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border-emerald-500/30'
            }`}
          >
            {config.isTestMode ? (
              <>
                <FlaskConical className="w-3.5 h-3.5" />
                <span>Modo Prueba ({config.testEmail})</span>
              </>
            ) : (
              <>
                <Rocket className="w-3.5 h-3.5" />
                <span>Modo Producción (Arrendatarios)</span>
              </>
            )}
          </span>

          <Link
            href="/admin/vouchers"
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold bg-card border border-border hover:bg-muted text-foreground transition-colors"
          >
            <Receipt className="w-3.5 h-3.5 text-muted-foreground" />
            <span>Ir a Vouchers</span>
            <ExternalLink className="w-3 h-3 text-muted-foreground" />
          </Link>

          <Link
            href="/admin/reajustes"
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold bg-card border border-border hover:bg-muted text-foreground transition-colors"
          >
            <TrendingUp className="w-3.5 h-3.5 text-muted-foreground" />
            <span>Ir a Reajustes</span>
            <ExternalLink className="w-3 h-3 text-muted-foreground" />
          </Link>
        </div>
      </div>

      {/* Feedback Banner */}
      {feedback && (
        <div
          className={`flex items-center justify-between gap-3 px-4 py-3 rounded-2xl border text-xs font-semibold ${
            feedback.type === 'error'
              ? 'bg-destructive/10 border-destructive/30 text-destructive'
              : 'bg-emerald-500/10 border-emerald-500/30 text-emerald-700 dark:text-emerald-300'
          }`}
        >
          <div className="flex items-center gap-2">
            {feedback.type === 'error' ? (
              <AlertCircle className="w-4 h-4 shrink-0" />
            ) : (
              <CheckCircle2 className="w-4 h-4 shrink-0" />
            )}
            <span>{feedback.text}</span>
          </div>
          <button
            type="button"
            onClick={() => setFeedback(null)}
            className="p-1 rounded-lg hover:bg-black/5 cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* ============================================================ */}
      {/* 2. PESTAÑAS PRINCIPALES */}
      {/* ============================================================ */}
      <div className="flex flex-wrap items-center gap-1.5 border-b border-border pb-3">
        {(
          [
            {
              id: 'administraciones',
              label: 'Administraciones',
              icon: Briefcase,
              badge: String(managementCompanies.length),
            },
            {
              id: 'directorio',
              label: 'Asignación y Directorio',
              icon: Users,
              badge:
                assignmentCounts.unassigned > 0
                  ? `${assignmentCounts.unassigned} sin asignar`
                  : `${contracts.length}`,
            },
            {
              id: 'plantillas',
              label: 'Plantillas (Vouchers y Reajustes)',
              icon: FileText,
              badge: '2',
            },
            {
              id: 'configuracion',
              label: 'Modo de Envío',
              icon: ShieldCheck,
              badge: config.isTestMode ? 'Prueba' : 'Prod',
            },
          ] as const
        ).map((tab) => {
          const Icon = tab.icon
          const isActive = activeTab === tab.id
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                isActive
                  ? 'bg-foreground text-background shadow-xs'
                  : 'bg-card border border-border text-muted-foreground hover:text-foreground'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              <span>{tab.label}</span>
              <span
                className={`px-1.5 py-0.5 rounded-md text-[10px] font-black ${
                  isActive ? 'bg-background/20 text-background' : 'bg-muted text-foreground'
                }`}
              >
                {tab.badge}
              </span>
            </button>
          )
        })}
      </div>

      {/* ============================================================ */}
      {/* TAB 1: ADMINISTRACIONES (EMPRESAS ADMINISTRADORAS) */}
      {/* ============================================================ */}
      {activeTab === 'administraciones' && (
        <div className="space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h2 className="text-sm font-black text-foreground">
                Empresas Administradoras (NyS, Sunrise, Candy...)
              </h2>
              <p className="text-xs text-muted-foreground">
                Define el logo, nombre, RUT y datos de contacto que aparecerán en el encabezado y pie de los correos (Vouchers y Reajustes) y en los recibos PDF.
              </p>
            </div>
            <button
              type="button"
              onClick={openCreateMgmtModal}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-primary hover:bg-primary/90 text-primary-foreground text-xs font-bold shadow-xs cursor-pointer shrink-0"
            >
              <Plus className="w-4 h-4" />
              <span>Nueva Administración</span>
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {managementCompanies.map((m) => {
              const count = assignmentCounts.counts.get(m.id) || 0
              return (
                <div
                  key={m.id}
                  className={`bg-card border rounded-2xl p-5 flex flex-col justify-between gap-4 shadow-2xs transition-all ${
                    m.isDefault ? 'border-primary/40 ring-1 ring-primary/15' : 'border-border'
                  }`}
                >
                  <div className="space-y-3">
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="w-12 h-12 rounded-xl border border-border bg-white flex items-center justify-center overflow-hidden shrink-0 p-1.5">
                          {m.logoUrl ? (
                            <img
                              src={m.logoUrl}
                              alt={m.name}
                              className="w-full h-full object-contain"
                            />
                          ) : (
                            <Building className="w-5 h-5 text-zinc-400" />
                          )}
                        </div>
                        <div className="min-w-0">
                          <h3 className="font-black text-sm text-foreground leading-snug truncate">
                            {m.name}
                          </h3>
                          <span className="text-[11px] font-mono text-muted-foreground block">
                            {m.rut ? `RUT: ${m.rut}` : 'Sin RUT registrado'}
                          </span>
                        </div>
                      </div>

                      {m.isDefault && (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-primary/10 text-primary border border-primary/25 shrink-0">
                          <Star className="w-2.5 h-2.5 fill-current" />
                          <span>Base</span>
                        </span>
                      )}
                    </div>

                    {/* Bloque de contacto */}
                    <div className="p-3 rounded-xl bg-muted/30 border border-border/70 space-y-1.5 text-xs">
                      <div className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                        Contacto visible en correos y recibos
                      </div>
                      <div className="flex items-center gap-2 text-foreground">
                        <Mail className="w-3.5 h-3.5 text-muted-foreground shrink-0" />
                        <span className="truncate font-medium">
                          {m.email || <span className="text-muted-foreground italic">Sin correo</span>}
                        </span>
                      </div>
                      <div className="flex items-center gap-2 text-foreground">
                        <Phone className="w-3.5 h-3.5 text-muted-foreground shrink-0" />
                        <span className="font-medium">
                          {m.phone || <span className="text-muted-foreground italic">Sin celular</span>}
                        </span>
                      </div>
                      {m.address && (
                        <div className="text-[11px] text-muted-foreground pt-0.5 truncate">
                          {m.address}
                        </div>
                      )}
                    </div>
                  </div>

                  <div className="pt-3 border-t border-border flex items-center justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setFilterMgmtId(m.id)
                        setActiveTab('directorio')
                      }}
                      className="text-[11px] font-bold text-primary hover:underline cursor-pointer"
                    >
                      {count} arriendo(s) asignado(s)
                    </button>

                    <div className="flex items-center gap-1">
                      {!m.isDefault && (
                        <button
                          type="button"
                          onClick={() => handleSetDefaultMgmt(m.id, m.name)}
                          className="p-1.5 rounded-lg text-muted-foreground hover:text-amber-600 hover:bg-amber-500/10 transition-colors cursor-pointer"
                          title="Marcar como administración predeterminada"
                        >
                          <Star className="w-3.5 h-3.5" />
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => openEditMgmtModal(m)}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-background border border-border hover:bg-muted text-xs font-semibold text-foreground cursor-pointer"
                      >
                        <Edit2 className="w-3 h-3" />
                        <span>Editar</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteMgmt(m)}
                        className="p-1.5 rounded-lg text-muted-foreground hover:text-destructive hover:bg-destructive/10 transition-colors cursor-pointer"
                        title="Eliminar administración"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                </div>
              )
            })}
          </div>
        </div>
      )}

      {/* ============================================================ */}
      {/* TAB 2: ASIGNACIÓN DE ADMINISTRACIÓN Y DIRECTORIO */}
      {/* ============================================================ */}
      {activeTab === 'directorio' && (
        <div className="space-y-4">
          {/* Resumen compacto */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            <div className="bg-card border border-border rounded-2xl p-3.5">
              <span className="text-[11px] text-muted-foreground font-semibold block">Total Arriendos</span>
              <strong className="text-xl font-black text-foreground tabular-nums">{contracts.length}</strong>
            </div>
            <div className="bg-card border border-border rounded-2xl p-3.5">
              <span className="text-[11px] text-muted-foreground font-semibold block">Con Administración</span>
              <strong className="text-xl font-black text-emerald-600 dark:text-emerald-400 tabular-nums">
                {contracts.length - assignmentCounts.unassigned}
              </strong>
            </div>
            <div className="bg-card border border-border rounded-2xl p-3.5">
              <span className="text-[11px] text-muted-foreground font-semibold block">Sin Asignar</span>
              <strong className="text-xl font-black text-amber-600 dark:text-amber-400 tabular-nums">
                {assignmentCounts.unassigned}
              </strong>
            </div>
            <div className="bg-card border border-border rounded-2xl p-3.5">
              <span className="text-[11px] text-muted-foreground font-semibold block">Con Correo Válido</span>
              <strong className="text-xl font-black text-foreground tabular-nums">
                {totalWithEmail} / {contracts.length}
              </strong>
            </div>
          </div>

          {/* Filtros */}
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative flex-1 min-w-[220px] max-w-sm">
              <Search className="w-4 h-4 text-muted-foreground absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="Buscar propiedad, arrendatario, correo..."
                className="w-full py-2 pl-9 pr-3 text-xs bg-card border border-border rounded-xl text-foreground"
              />
            </div>

            <select
              value={filterMgmtId}
              onChange={(e) => {
                setFilterMgmtId(e.target.value)
                setSelectedContractIds(new Set())
              }}
              className="py-2 px-3 text-xs bg-card border border-border rounded-xl text-foreground font-semibold cursor-pointer"
            >
              <option value="TODAS">Todas las Administraciones</option>
              <option value="SIN_ASIGNAR">Sin asignar ({assignmentCounts.unassigned})</option>
              {managementCompanies.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.name} ({assignmentCounts.counts.get(m.id) || 0})
                </option>
              ))}
            </select>

            <select
              value={filterBuilding}
              onChange={(e) => {
                setFilterBuilding(e.target.value)
                setSelectedContractIds(new Set())
              }}
              className="py-2 px-3 text-xs bg-card border border-border rounded-xl text-foreground cursor-pointer"
            >
              <option value="TODOS">Todos los Edificios</option>
              {buildings.map((b) => (
                <option key={b} value={b}>
                  {b}
                </option>
              ))}
            </select>

            <select
              value={filterEmailStatus}
              onChange={(e) => setFilterEmailStatus(e.target.value as 'todos' | 'con_correo' | 'sin_correo')}
              className="py-2 px-3 text-xs bg-card border border-border rounded-xl text-foreground cursor-pointer"
            >
              <option value="todos">Todos los correos</option>
              <option value="con_correo">Solo con correo</option>
              <option value="sin_correo">Sin correo registrado</option>
            </select>
          </div>

          {/* Barra de asignación masiva */}
          {selectedContractIds.size > 0 && (
            <div className="p-3.5 rounded-2xl bg-primary/10 border border-primary/30 flex flex-wrap items-center justify-between gap-3">
              <span className="text-xs font-bold text-foreground">
                {selectedContractIds.size} arriendo(s) seleccionado(s)
              </span>
              <div className="flex flex-wrap items-center gap-2">
                <select
                  value={bulkTargetMgmtId}
                  onChange={(e) => setBulkTargetMgmtId(e.target.value)}
                  className="py-1.5 px-3 text-xs font-semibold bg-background border border-border rounded-xl text-foreground cursor-pointer"
                >
                  {managementCompanies.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.name}
                    </option>
                  ))}
                  <option value="__CLEAR__">Quitar asignación</option>
                </select>
                <button
                  type="button"
                  disabled={isBulkAssigning}
                  onClick={handleBulkAssign}
                  className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-xl bg-primary hover:bg-primary/90 text-primary-foreground text-xs font-bold cursor-pointer disabled:opacity-50"
                >
                  {isBulkAssigning ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Check className="w-3.5 h-3.5" />
                  )}
                  <span>Asignar seleccionados</span>
                </button>
                <button
                  type="button"
                  onClick={() => setSelectedContractIds(new Set())}
                  className="text-xs font-semibold text-muted-foreground hover:text-foreground px-2 cursor-pointer"
                >
                  Cancelar
                </button>
              </div>
            </div>
          )}

          {/* Tabla */}
          <div className="bg-card border border-border rounded-2xl overflow-hidden shadow-2xs">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-muted/35 text-muted-foreground uppercase tracking-wider text-[10px] font-bold border-b border-border">
                  <tr>
                    <th className="py-3 px-3 w-10 text-center">
                      <input
                        type="checkbox"
                        checked={
                          filteredContracts.length > 0 &&
                          filteredContracts.every((c) => selectedContractIds.has(c.id))
                        }
                        onChange={toggleSelectAllFiltered}
                        className="w-4 h-4 rounded border-border text-primary cursor-pointer"
                      />
                    </th>
                    <th className="py-3 px-3">Propiedad / Propietario</th>
                    <th className="py-3 px-3">Arrendatario</th>
                    <th className="py-3 px-3">Empresa Administradora</th>
                    <th className="py-3 px-3">Correo y Teléfono</th>
                    <th className="py-3 px-3 text-right">Contacto</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {filteredContracts.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="py-10 text-center text-muted-foreground">
                        No hay arriendos que coincidan con el filtro.
                      </td>
                    </tr>
                  ) : (
                    filteredContracts.map((c) => {
                      const isEditing = editingContactId === c.id
                      return (
                        <tr key={c.id} className="hover:bg-muted/15 transition-colors">
                          <td className="py-3 px-3 text-center">
                            <input
                              type="checkbox"
                              checked={selectedContractIds.has(c.id)}
                              onChange={() => toggleSelectContract(c.id)}
                              className="w-4 h-4 rounded border-border text-primary cursor-pointer"
                            />
                          </td>
                          <td className="py-3 px-3">
                            <div className="font-bold text-foreground">
                              {c.building}
                              {c.unitNumber ? ` — ${c.unitNumber}` : ''}
                            </div>
                            <div className="text-[11px] text-muted-foreground">
                              Dueño: {c.company?.name || 'Sin asignar'} · {c.status}
                            </div>
                          </td>
                          <td className="py-3 px-3">
                            <div className="font-semibold text-foreground">{c.tenantName}</div>
                            {c.tenantRut && (
                              <div className="text-[11px] font-mono text-muted-foreground">
                                {c.tenantRut}
                              </div>
                            )}
                          </td>
                          <td className="py-3 px-3">
                            <select
                              value={c.managementCompanyId || ''}
                              disabled={assigningRowId === c.id}
                              onChange={(e) => handleAssignRow(c.id, e.target.value)}
                              className={`py-1.5 px-2.5 text-[11px] font-bold rounded-lg border cursor-pointer disabled:opacity-50 ${
                                c.managementCompanyId
                                  ? 'bg-background border-border text-foreground'
                                  : 'bg-amber-500/5 border-amber-500/30 text-amber-700 dark:text-amber-300'
                              }`}
                            >
                              <option value="">Sin asignar (usa {defaultManagement.name.split(' ')[0]})</option>
                              {managementCompanies.map((m) => (
                                <option key={m.id} value={m.id}>
                                  {m.name}
                                </option>
                              ))}
                            </select>
                          </td>
                          <td className="py-3 px-3">
                            {isEditing ? (
                              <div className="space-y-1.5 min-w-[200px]">
                                <input
                                  type="email"
                                  value={editEmail}
                                  onChange={(e) => setEditEmail(e.target.value)}
                                  placeholder="correo@ejemplo.cl"
                                  className="w-full py-1 px-2 text-xs bg-background border border-border rounded-lg text-foreground"
                                />
                                <input
                                  type="text"
                                  value={editPhone}
                                  onChange={(e) => setEditPhone(e.target.value)}
                                  placeholder="+56 9 ..."
                                  className="w-full py-1 px-2 text-xs bg-background border border-border rounded-lg text-foreground"
                                />
                              </div>
                            ) : (
                              <div className="space-y-0.5">
                                <div
                                  className={
                                    c.tenantEmail
                                      ? 'font-medium text-foreground'
                                      : 'text-amber-600 dark:text-amber-400 italic'
                                  }
                                >
                                  {c.tenantEmail || 'Sin correo'}
                                </div>
                                <div className="text-[11px] text-muted-foreground">
                                  {c.tenantPhone || 'Sin teléfono'}
                                </div>
                              </div>
                            )}
                          </td>
                          <td className="py-3 px-3 text-right">
                            {isEditing ? (
                              <div className="inline-flex items-center gap-1">
                                <button
                                  type="button"
                                  disabled={isSavingContact}
                                  onClick={() => handleSaveTenantContact(c.id)}
                                  className="p-1.5 rounded-lg bg-emerald-600 text-white hover:bg-emerald-700 cursor-pointer disabled:opacity-50"
                                  title="Guardar"
                                >
                                  {isSavingContact ? (
                                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                                  ) : (
                                    <Check className="w-3.5 h-3.5" />
                                  )}
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setEditingContactId(null)}
                                  className="p-1.5 rounded-lg bg-muted text-muted-foreground hover:text-foreground cursor-pointer"
                                  title="Cancelar"
                                >
                                  <X className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            ) : (
                              <button
                                type="button"
                                onClick={() => {
                                  setEditingContactId(c.id)
                                  setEditEmail(c.tenantEmail || '')
                                  setEditPhone(c.tenantPhone || '')
                                }}
                                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-background border border-border hover:bg-muted text-[11px] font-semibold text-foreground cursor-pointer"
                              >
                                <Edit2 className="w-3 h-3" />
                                <span>Editar</span>
                              </button>
                            )}
                          </td>
                        </tr>
                      )
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* ============================================================ */}
      {/* TAB 3: PLANTILLAS UNIFICADAS (VOUCHERS + REAJUSTES) */}
      {/* ============================================================ */}
      {activeTab === 'plantillas' && (
        <div className="space-y-5">
          {/* Selector interno: Vouchers vs Reajustes */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="inline-flex rounded-2xl bg-card border border-border p-1">
              <button
                type="button"
                onClick={() => setTemplateKind('voucher')}
                className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                  templateKind === 'voucher'
                    ? 'bg-primary text-primary-foreground shadow-xs'
                    : 'text-muted-foreground hover:text-foreground'
                }`}
              >
                <Receipt className="w-3.5 h-3.5" />
                <span>Correo de Vouchers / Recibos</span>
              </button>
              <button
                type="button"
                onClick={() => setTemplateKind('reajuste')}
                className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                  templateKind === 'reajuste'
                    ? 'bg-primary text-primary-foreground shadow-xs'
                    : 'text-muted-foreground hover:text-foreground'
                }`}
              >
                <TrendingUp className="w-3.5 h-3.5" />
                <span>Correo de Reajustes</span>
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setConfig(DEFAULT_EMAIL_CONFIG)}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold bg-card border border-border text-muted-foreground hover:text-foreground cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Restaurar textos</span>
              </button>
              <button
                type="button"
                disabled={isSavingConfig}
                onClick={() => handleSaveConfig()}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold bg-primary hover:bg-primary/90 text-primary-foreground shadow-xs cursor-pointer disabled:opacity-50"
              >
                {isSavingConfig ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Save className="w-3.5 h-3.5" />
                )}
                <span>Guardar Plantillas</span>
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            {/* Editor de textos */}
            <div className="lg:col-span-5 bg-card border border-border rounded-2xl p-5 space-y-4">
              <div>
                <h3 className="text-xs font-black uppercase tracking-wider text-foreground">
                  {templateKind === 'voucher'
                    ? 'Textos del Correo de Vouchers'
                    : 'Textos del Correo de Reajustes'}
                </h3>
                <p className="text-[11px] text-muted-foreground mt-0.5">
                  El encabezado, logo, RUT y bloque de contacto se completan automáticamente según la Administración asignada al arriendo.
                </p>
              </div>

              {/* Variables copiables */}
              <div className="space-y-1.5">
                <span className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                  Variables disponibles (clic para copiar)
                </span>
                <div className="flex flex-wrap gap-1.5">
                  {(templateKind === 'voucher' ? VOUCHER_VARS : REAJUSTE_VARS).map((v) => (
                    <button
                      key={v.tag}
                      type="button"
                      onClick={() => copyVar(v.tag)}
                      className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-muted/60 hover:bg-primary/10 border border-border text-[10px] font-mono font-bold text-foreground cursor-pointer"
                      title={`Copiar ${v.tag}`}
                    >
                      <span>{v.tag}</span>
                      {copiedVar === v.tag ? (
                        <Check className="w-2.5 h-2.5 text-emerald-600" />
                      ) : (
                        <Copy className="w-2.5 h-2.5 text-muted-foreground" />
                      )}
                    </button>
                  ))}
                </div>
              </div>

              {templateKind === 'voucher' ? (
                <div className="space-y-3">
                  <div className="space-y-1">
                    <label className="text-xs font-semibold text-foreground">Asunto</label>
                    <input
                      type="text"
                      value={config.subject}
                      onChange={(e) => setConfig({ ...config, subject: e.target.value })}
                      className="w-full py-2 px-3 text-xs bg-background border border-border rounded-xl text-foreground"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-xs font-semibold text-foreground">Subtítulo del encabezado</label>
                    <input
                      type="text"
                      value={config.companySubtitle}
                      onChange={(e) => setConfig({ ...config, companySubtitle: e.target.value })}
                      className="w-full py-2 px-3 text-xs bg-background border border-border rounded-xl text-foreground"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-xs font-semibold text-foreground">Mensaje introductorio</label>
                    <textarea
                      rows={4}
                      value={config.introMessage}
                      onChange={(e) => setConfig({ ...config, introMessage: e.target.value })}
                      className="w-full py-2 px-3 text-xs bg-background border border-border rounded-xl text-foreground"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-xs font-semibold text-foreground">Nota al pie</label>
                    <textarea
                      rows={2}
                      value={config.footerNote}
                      onChange={(e) => setConfig({ ...config, footerNote: e.target.value })}
                      className="w-full py-2 px-3 text-xs bg-background border border-border rounded-xl text-foreground"
                    />
                  </div>
                </div>
              ) : (
                <div className="space-y-3">
                  <div className="space-y-1">
                    <label className="text-xs font-semibold text-foreground">Asunto</label>
                    <input
                      type="text"
                      value={config.reajusteSubject}
                      onChange={(e) => setConfig({ ...config, reajusteSubject: e.target.value })}
                      className="w-full py-2 px-3 text-xs bg-background border border-border rounded-xl text-foreground"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-xs font-semibold text-foreground">Subtítulo del encabezado</label>
                    <input
                      type="text"
                      value={config.reajusteSubtitle}
                      onChange={(e) => setConfig({ ...config, reajusteSubtitle: e.target.value })}
                      className="w-full py-2 px-3 text-xs bg-background border border-border rounded-xl text-foreground"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-xs font-semibold text-foreground">
                      Mensaje (Tasa completa)
                    </label>
                    <textarea
                      rows={3}
                      value={config.reajusteIntro}
                      onChange={(e) => setConfig({ ...config, reajusteIntro: e.target.value })}
                      className="w-full py-2 px-3 text-xs bg-background border border-border rounded-xl text-foreground"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-xs font-semibold text-foreground">
                      Mensaje (Tasa proporcional &gt;2 y &lt;6 meses)
                    </label>
                    <textarea
                      rows={3}
                      value={config.reajusteProportionalIntro}
                      onChange={(e) =>
                        setConfig({ ...config, reajusteProportionalIntro: e.target.value })
                      }
                      className="w-full py-2 px-3 text-xs bg-background border border-border rounded-xl text-foreground"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-xs font-semibold text-foreground">Nota al pie</label>
                    <textarea
                      rows={2}
                      value={config.reajusteFooterNote}
                      onChange={(e) => setConfig({ ...config, reajusteFooterNote: e.target.value })}
                      className="w-full py-2 px-3 text-xs bg-background border border-border rounded-xl text-foreground"
                    />
                  </div>
                </div>
              )}
            </div>

            {/* Vista previa en vivo por Administración */}
            <div className="lg:col-span-7 bg-card border border-border rounded-2xl overflow-hidden flex flex-col">
              <div className="px-4 py-3 border-b border-border bg-muted/25 flex flex-wrap items-center justify-between gap-2 text-xs">
                <div className="flex items-center gap-2">
                  <span className="font-bold text-muted-foreground">Previsualizar como:</span>
                  <select
                    value={previewMgmtId}
                    onChange={(e) => setPreviewMgmtId(e.target.value)}
                    className="py-1.5 px-2.5 text-xs font-bold bg-background border border-border rounded-xl text-foreground cursor-pointer"
                  >
                    {managementCompanies.map((m) => (
                      <option key={m.id} value={m.id}>
                        {m.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="flex items-center gap-2">
                  {templateKind === 'reajuste' && (
                    <label className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-muted-foreground cursor-pointer">
                      <input
                        type="checkbox"
                        checked={previewReajusteProportional}
                        onChange={(e) => setPreviewReajusteProportional(e.target.checked)}
                        className="w-3.5 h-3.5 rounded border-border text-primary cursor-pointer"
                      />
                      <span>Ejemplo proporcional</span>
                    </label>
                  )}

                  <button
                    type="button"
                    disabled={isSendingTest}
                    onClick={handleSendTestEmail}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-amber-500 hover:bg-amber-600 text-white text-xs font-bold cursor-pointer disabled:opacity-50"
                  >
                    {isSendingTest ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <Send className="w-3.5 h-3.5" />
                    )}
                    <span>Enviar prueba</span>
                  </button>
                </div>
              </div>

              <div className="px-4 py-2 bg-background border-b border-border text-xs">
                <span className="text-muted-foreground font-semibold mr-2">Asunto:</span>
                <strong className="text-foreground">{liveEmailPreview.subject}</strong>
              </div>

              <div className="flex-1 bg-zinc-100">
                <iframe
                  title="Vista previa del correo"
                  srcDoc={liveEmailPreview.html}
                  className="w-full h-[540px] border-0 bg-zinc-100"
                />
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ============================================================ */}
      {/* TAB 4: MODO DE ENVÍO (PRUEBA vs PRODUCCIÓN) */}
      {/* ============================================================ */}
      {activeTab === 'configuracion' && (
        <div className="max-w-2xl bg-card border border-border rounded-2xl p-6 space-y-5">
          <div>
            <h2 className="text-base font-black text-foreground">
              Modo de Envío Global (Vouchers y Reajustes)
            </h2>
            <p className="text-xs text-muted-foreground mt-1">
              Controla si los envíos salen hacia la casilla interna de pruebas o directamente a los correos registrados de cada arrendatario. Se utiliza la misma cuenta SMTP configurada, aplicando el nombre y correo de respuesta (`Reply-To`) de la Administración asignada a cada arriendo.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <button
              type="button"
              onClick={() => handleSaveConfig({ isTestMode: true })}
              className={`p-4 rounded-2xl border text-left transition-all cursor-pointer ${
                config.isTestMode
                  ? 'bg-amber-500/10 border-amber-500 ring-2 ring-amber-500/20'
                  : 'bg-background border-border hover:bg-muted/40'
              }`}
            >
              <div className="flex items-center gap-2 text-xs font-black text-foreground">
                <FlaskConical className="w-4 h-4 text-amber-500" />
                <span>Modo Prueba</span>
              </div>
              <p className="text-[11px] text-muted-foreground mt-1">
                Todos los correos (Vouchers y Reajustes) se redirigen a la casilla de pruebas.
              </p>
            </button>

            <button
              type="button"
              onClick={() => handleSaveConfig({ isTestMode: false })}
              className={`p-4 rounded-2xl border text-left transition-all cursor-pointer ${
                !config.isTestMode
                  ? 'bg-emerald-500/10 border-emerald-500 ring-2 ring-emerald-500/20'
                  : 'bg-background border-border hover:bg-muted/40'
              }`}
            >
              <div className="flex items-center gap-2 text-xs font-black text-foreground">
                <Rocket className="w-4 h-4 text-emerald-600" />
                <span>Modo Producción</span>
              </div>
              <p className="text-[11px] text-muted-foreground mt-1">
                Envía directamente al correo registrado de cada arrendatario (omite los sin correo).
              </p>
            </button>
          </div>

          <div className="space-y-1.5 pt-2 border-t border-border">
            <label className="text-xs font-bold text-foreground">
              Casilla de recepción en Modo Prueba
            </label>
            <div className="flex gap-2">
              <input
                type="email"
                value={config.testEmail}
                onChange={(e) => setConfig({ ...config, testEmail: e.target.value })}
                placeholder="administracion@sunrisechile.cl"
                className="flex-1 py-2 px-3 text-xs font-mono bg-background border border-border rounded-xl text-foreground"
              />
              <button
                type="button"
                disabled={isSavingConfig}
                onClick={() => handleSaveConfig({ testEmail: config.testEmail })}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-foreground hover:bg-foreground/90 text-background text-xs font-bold cursor-pointer disabled:opacity-50"
              >
                {isSavingConfig ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Save className="w-3.5 h-3.5" />
                )}
                <span>Guardar</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ============================================================ */}
      {/* MODAL CREAR / EDITAR ADMINISTRACIÓN */}
      {/* ============================================================ */}
      {isMgmtModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div
            className="fixed inset-0 bg-black/60"
            aria-hidden="true"
            onClick={() => !isSavingMgmt && setIsMgmtModalOpen(false)}
          />
          <form
            onSubmit={handleSaveMgmt}
            className="relative z-10 bg-card border border-border rounded-3xl w-full max-w-lg overflow-hidden shadow-2xl"
          >
            <div className="px-6 py-4 border-b border-border flex items-center justify-between">
              <h2 className="text-base font-black text-foreground">
                {editingMgmt ? 'Editar Administración' : 'Nueva Administración'}
              </h2>
              <button
                type="button"
                onClick={() => setIsMgmtModalOpen(false)}
                className="p-1.5 rounded-full hover:bg-muted text-muted-foreground cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-6 space-y-4 max-h-[75vh] overflow-y-auto">
              {/* Logo */}
              <div className="space-y-2">
                <label className="text-xs font-bold text-foreground block">
                  Logo de la Administración
                </label>
                <div className="flex items-center gap-4">
                  <div className="w-16 h-16 rounded-2xl border border-border bg-white flex items-center justify-center overflow-hidden p-1.5 shrink-0">
                    {mgmtLogoUrl ? (
                      <img
                        src={mgmtLogoUrl}
                        alt="Logo"
                        className="w-full h-full object-contain"
                      />
                    ) : (
                      <Building className="w-6 h-6 text-zinc-400" />
                    )}
                  </div>
                  <div className="flex-1 space-y-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-primary/10 hover:bg-primary/20 text-primary border border-primary/25 text-xs font-bold cursor-pointer">
                        {isUploadingLogo ? (
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        ) : (
                          <UploadCloud className="w-3.5 h-3.5" />
                        )}
                        <span>{isUploadingLogo ? 'Subiendo...' : 'Subir Logo (PNG/JPG)'}</span>
                        <input
                          type="file"
                          accept="image/png,image/jpeg,image/webp"
                          onChange={handleLogoFileChange}
                          className="hidden"
                          disabled={isUploadingLogo}
                        />
                      </label>
                      {mgmtLogoUrl && (
                        <button
                          type="button"
                          onClick={() => setMgmtLogoUrl('')}
                          className="text-[11px] font-semibold text-muted-foreground hover:text-destructive cursor-pointer"
                        >
                          Quitar logo
                        </button>
                      )}
                    </div>
                    <input
                      type="text"
                      value={mgmtLogoUrl}
                      onChange={(e) => setMgmtLogoUrl(e.target.value)}
                      placeholder="O pega URL del logo (ej: /logo-nys.png)"
                      className="w-full py-1.5 px-2.5 text-[11px] bg-background border border-border rounded-lg text-foreground"
                    />
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1 sm:col-span-2">
                  <label className="text-xs font-semibold text-foreground">Nombre *</label>
                  <input
                    type="text"
                    required
                    value={mgmtName}
                    onChange={(e) => setMgmtName(e.target.value)}
                    placeholder="Ej: Administración Sunrise"
                    className="w-full py-2 px-3 text-sm bg-background border border-border rounded-xl text-foreground font-semibold"
                  />
                </div>

                <div className="space-y-1 sm:col-span-2">
                  <label className="text-xs font-semibold text-foreground">RUT</label>
                  <input
                    type="text"
                    value={mgmtRut}
                    onChange={(e) => setMgmtRut(e.target.value)}
                    placeholder="Ej: 76.123.456-7"
                    className="w-full py-2 px-3 text-sm bg-background border border-border rounded-xl text-foreground font-mono"
                  />
                </div>
              </div>

              {/* Apartado de contacto */}
              <div className="p-3.5 rounded-2xl bg-muted/25 border border-border space-y-3">
                <span className="text-[11px] font-bold uppercase tracking-wider text-primary block">
                  Apartado de Contacto
                </span>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="space-y-1">
                    <label className="text-xs font-semibold text-foreground">Correo de Contacto</label>
                    <input
                      type="email"
                      value={mgmtEmail}
                      onChange={(e) => setMgmtEmail(e.target.value)}
                      placeholder="administracion@sunrisechile.cl"
                      className="w-full py-2 px-3 text-xs bg-background border border-border rounded-xl text-foreground"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-xs font-semibold text-foreground">Número de Celular</label>
                    <input
                      type="text"
                      value={mgmtPhone}
                      onChange={(e) => setMgmtPhone(e.target.value)}
                      placeholder="+56 9 9885 9496"
                      className="w-full py-2 px-3 text-xs bg-background border border-border rounded-xl text-foreground"
                    />
                  </div>
                  <div className="space-y-1 sm:col-span-2">
                    <label className="text-xs font-semibold text-foreground">Dirección (opcional)</label>
                    <input
                      type="text"
                      value={mgmtAddress}
                      onChange={(e) => setMgmtAddress(e.target.value)}
                      placeholder="1 Sur Nº885, Talca"
                      className="w-full py-2 px-3 text-xs bg-background border border-border rounded-xl text-foreground"
                    />
                  </div>
                </div>
              </div>

              <label className="inline-flex items-center gap-2 text-xs font-semibold text-foreground cursor-pointer">
                <input
                  type="checkbox"
                  checked={mgmtIsDefault}
                  onChange={(e) => setMgmtIsDefault(e.target.checked)}
                  className="w-4 h-4 rounded border-border text-primary cursor-pointer"
                />
                <span>Usar como administración predeterminada para arriendos sin asignar</span>
              </label>
            </div>

            <div className="px-6 py-4 border-t border-border bg-muted/20 flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setIsMgmtModalOpen(false)}
                className="px-4 py-2 text-xs font-semibold text-muted-foreground hover:text-foreground cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="submit"
                disabled={isSavingMgmt || isUploadingLogo}
                className="inline-flex items-center gap-1.5 px-5 py-2 rounded-xl bg-primary hover:bg-primary/90 text-primary-foreground text-xs font-bold shadow-xs cursor-pointer disabled:opacity-50"
              >
                {isSavingMgmt ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Save className="w-3.5 h-3.5" />
                )}
                <span>{isSavingMgmt ? 'Guardando...' : 'Guardar'}</span>
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  )
}
