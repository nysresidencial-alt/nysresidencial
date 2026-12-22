'use client'

import React, { useMemo, useState } from 'react'
import {
  AlertTriangle,
  CalendarRange,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Copy,
  Download,
  FileSpreadsheet,
  FileText,
  GitCompareArrows,
  Scale,
} from 'lucide-react'
import {
  AdminBadge,
  AdminButton,
  AdminInput,
  AdminKpiCard,
  AdminTable,
  AdminTableBody,
  AdminTableCell,
  AdminTableHead,
  AdminTableHeader,
  AdminTableRow,
  useAdminToast,
} from '@/components/admin/ui'
import {
  filterRecordsByDateRange,
  parseCajaChicaExcel,
} from '@/lib/conciliacion/excel-reader'
import { parseForbiPdf } from '@/lib/conciliacion/pdf-reader'
import { reconcileRecords } from '@/lib/conciliacion/reconcile'
import {
  exportReconciliationToExcel,
  exportReconciliationToPdf,
} from '@/lib/conciliacion/export'
import { formatCLP, formatISOToDisplay } from '@/lib/conciliacion/parsers'
import type {
  ExcelParseResult,
  PdfParseResult,
  ReconcileResult,
} from '@/lib/conciliacion/types'
import { FileDropzone } from './FileDropzone'
import { DifferencesTable } from './DifferencesTable'
import { cn } from '@/lib/utils'

