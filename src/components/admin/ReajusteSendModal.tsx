'use client'

import React, { useEffect, useMemo, useState } from 'react'
import {
  AlertTriangle,
  CheckCircle2,
  Eye,
  FlaskConical,
  Loader2,
  Rocket,
  Send,
  X,
} from 'lucide-react'
import {
  evaluateContractForNotice,
  formatClp,
  type NoticeEvaluation,
} from '@/lib/rent-adjustments'
import { buildIpcNoticeEmail, buildReajusteEmail } from '@/lib/reajuste-email-template'
import type { EmailConfigData, ManagementCompanyInfo } from '@/lib/email-config-types'
import type { ReajusteContractItem } from '@/components/admin/ReajustesManager'

export interface EvaluatedNoticeContract {
  contract: ReajusteContractItem & {
    periodAdjustment?: {
      id: string
      periodLabel: string
      effectiveDate: string
      previousRent: number
      adjustmentAmount: number
      newRent: number
      appliedRate: number
      baseRate: number
      ruleApplied: string
      monthsElapsed: number | null
      notes: string | null
      notifiedAt: string | null
      notifiedTo: string | null
      notifiedMode: string | null
    } | null
  }
  evalResult: NoticeEvaluation
  kind: 'TASA' | 'IPC' | 'UF'
  canCheck: boolean
  disabledReason?: string
}

interface ReajusteSendModalProps {
  isOpen: boolean
  onClose: () => void
  contracts: EvaluatedNoticeContract['contract'][]
  periodLabel: string
  effectiveDate: string
  baseRatePercent: number
  emailMode: 'PRUEBA' | 'PRODUCCION'
  testEmail: string
  emailConfig: EmailConfigData
  onEnqueued: (msg: string) => void
}

