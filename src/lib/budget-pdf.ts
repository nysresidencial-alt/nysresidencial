import { jsPDF } from 'jspdf'

export interface BudgetItem {
  product: string
  unit: string
  quantity: number
  unitPriceNet: number
  totalNet: number
  invoiceNumber: string
  workDescription: string
}

export interface BudgetLaborItem {
  detail: string
  cost: number
}

export interface BudgetPdfData {
  id?: string
  budgetNumber: number
  status: string
  reportDate: string | null
  ownerName: string
  propertyName: string
  unitLabel: string
  unitNumber: string | null
  items: BudgetItem[]
  materialsTotal: number
  laborCost: number
  laborDetail: string | null
  laborItems?: BudgetLaborItem[] | null
  subtotal: number
  otherPercent: number
  otherCost: number
  totalNet: number
  ivaRate: number
  ivaAmount: number
  grandTotal: number
  observations?: string | null
}

export function resolveLaborItems(
  raw: unknown,
  fallbackCost = 0,
  fallbackDetail: string | null = null
): BudgetLaborItem[] {
  if (Array.isArray(raw) && raw.length > 0) {
    const parsed = raw
      .filter((item): item is Record<string, unknown> => Boolean(item && typeof item === 'object'))
      .map((item) => ({
        detail: String(item.detail || '').trim(),
        cost: Math.round(Number(item.cost) || 0),
      }))
      .filter((item) => item.detail !== '' || item.cost > 0)
    if (parsed.length > 0) return parsed
  }
  if (fallbackCost > 0 || (fallbackDetail && fallbackDetail.trim() !== '')) {
    return [{ detail: (fallbackDetail || '').trim(), cost: Math.round(Number(fallbackCost) || 0) }]
  }
  return []
}

export function resolveBudgetItems(raw: unknown): BudgetItem[] {
  if (!Array.isArray(raw)) return []
  return raw
    .filter((item): item is Record<string, unknown> => Boolean(item && typeof item === 'object'))
    .map((item) => {
      const quantity = Number(item.quantity) || 0
      const unitPriceNet = Math.round(Number(item.unitPriceNet) || 0)
      const totalNet =
        item.totalNet !== undefined && item.totalNet !== null && !isNaN(Number(item.totalNet))
          ? Math.round(Number(item.totalNet))
          : Math.round(quantity * unitPriceNet)
      return {
        product: String(item.product || '').trim(),
        unit: String(item.unit || 'UN').trim() || 'UN',
        quantity,
        unitPriceNet,
        totalNet,
        invoiceNumber: String(item.invoiceNumber || '').trim(),
        workDescription: String(item.workDescription || '').trim(),
      }
    })
    .filter((item) => item.product !== '' || item.totalNet > 0 || item.workDescription !== '')
}

