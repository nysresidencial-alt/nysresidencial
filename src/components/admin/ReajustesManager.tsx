'use client'

import React, { useMemo, useState } from 'react'
import {
  TrendingUp,
  Search,
  ChevronDown,
  ChevronRight,
  Send,
  CheckCircle2,
  AlertCircle,
  Clock,
  FlaskConical,
  Rocket,
  Mail,
  Plus,
  RotateCcw,
  Loader2,
  X,
  Info,
  Building,
  Sparkles,
  Eye,
} from 'lucide-react'
import {
  AdjustmentCategory,
  calculateSemiannualRateAdjustment,
  formatClp,
  getClassificationCode,
  getDefaultSemiannualPeriod,
  getSemiannualPeriodOptions,
  IpcFrequency,
  normalizeAdjustmentCategory,
  normalizeIpcFrequency,
  normalizePercentToDisplay,
} from '@/lib/rent-adjustments'
import { buildReajusteEmail } from '@/lib/reajuste-email-template'
import {
  DEFAULT_EMAIL_CONFIG,
  EmailConfigData,
  FALLBACK_MANAGEMENT_COMPANY,
  ManagementCompanyInfo,
} from '@/lib/email-config-types'
import { formatDisplayDate } from '@/lib/contract-renewals'
import {
  applyManualRentAdjustment,
  applyMassiveRateAdjustments,
  revertRentAdjustment,
  updateContractAdjustmentType,
} from '@/app/admin/reajustes/actions'

export interface RentAdjustmentRecord {
  id: string
  contractId: string
  periodLabel: string
  effectiveDate: string
  adjustmentType: string
  mode: string
  ruleApplied: string
  monthsElapsed: number | null
  baseRate: number
  appliedRate: number
  previousRent: number
  adjustmentAmount: number
  newRent: number
  notes: string | null
  notifiedAt: string | null
  notifiedTo: string | null
  notifiedMode: string | null
  createdBy: string | null
  createdAt: string
}

export interface ReajusteContractItem {
  id: string
  companyId: string | null
  company: { id: string; code: string; name: string } | null
  managementCompanyId?: string | null
  managementCompany?: ManagementCompanyInfo | null
  building: string
  unitNumber: string
  propertyType: string
  contractDate: string | null
  tenantName: string
  tenantRut: string | null
  tenantEmail: string | null
  tenantPhone: string | null
  baseRent: number
  adjustmentType: string | null
  adjustmentFrequency: string | null
  adjustmentPercentage: number
  adjustmentAmount: number
  totalRent: number
  previousRent: number | null
  rentAdjustments: RentAdjustmentRecord[]
}

interface ReajustesManagerProps {
  initialContracts: ReajusteContractItem[]
  companies: { id: string; code: string; name: string }[]
  initialEmailConfig?: EmailConfigData
  managementCompanies?: ManagementCompanyInfo[]
}

type CategoryTab = 'Tasa' | 'Sin Definir' | 'IPC' | 'Otros'
type StatusFilter = 'TODOS' | 'PENDIENTES' | 'APLICADOS' | 'PROPORCIONALES' | 'EXENTOS'
type IpcFreqFilter = 'TODOS' | 'SEMESTRAL' | 'ANUAL' | 'SIN_DEFINIR'

const TEST_EMAIL = 'administracion@sunrisechile.cl'

const CATEGORY_SELECT_OPTIONS: { value: string; label: string }[] = [
  { value: '', label: 'Sin definir' },
  { value: 'Tasa', label: 'Por Tasa (Semestral)' },
  { value: 'IPC_SEMESTRAL', label: 'Por IPC — Semestral' },
  { value: 'IPC_ANUAL', label: 'Por IPC — Anual' },
  { value: 'UF', label: 'En UF' },
  { value: 'Sin Reajuste', label: 'Sin Reajuste' },
]

const CLASSIFICATION_LABELS: Record<string, string> = {
  Tasa: 'Por Tasa (Semestral)',
  IPC_SEMESTRAL: 'Por IPC — Semestral',
  IPC_ANUAL: 'Por IPC — Anual',
  IPC: 'Por IPC',
  UF: 'En UF',
  'Sin Reajuste': 'Sin Reajuste',
}

