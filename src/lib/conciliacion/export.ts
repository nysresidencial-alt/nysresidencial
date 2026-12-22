import * as XLSX from 'xlsx'
import jsPDF from 'jspdf'
import { formatCLP } from './parsers'
import type { NormalizedRecord, ReconcileResult } from './types'

function mapRecordToExportRow(r: NormalizedRecord) {
  return {
    Origen: r.origen === 'pdf' ? 'PDF (FORBI)' : 'Excel (Caja Chica)',
    'Fila / N° Reg.': r.filaORegistro,
    Fecha: r.fechaDisplay,
    Empresa: r.empresa,
    'N° Rendición': r.rendicion,
    'Glosa / Detalle': r.glosa,
    Receptor: r.receptor || '',
    Referencia: r.referencia || '',
    Monto: r.monto,
  }
}

export function exportReconciliationToExcel(
  result: ReconcileResult,
  meta: {
    excelFileName?: string
    pdfFileName?: string
    dateFrom?: string
    dateTo?: string
  }
) {
  const wb = XLSX.utils.book_new()

  const summaryRows = [
    { Concepto: 'Archivo Excel', Valor: meta.excelFileName || 'Caja Chica (.xlsx)' },
    { Concepto: 'Archivo PDF', Valor: meta.pdfFileName || 'FORBI (.pdf)' },
    { Concepto: 'Rango de fechas filtrado', Valor: `${meta.dateFrom || '-'} a ${meta.dateTo || '-'}` },
    { Concepto: 'Registros Excel', Valor: result.excelSummary.count },
    { Concepto: 'Registros PDF', Valor: result.pdfSummary.count },
    { Concepto: 'Gasto total Excel', Valor: result.excelSummary.gastos },
    { Concepto: 'Gasto total PDF', Valor: result.pdfSummary.gastos },
    { Concepto: 'Diferencia de gastos (PDF - Excel)', Valor: result.diferenciaGastos },
    { Concepto: 'Ingresos / Reposiciones Excel', Valor: result.excelSummary.ingresos },
    { Concepto: 'Ingresos / Reposiciones PDF', Valor: result.pdfSummary.ingresos },
    { Concepto: 'Neto Excel', Valor: result.excelSummary.neto },
    { Concepto: 'Neto PDF', Valor: result.pdfSummary.neto },
    { Concepto: 'Diferencia Neto (PDF - Excel)', Valor: result.diferenciaNeto },
    { Concepto: 'Solo en PDF (Gasto)', Valor: result.totalSoloPdfGasto },
    { Concepto: 'Solo en Excel (Gasto)', Valor: result.totalSoloExcelGasto },
    { Concepto: 'Cuadratura (Solo PDF - Solo Excel)', Valor: result.cuadraturaGastosCalculada },
    { Concepto: 'Estado Cuadratura', Valor: result.cuadraturaCalza ? 'CALZA' : 'NO CALZA' },
  ]

  const wsSummary = XLSX.utils.json_to_sheet(summaryRows)
  XLSX.utils.book_append_sheet(wb, wsSummary, 'Resumen')

  const wsSoloPdf = XLSX.utils.json_to_sheet(
    result.soloPdf.length > 0
      ? result.soloPdf.map(mapRecordToExportRow)
      : [{ Mensaje: 'Sin diferencias solo en PDF' }]
  )
  XLSX.utils.book_append_sheet(wb, wsSoloPdf, 'Solo en PDF')

  const wsSoloExcel = XLSX.utils.json_to_sheet(
    result.soloExcel.length > 0
      ? result.soloExcel.map(mapRecordToExportRow)
      : [{ Mensaje: 'Sin diferencias solo en Excel' }]
  )
  XLSX.utils.book_append_sheet(wb, wsSoloExcel, 'Solo en Excel')

  const wsCoincidentes = XLSX.utils.json_to_sheet(
    result.coincidentes.length > 0
      ? result.coincidentes.map((p) => ({
          Tipo: p.matchType === 'exact' ? 'Exacto' : 'Mismo mes / Fecha distinta',
          'Fecha Excel': p.excel.fechaDisplay,
          'Fecha PDF': p.pdf.fechaDisplay,
          Monto: p.excel.monto,
          'Fila Excel': p.excel.filaORegistro,
          'N° Reg PDF': p.pdf.filaORegistro,
          'Empresa Excel': p.excel.empresa,
          'Rendición Excel': p.excel.rendicion,
          'Glosa Excel': p.excel.glosa,
          'Glosa PDF': p.pdf.glosa,
        }))
      : [{ Mensaje: 'Sin registros coincidentes' }]
  )
  XLSX.utils.book_append_sheet(wb, wsCoincidentes, 'Coincidentes')

  const suffix = meta.dateFrom && meta.dateTo ? `${meta.dateFrom}_${meta.dateTo}` : 'reporte'
  XLSX.writeFile(wb, `conciliacion-caja-chica-forbi-${suffix}.xlsx`)
}