export function formatBudgetClp(amount: number): string {
  const rounded = Math.round(Number(amount) || 0)
  return new Intl.NumberFormat('es-CL', {
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(rounded)
}

export function formatBudgetDate(dateStr: string | null | undefined): string {
  if (!dateStr || !dateStr.trim()) return '-'
  const clean = dateStr.trim().split('T')[0]
  if (/^\d{4}-\d{2}-\d{2}$/.test(clean)) {
    const [y, m, d] = clean.split('-')
    return `${d}-${m}-${y}`
  }
  return clean
}

export function computeBudgetTotals(params: {
  items: BudgetItem[]
  laborCost: number
  otherPercent: number
  ivaRate: number
}) {
  const materialsTotal = Math.round(
    params.items.reduce((acc, item) => acc + (Number(item.totalNet) || 0), 0)
  )
  const laborCost = Math.round(Number(params.laborCost) || 0)
  const subtotal = materialsTotal + laborCost
  const otherPercent = Number(params.otherPercent) || 0
  const otherCost = Math.round((subtotal * otherPercent) / 100)
  const totalNet = subtotal + otherCost
  const ivaRate = Number(params.ivaRate) || 0
  const ivaAmount = Math.round((totalNet * ivaRate) / 100)
  const grandTotal = totalNet + ivaAmount

  return {
    materialsTotal,
    laborCost,
    subtotal,
    otherPercent,
    otherCost,
    totalNet,
    ivaRate,
    ivaAmount,
    grandTotal,
  }
}

export function generateBudgetPdf(budget: BudgetPdfData): jsPDF {
  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'letter',
  })

  const pageWidth = doc.internal.pageSize.getWidth()
  const pageHeight = doc.internal.pageSize.getHeight()
  const marginX = 14
  const contentWidth = pageWidth - marginX * 2

  const items = resolveBudgetItems(budget.items)

  const drawTopHeader = (isFirstPage: boolean) => {
    doc.setFillColor(206, 17, 86) // #ce1156 NyS
    doc.rect(0, 0, pageWidth, 3.5, 'F')

    doc.setFont('helvetica', 'bold')
    doc.setFontSize(isFirstPage ? 14 : 11)
    doc.setTextColor(15, 23, 42)
    doc.text('INFORME DE REPARACIÓN Y MANTENCIÓN', marginX, 13)

    doc.setFont('helvetica', 'normal')
    doc.setFontSize(8.5)
    doc.setTextColor(100, 116, 139)
    doc.text('NyS Residencial — Gestión de Mantención y Presupuestos', marginX, 18)

    // Badge derecha: Presupuesto N° + Estado
    const numLabel = `Presupuesto N° ${String(budget.budgetNumber).padStart(2, '0')}`
    doc.setFont('helvetica', 'bold')
    doc.setFontSize(10)
    doc.setTextColor(15, 23, 42)
    doc.text(numLabel, pageWidth - marginX, 13, { align: 'right' })

    const statusUpper = (budget.status || 'En Revisión').toUpperCase()
    if (statusUpper.includes('APROB')) {
      doc.setTextColor(5, 150, 105)
    } else if (statusUpper.includes('RECHAZ')) {
      doc.setTextColor(220, 38, 38)
    } else if (statusUpper.includes('REVIS')) {
      doc.setTextColor(180, 83, 9)
    } else {
      doc.setTextColor(100, 116, 139)
    }
    doc.setFontSize(8.5)
    doc.text(`Estado: ${statusUpper}`, pageWidth - marginX, 18, { align: 'right' })

    let y = 23

    if (isFirstPage) {
      doc.setFillColor(248, 250, 252)
      doc.setDrawColor(203, 213, 225)
      doc.roundedRect(marginX, y, contentWidth, 16, 1.5, 1.5, 'FD')

      doc.setFont('helvetica', 'bold')
      doc.setFontSize(8.5)
      doc.setTextColor(71, 85, 105)
      doc.text('PROPIETARIO:', marginX + 3, y + 5.5)
      doc.text('EDIFICIO:', marginX + 3, y + 12)
      doc.text(`${(budget.unitLabel || 'DEPTO').toUpperCase()}:`, marginX + 115, y + 5.5)
      doc.text('FECHA:', marginX + 115, y + 12)

      doc.setFont('helvetica', 'bold')
      doc.setTextColor(15, 23, 42)
      doc.text((budget.ownerName || '-').toUpperCase().slice(0, 42), marginX + 29, y + 5.5)
      doc.text((budget.propertyName || '-').toUpperCase().slice(0, 42), marginX + 29, y + 12)
      doc.text((budget.unitNumber || '-').toUpperCase().slice(0, 22), marginX + 134, y + 5.5)
      doc.text(formatBudgetDate(budget.reportDate), marginX + 134, y + 12)

      y += 20
    } else {
      y += 3
    }

    // Cabecera de tabla
    doc.setFillColor(226, 232, 240)
    doc.rect(marginX, y, contentWidth, 7.5, 'F')
    doc.setDrawColor(148, 163, 184)
    doc.rect(marginX, y, contentWidth, 7.5, 'S')

    doc.setFont('helvetica', 'bold')
    doc.setFontSize(7.5)
    doc.setTextColor(15, 23, 42)

    doc.text('PRODUCTO', marginX + 2, y + 5)
    doc.text('UNID', marginX + 64, y + 5, { align: 'center' })
    doc.text('CANT', marginX + 77, y + 5, { align: 'right' })
    doc.text('P.U (NETO)', marginX + 99, y + 5, { align: 'right' })
    doc.text('TOTAL', marginX + 119, y + 5, { align: 'right' })
    doc.text('N° FACT.', marginX + 132, y + 5, { align: 'center' })
    doc.text('DESCRIPCIÓN DEL TRABAJO', marginX + 144, y + 5)

    return y + 7.5
  }

  let y = drawTopHeader(true)

  if (items.length === 0) {
    doc.setFont('helvetica', 'italic')
    doc.setFontSize(8.5)
    doc.setTextColor(100, 116, 139)
    doc.rect(marginX, y, contentWidth, 10, 'S')
    doc.text('Sin materiales / ítems registrados.', marginX + 4, y + 6.5)
    y += 10
  } else {
    items.forEach((item, idx) => {
      const productLines = doc.splitTextToSize((item.product || '-').toUpperCase(), 56)
      const descLines = doc.splitTextToSize((item.workDescription || '-').toUpperCase(), 42)
      const maxLines = Math.max(productLines.length, descLines.length, 1)
      const rowH = Math.max(6.5, maxLines * 4 + 2.5)

      if (y + rowH > pageHeight - 24) {
        doc.addPage()
        y = drawTopHeader(false)
      }

      if (idx % 2 === 1) {
        doc.setFillColor(248, 250, 252)
        doc.rect(marginX, y, contentWidth, rowH, 'F')
      }
      doc.setDrawColor(226, 232, 240)
      doc.rect(marginX, y, contentWidth, rowH, 'S')

      doc.setFont('helvetica', 'normal')
      doc.setFontSize(7.8)
      doc.setTextColor(15, 23, 42)

      doc.text(productLines, marginX + 2, y + 4.3)
      doc.text((item.unit || 'UN').toUpperCase(), marginX + 64, y + 4.3, { align: 'center' })
      doc.text(String(item.quantity || 0), marginX + 77, y + 4.3, { align: 'right' })
      doc.text(formatBudgetClp(item.unitPriceNet), marginX + 99, y + 4.3, { align: 'right' })
      doc.setFont('helvetica', 'bold')
      doc.text(formatBudgetClp(item.totalNet), marginX + 119, y + 4.3, { align: 'right' })

      doc.setFont('helvetica', 'normal')
      doc.text((item.invoiceNumber || '-').slice(0, 14), marginX + 132, y + 4.3, { align: 'center' })
      doc.text(descLines, marginX + 144, y + 4.3)

      y += rowH
    })
  }

  const laborLines = resolveLaborItems(
    budget.laborItems,
    budget.laborCost,
    budget.laborDetail
  )

  // Bloque de totales (si no cabe, saltar de página)
  const extraLaborLines = Math.max(0, laborLines.length - 1)
  const summaryHeight = 48 + extraLaborLines * 5.2
  if (y + summaryHeight + 16 > pageHeight - 12) {
    doc.addPage()
    y = drawTopHeader(false)
  }

  y += 5
  const labelX = marginX + 78
  const valueX = marginX + 122
  const detailX = marginX + 126

  const laborSummaryRows: Array<{
    label: string
    value: string
    bold?: boolean
    detail?: string | null
    dividerBefore?: boolean
  }> =
    laborLines.length <= 1
      ? [
          {
            label: 'Mano de obra',
            value: formatBudgetClp(budget.laborCost),
            detail: (laborLines[0]?.detail || budget.laborDetail || '').toUpperCase() || null,
          },
        ]
      : [
          {
            label: 'Mano de obra (total)',
            value: formatBudgetClp(budget.laborCost),
            bold: true,
          },
          ...laborLines.map((l, idx) => ({
            label: `  • Mano de obra ${idx + 1}`,
            value: formatBudgetClp(l.cost),
            detail: l.detail ? l.detail.toUpperCase() : null,
          })),
        ]

  const summaryRows: Array<{
    label: string
    value: string
    bold?: boolean
    detail?: string | null
    dividerBefore?: boolean
  }> = [
    { label: 'Total Materiales', value: formatBudgetClp(budget.materialsTotal) },
    ...laborSummaryRows,
    { label: 'Subtotal', value: formatBudgetClp(budget.subtotal), bold: true, dividerBefore: true },
    {
      label: `Otros Varios (${Number(budget.otherPercent) || 0}%)`,
      value: formatBudgetClp(budget.otherCost),
    },
    {
      label: 'Total (Neto)',
      value: formatBudgetClp(budget.totalNet),
      bold: true,
      dividerBefore: true,
    },
    { label: `IVA (${Number(budget.ivaRate) || 0}%)`, value: formatBudgetClp(budget.ivaAmount) },
    { label: 'TOTAL', value: `$ ${formatBudgetClp(budget.grandTotal)}`, bold: true, dividerBefore: true },
  ]

  doc.setDrawColor(203, 213, 225)
  doc.setFillColor(248, 250, 252)
  doc.roundedRect(marginX + 72, y - 2, contentWidth - 72, summaryHeight, 1.5, 1.5, 'FD')

  summaryRows.forEach((r) => {
    if (r.dividerBefore) {
      doc.setDrawColor(203, 213, 225)
      doc.line(labelX, y + 1, valueX + 2, y + 1)
      y += 2.2
    }
    doc.setFont('helvetica', r.bold ? 'bold' : 'normal')
    doc.setFontSize(r.label === 'TOTAL' ? 9.5 : 8.5)
    doc.setTextColor(15, 23, 42)
    doc.text(r.label, labelX, y + 4)
    doc.text(r.value, valueX, y + 4, { align: 'right' })

    if (r.detail) {
      doc.setFont('helvetica', 'normal')
      doc.setFontSize(7.5)
      doc.setTextColor(71, 85, 105)
      const detailLines = doc.splitTextToSize(r.detail, contentWidth - 128)
      doc.text(detailLines.slice(0, 2), detailX, y + 4)
    }

    y += 5.4
  })

  if (budget.observations && budget.observations.trim()) {
    y += 6
    if (y + 16 < pageHeight - 14) {
      doc.setFont('helvetica', 'bold')
      doc.setFontSize(8)
      doc.setTextColor(71, 85, 105)
      doc.text('OBSERVACIONES:', marginX, y)
      doc.setFont('helvetica', 'normal')
      doc.setTextColor(30, 41, 59)
      const obsLines = doc.splitTextToSize(budget.observations.trim(), contentWidth)
      doc.text(obsLines.slice(0, 3), marginX, y + 4.5)
    }
  }

  // Pie de página
  const totalPages = doc.getNumberOfPages()
  for (let p = 1; p <= totalPages; p++) {
    doc.setPage(p)
    doc.setFont('helvetica', 'normal')
    doc.setFontSize(8)
    doc.setTextColor(148, 163, 184)
    doc.text('www.nysresidencial.cl', marginX, pageHeight - 8)
    doc.text(`Página ${p} de ${totalPages}`, pageWidth - marginX, pageHeight - 8, {
      align: 'right',
    })
  }

  return doc
}