export function ConciliacionManager() {
  const { notify } = useAdminToast()

  // Estado Archivo A: Excel Caja Chica
  const [excelFileName, setExcelFileName] = useState<string | null>(null)
  const [excelStatus, setExcelStatus] = useState<
    'idle' | 'loading' | 'loaded' | 'error'
  >('idle')
  const [excelError, setExcelError] = useState<string | null>(null)
  const [excelData, setExcelData] = useState<ExcelParseResult | null>(null)

  // Estado Archivo B: PDF FORBI
  const [pdfFileName, setPdfFileName] = useState<string | null>(null)
  const [pdfStatus, setPdfStatus] = useState<
    'idle' | 'loading' | 'loaded' | 'error'
  >('idle')
  const [pdfError, setPdfError] = useState<string | null>(null)
  const [pdfData, setPdfData] = useState<PdfParseResult | null>(null)

  // Rango de fechas para filtrar el Excel (auto-ajustado al cargar el PDF)
  const [dateFrom, setDateFrom] = useState<string>('')
  const [dateTo, setDateTo] = useState<string>('')

  // Resultado de conciliación
  const [result, setResult] = useState<ReconcileResult | null>(null)
  const [showMatched, setShowMatched] = useState(false)

  const runReconciliation = (
    nextExcel: ExcelParseResult | null,
    nextPdf: PdfParseResult | null,
    from: string,
    to: string
  ) => {
    if (!nextExcel || !nextPdf) {
      setResult(null)
      return
    }
    const filteredExcel = filterRecordsByDateRange(
      nextExcel.records,
      from || null,
      to || null
    )
    const res = reconcileRecords(filteredExcel, nextPdf.records)
    setResult(res)
  }

  const handleExcelSelected = async (file: File) => {
    setExcelFileName(file.name)
    setExcelStatus('loading')
    setExcelError(null)

    try {
      const buffer = await file.arrayBuffer()
      const parsed = parseCajaChicaExcel(buffer)
      setExcelData(parsed)
      setExcelStatus('loaded')
      notify(
        `Excel cargado: ${parsed.records.length} registros válidos leídos desde la hoja "BD".`,
        'success'
      )

      if (pdfData) {
        const nextFrom = dateFrom || pdfData.minDate || ''
        const nextTo = dateTo || pdfData.maxDate || ''
        if (!dateFrom && nextFrom) setDateFrom(nextFrom)
        if (!dateTo && nextTo) setDateTo(nextTo)
        runReconciliation(parsed, pdfData, nextFrom, nextTo)
      }
    } catch (err) {
      const msg =
        err instanceof Error
          ? err.message
          : 'No se pudo leer el archivo Excel.'
      setExcelData(null)
      setExcelStatus('error')
      setExcelError(msg)
      setResult(null)
      notify(msg, 'error')
    }
  }

  const handlePdfSelected = async (file: File) => {
    setPdfFileName(file.name)
    setPdfStatus('loading')
    setPdfError(null)

    try {
      const buffer = await file.arrayBuffer()
      const parsed = await parseForbiPdf(buffer)
      setPdfData(parsed)
      setPdfStatus('loaded')

      // Auto-ajustar rango de fechas al rango cubierto por el PDF
      const nextFrom = parsed.minDate || ''
      const nextTo = parsed.maxDate || ''
      setDateFrom(nextFrom)
      setDateTo(nextTo)

      notify(
        `PDF FORBI cargado: ${parsed.records.length} movimientos extraídos (${parsed.pageCount} ${parsed.pageCount === 1 ? 'página' : 'páginas'}).`,
        parsed.saldoCuadra ? 'success' : 'info'
      )

      if (excelData) {
        runReconciliation(excelData, parsed, nextFrom, nextTo)
      }
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : 'No se pudo leer el archivo PDF.'
      setPdfData(null)
      setPdfStatus('error')
      setPdfError(msg)
      setResult(null)
      notify(msg, 'error')
    }
  }

  const handleClearExcel = () => {
    setExcelFileName(null)
    setExcelStatus('idle')
    setExcelError(null)
    setExcelData(null)
    setResult(null)
  }

  const handleClearPdf = () => {
    setPdfFileName(null)
    setPdfStatus('idle')
    setPdfError(null)
    setPdfData(null)
    setDateFrom('')
    setDateTo('')
    setResult(null)
  }

  const handleCompareClick = () => {
    if (!excelData || !pdfData) return
    runReconciliation(excelData, pdfData, dateFrom, dateTo)
  }

  const filteredExcelCount = useMemo(() => {
    if (!excelData) return null
    return filterRecordsByDateRange(
      excelData.records,
      dateFrom || null,
      dateTo || null
    ).length
  }, [excelData, dateFrom, dateTo])

  const duplicadosSet = useMemo(
    () => new Set(result?.duplicadosIds ?? []),
    [result]
  )

  // Sugerencias de posibles montos digitados distinto (misma fecha y mismo signo entre soloPdf y soloExcel)
  const possibleAmountMismatches = useMemo(() => {
    if (!result || result.soloPdf.length === 0 || result.soloExcel.length === 0) {
      return []
    }
    const pairs: {
      id: string
      pdf: (typeof result.soloPdf)[number]
      excel: (typeof result.soloExcel)[number]
      diff: number
    }[] = []
    const usedExcel = new Set<string>()
    for (const pdfRec of result.soloPdf) {
      const sameSign = (a: number, b: number) => (a < 0 && b < 0) || (a > 0 && b > 0)
      const match = result.soloExcel.find(
        (exRec) =>
          !usedExcel.has(exRec.id) &&
          exRec.fecha === pdfRec.fecha &&
          sameSign(exRec.monto, pdfRec.monto) &&
          (!pdfRec.rendicion || !exRec.rendicion || pdfRec.rendicion === exRec.rendicion)
      )
      if (match) {
        usedExcel.add(match.id)
        pairs.push({
          id: `${pdfRec.id}-${match.id}`,
          pdf: pdfRec,
          excel: match,
          diff: pdfRec.monto - match.monto,
        })
      }
    }
    return pairs
  }, [result])

  const canCompare =
    excelStatus === 'loaded' &&
    pdfStatus === 'loaded' &&
    excelData !== null &&
    pdfData !== null

  return (
    <div className="space-y-6">
      {/* 1. Zonas de carga */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <FileDropzone
          kind="excel"
          title="Archivo A · Planilla Caja Chica (.xlsx)"
          accept=".xlsx,.xls"
          helpText='Hoja "BD" con encabezados EMPRESA, FECHA, Columna2 (monto con signo) y DETALLE. Procesamiento 100% en memoria.'
          fileName={excelFileName}
          recordCount={excelData ? excelData.records.length : null}
          extraInfo={
            filteredExcelCount !== null && (dateFrom || dateTo)
              ? `${filteredExcelCount} en rango`
              : null
          }
          status={excelStatus}
          errorMessage={excelError}
          onFileSelected={handleExcelSelected}
          onClear={handleClearExcel}
        />

        <FileDropzone
          kind="pdf"
          title="Archivo B · Reporte FORBI (.pdf)"
          accept=".pdf,application/pdf"
          helpText="PDF con texto seleccionable exportado desde FORBI (N°, fecha dd-mm-aaaa, glosa, rendición, debe, haber, saldo)."
          fileName={pdfFileName}
          recordCount={pdfData ? pdfData.records.length : null}
          extraInfo={
            pdfData?.minDate && pdfData?.maxDate
              ? `${formatISOToDisplay(pdfData.minDate)} al ${formatISOToDisplay(pdfData.maxDate)}`
              : null
          }
          status={pdfStatus}
          errorMessage={pdfError}
          onFileSelected={handlePdfSelected}
          onClear={handleClearPdf}
        />
      </div>

      {/* Aviso de lectura del PDF si saldo inicial/final no cuadra */}
      {pdfData && !pdfData.saldoCuadra && (
        <div
          role="alert"
          className="rounded-[var(--adm-radius-lg)] border border-[var(--adm-warning-border)] bg-[var(--adm-warning-bg)] px-4 py-3 flex items-start gap-3 text-[13px] text-[var(--adm-warning-ink)]"
        >
          <AlertTriangle className="size-5 shrink-0 mt-0.5" />
          <div>
            <p className="font-semibold">Posible error de lectura del PDF</p>
            <p className="mt-0.5">
              La suma de movimientos leídos ({formatCLP(pdfData.sumaMovimientos)})
              no coincide con la diferencia entre saldo final (
              {pdfData.saldoFinal !== null ? formatCLP(pdfData.saldoFinal) : '—'})
              y saldo inicial (
              {pdfData.saldoInicial !== null
                ? formatCLP(pdfData.saldoInicial)
                : '—'}
              ). Revisa si alguna página o fila no fue extraída correctamente.
            </p>
          </div>
        </div>
      )}

      {/* 2. Barra de rango de fechas + botón Comparar */}
      <div className="rounded-[var(--adm-radius-lg)] border border-[var(--adm-border)] bg-[var(--adm-surface)] p-4 shadow-[var(--adm-shadow-sm)] flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div className="flex flex-col sm:flex-row sm:items-end gap-3 flex-wrap">
          <div className="flex items-center gap-2 text-[13px] font-semibold text-[var(--adm-ink)] self-start sm:self-center">
            <CalendarRange className="size-4 text-[var(--adm-brand)]" />
            <span>Rango de fechas (filtro Excel):</span>
          </div>

          <div className="flex items-center gap-2">
            <div>
              <label
                htmlFor="conciliacion-date-from"
                className="block text-[11px] font-medium text-[var(--adm-ink-muted)] mb-1"
              >
                Desde
              </label>
              <AdminInput
                id="conciliacion-date-from"
                type="date"
                value={dateFrom}
                onChange={(e) => setDateFrom(e.target.value)}
                className="h-9 w-[150px] adm-tabular"
              />
            </div>
            <div>
              <label
                htmlFor="conciliacion-date-to"
                className="block text-[11px] font-medium text-[var(--adm-ink-muted)] mb-1"
              >
                Hasta
              </label>
              <AdminInput
                id="conciliacion-date-to"
                type="date"
                value={dateTo}
                onChange={(e) => setDateTo(e.target.value)}
                className="h-9 w-[150px] adm-tabular"
              />
            </div>
            {pdfData?.minDate && pdfData?.maxDate && (
              <AdminButton
                variant="ghost"
                size="sm"
                className="mt-5"
                onClick={() => {
                  const f = pdfData.minDate || ''
                  const t = pdfData.maxDate || ''
                  setDateFrom(f)
                  setDateTo(t)
                  if (excelData) runReconciliation(excelData, pdfData, f, t)
                }}
              >
                Usar rango PDF
              </AdminButton>
            )}
          </div>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          {result && (
            <>
              <AdminButton
                variant="secondary"
                size="md"
                onClick={() =>
                  exportReconciliationToExcel(result, {
                    excelFileName: excelFileName || undefined,
                    pdfFileName: pdfFileName || undefined,
                    dateFrom,
                    dateTo,
                  })
                }
              >
                <Download />
                Exportar Excel
              </AdminButton>
              <AdminButton
                variant="secondary"
                size="md"
                onClick={() =>
                  exportReconciliationToPdf(result, {
                    excelFileName: excelFileName || undefined,
                    pdfFileName: pdfFileName || undefined,
                    dateFrom,
                    dateTo,
                  })
                }
              >
                <Download />
                Exportar PDF
              </AdminButton>
            </>
          )}
          <AdminButton
            variant="primary"
            size="md"
            disabled={!canCompare}
            onClick={handleCompareClick}
          >
            <GitCompareArrows />
            Comparar
          </AdminButton>
        </div>
      </div>

      {/* Estado vacío antes de comparar */}
      {!result && (
        <div className="rounded-[var(--adm-radius-lg)] border border-dashed border-[var(--adm-border)] bg-[var(--adm-surface-subtle)] p-10 text-center">
          <Scale className="size-8 mx-auto text-[var(--adm-ink-muted)] mb-2" />
          <p className="text-[14px] font-semibold text-[var(--adm-ink)]">
            Sube ambos archivos para iniciar la conciliación
          </p>
          <p className="text-[13px] text-[var(--adm-ink-muted)] mt-1 max-w-lg mx-auto">
            Al cargar la planilla Excel (&ldquo;BD&rdquo;) y el reporte PDF de
            FORBI, filtraremos el rango de fechas del PDF y cruzaremos los
            movimientos automáticamente en memoria.
          </p>
        </div>
      )}

      {/* 3. Resultados */}
      {result && (
        <div className="space-y-6">
          {/* 3a. Tarjetas resumen */}
          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-5 gap-3">
            <AdminKpiCard
              label="Registros comparados"
              value={`${result.excelSummary.count} / ${result.pdfSummary.count}`}
              meta="Excel / PDF"
            />
            <AdminKpiCard
              label="Gasto total Excel vs PDF"
              value={formatCLP(result.excelSummary.gastos)}
              meta={`PDF: ${formatCLP(result.pdfSummary.gastos)}`}
            />
            <AdminKpiCard
              label="Ingresos (Reposiciones)"
              value={formatCLP(result.excelSummary.ingresos)}
              meta={`PDF: ${formatCLP(result.pdfSummary.ingresos)}`}
            />
            <AdminKpiCard
              label="Neto Excel vs PDF"
              value={formatCLP(result.excelSummary.neto)}
              meta={`PDF: ${formatCLP(result.pdfSummary.neto)}`}
            />
            <AdminKpiCard
              label="Diferencia de gastos"
              value={
                result.diferenciaGastos === 0 && result.diferenciaNeto === 0 ? (
                  <span className="inline-flex items-center gap-1.5 text-[var(--adm-success-ink)]">
                    <CheckCircle2 className="size-5" />
                    Cuadra
                  </span>
                ) : (
                  <span className="text-[var(--adm-danger-ink)]">
                    {formatCLP(result.diferenciaGastosAbs)}
                  </span>
                )
              }
              meta={
                result.diferenciaGastos === 0
                  ? 'Sin diferencia'
                  : result.gastoMayorFuente === 'pdf'
                  ? 'PDF mayor'
                  : 'Excel mayor'
              }
              className={
                result.diferenciaGastos === 0 && result.diferenciaNeto === 0
                  ? 'border-[var(--adm-success-border)] bg-[var(--adm-success-bg)]/50'
                  : 'border-[var(--adm-danger-border)] bg-[var(--adm-danger-bg)]/40'
              }
            />
          </div>

          {/* 3c. Cuadratura visual */}
          <div
            className={cn(
              'rounded-[var(--adm-radius-lg)] border px-4 py-3.5 flex flex-col lg:flex-row lg:items-center justify-between gap-3',
              result.cuadraturaCalza
                ? 'border-[var(--adm-success-border)] bg-[var(--adm-success-bg)]/50'
                : 'border-[var(--adm-warning-border)] bg-[var(--adm-warning-bg)]'
            )}
          >
            <div className="flex items-start gap-3">
              {result.cuadraturaCalza ? (
                <CheckCircle2 className="size-5 text-[var(--adm-success-ink)] shrink-0 mt-0.5" />
              ) : (
                <AlertTriangle className="size-5 text-[var(--adm-warning-ink)] shrink-0 mt-0.5" />
              )}
              <div>
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="text-[13px] font-bold text-[var(--adm-ink)]">
                    Cuadratura de diferencias (Gastos)
                  </span>
                  <AdminBadge tone={result.cuadraturaCalza ? 'success' : 'warning'}>
                    {result.cuadraturaCalza ? 'Calza exacto' : 'No calza'}
                  </AdminBadge>
                </div>
                <p className="text-[13px] text-[var(--adm-ink-secondary)] mt-1 adm-tabular font-mono">
                  Solo PDF ({formatCLP(result.totalSoloPdfGasto)}) − Solo Excel (
                  {formatCLP(result.totalSoloExcelGasto)}) ={' '}
                  <strong className="text-[var(--adm-ink)]">
                    {formatCLP(result.cuadraturaGastosCalculada)}
                  </strong>{' '}
                  | Diferencia tarjetas:{' '}
                  <strong className="text-[var(--adm-ink)]">
                    {formatCLP(result.diferenciaGastos)}
                  </strong>
                </p>
                {result.diferenciaIngresos !== 0 && (
                  <p className="text-[12px] text-[var(--adm-ink-secondary)] mt-0.5 adm-tabular font-mono">
                    Diferencia en Ingresos (PDF − Excel):{' '}
                    <strong className="text-[var(--adm-ink)]">
                      {formatCLP(result.diferenciaIngresos)}
                    </strong>{' '}
                    · Diferencia Neta total:{' '}
                    <strong className="text-[var(--adm-ink)]">
                      {formatCLP(result.diferenciaNeto)}
                    </strong>
                  </p>
                )}
              </div>
            </div>

            {pdfData && pdfData.saldoInicial !== null && pdfData.saldoFinal !== null && (
              <div className="text-[12px] text-[var(--adm-ink-secondary)] adm-tabular shrink-0 border-t lg:border-t-0 lg:border-l border-[var(--adm-border)] pt-2 lg:pt-0 lg:pl-4">
                <div>
                  Saldo PDF: <strong>{formatCLP(pdfData.saldoInicial)}</strong> →{' '}
                  <strong>{formatCLP(pdfData.saldoFinal)}</strong>
                </div>
                <div>
                  Suma movimientos: <strong>{formatCLP(pdfData.sumaMovimientos)}</strong>
                </div>
              </div>
            )}
          </div>

          {/* Advertencia si hubo pares con mismo monto + mismo mes pero fecha distinta */}
          {result.coincidentesFechaDistinta.length > 0 && (
            <div className="rounded-[var(--adm-radius-lg)] border border-[var(--adm-warning-border)] bg-[var(--adm-warning-bg)] p-4">
              <div className="flex items-center gap-2 text-[13px] font-bold text-[var(--adm-warning-ink)]">
                <AlertTriangle className="size-4 shrink-0" />
                <span>
                  {result.coincidentesFechaDistinta.length}{' '}
                  {result.coincidentesFechaDistinta.length === 1
                    ? 'par coincide solo por monto y mes (fecha distinta)'
                    : 'pares coinciden solo por monto y mes (fecha distinta)'}
                </span>
              </div>
              <ul className="mt-2 space-y-1 text-[12px] text-[var(--adm-ink-secondary)]">
                {result.coincidentesFechaDistinta.map((p) => (
                  <li key={p.id} className="adm-tabular">
                    <strong>{formatCLP(p.excel.monto)}</strong> · Excel fila #
                    {p.excel.filaORegistro} ({p.excel.fechaDisplay}: {p.excel.glosa}) ↔
                    PDF #{p.pdf.filaORegistro} ({p.pdf.fechaDisplay}: {p.pdf.glosa})
                  </li>
                ))}
              </ul>
            </div>
          )}

          {/* Pistas rápidas: posibles diferencias de monto en misma fecha/rendición */}
          {possibleAmountMismatches.length > 0 && (
            <div className="rounded-[var(--adm-radius-lg)] border border-[var(--adm-info-border)] bg-[var(--adm-info-bg)]/50 p-4">
              <div className="flex items-center gap-2 text-[13px] font-bold text-[var(--adm-info-ink)]">
                <Scale className="size-4 shrink-0" />
                <span>
                  Posibles movimientos con monto distinto ({possibleAmountMismatches.length}{' '}
                  {possibleAmountMismatches.length === 1 ? 'pista' : 'pistas'})
                </span>
              </div>
              <p className="text-[12px] text-[var(--adm-ink-secondary)] mt-0.5">
                Registros no emparejados que comparten fecha, tipo y rendición entre PDF y Excel:
              </p>
              <ul className="mt-2 space-y-1.5 text-[12px] text-[var(--adm-ink)]">
                {possibleAmountMismatches.map((m) => (
                  <li key={m.id} className="adm-tabular flex flex-wrap items-center gap-1.5">
                    <span className="font-semibold">{m.pdf.fechaDisplay}</span>
                    <span className="text-[var(--adm-ink-muted)]">·</span>
                    <span>
                      PDF #{m.pdf.filaORegistro}: <strong>{formatCLP(m.pdf.monto)}</strong> ({m.pdf.glosa})
                    </span>
                    <span className="text-[var(--adm-ink-muted)]">vs</span>
                    <span>
                      Excel #{m.excel.filaORegistro}: <strong>{formatCLP(m.excel.monto)}</strong> ({m.excel.glosa})
                    </span>
                    <AdminBadge tone="warning">Dif: {formatCLP(m.diff)}</AdminBadge>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {/* 3b. Dos tablas de diferencias (ancho completo para evitar scroll horizontal) */}
          <div className="space-y-4">
            <DifferencesTable
              variant="pdf"
              title="Solo en PDF (FORBI)"
              subtitle="Movimientos presentes en FORBI que no se encontraron en Excel"
              records={result.soloPdf}
              totalGasto={result.totalSoloPdfGasto}
              totalNeto={result.totalSoloPdfNeto}
              duplicadosSet={duplicadosSet}
            />

            <DifferencesTable
              variant="excel"
              title="Solo en Excel (Caja Chica)"
              subtitle="Movimientos presentes en Excel que no se encontraron en FORBI"
              records={result.soloExcel}
              totalGasto={result.totalSoloExcelGasto}
              totalNeto={result.totalSoloExcelNeto}
              duplicadosSet={duplicadosSet}
            />
          </div>

          {/* 3e. Posibles duplicados */}
          <section className="rounded-[var(--adm-radius-lg)] border border-[var(--adm-border)] bg-[var(--adm-surface)] shadow-[var(--adm-shadow-sm)] overflow-hidden">
            <div className="px-4 py-3 border-b border-[var(--adm-border)] bg-[var(--adm-surface-subtle)] flex items-center justify-between gap-2 flex-wrap">
              <div className="flex items-center gap-2">
                <Copy className="size-4 text-[var(--adm-warning-ink)]" />
                <h3 className="text-[14px] font-bold text-[var(--adm-ink)]">
                  Posibles duplicados dentro de una misma fuente
                </h3>
                <AdminBadge
                  tone={result.duplicadosGrupos.length > 0 ? 'warning' : 'success'}
                >
                  {result.duplicadosGrupos.length}{' '}
                  {result.duplicadosGrupos.length === 1 ? 'grupo' : 'grupos'}
                </AdminBadge>
              </div>
              <span className="text-[12px] text-[var(--adm-ink-muted)]">
                Mismo monto + fecha o misma referencia de boleta/factura en glosa
              </span>
            </div>

            {result.duplicadosGrupos.length === 0 ? (
              <div className="p-6 text-center text-[13px] text-[var(--adm-ink-muted)]">
                No se detectaron posibles duplicados internos.
              </div>
            ) : (
              <div className="divide-y divide-[var(--adm-border-subtle)]">
                {result.duplicadosGrupos.map((g) => (
                  <div key={g.id} className="p-4 space-y-2">
                    <div className="flex items-center gap-2 flex-wrap">
                      <AdminBadge tone={g.origen === 'pdf' ? 'info' : 'brand'}>
                        {g.origen === 'pdf' ? 'PDF (FORBI)' : 'Excel (Caja Chica)'}
                      </AdminBadge>
                      <AdminBadge tone="warning">{g.label}</AdminBadge>
                    </div>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                      {g.records.map((r) => (
                        <div
                          key={r.id}
                          className="rounded-[var(--adm-radius-md)] border border-[var(--adm-border)] bg-[var(--adm-surface-subtle)] px-3 py-2 text-[12px] flex items-start justify-between gap-3"
                        >
                          <div className="min-w-0">
                            <div className="font-semibold text-[var(--adm-ink)] truncate">
                              #{r.filaORegistro} · {r.glosa}
                            </div>
                            <div className="text-[var(--adm-ink-muted)] mt-0.5">
                              {r.fechaDisplay} · {r.empresa || '—'} · Rend.{' '}
                              {r.rendicion || '—'}
                              {r.referencia ? ` · ${r.referencia}` : ''}
                            </div>
                          </div>
                          <span className="font-bold adm-tabular shrink-0 text-[var(--adm-ink)]">
                            {formatCLP(r.monto)}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* 3d. Bloque desplegable (colapsado por defecto) Registros coincidentes */}
          <section className="rounded-[var(--adm-radius-lg)] border border-[var(--adm-border)] bg-[var(--adm-surface)] shadow-[var(--adm-shadow-sm)] overflow-hidden">
            <button
              type="button"
              onClick={() => setShowMatched((prev) => !prev)}
              aria-expanded={showMatched}
              className="w-full px-4 py-3 flex items-center justify-between gap-3 bg-[var(--adm-surface-subtle)] hover:bg-[var(--adm-surface-hover)] transition-colors cursor-pointer text-left"
            >
              <div className="flex items-center gap-2">
                {showMatched ? (
                  <ChevronDown className="size-4 text-[var(--adm-ink-secondary)]" />
                ) : (
                  <ChevronRight className="size-4 text-[var(--adm-ink-secondary)]" />
                )}
                <h3 className="text-[14px] font-bold text-[var(--adm-ink)]">
                  Registros coincidentes
                </h3>
                <AdminBadge tone="success">
                  {result.coincidentes.length} pares
                </AdminBadge>
              </div>
              <span className="text-[12px] text-[var(--adm-ink-muted)]">
                {showMatched ? 'Ocultar detalle' : 'Ver detalle fila Excel ↔ registro PDF'}
              </span>
            </button>

            {showMatched && (
              <AdminTable
                density="compact"
                containerClassName="border-0 rounded-none shadow-none border-t border-[var(--adm-border)]"
                maxHeightClassName="max-h-[460px]"
              >
                <AdminTableHeader>
                  <AdminTableRow>
                    <AdminTableHead>Estado</AdminTableHead>
                    <AdminTableHead>Fecha Excel / PDF</AdminTableHead>
                    <AdminTableHead>Excel (Fila · Glosa)</AdminTableHead>
                    <AdminTableHead>PDF (Reg. · Glosa)</AdminTableHead>
                    <AdminTableHead className="text-right">Monto</AdminTableHead>
                  </AdminTableRow>
                </AdminTableHeader>
                <AdminTableBody>
                  {result.coincidentes.map((p) => (
                    <AdminTableRow key={p.id}>
                      <AdminTableCell className="whitespace-nowrap">
                        {p.matchType === 'exact' ? (
                          <AdminBadge tone="success">Exacto</AdminBadge>
                        ) : (
                          <AdminBadge tone="warning">Fecha distinta</AdminBadge>
                        )}
                      </AdminTableCell>
                      <AdminTableCell className="adm-tabular whitespace-nowrap">
                        {p.excel.fechaDisplay}
                        {p.excel.fecha !== p.pdf.fecha && (
                          <span className="text-[var(--adm-warning-ink)] block text-[11px]">
                            PDF: {p.pdf.fechaDisplay}
                          </span>
                        )}
                      </AdminTableCell>
                      <AdminTableCell className="min-w-[220px]">
                        <div className="font-medium text-[var(--adm-ink)]">
                          <span className="font-mono text-[11px] text-[var(--adm-ink-muted)] mr-1.5">
                            #{p.excel.filaORegistro}
                          </span>
                          {p.excel.glosa}
                        </div>
                        <div className="text-[11px] text-[var(--adm-ink-muted)]">
                          {p.excel.empresa || '—'} · Rend. {p.excel.rendicion || '—'}
                          {p.excel.receptor ? ` · ${p.excel.receptor}` : ''}
                        </div>
                      </AdminTableCell>
                      <AdminTableCell className="min-w-[220px]">
                        <div className="font-medium text-[var(--adm-ink)]">
                          <span className="font-mono text-[11px] text-[var(--adm-ink-muted)] mr-1.5">
                            #{p.pdf.filaORegistro}
                          </span>
                          {p.pdf.glosa}
                        </div>
                        <div className="text-[11px] text-[var(--adm-ink-muted)]">
                          {p.pdf.empresa || '—'} · Rend. {p.pdf.rendicion || '—'}
                        </div>
                      </AdminTableCell>
                      <AdminTableCell className="text-right font-semibold adm-tabular whitespace-nowrap">
                        {formatCLP(p.excel.monto)}
                      </AdminTableCell>
                    </AdminTableRow>
                  ))}
                </AdminTableBody>
              </AdminTable>
            )}
          </section>
        </div>
      )}
    </div>
  )
}
