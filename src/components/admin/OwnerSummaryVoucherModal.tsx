'use client'

import React, { useState, useMemo } from 'react'
import {
  X,
  Download,
  Printer,
  FileSpreadsheet,
  FileStack,
  ChevronDown,
  ChevronUp,
  CheckCircle2,
  Clock,
  Users,
} from 'lucide-react'
import { VoucherDetail } from './VoucherPrintModal'
import {
  groupVouchersByOwner,
  downloadOwnerSummaryPdf,
  printOwnerSummaryPdf,
  downloadOwnerSummaryExcel,
} from '@/lib/owner-summary-pdf'

interface OwnerSummaryVoucherModalProps {
  vouchers: VoucherDetail[]
  periodLabel: string
  onClose: () => void
}

type StatusScope = 'paid_only' | 'active_all' | 'as_filtered'

function isVacantOrVoid(v: VoucherDetail): boolean {
  const ps = (v.paymentStatus || '').toLowerCase()
  const cs = (v.contract?.status || '').toLowerCase()
  const tn = (v.contract?.tenantName || '').toLowerCase().trim()
  if (ps === 'disponible' || ps === 'vendido' || ps === 'nulo') return true
  if (cs === 'disponible' || cs === 'vendido') return true
  if (['disponible', 'vendido'].includes(tn)) return true
  return false
}

function isVoucherPaid(v: VoucherDetail): boolean {
  const hasDate = Boolean(v.paymentDate && v.paymentDate.trim() !== '' && v.paymentDate !== '-')
  return hasDate || (v.paymentStatus || '').toLowerCase().includes('pagado')
}