export function exportReconciliationToPdf(
  result: ReconcileResult,
  meta: {
    excelFileName?: string
    pdfFileName?: string
    dateFrom?: string
    dateTo?: string
  }
) {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' })
  const margin = 14
  let y = 16

  const ensureSpace = (needed: number) => {
    if (y + needed > 280) {
      doc.addPage()
      y = 16
    }
  }

  doc.setFontSize(15)
  doc.setFont('helvetica', 'bold')
  doc.text('Conciliación Caja Chica vs FORBI', margin, y)
  y += 6

  doc.setFontSize(9)
  doc.setFont('helvetica', 'normal')
  doc.text(`Excel: ${meta.excelFileName || '-'} | PDF: ${meta.pdfFileName || '-'}`, margin, y)
  y += 5
  doc.text(`Rango filtrado: ${meta.dateFrom || '-'} a ${meta.dateTo || '-'}`, margin, y)
  y += 8

  // Resumen
  doc.setFontSize(11)
  doc.setFont('helvetica', 'bold')
  doc.text('Resumen Comparativo', margin, y)
  y += 5

  doc.setFontSize(9)
  doc.setFont('helvetica', 'normal')
  const summaryLines = [
    `Registros: Excel ${result.excelSummary.count} | PDF ${result.pdfSummary.count}`,
    `Gasto total: Excel ${formatCLP(result.excelSummary.gastos)} | PDF ${formatCLP(result.pdfSummary.gastos)} | Dif: ${formatCLP(result.diferenciaGastosAbs)} (${result.gastoMayorFuente.toUpperCase()})`,
    `Ingresos / Reposiciones: Excel ${formatCLP(result.excelSummary.ingresos)} | PDF ${formatCLP(result.pdfSummary.ingresos)}`,
    `Neto: Excel ${formatCLP(result.excelSummary.neto)} | PDF ${formatCLP(result.pdfSummary.neto)} | Dif: ${formatCLP(result.diferenciaNeto)}`,
    `Cuadratura (Solo PDF - Solo Excel): ${formatCLP(result.totalSoloPdfGasto)} - ${formatCLP(result.totalSoloExcelGasto)} = ${formatCLP(result.cuadraturaGastosCalculada)} (${result.cuadraturaCalza ? 'CALZA' : 'NO CALZA'})`,
  ]
  for (const line of summaryLines) {
    ensureSpace(6)
    doc.text(line, margin, y)
    y += 5
  }
  y += 4

  const renderSection = (title: string, records: NormalizedRecord[]) => {
    ensureSpace(12)
    doc.setFontSize(11)
    doc.setFont('helvetica', 'bold')
    doc.text(`${title} (${records.length})`, margin, y)
    y += 5
    doc.setFontSize(8)
    doc.setFont('helvetica', 'normal')

    if (records.length === 0) {
      doc.text('Sin diferencias registradas.', margin, y)
      y += 6
      return
    }

    for (const r of records) {
      ensureSpace(10)
      const line = `[#${r.filaORegistro}] ${r.fechaDisplay} | ${r.empresa || '-'} | R:${r.rendicion || '-'} | ${formatCLP(r.monto)} | ${r.glosa}`
      const wrapped = doc.splitTextToSize(line, 182)
      doc.text(wrapped, margin, y)
      y += wrapped.length * 4 + 1.5
    }
    y += 3
  }

  renderSection('Solo en PDF (FORBI)', result.soloPdf)
  renderSection('Solo en Excel (Caja Chica)', result.soloExcel)

  const suffix = meta.dateFrom && meta.dateTo ? `${meta.dateFrom}_${meta.dateTo}` : 'reporte'
  doc.save(`conciliacion-caja-chica-forbi-${suffix}.pdf`)
}