export function ReajustesManager({
  initialContracts,
  companies,
  initialEmailConfig,
  managementCompanies = [],
}: ReajustesManagerProps) {
  const periodOptions = useMemo(() => getSemiannualPeriodOptions(), [])
  const defaultPeriod = useMemo(() => getDefaultSemiannualPeriod(), [])
  const emailConfig = initialEmailConfig || DEFAULT_EMAIL_CONFIG
  const activeTestEmail = emailConfig.testEmail || TEST_EMAIL
  const defaultManagement = useMemo(
    () =>
      managementCompanies.find((m) => m.isDefault) ||
      managementCompanies[0] ||
      FALLBACK_MANAGEMENT_COMPANY,
    [managementCompanies]
  )

  const [contracts, setContracts] = useState<ReajusteContractItem[]>(initialContracts)
  const [selectedPeriodLabel, setSelectedPeriodLabel] = useState<string>(defaultPeriod.label)
  const [baseRateInput, setBaseRateInput] = useState<string>('3')

  // Pestaña activa y filtros
  const [activeTab, setActiveTab] = useState<CategoryTab>('Tasa')
  const [searchTerm, setSearchTerm] = useState('')
  const [filterCompany, setFilterCompany] = useState('TODAS')
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('TODOS')
  const [ipcFreqFilter, setIpcFreqFilter] = useState<IpcFreqFilter>('TODOS')

  // Modo de envío de correos (sincronizado con configuración global de Notificaciones)
  const [emailMode, setEmailMode] = useState<'PRUEBA' | 'PRODUCCION'>(
    emailConfig.isTestMode ? 'PRUEBA' : 'PRODUCCION'
  )

  // Vista previa de correo y envío de prueba directa
  const [isPreviewModalOpen, setIsPreviewModalOpen] = useState(false)
  const [previewSource, setPreviewSource] = useState<string>('SAMPLE_COMPLETA')
  const [previewMgmtOverrideId, setPreviewMgmtOverrideId] = useState<string>('')
  const [isSendingPreviewTest, setIsSendingPreviewTest] = useState(false)

  // Selección y despliegue
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set())
  const [expandedId, setExpandedId] = useState<string | null>(null)

  // Estados de carga y modales
  const [isMassiveModalOpen, setIsMassiveModalOpen] = useState(false)
  const [massiveNotes, setMassiveNotes] = useState('')
  const [isApplyingMassive, setIsApplyingMassive] = useState(false)

  const [isEmailModalOpen, setIsEmailModalOpen] = useState(false)
  const [isSendingEmails, setIsSendingEmails] = useState(false)
  const [sendingSingleId, setSendingSingleId] = useState<string | null>(null)
  const [updatingCategoryId, setUpdatingCategoryId] = useState<string | null>(null)
  const [revertingId, setRevertingId] = useState<string | null>(null)

  // Toast / banner de retroalimentación
  const [feedback, setFeedback] = useState<{
    type: 'success' | 'error' | 'info'
    text: string
  } | null>(null)

  const activePeriod = useMemo(() => {
    return (
      periodOptions.find((p) => p.label === selectedPeriodLabel) || {
        label: selectedPeriodLabel,
        effectiveDate: defaultPeriod.effectiveDate,
        semester: defaultPeriod.semester,
        year: defaultPeriod.year,
      }
    )
  }, [periodOptions, selectedPeriodLabel, defaultPeriod])

  const baseRatePercent = useMemo(() => {
    const parsed = parseFloat(baseRateInput.replace(',', '.'))
    return Number.isFinite(parsed) && parsed >= 0 ? parsed : 3
  }, [baseRateInput])

  function showFeedback(text: string, type: 'success' | 'error' | 'info' = 'success') {
    setFeedback({ text, type })
  }

  // Enriquecer cada contrato con su categoría normalizada, frecuencia IPC, estado en el período activo y cálculo automático
  const enrichedContracts = useMemo(() => {
    return contracts.map((c) => {
      const category = normalizeAdjustmentCategory(c.adjustmentType)
      const ipcFrequency: IpcFrequency =
        category === 'IPC'
          ? normalizeIpcFrequency(c.adjustmentType, c.adjustmentFrequency)
          : 'SIN_DEFINIR'
      const classificationCode = getClassificationCode(c.adjustmentType, c.adjustmentFrequency)
      const currentRent = Math.round(c.totalRent || c.baseRent || 0)
      const periodAdjustment =
        c.rentAdjustments.find(
          (adj) =>
            adj.periodLabel.trim().toLowerCase() === activePeriod.label.trim().toLowerCase()
        ) || null
      const latestAdjustment = c.rentAdjustments[0] || null
      const calc = calculateSemiannualRateAdjustment({
        contractDate: c.contractDate,
        effectiveDate: activePeriod.effectiveDate,
        currentRent,
        baseRatePercent,
      })
      return {
        ...c,
        category,
        ipcFrequency,
        classificationCode,
        currentRent,
        periodAdjustment,
        latestAdjustment,
        calc,
      }
    })
  }, [contracts, activePeriod, baseRatePercent])

  // Métricas específicas para contratos "Por IPC" (Semestral vs Anual)
  const ipcStats = useMemo(() => {
    let semestral = 0
    let anual = 0
    let sinDefinir = 0
    for (const c of enrichedContracts) {
      if (c.category !== 'IPC') continue
      if (c.ipcFrequency === 'SEMESTRAL') semestral++
      else if (c.ipcFrequency === 'ANUAL') anual++
      else sinDefinir++
    }
    return {
      total: semestral + anual + sinDefinir,
      semestral,
      anual,
      sinDefinir,
    }
  }, [enrichedContracts])

  // Contadores por pestaña de categoría
  const tabCounts = useMemo(() => {
    let tasa = 0
    let sinDefinir = 0
    let ipc = 0
    let otros = 0
    for (const c of enrichedContracts) {
      if (c.category === 'Tasa') tasa++
      else if (c.category === 'Sin Definir') sinDefinir++
      else if (c.category === 'IPC') ipc++
      else otros++
    }
    return { tasa, sinDefinir, ipc, otros }
  }, [enrichedContracts])

  // Métricas específicas para contratos "Por Tasa" en el período activo
  const tasaStats = useMemo(() => {
    const tasaItems = enrichedContracts.filter((c) => c.category === 'Tasa')
    let completaPending = 0
    let proporcionalPending = 0
    let exentoCount = 0
    let appliedCount = 0
    let notifiedCount = 0
    let totalIncreasePending = 0

    for (const c of tasaItems) {
      if (c.periodAdjustment) {
        appliedCount++
        if (c.periodAdjustment.notifiedAt) notifiedCount++
      } else if (!c.calc.eligible) {
        exentoCount++
      } else if (c.calc.rule === 'PROPORCIONAL') {
        proporcionalPending++
        totalIncreasePending += c.calc.adjustmentAmount
      } else {
        completaPending++
        totalIncreasePending += c.calc.adjustmentAmount
      }
    }

    return {
      total: tasaItems.length,
      completaPending,
      proporcionalPending,
      eligiblePending: completaPending + proporcionalPending,
      exentoCount,
      appliedCount,
      notifiedCount,
      totalIncreasePending,
    }
  }, [enrichedContracts])

  // Lista filtrada visible según pestaña + búsqueda + empresa + estado
  const filteredContracts = useMemo(() => {
    const term = searchTerm.trim().toLowerCase()
    return enrichedContracts.filter((c) => {
      if (activeTab === 'Tasa' && c.category !== 'Tasa') return false
      if (activeTab === 'Sin Definir' && c.category !== 'Sin Definir') return false
      if (activeTab === 'IPC' && c.category !== 'IPC') return false
      if (activeTab === 'Otros' && c.category !== 'UF' && c.category !== 'Sin Reajuste') {
        return false
      }

      if (filterCompany !== 'TODAS' && c.company?.code !== filterCompany) return false

      if (activeTab === 'Tasa' && statusFilter !== 'TODOS') {
        if (statusFilter === 'PENDIENTES' && (c.periodAdjustment || !c.calc.eligible)) return false
        if (statusFilter === 'APLICADOS' && !c.periodAdjustment) return false
        if (statusFilter === 'PROPORCIONALES' && (c.periodAdjustment || c.calc.rule !== 'PROPORCIONAL')) {
          return false
        }
        if (statusFilter === 'EXENTOS' && (c.periodAdjustment || c.calc.eligible)) return false
      }

      if (activeTab === 'IPC' && ipcFreqFilter !== 'TODOS') {
        if (c.ipcFrequency !== ipcFreqFilter) return false
      }

      if (term) {
        const hay = `${c.building} ${c.unitNumber} ${c.tenantName} ${c.tenantEmail || ''} ${c.company?.code || ''} ${c.company?.name || ''}`.toLowerCase()
        if (!hay.includes(term)) return false
      }

      return true
    })
  }, [enrichedContracts, activeTab, filterCompany, statusFilter, ipcFreqFilter, searchTerm])

  // Contratos elegibles para el reajuste masivo (si hay selección manual en "Por Tasa", usa los elegibles de la selección; si no, todos los elegibles de la vista filtrada)
  const massivePreview = useMemo(() => {
    const tasaPool = enrichedContracts.filter((c) => c.category === 'Tasa')
    const basePool =
      selectedIds.size > 0
        ? tasaPool.filter((c) => selectedIds.has(c.id))
        : filteredContracts.filter((c) => c.category === 'Tasa')

    const toApply = basePool.filter(
      (c) => !c.periodAdjustment && c.calc.eligible && c.currentRent > 0
    )
    const exempt = basePool.filter((c) => !c.periodAdjustment && !c.calc.eligible)
    const alreadyApplied = basePool.filter((c) => Boolean(c.periodAdjustment))

    return {
      toApply,
      exempt,
      alreadyApplied,
      totalDelta: toApply.reduce((sum, c) => sum + c.calc.adjustmentAmount, 0),
    }
  }, [enrichedContracts, filteredContracts, selectedIds])

  // Reajustes del período activo elegibles para notificación por correo
  const emailTargets = useMemo(() => {
    const withPeriodAdj = filteredContracts.filter((c) => Boolean(c.periodAdjustment))
    if (selectedIds.size > 0) {
      return withPeriodAdj.filter((c) => selectedIds.has(c.id))
    }
    // En Modo Prueba, exigimos selección explícita (como pidió el usuario: enviar manualmente el seleccionado)
    if (emailMode === 'PRUEBA') {
      return []
    }
    // En Modo Producción sin selección explícita, toma los pendientes de notificar en producción
    return withPeriodAdj.filter(
      (c) =>
        c.periodAdjustment &&
        !(c.periodAdjustment.notifiedAt && c.periodAdjustment.notifiedMode === 'PRODUCCION')
    )
  }, [filteredContracts, selectedIds, emailMode])

  function toggleSelect(id: string) {
    setSelectedIds((prev) => {
      const next = new Set(prev)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
  }

  function toggleSelectAllVisible() {
    const visibleIds = filteredContracts.map((c) => c.id)
    const allSelected = visibleIds.length > 0 && visibleIds.every((id) => selectedIds.has(id))
    if (allSelected) {
      setSelectedIds(new Set())
    } else {
      setSelectedIds(new Set(visibleIds))
    }
  }

  async function handleCategoryChange(contractId: string, nextType: string) {
    setUpdatingCategoryId(contractId)
    const res = await updateContractAdjustmentType(contractId, nextType || null)
    setUpdatingCategoryId(null)

    if (res?.error) {
      showFeedback(res.error, 'error')
      return
    }

    setContracts((prev) =>
      prev.map((c) =>
        c.id === contractId
          ? {
              ...c,
              adjustmentType: res.contract?.adjustmentType ?? (nextType || null),
              adjustmentFrequency: res.contract?.adjustmentFrequency ?? c.adjustmentFrequency,
            }
          : c
      )
    )
    showFeedback(
      nextType
        ? `Contrato categorizado como "${CLASSIFICATION_LABELS[nextType] || nextType}"`
        : 'Categoría de reajuste limpiada',
      'info'
    )
  }

  // Datos y HTML de la vista previa del correo
  const previewSamplePayload = useMemo(() => {
    if (previewSource === 'SAMPLE_PROPORCIONAL') {
      const rate = Math.round(((3 / 6) * baseRatePercent) * 100) / 100
      const prevRent = 450000
      const delta = Math.round(prevRent * (rate / 100))
      return {
        tenantName: 'María José Ahumada Barros',
        tenantEmail: 'cliente@ejemplo.cl',
        building: 'LIBERTADOR',
        unitNumber: 'D-201',
        periodLabel: activePeriod.label,
        effectiveDate: activePeriod.effectiveDate,
        previousRent: prevRent,
        adjustmentAmount: delta,
        newRent: prevRent + delta,
        appliedRate: rate,
        baseRate: baseRatePercent,
        ruleApplied: `Proporcional (3m → ${rate}%)`,
        monthsElapsed: 3,
        notes: null as string | null,
      }
    }

    if (previewSource !== 'SAMPLE_COMPLETA') {
      const real = enrichedContracts.find((c) => c.id === previewSource)
      if (real) {
        const adj = real.periodAdjustment
        return {
          tenantName: real.tenantName,
          tenantEmail: real.tenantEmail,
          building: real.building,
          unitNumber: real.unitNumber,
          periodLabel: adj ? adj.periodLabel : activePeriod.label,
          effectiveDate: adj ? adj.effectiveDate : activePeriod.effectiveDate,
          previousRent: adj ? adj.previousRent : real.calc.previousRent,
          adjustmentAmount: adj ? adj.adjustmentAmount : real.calc.adjustmentAmount,
          newRent: adj ? adj.newRent : real.calc.newRent,
          appliedRate: adj ? adj.appliedRate : real.calc.appliedRate,
          baseRate: adj ? adj.baseRate : real.calc.baseRate,
          ruleApplied: adj ? adj.ruleApplied : real.calc.ruleLabel,
          monthsElapsed: adj ? adj.monthsElapsed : real.calc.monthsElapsed,
          notes: adj ? adj.notes : null,
        }
      }
    }

    const prevRent = 500000
    const delta = Math.round(prevRent * (baseRatePercent / 100))
    return {
      tenantName: 'Juan Pérez González',
      tenantEmail: 'arrendatario@ejemplo.cl',
      building: 'AMALFI',
      unitNumber: 'E-502',
      periodLabel: activePeriod.label,
      effectiveDate: activePeriod.effectiveDate,
      previousRent: prevRent,
      adjustmentAmount: delta,
      newRent: prevRent + delta,
      appliedRate: baseRatePercent,
      baseRate: baseRatePercent,
      ruleApplied: `Completa (${baseRatePercent}%)`,
      monthsElapsed: 12,
      notes: null as string | null,
    }
  }, [previewSource, enrichedContracts, activePeriod, baseRatePercent])

  const previewEmail = useMemo(() => {
    const real = enrichedContracts.find((c) => c.id === previewSource)
    const resolvedManagement =
      (previewMgmtOverrideId
        ? managementCompanies.find((m) => m.id === previewMgmtOverrideId)
        : null) ||
      real?.managementCompany ||
      defaultManagement

    return buildReajusteEmail({
      config: emailConfig,
      management: resolvedManagement,
      ...previewSamplePayload,
      isTestMode: emailMode === 'PRUEBA',
      testEmailTarget: activeTestEmail,
    })
  }, [
    previewSamplePayload,
    emailMode,
    previewSource,
    previewMgmtOverrideId,
    enrichedContracts,
    managementCompanies,
    defaultManagement,
    emailConfig,
    activeTestEmail,
  ])

  async function handleSendPreviewTestEmail() {
    setIsSendingPreviewTest(true)
    const real = enrichedContracts.find((c) => c.id === previewSource)
    const resolvedMgmtId =
      previewMgmtOverrideId || real?.managementCompanyId || defaultManagement.id
    try {
      const response = await fetch('/api/admin/reajustes/send-notification', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          previewSample: true,
          testEmail: activeTestEmail,
          sample: {
            ...previewSamplePayload,
            managementCompanyId:
              resolvedMgmtId !== 'default-fallback' ? resolvedMgmtId : undefined,
          },
        }),
      })
      const data = await response.json()
      if (!response.ok || data.error) {
        showFeedback(data.error || 'Error al enviar correo de prueba', 'error')
      } else {
        showFeedback(
          data.message || `Correo de prueba enviado a ${TEST_EMAIL}`,
          'success'
        )
      }
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Error de red al enviar correo de prueba'
      showFeedback(msg, 'error')
    } finally {
      setIsSendingPreviewTest(false)
    }
  }

  async function handleExecuteMassive() {
    if (massivePreview.toApply.length === 0) return
    setIsApplyingMassive(true)

    const res = await applyMassiveRateAdjustments({
      contractIds: massivePreview.toApply.map((c) => c.id),
      periodLabel: activePeriod.label,
      effectiveDate: activePeriod.effectiveDate,
      baseRatePercent,
      notes: massiveNotes.trim() || null,
    })

    setIsApplyingMassive(false)

    if (res?.error) {
      showFeedback(res.error, 'error')
      return
    }

    if (res?.applied && res.applied.length > 0) {
      const appliedMap = new Map(res.applied.map((item) => [item.contractId, item]))
      setContracts((prev) =>
        prev.map((c) => {
          const hit = appliedMap.get(c.id)
          if (!hit) return c
          return {
            ...c,
            previousRent: hit.contract.previousRent,
            baseRent: hit.contract.baseRent,
            adjustmentPercentage: hit.contract.adjustmentPercentage,
            adjustmentAmount: hit.contract.adjustmentAmount,
            totalRent: hit.contract.totalRent,
            rentAdjustments: [hit.adjustment, ...c.rentAdjustments],
          }
        })
      )
    }

    setIsMassiveModalOpen(false)
    setMassiveNotes('')
    setSelectedIds(new Set())

    const s = res?.summary
    showFeedback(
      `Reajuste masivo completado: ${s?.appliedCount || 0} aplicados` +
        (s?.skippedExempt ? ` · ${s.skippedExempt} exentos (≤2m)` : '') +
        (s?.skippedAlreadyAdjusted ? ` · ${s.skippedAlreadyAdjusted} ya reajustados` : ''),
      'success'
    )
  }

  async function handleSendNotifications(adjustmentIds: string[], singleContractId?: string) {
    if (adjustmentIds.length === 0) return

    if (singleContractId) setSendingSingleId(singleContractId)
    else setIsSendingEmails(true)

    try {
      const response = await fetch('/api/admin/reajustes/send-notification', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          adjustmentIds,
          mode: emailMode,
          testEmail: TEST_EMAIL,
        }),
      })

      const data = await response.json()

      if (!response.ok || data.error) {
        showFeedback(data.error || 'Error al enviar las notificaciones', 'error')
        return
      }

      // Actualizar en estado local los registros notificados
      const sentMap = new Map<
        string,
        { sentTo: string; notifiedAt: string; notifiedMode: string }
      >()
      for (const r of data.results || []) {
        if (r.status === 'sent' && r.notifiedAt) {
          sentMap.set(r.adjustmentId, {
            sentTo: r.sentTo,
            notifiedAt: r.notifiedAt,
            notifiedMode: r.notifiedMode,
          })
        }
      }

      if (sentMap.size > 0) {
        setContracts((prev) =>
          prev.map((c) => ({
            ...c,
            rentAdjustments: c.rentAdjustments.map((adj) => {
              const info = sentMap.get(adj.id)
              if (!info) return adj
              return {
                ...adj,
                notifiedAt: info.notifiedAt,
                notifiedTo: info.sentTo,
                notifiedMode: info.notifiedMode,
              }
            }),
          }))
        )
      }

      const { sentCount, skippedCount, errorCount } = data.summary || {}
      const modeText =
        emailMode === 'PRUEBA'
          ? `Modo Prueba (${TEST_EMAIL})`
          : 'Modo Producción (arrendatarios)'
      const simNote = data.simulated ? ' [Simulado: sin SMTP en .env]' : ''

      showFeedback(
        `${modeText}: ${sentCount || 0} enviado(s)` +
          (skippedCount ? ` · ${skippedCount} sin correo` : '') +
          (errorCount ? ` · ${errorCount} error(es)` : '') +
          simNote,
        errorCount ? 'error' : 'success'
      )

      setIsEmailModalOpen(false)
      if (!singleContractId) setSelectedIds(new Set())
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Error de red al enviar correos'
      showFeedback(msg, 'error')
    } finally {
      setSendingSingleId(null)
      setIsSendingEmails(false)
    }
  }

  async function handleRevertAdjustment(contractId: string, adjustmentId: string) {
    if (
      !confirm(
        '¿Revertir este registro de reajuste? Si es el último aplicado al contrato, se restaurará el canon anterior.'
      )
    ) {
      return
    }

    setRevertingId(adjustmentId)
    const res = await revertRentAdjustment(adjustmentId)
    setRevertingId(null)

    if (res?.error) {
      showFeedback(res.error, 'error')
      return
    }

    setContracts((prev) =>
      prev.map((c) => {
        if (c.id !== contractId) return c
        return {
          ...c,
          ...(res.revertedContract
            ? {
                previousRent: res.revertedContract.previousRent,
                baseRent: res.revertedContract.baseRent,
                adjustmentPercentage: res.revertedContract.adjustmentPercentage,
                adjustmentAmount: res.revertedContract.adjustmentAmount,
                totalRent: res.revertedContract.totalRent,
              }
            : {}),
          rentAdjustments: c.rentAdjustments.filter((a) => a.id !== adjustmentId),
        }
      })
    )
    showFeedback(
      res.restoredRent
        ? 'Reajuste revertido y canon anterior restaurado'
        : 'Registro histórico eliminado',
      'info'
    )
  }

  function handleManualAdded(
    contractId: string,
    adjustment: RentAdjustmentRecord,
    updatedContract: {
      previousRent: number | null
      baseRent: number
      adjustmentPercentage: number
      adjustmentAmount: number
      totalRent: number
    }
  ) {
    setContracts((prev) =>
      prev.map((c) =>
        c.id === contractId
          ? {
              ...c,
              ...updatedContract,
              rentAdjustments: [adjustment, ...c.rentAdjustments],
            }
          : c
      )
    )
    showFeedback(
      `Reajuste registrado (${adjustment.appliedRate}% · +${formatClp(adjustment.adjustmentAmount)})`,
      'success'
    )
  }

  return (
    <div className="space-y-6">
      {/* ============================================================ */}
      {/* 1. CABECERA MINIMALISTA + PERÍODO / TASA */}
      {/* ============================================================ */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-primary/10 text-primary flex items-center justify-center shrink-0">
              <TrendingUp className="w-5 h-5" />
            </div>
            <div>
              <h1 className="text-xl sm:text-2xl font-black tracking-tight text-foreground">
                Reajustes de Arriendo
              </h1>
              <p className="text-xs text-muted-foreground">
                Reajustes semestrales por tasa (Enero / Julio), cálculo proporcional automático y aviso por correo.
              </p>
            </div>
          </div>
        </div>

        {/* Selector de Período y Tasa Base */}
        <div className="flex flex-wrap items-center gap-2.5 bg-card border border-border rounded-2xl p-2 shadow-2xs">
          <div className="flex items-center gap-2 px-2">
            <span className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
              Período
            </span>
            <select
              value={selectedPeriodLabel}
              onChange={(e) => {
                setSelectedPeriodLabel(e.target.value)
                setSelectedIds(new Set())
              }}
              className="py-1.5 px-2.5 text-xs font-bold bg-background border border-border rounded-xl text-foreground focus:ring-2 focus:ring-primary/20 cursor-pointer"
            >
              {periodOptions.map((opt) => (
                <option key={opt.label} value={opt.label}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>

          <div className="h-5 w-px bg-border hidden sm:block" />

          <div className="flex items-center gap-2 px-2">
            <span className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
              Tasa base
            </span>
            <div className="relative w-20">
              <input
                type="number"
                step="0.1"
                min="0"
                max="50"
                value={baseRateInput}
                onChange={(e) => setBaseRateInput(e.target.value)}
                className="w-full py-1.5 pl-2.5 pr-6 text-xs font-black tabular-nums bg-background border border-border rounded-xl text-foreground focus:ring-2 focus:ring-primary/20"
              />
              <span className="absolute right-2.5 top-1/2 -translate-y-1/2 text-xs font-bold text-muted-foreground">
                %
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Feedback Banner */}
      {feedback && (
        <div
          className={`flex items-center justify-between gap-3 px-4 py-3 rounded-2xl border text-xs font-semibold ${
            feedback.type === 'error'
              ? 'bg-destructive/10 border-destructive/30 text-destructive'
              : feedback.type === 'info'
                ? 'bg-blue-500/10 border-blue-500/30 text-blue-700 dark:text-blue-300'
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
      {/* 2. BARRA DE MODO DE ENVÍO DE CORREOS (PRUEBA vs PRODUCCIÓN) */}
      {/* ============================================================ */}
      <div
        className={`rounded-2xl border px-4 py-3 flex flex-col md:flex-row md:items-center justify-between gap-3 transition-colors ${
          emailMode === 'PRUEBA'
            ? 'bg-amber-500/5 border-amber-500/30'
            : 'bg-emerald-500/5 border-emerald-500/30'
        }`}
      >
        <div className="flex flex-wrap items-center gap-3">
          <div className="inline-flex rounded-xl bg-background border border-border p-1">
            <button
              type="button"
              onClick={() => setEmailMode('PRUEBA')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                emailMode === 'PRUEBA'
                  ? 'bg-amber-500 text-white shadow-xs'
                  : 'text-muted-foreground hover:text-foreground'
              }`}
            >
              <FlaskConical className="w-3.5 h-3.5" />
              <span>Modo Prueba</span>
            </button>
            <button
              type="button"
              onClick={() => setEmailMode('PRODUCCION')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                emailMode === 'PRODUCCION'
                  ? 'bg-emerald-600 text-white shadow-xs'
                  : 'text-muted-foreground hover:text-foreground'
              }`}
            >
              <Rocket className="w-3.5 h-3.5" />
              <span>Modo Producción</span>
            </button>
          </div>

          <div className="text-xs text-muted-foreground">
            {emailMode === 'PRUEBA' ? (
              <span>
                Envío manual de los seleccionados hacia{' '}
                <strong className="text-foreground font-mono">{TEST_EMAIL}</strong>
              </span>
            ) : (
              <span>
                Envío real a los <strong className="text-foreground">correos registrados</strong> de cada arrendatario
              </span>
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setIsPreviewModalOpen(true)}
            className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold bg-background hover:bg-muted text-foreground border border-border transition-all cursor-pointer"
          >
            <Eye className="w-3.5 h-3.5 text-primary" />
            <span>Ver correo / Prueba</span>
          </button>

          <button
            type="button"
            onClick={() => setIsEmailModalOpen(true)}
            disabled={emailTargets.length === 0}
            className={`inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed ${
              emailMode === 'PRUEBA'
                ? 'bg-amber-500 hover:bg-amber-600 text-white shadow-xs'
                : 'bg-emerald-600 hover:bg-emerald-700 text-white shadow-xs'
            }`}
          >
            <Send className="w-3.5 h-3.5" />
            <span>
              {emailMode === 'PRUEBA'
                ? `Enviar Prueba (${emailTargets.length})`
                : `Notificar Arrendatarios (${emailTargets.length})`}
            </span>
          </button>
        </div>
      </div>

      {/* ============================================================ */}
      {/* 3. PESTAÑAS POR CATEGORÍA DE REAJUSTE */}
      {/* ============================================================ */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border pb-3">
        <div className="flex flex-wrap items-center gap-1.5">
          {(
            [
              { id: 'Tasa', label: 'Por Tasa', count: tabCounts.tasa },
              { id: 'Sin Definir', label: 'Sin Clasificar', count: tabCounts.sinDefinir },
              { id: 'IPC', label: 'Por IPC', count: tabCounts.ipc },
              { id: 'Otros', label: 'UF / Sin Reajuste', count: tabCounts.otros },
            ] as const
          ).map((tab) => {
            const isActive = activeTab === tab.id
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => {
                  setActiveTab(tab.id)
                  setSelectedIds(new Set())
                  setStatusFilter('TODOS')
                  setIpcFreqFilter('TODOS')
                }}
                className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                  isActive
                    ? 'bg-foreground text-background shadow-xs'
                    : 'bg-card border border-border text-muted-foreground hover:text-foreground'
                }`}
              >
                <span>{tab.label}</span>
                <span
                  className={`px-1.5 py-0.5 rounded-md text-[10px] font-black tabular-nums ${
                    isActive
                      ? 'bg-background/20 text-background'
                      : 'bg-muted text-foreground'
                  }`}
                >
                  {tab.count}
                </span>
              </button>
            )
          })}
        </div>

        {/* Acción principal masiva (visible en pestaña Por Tasa) */}
        {activeTab === 'Tasa' && (
          <button
            type="button"
            onClick={() => setIsMassiveModalOpen(true)}
            disabled={massivePreview.toApply.length === 0}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-primary hover:bg-primary/90 text-primary-foreground text-xs font-bold shadow-sm transition-all cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
          >
            <Sparkles className="w-3.5 h-3.5" />
            <span>
              Reajuste Masivo {activePeriod.label} ({massivePreview.toApply.length})
            </span>
          </button>
        )}
      </div>

      {/* ============================================================ */}
      {/* 4. RESUMEN MINIMALISTA (SOLO EN PESTAÑA POR TASA) */}
      {/* ============================================================ */}
      {activeTab === 'Tasa' && (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          <div className="bg-card border border-border rounded-2xl p-4">
            <span className="text-[11px] font-semibold text-muted-foreground block">
              Tasa Completa ({baseRatePercent}%)
            </span>
            <div className="text-2xl font-black text-foreground tabular-nums mt-1">
              {tasaStats.completaPending}
            </div>
            <span className="text-[11px] text-muted-foreground">
              Pendientes con ≥ 6 meses
            </span>
          </div>

          <div className="bg-card border border-border rounded-2xl p-4">
            <span className="text-[11px] font-semibold text-muted-foreground block">
              Proporcionales (&gt;2 y &lt;6m)
            </span>
            <div className="text-2xl font-black text-blue-600 dark:text-blue-400 tabular-nums mt-1">
              {tasaStats.proporcionalPending}
            </div>
            <span className="text-[11px] text-muted-foreground">
              Tasa ajustada según meses
            </span>
          </div>

          <div className="bg-card border border-border rounded-2xl p-4">
            <span className="text-[11px] font-semibold text-muted-foreground block">
              Exentos (≤ 2 meses)
            </span>
            <div className="text-2xl font-black text-amber-600 dark:text-amber-400 tabular-nums mt-1">
              {tasaStats.exentoCount}
            </div>
            <span className="text-[11px] text-muted-foreground">
              Omitidos automáticamente
            </span>
          </div>

          <div className="bg-card border border-border rounded-2xl p-4">
            <span className="text-[11px] font-semibold text-muted-foreground block">
              Aplicados en {activePeriod.label}
            </span>
            <div className="text-2xl font-black text-emerald-600 dark:text-emerald-400 tabular-nums mt-1">
              {tasaStats.appliedCount}
              <span className="text-xs font-semibold text-muted-foreground ml-1">
                / {tasaStats.total}
              </span>
            </div>
            <span className="text-[11px] text-muted-foreground">
              {tasaStats.notifiedCount} notificado(s) por correo
            </span>
          </div>
        </div>
      )}

      {/* Resumen y aviso contextual en pestaña IPC */}
      {activeTab === 'IPC' && (
        <div className="space-y-3">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <button
              type="button"
              onClick={() => setIpcFreqFilter(ipcFreqFilter === 'SEMESTRAL' ? 'TODOS' : 'SEMESTRAL')}
              className={`text-left bg-card border rounded-2xl p-4 transition-all cursor-pointer ${
                ipcFreqFilter === 'SEMESTRAL'
                  ? 'border-primary ring-2 ring-primary/20'
                  : 'border-border hover:border-primary/40'
              }`}
            >
              <span className="text-[11px] font-semibold text-muted-foreground block">
                IPC Semestral (Cada 6 meses)
              </span>
              <div className="text-2xl font-black text-blue-600 dark:text-blue-400 tabular-nums mt-1">
                {ipcStats.semestral}
              </div>
              <span className="text-[11px] text-muted-foreground">
                Contratos IPC con reajuste cada 6m
              </span>
            </button>

            <button
              type="button"
              onClick={() => setIpcFreqFilter(ipcFreqFilter === 'ANUAL' ? 'TODOS' : 'ANUAL')}
              className={`text-left bg-card border rounded-2xl p-4 transition-all cursor-pointer ${
                ipcFreqFilter === 'ANUAL'
                  ? 'border-primary ring-2 ring-primary/20'
                  : 'border-border hover:border-primary/40'
              }`}
            >
              <span className="text-[11px] font-semibold text-muted-foreground block">
                IPC Anual (Cada 12 meses)
              </span>
              <div className="text-2xl font-black text-emerald-600 dark:text-emerald-400 tabular-nums mt-1">
                {ipcStats.anual}
              </div>
              <span className="text-[11px] text-muted-foreground">
                Contratos IPC con reajuste anual
              </span>
            </button>

            <button
              type="button"
              onClick={() => setIpcFreqFilter(ipcFreqFilter === 'SIN_DEFINIR' ? 'TODOS' : 'SIN_DEFINIR')}
              className={`text-left bg-card border rounded-2xl p-4 transition-all cursor-pointer ${
                ipcFreqFilter === 'SIN_DEFINIR'
                  ? 'border-amber-500 ring-2 ring-amber-500/20'
                  : 'border-border hover:border-amber-500/40'
              }`}
            >
              <span className="text-[11px] font-semibold text-muted-foreground block">
                IPC sin frecuencia definida
              </span>
              <div className="text-2xl font-black text-amber-600 dark:text-amber-400 tabular-nums mt-1">
                {ipcStats.sinDefinir}
              </div>
              <span className="text-[11px] text-muted-foreground">
                Clasificar como Semestral o Anual
              </span>
            </button>
          </div>

          <div className="p-3.5 rounded-2xl bg-muted/40 border border-border flex items-start gap-3 text-xs text-muted-foreground">
            <Info className="w-4 h-4 text-primary shrink-0 mt-0.5" />
            <div>
              <strong className="text-foreground">Clasificación IPC (Semestral / Anual):</strong>{' '}
              puedes asignar cada contrato como <em>Por IPC — Semestral</em> o <em>Por IPC — Anual</em> en 1 clic desde la columna Categoría. El cálculo automático por variación IPC se integrará en la próxima etapa (por ahora puedes registrar reajustes manuales desplegando cualquier fila).
            </div>
          </div>
        </div>
      )}

      {activeTab === 'Sin Definir' && tabCounts.sinDefinir > 0 && (
        <div className="p-4 rounded-2xl bg-amber-500/5 border border-amber-500/25 flex items-start gap-3 text-xs text-muted-foreground">
          <Info className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
          <div>
            <strong className="text-foreground">Clasifica tus contratos en 1 clic:</strong>{' '}
            usa el selector en la columna <strong>Categoría</strong> para asignar cada contrato a <em>Por Tasa</em>, <em>Por IPC</em> o <em>Sin Reajuste</em> (también puedes hacerlo desde la ficha de cada propiedad).
          </div>
        </div>
      )}

      {/* ============================================================ */}
      {/* 5. FILTROS Y BUSCADOR */}
      {/* ============================================================ */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2 flex-1">
          <div className="relative flex-1 min-w-[220px] max-w-sm">
            <Search className="w-4 h-4 text-muted-foreground absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Buscar edificio, unidad, arrendatario..."
              className="w-full py-2 pl-9 pr-3 text-xs bg-card border border-border rounded-xl text-foreground focus:ring-2 focus:ring-primary/20"
            />
          </div>

          <select
            value={filterCompany}
            onChange={(e) => setFilterCompany(e.target.value)}
            className="py-2 px-3 text-xs bg-card border border-border rounded-xl text-foreground cursor-pointer"
          >
            <option value="TODAS">Todas las Empresas</option>
            {companies.map((comp) => (
              <option key={comp.id} value={comp.code}>
                {comp.code} — {comp.name}
              </option>
            ))}
          </select>

          {activeTab === 'Tasa' && (
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as StatusFilter)}
              className="py-2 px-3 text-xs bg-card border border-border rounded-xl text-foreground cursor-pointer"
            >
              <option value="TODOS">Todos los estados</option>
              <option value="PENDIENTES">Pendientes de reajuste</option>
              <option value="PROPORCIONALES">Solo proporcionales (&gt;2 y &lt;6m)</option>
              <option value="EXENTOS">Solo exentos (≤2m)</option>
              <option value="APLICADOS">Ya aplicados en {activePeriod.label}</option>
            </select>
          )}

          {activeTab === 'IPC' && (
            <select
              value={ipcFreqFilter}
              onChange={(e) => setIpcFreqFilter(e.target.value as IpcFreqFilter)}
              className="py-2 px-3 text-xs bg-card border border-border rounded-xl text-foreground cursor-pointer"
            >
              <option value="TODOS">Todas las frecuencias IPC</option>
              <option value="SEMESTRAL">Solo IPC Semestral (6m)</option>
              <option value="ANUAL">Solo IPC Anual (12m)</option>
              <option value="SIN_DEFINIR">IPC sin frecuencia</option>
            </select>
          )}
        </div>

        <div className="text-xs text-muted-foreground font-medium">
          {filteredContracts.length} contrato(s)
          {selectedIds.size > 0 && (
            <span className="ml-2 text-primary font-bold">· {selectedIds.size} seleccionado(s)</span>
          )}
        </div>
      </div>

      {/* ============================================================ */}
      {/* 6. TABLA PRINCIPAL DE CONTRATOS + EXPANSIÓN INLINE */}
      {/* ============================================================ */}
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
                      filteredContracts.every((c) => selectedIds.has(c.id))
                    }
                    onChange={toggleSelectAllVisible}
                    className="w-4 h-4 rounded border-border text-primary cursor-pointer"
                  />
                </th>
                <th className="py-3 px-3">Propiedad / Arrendatario</th>
                <th className="py-3 px-3">Categoría</th>
                <th className="py-3 px-3 text-right">Canon Vigente</th>
                <th className="py-3 px-3">
                  {activeTab === 'Tasa' ? `Cálculo ${activePeriod.label}` : 'Último Reajuste'}
                </th>
                <th className="py-3 px-3 text-right">Acciones</th>
              </tr>
            </thead>

            <tbody className="divide-y divide-border">
              {filteredContracts.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-12 text-center text-muted-foreground">
                    No hay contratos que coincidan con este filtro.
                  </td>
                </tr>
              ) : (
                filteredContracts.map((c) => {
                  const isExpanded = expandedId === c.id
                  const isSelected = selectedIds.has(c.id)
                  const currentPctDisplay = normalizePercentToDisplay(c.adjustmentPercentage)
                  const activeAdj = c.periodAdjustment

                  return (
                    <React.Fragment key={c.id}>
                      <tr
                        className={`transition-colors ${
                          isExpanded ? 'bg-muted/25' : 'hover:bg-muted/15'
                        }`}
                      >
                        <td className="py-3.5 px-3 text-center align-top">
                          <input
                            type="checkbox"
                            checked={isSelected}
                            onChange={() => toggleSelect(c.id)}
                            className="w-4 h-4 rounded border-border text-primary cursor-pointer mt-0.5"
                          />
                        </td>

                        {/* Propiedad y Arrendatario */}
                        <td className="py-3.5 px-3 align-top">
                          <div className="flex items-start gap-2">
                            <button
                              type="button"
                              onClick={() => setExpandedId(isExpanded ? null : c.id)}
                              className="mt-0.5 p-0.5 rounded hover:bg-muted text-muted-foreground hover:text-foreground cursor-pointer"
                              title="Ver historial y agregar reajuste manual"
                            >
                              {isExpanded ? (
                                <ChevronDown className="w-4 h-4" />
                              ) : (
                                <ChevronRight className="w-4 h-4" />
                              )}
                            </button>
                            <div className="min-w-0">
                              <button
                                type="button"
                                onClick={() => setExpandedId(isExpanded ? null : c.id)}
                                className="font-bold text-foreground hover:text-primary transition-colors text-left cursor-pointer"
                              >
                                {c.building}
                                {c.unitNumber ? ` — ${c.unitNumber}` : ''}
                              </button>
                              <div className="text-[11px] text-foreground/80 font-medium mt-0.5">
                                {c.tenantName}
                              </div>
                              <div className="flex flex-wrap items-center gap-x-2.5 gap-y-0.5 text-[11px] text-muted-foreground mt-0.5">
                                <span>
                                  Inicio:{' '}
                                  <strong className="text-foreground/80">
                                    {c.contractDate ? formatDisplayDate(c.contractDate) : 'Sin fecha'}
                                  </strong>
                                </span>
                                <span>·</span>
                                <span className={c.tenantEmail ? '' : 'text-amber-600 dark:text-amber-400'}>
                                  {c.tenantEmail || 'Sin correo'}
                                </span>
                                {(c.managementCompany?.name || defaultManagement.name) && (
                                  <>
                                    <span>·</span>
                                    <span className="text-foreground/70 font-semibold">
                                      Adm: {c.managementCompany?.name || defaultManagement.name}
                                    </span>
                                  </>
                                )}
                              </div>
                            </div>
                          </div>
                        </td>

                        {/* Categoría inline */}
                        <td className="py-3.5 px-3 align-top">
                          <select
                            value={c.classificationCode === 'IPC' ? '' : c.classificationCode}
                            disabled={updatingCategoryId === c.id}
                            onChange={(e) => handleCategoryChange(c.id, e.target.value)}
                            className="py-1 px-2 text-[11px] font-semibold bg-background border border-border rounded-lg text-foreground cursor-pointer disabled:opacity-50"
                          >
                            {c.classificationCode === 'IPC' && (
                              <option value="">Por IPC (definir frecuencia...)</option>
                            )}
                            {CATEGORY_SELECT_OPTIONS.map((opt) => (
                              <option key={opt.value} value={opt.value}>
                                {opt.label}
                              </option>
                            ))}
                          </select>
                          {c.category === 'IPC' && c.ipcFrequency !== 'SIN_DEFINIR' && (
                            <div className="mt-1">
                              <span
                                className={`inline-block px-1.5 py-0.5 rounded text-[10px] font-bold ${
                                  c.ipcFrequency === 'ANUAL'
                                    ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                                    : 'bg-blue-500/15 text-blue-700 dark:text-blue-300'
                                }`}
                              >
                                {c.ipcFrequency === 'ANUAL' ? 'Anual (12m)' : 'Semestral (6m)'}
                              </span>
                            </div>
                          )}
                        </td>

                        {/* Canon Vigente y Reajuste Actual */}
                        <td className="py-3.5 px-3 text-right align-top">
                          <div className="font-black text-sm text-foreground tabular-nums">
                            {formatClp(c.currentRent)}
                          </div>
                          {currentPctDisplay > 0 ? (
                            <div className="text-[11px] text-muted-foreground tabular-nums mt-0.5">
                              Último: {currentPctDisplay}% (+{formatClp(c.adjustmentAmount)})
                            </div>
                          ) : (
                            <div className="text-[11px] text-muted-foreground mt-0.5">
                              Sin reajuste previo
                            </div>
                          )}
                        </td>

                        {/* Estado / Cálculo para el período */}
                        <td className="py-3.5 px-3 align-top">
                          {activeAdj ? (
                            <div className="space-y-1">
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-500/30">
                                <CheckCircle2 className="w-3 h-3" />
                                <span>
                                  Aplicado {activeAdj.appliedRate}% (+{formatClp(activeAdj.adjustmentAmount)})
                                </span>
                              </span>
                              <div className="text-[11px] text-muted-foreground">
                                {activeAdj.notifiedAt ? (
                                  <span className="inline-flex items-center gap-1 text-emerald-700 dark:text-emerald-400 font-medium">
                                    <Mail className="w-3 h-3" />
                                    <span>
                                      {activeAdj.notifiedMode === 'PRUEBA'
                                        ? 'Prueba enviada'
                                        : 'Notificado'}
                                      {' · '}
                                      {new Date(activeAdj.notifiedAt).toLocaleDateString('es-CL')}
                                    </span>
                                  </span>
                                ) : (
                                  <span className="inline-flex items-center gap-1 text-muted-foreground">
                                    <Clock className="w-3 h-3" />
                                    <span>Pendiente de correo</span>
                                  </span>
                                )}
                              </div>
                            </div>
                          ) : activeTab === 'Tasa' ? (
                            <div className="space-y-1">
                              {c.calc.rule === 'EXENTO' ? (
                                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-500/15 text-amber-700 dark:text-amber-300 border border-amber-500/30">
                                  Exento (≤ 2 meses)
                                </span>
                              ) : c.calc.rule === 'PROPORCIONAL' ? (
                                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-blue-500/15 text-blue-700 dark:text-blue-300 border border-blue-500/30">
                                  {c.calc.ruleLabel}
                                </span>
                              ) : c.calc.rule === 'SIN_FECHA' ? (
                                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-500/10 text-amber-700 dark:text-amber-300 border border-amber-500/30">
                                  Sin fecha inicio ({baseRatePercent}%)
                                </span>
                              ) : (
                                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-muted text-foreground border border-border">
                                  Completa ({baseRatePercent}%)
                                </span>
                              )}

                              {c.calc.eligible ? (
                                <div className="text-[11px] text-muted-foreground tabular-nums">
                                  +{formatClp(c.calc.adjustmentAmount)} →{' '}
                                  <strong className="text-foreground">{formatClp(c.calc.newRent)}</strong>
                                </div>
                              ) : (
                                <div className="text-[11px] text-muted-foreground">
                                  {c.calc.ruleReason}
                                </div>
                              )}
                            </div>
                          ) : c.latestAdjustment ? (
                            <div className="text-[11px] text-muted-foreground">
                              <strong className="text-foreground">{c.latestAdjustment.periodLabel}</strong>
                              {' · '}
                              {c.latestAdjustment.appliedRate}% (+{formatClp(c.latestAdjustment.adjustmentAmount)})
                            </div>
                          ) : (
                            <span className="text-[11px] text-muted-foreground">
                              Sin registros en historial
                            </span>
                          )}
                        </td>

                        {/* Acciones */}
                        <td className="py-3.5 px-3 text-right align-top">
                          <div className="inline-flex items-center justify-end gap-1.5">
                            {activeAdj && (
                              <button
                                type="button"
                                disabled={sendingSingleId === c.id}
                                onClick={() => handleSendNotifications([activeAdj.id], c.id)}
                                className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[11px] font-bold border transition-colors cursor-pointer disabled:opacity-50 ${
                                  emailMode === 'PRUEBA'
                                    ? 'bg-amber-500/10 text-amber-700 dark:text-amber-300 border-amber-500/30 hover:bg-amber-500/20'
                                    : 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border-emerald-500/30 hover:bg-emerald-500/20'
                                }`}
                                title={
                                  emailMode === 'PRUEBA'
                                    ? `Enviar correo de prueba a ${TEST_EMAIL}`
                                    : `Enviar notificación a ${c.tenantEmail || 'arrendatario'}`
                                }
                              >
                                {sendingSingleId === c.id ? (
                                  <Loader2 className="w-3 h-3 animate-spin" />
                                ) : (
                                  <Mail className="w-3 h-3" />
                                )}
                                <span>{emailMode === 'PRUEBA' ? 'Prueba' : 'Enviar'}</span>
                              </button>
                            )}

                            <button
                              type="button"
                              onClick={() => setExpandedId(isExpanded ? null : c.id)}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[11px] font-semibold bg-background border border-border text-foreground hover:bg-muted transition-colors cursor-pointer"
                            >
                              <Plus className="w-3 h-3" />
                              <span>{isExpanded ? 'Ocultar' : 'Detalle'}</span>
                            </button>
                          </div>
                        </td>
                      </tr>

                      {/* PANEL DESPLEGABLE: HISTORIAL + FORMULARIO MANUAL DEBAJO */}
                      {isExpanded && (
                        <tr className="bg-muted/15">
                          <td colSpan={6} className="p-4 sm:p-5 border-t border-border/60">
                            <ContractAdjustmentDrawer
                              key={`${c.id}-${activePeriod.label}-${baseRatePercent}`}
                              contract={c}
                              activePeriod={activePeriod}
                              baseRatePercent={baseRatePercent}
                              emailMode={emailMode}
                              revertingId={revertingId}
                              sendingSingleId={sendingSingleId}
                              onManualAdded={handleManualAdded}
                              onRevert={handleRevertAdjustment}
                              onSendEmail={(adjId) => handleSendNotifications([adjId], c.id)}
                            />
                          </td>
                        </tr>
                      )}
                    </React.Fragment>
                  )
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* ============================================================ */}
      {/* 7. MODAL DE CONFIRMACIÓN: REAJUSTE MASIVO POR TASA */}
      {/* ============================================================ */}
      {isMassiveModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div
            className="fixed inset-0 bg-black/60"
            aria-hidden="true"
            onClick={() => !isApplyingMassive && setIsMassiveModalOpen(false)}
          />
          <div className="relative z-10 bg-card border border-border rounded-3xl w-full max-w-3xl max-h-[88vh] flex flex-col overflow-hidden shadow-2xl">
            <div className="px-6 py-4 border-b border-border flex items-center justify-between">
              <div>
                <h2 className="text-base font-black text-foreground">
                  Confirmar Reajuste Masivo — {activePeriod.label}
                </h2>
                <p className="text-xs text-muted-foreground mt-0.5">
                  Tasa base {baseRatePercent}% · Exentos ≤ 2 meses · Proporcional entre 2 y 6 meses
                </p>
              </div>
              <button
                type="button"
                disabled={isApplyingMassive}
                onClick={() => setIsMassiveModalOpen(false)}
                className="p-1.5 rounded-full hover:bg-muted text-muted-foreground cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-6 space-y-4">
              {/* Resumen compacto */}
              <div className="grid grid-cols-3 gap-3 text-xs">
                <div className="p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/25">
                  <span className="text-muted-foreground block">Se reajustarán</span>
                  <strong className="text-lg font-black text-emerald-700 dark:text-emerald-300 tabular-nums">
                    {massivePreview.toApply.length}
                  </strong>
                  <span className="block text-[11px] text-emerald-700/80 dark:text-emerald-300/80">
                    +{formatClp(massivePreview.totalDelta)} / mes
                  </span>
                </div>
                <div className="p-3 rounded-xl bg-amber-500/10 border border-amber-500/25">
                  <span className="text-muted-foreground block">Exentos (≤ 2m)</span>
                  <strong className="text-lg font-black text-amber-700 dark:text-amber-300 tabular-nums">
                    {massivePreview.exempt.length}
                  </strong>
                  <span className="block text-[11px] text-muted-foreground">No se modifican</span>
                </div>
                <div className="p-3 rounded-xl bg-muted/40 border border-border">
                  <span className="text-muted-foreground block">Ya aplicados</span>
                  <strong className="text-lg font-black text-foreground tabular-nums">
                    {massivePreview.alreadyApplied.length}
                  </strong>
                  <span className="block text-[11px] text-muted-foreground">Omitidos</span>
                </div>
              </div>

              {/* Lista de contratos a aplicar */}
              <div className="border border-border rounded-2xl overflow-hidden">
                <table className="w-full text-left text-xs">
                  <thead className="bg-muted/40 text-[10px] uppercase font-bold text-muted-foreground border-b border-border">
                    <tr>
                      <th className="py-2.5 px-3">Propiedad</th>
                      <th className="py-2.5 px-3">Regla</th>
                      <th className="py-2.5 px-3 text-right">Actual</th>
                      <th className="py-2.5 px-3 text-right">Reajuste</th>
                      <th className="py-2.5 px-3 text-right">Nuevo</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {massivePreview.toApply.map((c) => (
                      <tr key={c.id}>
                        <td className="py-2 px-3">
                          <div className="font-bold text-foreground">
                            {c.building} {c.unitNumber}
                          </div>
                          <div className="text-[11px] text-muted-foreground">{c.tenantName}</div>
                        </td>
                        <td className="py-2 px-3">
                          <span
                            className={`inline-block px-2 py-0.5 rounded-full text-[10px] font-bold ${
                              c.calc.rule === 'PROPORCIONAL'
                                ? 'bg-blue-500/15 text-blue-700 dark:text-blue-300'
                                : c.calc.rule === 'SIN_FECHA'
                                  ? 'bg-amber-500/15 text-amber-700 dark:text-amber-300'
                                  : 'bg-muted text-foreground'
                            }`}
                          >
                            {c.calc.ruleLabel}
                          </span>
                        </td>
                        <td className="py-2 px-3 text-right tabular-nums text-muted-foreground">
                          {formatClp(c.currentRent)}
                        </td>
                        <td className="py-2 px-3 text-right tabular-nums font-semibold text-emerald-600 dark:text-emerald-400">
                          +{formatClp(c.calc.adjustmentAmount)}
                        </td>
                        <td className="py-2 px-3 text-right tabular-nums font-black text-foreground">
                          {formatClp(c.calc.newRent)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {massivePreview.exempt.length > 0 && (
                <div className="p-3 rounded-xl bg-amber-500/5 border border-amber-500/25 text-xs space-y-1">
                  <strong className="text-amber-700 dark:text-amber-300">
                    Contratos exentos (≤ 2 meses de vigencia — omitidos):
                  </strong>
                  <div className="text-[11px] text-muted-foreground">
                    {massivePreview.exempt
                      .map(
                        (e) =>
                          `${e.building} ${e.unitNumber} (${e.calc.monthsElapsed ?? 0}m)`
                      )
                      .join(' · ')}
                  </div>
                </div>
              )}

              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-foreground">
                  Nota opcional para el registro
                </label>
                <input
                  type="text"
                  value={massiveNotes}
                  onChange={(e) => setMassiveNotes(e.target.value)}
                  placeholder={`Ej: Reajuste semestral ${activePeriod.label} según contrato`}
                  className="w-full py-2 px-3 text-xs bg-background border border-border rounded-xl text-foreground"
                />
              </div>
            </div>

            <div className="px-6 py-4 border-t border-border flex items-center justify-end gap-2 bg-muted/20">
              <button
                type="button"
                disabled={isApplyingMassive}
                onClick={() => setIsMassiveModalOpen(false)}
                className="px-4 py-2 text-xs font-semibold text-muted-foreground hover:text-foreground cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="button"
                disabled={isApplyingMassive}
                onClick={handleExecuteMassive}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-primary hover:bg-primary/90 text-primary-foreground text-xs font-bold shadow-sm cursor-pointer disabled:opacity-50"
              >
                {isApplyingMassive ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <CheckCircle2 className="w-3.5 h-3.5" />
                )}
                <span>
                  {isApplyingMassive
                    ? 'Aplicando...'
                    : `Aplicar a ${massivePreview.toApply.length} contrato(s)`}
                </span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ============================================================ */}
      {/* 8. MODAL DE CONFIRMACIÓN: ENVÍO DE CORREOS */}
      {/* ============================================================ */}
      {isEmailModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div
            className="fixed inset-0 bg-black/60"
            aria-hidden="true"
            onClick={() => !isSendingEmails && setIsEmailModalOpen(false)}
          />
          <div className="relative z-10 bg-card border border-border rounded-3xl w-full max-w-2xl max-h-[85vh] flex flex-col overflow-hidden shadow-2xl">
            <div className="px-6 py-4 border-b border-border flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                {emailMode === 'PRUEBA' ? (
                  <FlaskConical className="w-5 h-5 text-amber-500" />
                ) : (
                  <Rocket className="w-5 h-5 text-emerald-600" />
                )}
                <div>
                  <h2 className="text-base font-black text-foreground">
                    {emailMode === 'PRUEBA'
                      ? 'Enviar Notificaciones en Modo Prueba'
                      : 'Enviar Notificaciones a Arrendatarios (Producción)'}
                  </h2>
                  <p className="text-xs text-muted-foreground">
                    {emailMode === 'PRUEBA'
                      ? `Todos los correos seleccionados se enviarán únicamente a ${TEST_EMAIL}`
                      : 'Cada correo se enviará a la casilla registrada del arrendatario'}
                  </p>
                </div>
              </div>
              <button
                type="button"
                disabled={isSendingEmails}
                onClick={() => setIsEmailModalOpen(false)}
                className="p-1.5 rounded-full hover:bg-muted text-muted-foreground cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-6 space-y-3">
              <div className="border border-border rounded-2xl overflow-hidden">
                <table className="w-full text-left text-xs">
                  <thead className="bg-muted/40 text-[10px] uppercase font-bold text-muted-foreground border-b border-border">
                    <tr>
                      <th className="py-2 px-3">Propiedad / Arrendatario</th>
                      <th className="py-2 px-3">Destino</th>
                      <th className="py-2 px-3 text-right">Nuevo Canon</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {emailTargets.map((c) => {
                      const adj = c.periodAdjustment!
                      const dest =
                        emailMode === 'PRUEBA'
                          ? TEST_EMAIL
                          : c.tenantEmail || 'Sin correo (se omitirá)'
                      return (
                        <tr key={c.id}>
                          <td className="py-2 px-3">
                            <div className="font-bold text-foreground">
                              {c.building} {c.unitNumber}
                            </div>
                            <div className="text-[11px] text-muted-foreground">{c.tenantName}</div>
                          </td>
                          <td className="py-2 px-3 font-mono text-[11px]">
                            <span
                              className={
                                emailMode === 'PRODUCCION' && !c.tenantEmail
                                  ? 'text-amber-600 dark:text-amber-400'
                                  : 'text-foreground'
                              }
                            >
                              {dest}
                            </span>
                          </td>
                          <td className="py-2 px-3 text-right tabular-nums font-bold text-foreground">
                            {formatClp(adj.newRent)}
                            <span className="block text-[10px] text-emerald-600 dark:text-emerald-400 font-semibold">
                              +{adj.appliedRate}%
                            </span>
                          </td>
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
              </div>
            </div>

            <div className="px-6 py-4 border-t border-border flex items-center justify-end gap-2 bg-muted/20">
              <button
                type="button"
                disabled={isSendingEmails}
                onClick={() => setIsEmailModalOpen(false)}
                className="px-4 py-2 text-xs font-semibold text-muted-foreground hover:text-foreground cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="button"
                disabled={isSendingEmails || emailTargets.length === 0}
                onClick={() =>
                  handleSendNotifications(
                    emailTargets.map((c) => c.periodAdjustment!.id)
                  )
                }
                className={`inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-white text-xs font-bold shadow-sm cursor-pointer disabled:opacity-50 ${
                  emailMode === 'PRUEBA'
                    ? 'bg-amber-500 hover:bg-amber-600'
                    : 'bg-emerald-600 hover:bg-emerald-700'
                }`}
              >
                {isSendingEmails ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Send className="w-3.5 h-3.5" />
                )}
                <span>
                  {isSendingEmails
                    ? 'Enviando...'
                    : `Confirmar Envío (${emailTargets.length})`}
                </span>
              </button>
            </div>
          </div>
        </div>
      )}
      {/* ============================================================ */}
      {/* 9. MODAL DE VISTA PREVIA DEL CORREO Y ENVÍO DE PRUEBA DIRECTA */}
      {/* ============================================================ */}
      {isPreviewModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div
            className="fixed inset-0 bg-black/60"
            aria-hidden="true"
            onClick={() => !isSendingPreviewTest && setIsPreviewModalOpen(false)}
          />
          <div className="relative z-10 bg-card border border-border rounded-3xl w-full max-w-3xl max-h-[90vh] flex flex-col overflow-hidden shadow-2xl">
            <div className="px-6 py-4 border-b border-border flex items-center justify-between gap-3">
              <div>
                <h2 className="text-base font-black text-foreground flex items-center gap-2">
                  <Mail className="w-4 h-4 text-primary" />
                  <span>Estructura del Correo de Reajuste (Vista Previa)</span>
                </h2>
                <p className="text-xs text-muted-foreground mt-0.5">
                  Revisa el diseño exacto antes de notificar y envía un correo de prueba a{' '}
                  <span className="font-mono text-foreground">{TEST_EMAIL}</span> sin modificar contratos.
                </p>
              </div>
              <button
                type="button"
                disabled={isSendingPreviewTest}
                onClick={() => setIsPreviewModalOpen(false)}
                className="p-1.5 rounded-full hover:bg-muted text-muted-foreground cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="px-6 py-3 bg-muted/25 border-b border-border flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
              <div className="flex items-center gap-2 flex-1">
                <span className="font-bold text-muted-foreground shrink-0">Previsualizar con:</span>
                <select
                  value={previewSource}
                  onChange={(e) => setPreviewSource(e.target.value)}
                  className="flex-1 max-w-md py-1.5 px-2.5 text-xs font-semibold bg-background border border-border rounded-xl text-foreground cursor-pointer"
                >
                  <option value="SAMPLE_COMPLETA">
                    Ejemplo — Tasa Completa ({baseRatePercent}%)
                  </option>
                  <option value="SAMPLE_PROPORCIONAL">
                    Ejemplo — Tasa Proporcional (3 meses)
                  </option>
                  {enrichedContracts.length > 0 && (
                    <optgroup label="Contratos reales de tu cartera">
                      {enrichedContracts.slice(0, 60).map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.building} {c.unitNumber} — {c.tenantName}
                        </option>
                      ))}
                    </optgroup>
                  )}
                </select>
              </div>

              <span className="text-[11px] font-semibold text-muted-foreground flex items-center gap-2">
                {managementCompanies.length > 0 && (
                  <select
                    value={previewMgmtOverrideId}
                    onChange={(e) => setPreviewMgmtOverrideId(e.target.value)}
                    className="py-1 px-2 text-[11px] font-bold bg-background border border-border rounded-lg text-foreground cursor-pointer"
                    title="Probar con el encabezado y pie de otra Administración"
                  >
                    <option value="">Adm. del contrato</option>
                    {managementCompanies.map((m) => (
                      <option key={m.id} value={m.id}>
                        {m.name}
                      </option>
                    ))}
                  </select>
                )}
                <strong className={emailMode === 'PRUEBA' ? 'text-amber-600 dark:text-amber-400' : 'text-emerald-600 dark:text-emerald-400'}>
                  {emailMode === 'PRUEBA' ? 'Modo Prueba' : 'Modo Producción'}
                </strong>
              </span>
            </div>

            {/* Metadatos del correo */}
            <div className="px-6 py-2.5 bg-background border-b border-border text-xs space-y-1">
              <div className="flex items-center gap-2">
                <span className="text-muted-foreground font-semibold w-16 shrink-0">Asunto:</span>
                <span className="font-bold text-foreground truncate">{previewEmail.subject}</span>
              </div>
              <div className="flex items-center gap-2">
                <span className="text-muted-foreground font-semibold w-16 shrink-0">Para:</span>
                <span className="font-mono text-[11px] text-foreground">
                  {emailMode === 'PRUEBA'
                    ? `${TEST_EMAIL} (prueba · real: ${previewSamplePayload.tenantEmail || 'sin correo'})`
                    : previewSamplePayload.tenantEmail || 'Sin correo registrado'}
                </span>
              </div>
            </div>

            {/* Render exacto del HTML del correo */}
            <div className="flex-1 overflow-hidden bg-zinc-100 dark:bg-zinc-900">
              <iframe
                title="Vista previa del correo de reajuste"
                srcDoc={previewEmail.html}
                className="w-full h-[460px] border-0 bg-zinc-100"
              />
            </div>

            <div className="px-6 py-3.5 border-t border-border bg-muted/20 flex flex-wrap items-center justify-between gap-2">
              <span className="text-[11px] text-muted-foreground">
                El envío de prueba no altera ningún monto ni historial de contratos.
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={isSendingPreviewTest}
                  onClick={() => setIsPreviewModalOpen(false)}
                  className="px-4 py-2 text-xs font-semibold text-muted-foreground hover:text-foreground cursor-pointer"
                >
                  Cerrar
                </button>
                <button
                  type="button"
                  disabled={isSendingPreviewTest}
                  onClick={handleSendPreviewTestEmail}
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-600 text-white text-xs font-bold shadow-xs cursor-pointer disabled:opacity-50"
                >
                  {isSendingPreviewTest ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Send className="w-3.5 h-3.5" />
                  )}
                  <span>
                    {isSendingPreviewTest
                      ? 'Enviando prueba...'
                      : `Enviar correo de prueba a ${TEST_EMAIL}`}
                  </span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

/* ============================================================================
 * SUBCOMPONENTE: DETALLE DE CONTRATO (HISTORIAL + AGREGAR REAJUSTE MANUAL)
 * ========================================================================== */
function ContractAdjustmentDrawer({
  contract,
  activePeriod,
  baseRatePercent,
  emailMode,
  revertingId,
  sendingSingleId,
  onManualAdded,
  onRevert,
  onSendEmail,
}: {
  contract: ReajusteContractItem & {
    category: AdjustmentCategory
    currentRent: number
  }
  activePeriod: { label: string; effectiveDate: string }
  baseRatePercent: number
  emailMode: 'PRUEBA' | 'PRODUCCION'
  revertingId: string | null
  sendingSingleId: string | null
  onManualAdded: (
    contractId: string,
    adjustment: RentAdjustmentRecord,
    updatedContract: {
      previousRent: number | null
      baseRent: number
      adjustmentPercentage: number
      adjustmentAmount: number
      totalRent: number
    }
  ) => void
  onRevert: (contractId: string, adjustmentId: string) => void
  onSendEmail: (adjustmentId: string) => void
}) {
  const [periodLabel, setPeriodLabel] = useState(activePeriod.label)
  const [effectiveDate, setEffectiveDate] = useState(activePeriod.effectiveDate)
  const [useAutoRule, setUseAutoRule] = useState(true)
  const [manualRateInput, setManualRateInput] = useState(String(baseRatePercent))
  const [notes, setNotes] = useState('')
  const [isSaving, setIsSaving] = useState(false)
  const [localError, setLocalError] = useState<string | null>(null)

  const previewCalc = useMemo(() => {
    const manualParsed = parseFloat(manualRateInput.replace(',', '.'))
    return calculateSemiannualRateAdjustment({
      contractDate: contract.contractDate,
      effectiveDate,
      currentRent: contract.currentRent,
      baseRatePercent,
      overrideRatePercent:
        !useAutoRule && Number.isFinite(manualParsed) ? manualParsed : null,
    })
  }, [contract.contractDate, contract.currentRent, effectiveDate, baseRatePercent, useAutoRule, manualRateInput])

  async function handleSubmitManual(e: React.FormEvent) {
    e.preventDefault()
    setLocalError(null)

    if (!periodLabel.trim()) {
      setLocalError('Ingresa un nombre de período (ej: Enero 2027)')
      return
    }
    if (previewCalc.appliedRate <= 0 && useAutoRule) {
      setLocalError(
        'Según la regla automática este contrato está exento (≤ 2 meses). Activa "Tasa manual" solo si deseas forzar un porcentaje.'
      )
      return
    }

    setIsSaving(true)
    const manualParsed = parseFloat(manualRateInput.replace(',', '.'))
    const res = await applyManualRentAdjustment({
      contractId: contract.id,
      periodLabel: periodLabel.trim(),
      effectiveDate,
      baseRatePercent,
      overrideRatePercent:
        !useAutoRule && Number.isFinite(manualParsed) ? manualParsed : null,
      notes: notes.trim() || null,
    })
    setIsSaving(false)

    if (res?.error) {
      setLocalError(res.error)
      return
    }

    if (res?.adjustment && res?.contract) {
      onManualAdded(contract.id, res.adjustment, res.contract)
      setNotes('')
    }
  }

  const currentPctDisplay = normalizePercentToDisplay(contract.adjustmentPercentage)

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
      {/* Columna izquierda: Registro Actual + Historial */}
      <div className="lg:col-span-7 space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="text-xs font-black uppercase tracking-wider text-foreground flex items-center gap-1.5">
            <Building className="w-3.5 h-3.5 text-primary" />
            <span>Reajuste Actual e Historial ({contract.rentAdjustments.length})</span>
          </h3>
          <span className="text-[11px] text-muted-foreground">
            Base: {formatClp(contract.baseRent)} · Actual: <strong className="text-foreground">{formatClp(contract.currentRent)}</strong>
            {currentPctDisplay > 0 ? ` (${currentPctDisplay}%)` : ''}
          </span>
        </div>

        {contract.rentAdjustments.length === 0 ? (
          <div className="p-4 rounded-xl bg-background border border-dashed border-border text-xs text-muted-foreground">
            Aún no se han registrado reajustes históricos en este módulo para esta propiedad.
            {currentPctDisplay > 0 && (
              <span className="block mt-1 text-foreground/80">
                Reajuste inicial cargado en contrato: <strong>{currentPctDisplay}%</strong> (+{formatClp(contract.adjustmentAmount)}).
              </span>
            )}
          </div>
        ) : (
          <div className="space-y-2">
            {contract.rentAdjustments.map((adj, idx) => (
              <div
                key={adj.id}
                className="p-3 rounded-xl bg-background border border-border flex flex-wrap items-center justify-between gap-3"
              >
                <div className="space-y-0.5 min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-bold text-foreground text-xs">{adj.periodLabel}</span>
                    <span className="px-1.5 py-0.5 rounded bg-muted text-[10px] font-bold text-muted-foreground">
                      {adj.mode}
                    </span>
                    <span className="text-[11px] text-primary font-semibold">
                      {adj.ruleApplied}
                    </span>
                  </div>
                  <div className="text-[11px] text-muted-foreground tabular-nums">
                    {formatClp(adj.previousRent)} →{' '}
                    <span className="text-emerald-600 dark:text-emerald-400 font-semibold">
                      +{formatClp(adj.adjustmentAmount)}
                    </span>{' '}
                    → <strong className="text-foreground">{formatClp(adj.newRent)}</strong>
                    {' · '}
                    Vigencia: {formatDisplayDate(adj.effectiveDate)}
                  </div>
                  {adj.notes && (
                    <div className="text-[11px] text-muted-foreground italic">
                      &ldquo;{adj.notes}&rdquo;
                    </div>
                  )}
                  {adj.notifiedAt && (
                    <div className="text-[10px] text-emerald-700 dark:text-emerald-400 font-medium">
                      Correo ({adj.notifiedMode === 'PRUEBA' ? 'Prueba' : 'Producción'}) enviado a{' '}
                      <span className="font-mono">{adj.notifiedTo}</span> el{' '}
                      {new Date(adj.notifiedAt).toLocaleDateString('es-CL')}
                    </div>
                  )}
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    disabled={sendingSingleId === contract.id}
                    onClick={() => onSendEmail(adj.id)}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[11px] font-semibold bg-card border border-border hover:bg-muted text-foreground cursor-pointer disabled:opacity-50"
                    title={
                      emailMode === 'PRUEBA'
                        ? `Enviar correo de prueba a ${TEST_EMAIL}`
                        : 'Enviar notificación al arrendatario'
                    }
                  >
                    <Mail className="w-3 h-3" />
                    <span>{adj.notifiedAt ? 'Reenviar' : 'Notificar'}</span>
                  </button>

                  {idx === 0 && (
                    <button
                      type="button"
                      disabled={revertingId === adj.id}
                      onClick={() => onRevert(contract.id, adj.id)}
                      className="inline-flex items-center gap-1 px-2 py-1.5 rounded-lg text-[11px] font-semibold text-muted-foreground hover:text-destructive hover:bg-destructive/10 transition-colors cursor-pointer disabled:opacity-50"
                      title="Revertir este último reajuste"
                    >
                      {revertingId === adj.id ? (
                        <Loader2 className="w-3 h-3 animate-spin" />
                      ) : (
                        <RotateCcw className="w-3 h-3" />
                      )}
                      <span>Revertir</span>
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Columna derecha: Agregar Reajuste Manual debajo */}
      <div className="lg:col-span-5">
        <form
          onSubmit={handleSubmitManual}
          className="p-4 rounded-2xl bg-background border border-border space-y-3"
        >
          <div className="flex items-center justify-between">
            <h4 className="text-xs font-black uppercase tracking-wider text-primary flex items-center gap-1.5">
              <Plus className="w-3.5 h-3.5" />
              <span>Agregar Reajuste Manual</span>
            </h4>
            <label className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-muted-foreground cursor-pointer">
              <input
                type="checkbox"
                checked={!useAutoRule}
                onChange={(e) => setUseAutoRule(!e.target.checked)}
                className="w-3.5 h-3.5 rounded border-border text-primary cursor-pointer"
              />
              <span>Tasa manual</span>
            </label>
          </div>

          {localError && (
            <div className="p-2.5 rounded-xl bg-destructive/10 border border-destructive/20 text-[11px] text-destructive font-semibold">
              {localError}
            </div>
          )}

          <div className="grid grid-cols-2 gap-2.5">
            <div className="space-y-1">
              <label className="text-[11px] font-semibold text-muted-foreground">Período</label>
              <input
                type="text"
                value={periodLabel}
                onChange={(e) => setPeriodLabel(e.target.value)}
                placeholder="Ej: Enero 2027"
                className="w-full py-1.5 px-2.5 text-xs bg-card border border-border rounded-lg text-foreground"
              />
            </div>

            <div className="space-y-1">
              <label className="text-[11px] font-semibold text-muted-foreground">
                Fecha efectiva
              </label>
              <input
                type="date"
                value={effectiveDate}
                onChange={(e) => setEffectiveDate(e.target.value)}
                className="w-full py-1.5 px-2.5 text-xs bg-card border border-border rounded-lg text-foreground"
              />
            </div>
          </div>

          {!useAutoRule ? (
            <div className="space-y-1">
              <label className="text-[11px] font-semibold text-muted-foreground">
                Porcentaje a aplicar (%)
              </label>
              <input
                type="number"
                step="0.01"
                min="0"
                max="100"
                value={manualRateInput}
                onChange={(e) => setManualRateInput(e.target.value)}
                className="w-full py-1.5 px-2.5 text-xs font-bold tabular-nums bg-card border border-border rounded-lg text-foreground"
              />
            </div>
          ) : (
            <div className="p-2.5 rounded-xl bg-muted/40 border border-border text-[11px] space-y-0.5">
              <div className="font-bold text-foreground">
                Cálculo automático: {previewCalc.ruleLabel}
              </div>
              <div className="text-muted-foreground">{previewCalc.ruleReason}</div>
            </div>
          )}

          {/* Preview numérico en vivo */}
          <div className="p-3 rounded-xl bg-primary/5 border border-primary/20 flex items-center justify-between text-xs tabular-nums">
            <div>
              <span className="text-[10px] text-muted-foreground block">Nuevo canon</span>
              <strong className="text-base font-black text-foreground">
                {formatClp(previewCalc.newRent)}
              </strong>
            </div>
            <div className="text-right">
              <span className="text-[10px] text-muted-foreground block">
                Reajuste ({previewCalc.appliedRate}%)
              </span>
              <strong className="text-emerald-600 dark:text-emerald-400 font-bold">
                +{formatClp(previewCalc.adjustmentAmount)}
              </strong>
            </div>
          </div>

          <input
            type="text"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Nota opcional (ej: acuerdo anexo, proporcional...)"
            className="w-full py-1.5 px-2.5 text-xs bg-card border border-border rounded-lg text-foreground"
          />

          <button
            type="submit"
            disabled={isSaving}
            className="w-full inline-flex items-center justify-center gap-1.5 py-2 px-4 rounded-xl bg-foreground hover:bg-foreground/90 text-background text-xs font-bold transition-colors cursor-pointer disabled:opacity-50"
          >
            {isSaving ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <CheckCircle2 className="w-3.5 h-3.5" />
            )}
            <span>{isSaving ? 'Registrando...' : 'Registrar Reajuste'}</span>
          </button>
        </form>
      </div>
    </div>
  )
}