export function OwnerSummaryVoucherModal({
  vouchers,
  periodLabel,
  onClose,
}: OwnerSummaryVoucherModalProps) {
  const [scope, setScope] = useState<StatusScope>('paid_only')
  const [includeTenantSubtitle, setIncludeTenantSubtitle] = useState<boolean>(true)
  const [deselectedKeys, setDeselectedKeys] = useState<Set<string>>(new Set())
  const [expandedKey, setExpandedKey] = useState<string | null>(null)

  // Filtrar vouchers según alcance elegido
  const scopedVouchers = useMemo(() => {
    if (scope === 'paid_only') {
      return vouchers.filter((v) => !isVacantOrVoid(v) && isVoucherPaid(v))
    }
    if (scope === 'active_all') {
      return vouchers.filter((v) => !isVacantOrVoid(v))
    }
    return vouchers
  }, [vouchers, scope])

  // Agrupar por Nuevo Asignatario (o Empresa si está vacío)
  const allGroups = useMemo(() => groupVouchersByOwner(scopedVouchers), [scopedVouchers])

  // Grupos efectivamente seleccionados para exportar
  const selectedGroups = useMemo(
    () => allGroups.filter((g) => !deselectedKeys.has(g.ownerKey)),
    [allGroups, deselectedKeys]
  )

  const totals = useMemo(() => {
    const ownersCount = selectedGroups.length
    const propsCount = selectedGroups.reduce((s, g) => s + g.rows.length, 0)
    const grandTotal = selectedGroups.reduce((s, g) => s + g.totalAmount, 0)
    return { ownersCount, propsCount, grandTotal }
  }, [selectedGroups])

  const filterDescription =
    scope === 'paid_only'
      ? 'Incluye únicamente arriendos pagados en el período'
      : scope === 'active_all'
        ? 'Incluye arriendos pagados y pendientes (excluye disponibles y vendidos)'
        : 'Basado en la selección actual de filtros de la tabla'

  function toggleOwner(key: string) {
    setDeselectedKeys((prev) => {
      const next = new Set(prev)
      if (next.has(key)) next.delete(key)
      else next.add(key)
      return next
    })
  }

  function selectAllOwners() {
    setDeselectedKeys(new Set())
  }

  function deselectAllOwners() {
    setDeselectedKeys(new Set(allGroups.map((g) => g.ownerKey)))
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-2.5 sm:p-5 overflow-y-auto">
      <div className="bg-card border border-border rounded-2xl w-full max-w-4xl max-h-[92vh] flex flex-col shadow-2xl overflow-hidden animate-in fade-in zoom-in-95 duration-200">
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-border bg-muted/30">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-primary/10 border border-primary/20 flex items-center justify-center text-primary shrink-0">
              <FileStack className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base sm:text-lg font-extrabold text-foreground leading-tight">
                Resumen Masivo por Asignatario (PDF)
              </h2>
              <p className="text-xs text-muted-foreground">
                Genera 1 hoja por cada Nuevo Asignatario (o Empresa si está vacío) · Período:{' '}
                <strong className="text-foreground">{periodLabel}</strong>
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

        {/* Controles y configuración */}
        <div className="px-5 py-3.5 border-b border-border bg-muted/15 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            {/* Selector de alcance */}
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground mr-1">
                Incluir:
              </span>
              {(
                [
                  { id: 'paid_only', label: 'Solo Pagados' },
                  { id: 'active_all', label: 'Pagados y Pendientes' },
                  { id: 'as_filtered', label: 'Todos los filtrados' },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setScope(opt.id)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold border transition-colors cursor-pointer ${
                    scope === opt.id
                      ? 'bg-primary text-primary-foreground border-primary shadow-xs'
                      : 'bg-background text-muted-foreground border-border hover:text-foreground'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>

            {/* Opción subtítulo arrendatario */}
            <label className="inline-flex items-center gap-2 text-xs text-foreground font-medium cursor-pointer select-none">
              <input
                type="checkbox"
                checked={includeTenantSubtitle}
                onChange={(e) => setIncludeTenantSubtitle(e.target.checked)}
                className="rounded border-border text-primary focus:ring-primary cursor-pointer"
              />
              <span>Mostrar nombre del arrendatario bajo la propiedad</span>
            </label>
          </div>

          {/* Barra de resumen global */}
          <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-border/60 text-xs">
            <div className="flex items-center gap-2">
              <Users className="w-4 h-4 text-primary" />
              <span className="text-muted-foreground">
                <strong className="text-foreground">{totals.ownersCount}</strong> de{' '}
                {allGroups.length} asignatarios seleccionados (
                <strong className="text-foreground">{totals.propsCount}</strong> propiedades)
              </span>
              <span className="text-border">|</span>
              <button
                type="button"
                onClick={selectAllOwners}
                className="text-primary font-semibold hover:underline cursor-pointer"
              >
                Todos
              </button>
              <button
                type="button"
                onClick={deselectAllOwners}
                className="text-muted-foreground hover:text-foreground font-semibold hover:underline cursor-pointer"
              >
                Ninguno
              </button>
            </div>

            <div className="text-xs font-bold text-foreground">
              Total Global Seleccionado:{' '}
              <span className="text-sm font-black text-primary">
                ${totals.grandTotal.toLocaleString('es-CL')}
              </span>
            </div>
          </div>
        </div>

        {/* Lista de Asignatarios (1 tarjeta = 1 hoja del PDF) */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-2.5">
          {allGroups.length === 0 ? (
            <div className="py-12 text-center space-y-2 border border-dashed border-border rounded-2xl">
              <p className="text-sm font-bold text-foreground">
                No hay vouchers que coincidan con este filtro
              </p>
              <p className="text-xs text-muted-foreground">
                Prueba cambiando el alcance a &ldquo;Pagados y Pendientes&rdquo; o ajusta los filtros de mes en la tabla.
              </p>
            </div>
          ) : (
            allGroups.map((group) => {
              const isSelected = !deselectedKeys.has(group.ownerKey)
              const isExpanded = expandedKey === group.ownerKey

              return (
                <div
                  key={group.ownerKey}
                  className={`rounded-2xl border transition-all overflow-hidden ${
                    isSelected
                      ? 'bg-background border-border shadow-2xs'
                      : 'bg-muted/20 border-border/50 opacity-55'
                  }`}
                >
                  {/* Cabecera de cada Asignatario */}
                  <div className="px-4 py-3 flex items-center justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <input
                        type="checkbox"
                        checked={isSelected}
                        onChange={() => toggleOwner(group.ownerKey)}
                        className="w-4 h-4 rounded border-border text-primary focus:ring-primary cursor-pointer shrink-0"
                      />
                      <div className="min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="text-sm font-extrabold text-foreground truncate">
                            {group.ownerName}
                          </span>
                          {group.ownerRut && (
                            <span className="text-[11px] font-mono text-muted-foreground">
                              RUT: {group.ownerRut}
                            </span>
                          )}
                        </div>
                        <div className="text-[11px] text-muted-foreground flex items-center gap-2 flex-wrap mt-0.5">
                          <span className="font-semibold text-foreground/80">
                            {group.rows.length}{' '}
                            {group.rows.length === 1 ? 'propiedad' : 'propiedades'}
                          </span>
                          {group.paidCount > 0 && (
                            <span className="inline-flex items-center gap-1 text-emerald-600 dark:text-emerald-400 font-semibold">
                              <CheckCircle2 className="w-3 h-3" />
                              {group.paidCount} pag.
                            </span>
                          )}
                          {group.pendingCount > 0 && (
                            <span className="inline-flex items-center gap-1 text-amber-600 dark:text-amber-400 font-semibold">
                              <Clock className="w-3 h-3" />
                              {group.pendingCount} pend.
                            </span>
                          )}
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-3 shrink-0">
                      <div className="text-right">
                        <span className="text-[10px] uppercase tracking-wider text-muted-foreground block">
                          Total Asignatario
                        </span>
                        <span className="text-sm font-black text-foreground">
                          ${group.totalAmount.toLocaleString('es-CL')}
                        </span>
                      </div>

                      <button
                        type="button"
                        onClick={() =>
                          setExpandedKey(isExpanded ? null : group.ownerKey)
                        }
                        className="p-1.5 rounded-lg border border-border hover:bg-muted text-muted-foreground hover:text-foreground transition-colors cursor-pointer"
                        title={isExpanded ? 'Ocultar detalle' : 'Ver propiedades incluidas'}
                      >
                        {isExpanded ? (
                          <ChevronUp className="w-4 h-4" />
                        ) : (
                          <ChevronDown className="w-4 h-4" />
                        )}
                      </button>
                    </div>
                  </div>

                  {/* Vista previa expandible de las filas que saldrán en esa hoja */}
                  {isExpanded && (
                    <div className="border-t border-border bg-muted/15 overflow-x-auto">
                      <table className="w-full text-left text-xs">
                        <thead>
                          <tr className="border-b border-border text-[10px] font-bold uppercase tracking-wider text-muted-foreground bg-muted/30">
                            <th className="py-2 px-3 w-8">#</th>
                            <th className="py-2 px-3">Propiedad / Unidad</th>
                            <th className="py-2 px-3 text-center">Fecha Pago</th>
                            <th className="py-2 px-3 text-center">N° Recibo</th>
                            <th className="py-2 px-3 text-center">N° Factura</th>
                            <th className="py-2 px-3 text-right">Total</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-border/60">
                          {group.rows.map((r, i) => (
                            <tr key={r.voucherId} className="hover:bg-muted/20">
                              <td className="py-2 px-3 text-muted-foreground">{i + 1}</td>
                              <td className="py-2 px-3">
                                <div className="font-semibold text-foreground">
                                  {r.propertyLabel}
                                </div>
                                {includeTenantSubtitle && r.tenantName && (
                                  <div className="text-[10px] text-muted-foreground">
                                    {r.tenantName}
                                  </div>
                                )}
                              </td>
                              <td className="py-2 px-3 text-center whitespace-nowrap">
                                <span
                                  className={
                                    r.isPaid
                                      ? 'text-foreground font-medium'
                                      : 'text-amber-600 dark:text-amber-400 font-semibold'
                                  }
                                >
                                  {r.paymentDate !== '-'
                                    ? r.paymentDate
                                    : r.isPaid
                                      ? 'Pagado'
                                      : 'Pendiente'}
                                </span>
                              </td>
                              <td className="py-2 px-3 text-center font-mono">{r.receiptNumber}</td>
                              <td className="py-2 px-3 text-center font-mono">{r.invoiceNumber}</td>
                              <td className="py-2 px-3 text-right font-bold text-foreground whitespace-nowrap">
                                ${r.amount.toLocaleString('es-CL')}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                        <tfoot>
                          <tr className="bg-muted/40 border-t border-border font-extrabold">
                            <td colSpan={5} className="py-2.5 px-3 text-right text-[11px] uppercase">
                              Total Final {group.ownerName}:
                            </td>
                            <td className="py-2.5 px-3 text-right text-sm text-primary whitespace-nowrap">
                              ${group.totalAmount.toLocaleString('es-CL')}
                            </td>
                          </tr>
                        </tfoot>
                      </table>
                    </div>
                  )}
                </div>
              )
            })
          )}
        </div>

        {/* Footer de Acciones */}
        <div className="px-5 py-4 border-t border-border bg-muted/30 flex flex-wrap items-center justify-between gap-3">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 text-xs font-semibold rounded-xl border border-border bg-background hover:bg-muted text-foreground cursor-pointer"
          >
            Cerrar
          </button>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={selectedGroups.length === 0}
              onClick={() => downloadOwnerSummaryExcel(selectedGroups, periodLabel)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2.5 text-xs font-bold rounded-xl border border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 hover:bg-emerald-500/20 transition-colors cursor-pointer disabled:opacity-40"
              title="Excel con Resumen General + 1 pestaña por cada Asignatario"
            >
              <FileSpreadsheet className="w-4 h-4" />
              <span>Excel (1 hoja c/u)</span>
            </button>

            <button
              type="button"
              disabled={selectedGroups.length === 0}
              onClick={() =>
                printOwnerSummaryPdf(selectedGroups, {
                  periodLabel,
                  includeTenantSubtitle,
                  filterDescription,
                })
              }
              className="inline-flex items-center gap-1.5 px-3.5 py-2.5 text-xs font-bold rounded-xl border border-border bg-background hover:bg-muted text-foreground transition-colors cursor-pointer disabled:opacity-40"
            >
              <Printer className="w-4 h-4" />
              <span>Imprimir</span>
            </button>

            <button
              type="button"
              disabled={selectedGroups.length === 0}
              onClick={() =>
                downloadOwnerSummaryPdf(selectedGroups, {
                  periodLabel,
                  includeTenantSubtitle,
                  filterDescription,
                })
              }
              className="inline-flex items-center gap-1.5 px-4 py-2.5 text-xs font-black rounded-xl bg-primary text-primary-foreground hover:bg-primary/90 shadow-md transition-all cursor-pointer disabled:opacity-40"
            >
              <Download className="w-4 h-4" />
              <span>
                Descargar PDF Masivo ({selectedGroups.length}{' '}
                {selectedGroups.length === 1 ? 'hoja' : 'hojas'})
              </span>
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}