export function ReajusteSendModal({
  isOpen,
  onClose,
  contracts,
  periodLabel,
  effectiveDate,
  baseRatePercent,
  emailMode,
  testEmail,
  emailConfig,
  onEnqueued,
}: ReajusteSendModalProps) {
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set())
  const [previewContractId, setPreviewContractId] = useState<string | null>(null)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [submitError, setSubmitError] = useState<string | null>(null)

  const evaluatedList = useMemo<EvaluatedNoticeContract[]>(() => {
    const out: EvaluatedNoticeContract[] = []
    for (const c of contracts) {
      const currentRent = Math.round(c.totalRent || c.baseRent || 0)
      const alreadyNotifiedInProd = Boolean(
        c.periodAdjustment?.notifiedAt && c.periodAdjustment?.notifiedMode === 'PRODUCCION'
      )
      const evalResult = evaluateContractForNotice({
        adjustmentType: c.adjustmentType,
        adjustmentFrequency: c.adjustmentFrequency,
        contractDate: c.contractDate,
        effectiveDate,
        currentRent,
        baseRatePercent,
        tenantEmail: c.tenantEmail,
        updatedAt: c.updatedAt ?? null,
        auditedAt: c.auditedAt ?? null,
        alreadyNotifiedInProd,
      })

      if (!evalResult.eligibleForNotice) continue

      const kind: 'TASA' | 'IPC' | 'UF' =
        evalResult.category === 'IPC'
          ? 'IPC'
          : evalResult.category === 'UF'
            ? 'UF'
            : 'TASA'

      let canCheck = true
      let disabledReason: string | undefined

      if (emailMode === 'PRODUCCION' && (!c.tenantEmail || !c.tenantEmail.includes('@'))) {
        canCheck = false
        disabledReason = 'Sin correo registrado'
      }

      out.push({ contract: c, evalResult, kind, canCheck, disabledReason })
    }
    return out
  }, [contracts, effectiveDate, baseRatePercent, emailMode])

  useEffect(() => {
    if (!isOpen) return
    setSubmitError(null)
    setPreviewContractId(null)
    const initial = new Set<string>()
    for (const item of evaluatedList) {
      if (item.canCheck && item.evalResult.defaultSelected) {
        initial.add(item.contract.id)
      }
    }
    setSelectedIds(initial)
  }, [isOpen, evaluatedList])

  const groups = useMemo(() => {
    return {
      TASA: evaluatedList.filter((i) => i.kind === 'TASA'),
      IPC: evaluatedList.filter((i) => i.kind === 'IPC'),
      UF: evaluatedList.filter((i) => i.kind === 'UF'),
    }
  }, [evaluatedList])

  const selectedItems = useMemo(
    () => evaluatedList.filter((i) => selectedIds.has(i.contract.id)),
    [evaluatedList, selectedIds]
  )

  const previewHtml = useMemo(() => {
    if (!previewContractId) return null
    const found = evaluatedList.find((i) => i.contract.id === previewContractId)
    if (!found) return null
    const c = found.contract
    const mgmt: ManagementCompanyInfo | null = c.managementCompany ?? null
    const isTestMode = emailMode === 'PRUEBA'

    if (found.kind === 'TASA') {
      if (c.periodAdjustment) {
        return buildReajusteEmail({
          config: emailConfig,
          management: mgmt,
          tenantName: c.tenantName,
          tenantEmail: c.tenantEmail,
          building: c.building,
          unitNumber: c.unitNumber,
          periodLabel: c.periodAdjustment.periodLabel,
          effectiveDate: c.periodAdjustment.effectiveDate,
          previousRent: c.periodAdjustment.previousRent,
          adjustmentAmount: c.periodAdjustment.adjustmentAmount,
          newRent: c.periodAdjustment.newRent,
          appliedRate: c.periodAdjustment.appliedRate,
          baseRate: c.periodAdjustment.baseRate,
          ruleApplied: c.periodAdjustment.ruleApplied,
          monthsElapsed: c.periodAdjustment.monthsElapsed,
          notes: c.periodAdjustment.notes,
          isTestMode,
          testEmailTarget: testEmail,
        })
      }
      const calc = found.evalResult.rateCalc
      if (calc) {
        return buildReajusteEmail({
          config: emailConfig,
          management: mgmt,
          tenantName: c.tenantName,
          tenantEmail: c.tenantEmail,
          building: c.building,
          unitNumber: c.unitNumber,
          periodLabel,
          effectiveDate,
          previousRent: calc.previousRent,
          adjustmentAmount: calc.adjustmentAmount,
          newRent: calc.newRent,
          appliedRate: calc.appliedRate,
          baseRate: calc.baseRate,
          ruleApplied: calc.ruleLabel,
          monthsElapsed: calc.monthsElapsed,
          notes: null,
          isTestMode,
          testEmailTarget: testEmail,
        })
      }
    }

    return buildIpcNoticeEmail({
      config: emailConfig,
      management: mgmt,
      tenantName: c.tenantName,
      tenantEmail: c.tenantEmail,
      building: c.building,
      unitNumber: c.unitNumber,
      periodLabel,
      effectiveDate,
      currentRent: Math.round(c.totalRent || c.baseRent || 0),
      isTestMode,
      testEmailTarget: testEmail,
    })
  }, [previewContractId, evaluatedList, emailConfig, emailMode, testEmail, periodLabel, effectiveDate])

  if (!isOpen) return null

  function toggleOne(id: string) {
    setSelectedIds((prev) => {
      const next = new Set(prev)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
  }

  function toggleGroup(items: EvaluatedNoticeContract[]) {
    const checkableIds = items.filter((i) => i.canCheck).map((i) => i.contract.id)
    if (checkableIds.length === 0) return
    const allChecked = checkableIds.every((id) => selectedIds.has(id))
    setSelectedIds((prev) => {
      const next = new Set(prev)
      if (allChecked) {
        for (const id of checkableIds) next.delete(id)
      } else {
        for (const id of checkableIds) next.add(id)
      }
      return next
    })
  }

  async function handleConfirmEnqueue() {
    if (selectedItems.length === 0) return
    setIsSubmitting(true)
    setSubmitError(null)
    try {
      const res = await fetch('/api/admin/reajustes/queue', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'enqueue',
          periodLabel,
          effectiveDate,
          baseRatePercent,
          mode: emailMode,
          testEmail,
          items: selectedItems.map((item) => ({
            contractId: item.contract.id,
            adjustmentId: item.contract.periodAdjustment?.id ?? null,
            kind: item.kind,
          })),
        }),
      })
      const data = await res.json()
      if (!res.ok || !data.success) {
        setSubmitError(data.error || 'Error al encolar avisos')
        return
      }
      window.dispatchEvent(new Event('email-queue-updated'))
      onEnqueued(
        `${data.enqueued.pendingCount} aviso(s) encolados para envío en segundo plano (${periodLabel}). Puedes seguir trabajando mientras se envían.`
      )
      onClose()
    } catch (err: unknown) {
      setSubmitError(err instanceof Error ? err.message : 'Error de red al encolar correos')
    } finally {
      setIsSubmitting(false)
    }
  }

  const renderSection = (
    title: string,
    subtitle: string,
    badgeColor: string,
    items: EvaluatedNoticeContract[]
  ) => {
    if (items.length === 0) return null
    const checkable = items.filter((i) => i.canCheck)
    const selectedInGroup = checkable.filter((i) => selectedIds.has(i.contract.id)).length
    const allChecked = checkable.length > 0 && selectedInGroup === checkable.length

    return (
      <div className="border border-border rounded-2xl overflow-hidden bg-background">
        <div className="px-4 py-3 bg-muted/40 border-b border-border flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <input
              type="checkbox"
              checked={allChecked}
              disabled={checkable.length === 0}
              onChange={() => toggleGroup(items)}
              className="w-4 h-4 rounded accent-primary cursor-pointer"
            />
            <div>
              <div className="flex items-center gap-2">
                <span className="text-xs font-black text-foreground">{title}</span>
                <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${badgeColor}`}>
                  {selectedInGroup}/{items.length} seleccionados
                </span>
              </div>
              <p className="text-[11px] text-muted-foreground">{subtitle}</p>
            </div>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-muted/20 text-[10px] uppercase font-bold text-muted-foreground border-b border-border">
              <tr>
                <th className="py-2 px-3 w-8"></th>
                <th className="py-2 px-3">Propiedad / Arrendatario</th>
                <th className="py-2 px-3">Fecha Contrato</th>
                <th className="py-2 px-3">Qué llevará el correo</th>
                <th className="py-2 px-3">Alertas / Estado</th>
                <th className="py-2 px-3 text-right">Vista</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {items.map(({ contract: c, evalResult, kind, canCheck, disabledReason }) => {
                const checked = selectedIds.has(c.id)
                const monthsStr =
                  evalResult.monthsElapsed !== null
                    ? `${evalResult.monthsElapsed.toLocaleString('es-CL', { maximumFractionDigits: 1 })} meses`
                    : 'Sin fecha'

                return (
                  <tr
                    key={c.id}
                    className={`transition-colors ${
                      !canCheck
                        ? 'opacity-55 bg-muted/20'
                        : checked
                          ? 'bg-primary/[0.03]'
                          : 'hover:bg-muted/20'
                    }`}
                  >
                    <td className="py-2.5 px-3 align-top">
                      <input
                        type="checkbox"
                        checked={checked}
                        disabled={!canCheck}
                        onChange={() => toggleOne(c.id)}
                        className="w-4 h-4 rounded accent-primary cursor-pointer mt-0.5"
                      />
                    </td>
                    <td className="py-2.5 px-3 align-top">
                      <div className="font-bold text-foreground">
                        {c.building} {c.unitNumber}
                      </div>
                      <div className="text-[11px] text-muted-foreground">{c.tenantName}</div>
                      <div className="text-[10px] font-mono text-muted-foreground mt-0.5">
                        {emailMode === 'PRUEBA'
                          ? `${testEmail} (real: ${c.tenantEmail || 'sin correo'})`
                          : c.tenantEmail || 'Sin correo'}
                      </div>
                    </td>
                    <td className="py-2.5 px-3 align-top whitespace-nowrap">
                      <div className="font-semibold text-foreground">
                        {c.contractDate || 'Sin fecha'}
                      </div>
                      <div className="text-[10px] text-muted-foreground">{monthsStr}</div>
                    </td>
                    <td className="py-2.5 px-3 align-top">
                      {kind === 'TASA' ? (
                        c.periodAdjustment ? (
                          <div>
                            <div className="font-bold text-emerald-600 dark:text-emerald-400">
                              +{c.periodAdjustment.appliedRate}% → {formatClp(c.periodAdjustment.newRent)}
                            </div>
                            <div className="text-[10px] text-muted-foreground">
                              {c.periodAdjustment.ruleApplied}
                            </div>
                          </div>
                        ) : (
                          <div>
                            <div className="font-bold text-emerald-600 dark:text-emerald-400">
                              +{evalResult.rateCalc?.appliedRate ?? baseRatePercent}% →{' '}
                              {formatClp(evalResult.rateCalc?.newRent)}
                            </div>
                            <div className="text-[10px] text-muted-foreground">
                              {evalResult.rateCalc?.ruleLabel || 'Por Tasa'} (calculado automático)
                            </div>
                          </div>
                        )
                      ) : kind === 'IPC' ? (
                        <div>
                          <div className="font-bold text-blue-600 dark:text-blue-400">
                            Aviso IPC (sin monto aún)
                          </div>
                          <div className="text-[10px] text-muted-foreground">
                            Informa ajuste según INE en recibo de enero
                          </div>
                        </div>
                      ) : (
                        <div>
                          <div className="font-bold text-purple-600 dark:text-purple-400">
                            Contrato en UF
                          </div>
                          <div className="text-[10px] text-muted-foreground">
                            Desmarcado por defecto
                          </div>
                        </div>
                      )}
                    </td>
                    <td className="py-2.5 px-3 align-top">
                      <div className="flex flex-wrap gap-1">
                        {disabledReason && (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-rose-500/10 text-rose-600 dark:text-rose-400 text-[10px] font-bold">
                            <AlertTriangle className="w-3 h-3" />
                            {disabledReason}
                          </span>
                        )}
                        {evalResult.warnings.map((w) => (
                          <span
                            key={w}
                            className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-500/10 text-amber-700 dark:text-amber-400 text-[10px] font-semibold"
                          >
                            {w}
                          </span>
                        ))}
                        {!disabledReason && evalResult.warnings.length === 0 && (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 text-[10px] font-semibold">
                            <CheckCircle2 className="w-3 h-3" />
                            Listo
                          </span>
                        )}
                      </div>
                    </td>
                    <td className="py-2.5 px-3 align-top text-right">
                      <button
                        type="button"
                        onClick={() => setPreviewContractId(c.id)}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-border hover:bg-muted text-[11px] font-semibold cursor-pointer"
                      >
                        <Eye className="w-3 h-3" />
                        <span>Ver</span>
                      </button>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      </div>
    )
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4"
      onClick={() => !isSubmitting && onClose()}
    >
      <div
        className="w-full max-w-5xl bg-card border border-border rounded-3xl shadow-2xl overflow-hidden flex flex-col max-h-[90vh]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-6 py-4 border-b border-border flex items-center justify-between gap-4 bg-muted/20">
          <div className="flex items-center gap-3">
            {emailMode === 'PRUEBA' ? (
              <FlaskConical className="w-5 h-5 text-amber-500 shrink-0" />
            ) : (
              <Rocket className="w-5 h-5 text-emerald-600 shrink-0" />
            )}
            <div>
              <h2 className="text-base font-black text-foreground">
                Simulador y Confirmación de Avisos — {periodLabel}
              </h2>
              <p className="text-xs text-muted-foreground">
                {emailMode === 'PRUEBA'
                  ? `Modo Prueba: los correos seleccionados se enviarán solo a ${testEmail}`
                  : 'Modo Producción: se enviarán en lotes de 5 en segundo plano a cada arrendatario'}
              </p>
            </div>
          </div>
          <button
            type="button"
            disabled={isSubmitting}
            onClick={onClose}
            className="p-1.5 rounded-full hover:bg-muted text-muted-foreground cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-6 space-y-5">
          {submitError && (
            <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-xs text-rose-600 dark:text-rose-400 font-semibold">
              {submitError}
            </div>
          )}

          {evaluatedList.length === 0 ? (
            <div className="text-center py-10 text-sm text-muted-foreground">
              No hay contratos elegibles para avisos de reajuste en {periodLabel}.
            </div>
          ) : (
            <>
              {renderSection(
                '1. Reajuste por Tasa (Semestral)',
                'Se calcula automáticamente según antigüedad del contrato. Contratos ≤ 2 meses quedan exentos.',
                'bg-emerald-500/10 text-emerald-700 dark:text-emerald-400',
                groups.TASA
              )}
              {renderSection(
                '2. Reajuste por IPC (Aviso preventivo INE)',
                'Se envía correo formal avisando que el reajuste por IPC se reflejará en el recibo. Contratos < 1 año vienen desmarcados para revisión manual.',
                'bg-blue-500/10 text-blue-700 dark:text-blue-400',
                groups.IPC
              )}
              {renderSection(
                '3. Contratos en UF',
                'Agrupados aparte y desmarcados por defecto.',
                'bg-purple-500/10 text-purple-700 dark:text-purple-400',
                groups.UF
              )}
            </>
          )}

          {previewHtml && (
            <div className="border border-border rounded-2xl overflow-hidden bg-background">
              <div className="px-4 py-2.5 bg-muted/40 border-b border-border flex items-center justify-between">
                <span className="text-xs font-bold text-foreground">
                  Vista previa: {previewHtml.subject}
                </span>
                <button
                  type="button"
                  onClick={() => setPreviewContractId(null)}
                  className="text-xs font-semibold text-muted-foreground hover:text-foreground cursor-pointer"
                >
                  Cerrar vista previa
                </button>
              </div>
              <iframe
                title="Vista previa de correo"
                srcDoc={previewHtml.html}
                className="w-full h-[380px] bg-white"
              />
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-6 py-4 border-t border-border flex flex-wrap items-center justify-between gap-3 bg-muted/20">
          <div className="text-xs text-muted-foreground">
            Total a encolar: <strong className="text-foreground">{selectedItems.length}</strong>{' '}
            (Tasa: {selectedItems.filter((i) => i.kind === 'TASA').length} · IPC:{' '}
            {selectedItems.filter((i) => i.kind === 'IPC').length} · UF:{' '}
            {selectedItems.filter((i) => i.kind === 'UF').length})
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={isSubmitting}
              onClick={onClose}
              className="px-4 py-2 text-xs font-semibold text-muted-foreground hover:text-foreground cursor-pointer"
            >
              Cancelar
            </button>
            <button
              type="button"
              disabled={isSubmitting || selectedItems.length === 0}
              onClick={handleConfirmEnqueue}
              className={`inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-white text-xs font-bold shadow-sm cursor-pointer disabled:opacity-50 ${
                emailMode === 'PRUEBA'
                  ? 'bg-amber-500 hover:bg-amber-600'
                  : 'bg-emerald-600 hover:bg-emerald-700'
              }`}
            >
              {isSubmitting ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Send className="w-3.5 h-3.5" />
              )}
              <span>
                {isSubmitting
                  ? 'Encolando...'
                  : `Confirmar y Enviar en Segundo Plano (${selectedItems.length})`}
              </span>
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}
