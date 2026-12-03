import { jsPDF } from 'jspdf'
import * as XLSX from 'xlsx'
import { VoucherDetail } from '@/components/admin/VoucherPrintModal'
import { formatPdfDate } from '@/lib/voucher-pdf'

export interface OwnerSummaryRow {
  voucherId: string
  propertyLabel: string
  building: string
  unitNumber: string
  propertyType: string
  tenantName: string
  paymentDate: string
  isPaid: boolean
  paymentStatus: string
  receiptNumber: string
  invoiceNumber: string
  amount: number
  month: string
  year: number
}

export interface OwnerSummaryGroup {
  ownerKey: string
  ownerName: string
  ownerRut: string | null
  companyNames: string[]
  rows: OwnerSummaryRow[]
  totalAmount: number
  paidCount: number
  pendingCount: number
}

/**
 * Resuelve el propietario (Nuevo Asignatario, o Empresa si está vacío)
 */
export function resolveVoucherOwner(v: VoucherDetail): {
  ownerKey: string
  ownerName: string
  ownerRut: string | null
  companyName: string | null
} {
  const comp = v.company || v.contract?.company
  const rawAssignee = v.contract?.newAssignee?.trim()
  const rawCompany = comp?.name?.trim() || comp?.landlordName?.trim() || null

  const ownerName = (rawAssignee || rawCompany || 'SIN ASIGNAR').toUpperCase()
  const ownerKey = ownerName.replace(/\s+/g, ' ').trim()
  const ownerRut = (v.contract?.assigneeRut || comp?.rut || '').trim() || null

  return {
    ownerKey,
    ownerName,
    ownerRut,
    companyName: rawCompany ? rawCompany.toUpperCase() : null,
  }
}

/**
 * Determina el monto final a mostrar para un voucher en el resumen
 */
export function resolveVoucherSummaryAmount(v: VoucherDetail): number {
  const isPaid = Boolean(
    (v.paymentStatus || '').toLowerCase().includes('pagado') ||
      (v.paymentDate && v.paymentDate.trim() !== '' && v.paymentDate !== '-')
  )
  if (isPaid && v.collectedAmount && v.collectedAmount > 0) {
    return Math.round(v.collectedAmount)
  }
  return Math.round(v.totalMonth || v.totalRent || v.baseRent || 0)
}

/**
 * Agrupa una lista de vouchers por Nuevo Asignatario (o Empresa si está vacío)
 */
export function groupVouchersByOwner(vouchers: VoucherDetail[]): OwnerSummaryGroup[] {
  const map = new Map<
    string,
    {
      ownerKey: string
      ownerName: string
      ownerRut: string | null
      companySet: Set<string>
      rows: OwnerSummaryRow[]
    }
  >()

  for (const v of vouchers) {
    const { ownerKey, ownerName, ownerRut, companyName } = resolveVoucherOwner(v)
    if (!map.has(ownerKey)) {
      map.set(ownerKey, {
        ownerKey,
        ownerName,
        ownerRut,
        companySet: new Set<string>(),
        rows: [],
      })
    }

    const bucket = map.get(ownerKey)!
    if (!bucket.ownerRut && ownerRut) bucket.ownerRut = ownerRut
    if (companyName) bucket.companySet.add(companyName)

    const building = (v.contract?.building || '').trim()
    const unit = (v.contract?.unitNumber || '').trim()
    const pType = (v.contract?.propertyType || '').trim()

    // Etiqueta legible de propiedad: ej "AMALFI - Depto 1402" o "AMALFI - BOD-4"
    const unitPrefix =
      pType &&
      !unit.toUpperCase().startsWith('BOD') &&
      !unit.toUpperCase().startsWith('EST') &&
      !unit.toUpperCase().startsWith('LOC')
        ? pType === 'Departamento'
          ? 'Depto.'
          : pType
        : ''
    const propertyLabel = [building, [unitPrefix, unit].filter(Boolean).join(' ')]
      .filter(Boolean)
      .join(' · ')

    const hasDate = Boolean(v.paymentDate && v.paymentDate.trim() !== '' && v.paymentDate !== '-')
    const isPaid = hasDate || (v.paymentStatus || '').toLowerCase().includes('pagado')

    const amount = resolveVoucherSummaryAmount(v)

    bucket.rows.push({
      voucherId: v.id,
      propertyLabel: propertyLabel || 'Propiedad sin nombre',
      building,
      unitNumber: unit,
      propertyType: pType,
      tenantName: (v.contract?.tenantName || '').trim(),
      paymentDate: hasDate ? formatPdfDate(v.paymentDate) : '-',
      isPaid,
      paymentStatus: v.paymentStatus || (isPaid ? 'Pagado' : 'Pendiente'),
      receiptNumber: v.receiptNumber?.trim() || '-',
      invoiceNumber: v.invoiceNumber?.trim() || '-',
      amount,
      month: v.month || '',
      year: v.year || new Date().getFullYear(),
    })
  }

  return Array.from(map.values())
    .map((bucket) => {
      // Ordenar propiedades alfabéticamente por edificio y luego unidad
      bucket.rows.sort((a, b) => {
        const cmpB = a.building.localeCompare(b.building, 'es')
        if (cmpB !== 0) return cmpB
        return a.unitNumber.localeCompare(b.unitNumber, 'es', { numeric: true })
      })

      const totalAmount = bucket.rows.reduce((sum, r) => sum + r.amount, 0)
      const paidCount = bucket.rows.filter((r) => r.isPaid).length
      const pendingCount = bucket.rows.length - paidCount

      return {
        ownerKey: bucket.ownerKey,
        ownerName: bucket.ownerName,
        ownerRut: bucket.ownerRut,
        companyNames: Array.from(bucket.companySet),
        rows: bucket.rows,
        totalAmount,
        paidCount,
        pendingCount,
      }
    })
    .sort((a, b) => a.ownerName.localeCompare(b.ownerName, 'es'))
}

function formatMoney(amount: number): string {
  return `$${Math.round(amount || 0).toLocaleString('es-CL')}`
}

/**
 * Construye el documento PDF masivo donde CADA hoja corresponde a un Nuevo Asignatario / Propietario
 */
export function buildOwnerSummaryPdf(
  groups: OwnerSummaryGroup[],
  options: {
    periodLabel: string
    includeTenantSubtitle?: boolean
    filterDescription?: string
  }
): jsPDF {
  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'letter', // 215.9 x 279.4 mm
  })

  const pageWidth = 215.9
  const pageHeight = 279.4
  const marginX = 13
  const contentW = pageWidth - marginX * 2 // 189.9 mm
  const rightX = marginX + contentW

  const todayStr = new Date().toLocaleDateString('es-CL', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  })

  // Columnas de la tabla (total = 189.9 mm)
  // N° (9) | Propiedad (84) | Fecha Pago (24) | N° Recibo (21) | N° Factura (21) | Total (30.9)
  const colX = {
    num: marginX,
    prop: marginX + 9,
    date: marginX + 93,
    receipt: marginX + 117,
    invoice: marginX + 138,
    totalRight: rightX - 2,
  }

  const drawOwnerHeader = (
    group: OwnerSummaryGroup,
    sheetNum: number,
    totalSheetsForOwner: number
  ): number => {
    let y = 14

    // Banda superior de acento sutil
    doc.setFillColor(24, 24, 27)
    doc.rect(marginX, y, contentW, 1.4, 'F')
    y += 5.5

    // Etiqueta superior
    doc.setFont('helvetica', 'bold')
    doc.setFontSize(8)
    doc.setTextColor(113, 113, 122)
    doc.text('NYS RESIDENCIAL · RESUMEN DE LIQUIDACIÓN POR PROPIETARIO', marginX, y)

    doc.setFont('helvetica', 'normal')
    doc.text(`Emitido: ${todayStr}`, rightX, y, { align: 'right' })
    y += 6.5

    // Nombre del Nuevo Asignatario / Propietario (grande y claro)
    doc.setFont('helvetica', 'bold')
    doc.setFontSize(14)
    doc.setTextColor(15, 23, 42)
    doc.text(group.ownerName, marginX, y, { maxWidth: 128 })

    // Caja Período a la derecha
    const badgeW = 54
    const badgeH = 14
    const badgeX = rightX - badgeW
    const badgeY = y - 5

    doc.setFillColor(244, 244, 245)
    doc.setDrawColor(212, 212, 216)
    doc.setLineWidth(0.35)
    doc.roundedRect(badgeX, badgeY, badgeW, badgeH, 2, 2, 'FD')

    doc.setFont('helvetica', 'bold')
    doc.setFontSize(7)
    doc.setTextColor(113, 113, 122)
    doc.text('PERÍODO', badgeX + badgeW / 2, badgeY + 4.5, { align: 'center' })

    doc.setFont('helvetica', 'bold')
    doc.setFontSize(10)
    doc.setTextColor(15, 23, 42)
    doc.text(options.periodLabel.toUpperCase(), badgeX + badgeW / 2, badgeY + 10.5, {
      align: 'center',
      maxWidth: badgeW - 4,
    })

    // Subtítulos (RUT, Empresa y cantidad)
    y += 5.2
    doc.setFont('helvetica', 'normal')
    doc.setFontSize(8.5)
    doc.setTextColor(82, 82, 91)

    const metaParts: string[] = []
    if (group.ownerRut) metaParts.push(`RUT: ${group.ownerRut}`)
    if (group.companyNames.length > 0) {
      const otherCompanies = group.companyNames.filter((cn) => cn !== group.ownerName)
      if (otherCompanies.length > 0) {
        metaParts.push(`Mandante: ${otherCompanies.join(', ')}`)
      }
    }
    metaParts.push(
      `${group.rows.length} ${group.rows.length === 1 ? 'propiedad' : 'propiedades'}`
    )
    if (totalSheetsForOwner > 1) {
      metaParts.push(`Hoja ${sheetNum} de ${totalSheetsForOwner}`)
    }

    doc.text(metaParts.join('   •   '), marginX, y, { maxWidth: 130 })

    if (options.filterDescription) {
      y += 4.5
      doc.setFontSize(7.5)
      doc.setTextColor(113, 113, 122)
      doc.text(options.filterDescription, marginX, y, { maxWidth: 130 })
    }

    y = Math.max(y + 5.5, badgeY + badgeH + 5)

    // Encabezado de tabla
    const headerH = 8
    doc.setFillColor(24, 24, 27)
    doc.rect(marginX, y, contentW, headerH, 'F')

    doc.setFont('helvetica', 'bold')
    doc.setFontSize(8)
    doc.setTextColor(255, 255, 255)
    const textY = y + 5.3
    doc.text('#', colX.num + 2.5, textY)
    doc.text('PROPIEDAD / UNIDAD', colX.prop + 1, textY)
    doc.text('FECHA PAGO', colX.date + 12, textY, { align: 'center' })
    doc.text('N° RECIBO', colX.receipt + 10.5, textY, { align: 'center' })
    doc.text('N° FACTURA', colX.invoice + 10.5, textY, { align: 'center' })
    doc.text('TOTAL', colX.totalRight, textY, { align: 'right' })

    return y + headerH
  }

  const rowHeight = options.includeTenantSubtitle ? 9.5 : 7.4
  const maxContentY = pageHeight - 36 // Espacio seguro para el total final y pie de página

  let isFirstPageOverall = true

  groups.forEach((group) => {
    // Calcular cuántas hojas necesitará este asignatario
    const firstPageUsable = maxContentY - 48
    const rowsPerPage = Math.max(1, Math.floor(firstPageUsable / rowHeight))
    const totalSheetsForOwner = Math.max(1, Math.ceil(group.rows.length / rowsPerPage))

    let sheetIndex = 1
    if (!isFirstPageOverall) {
      doc.addPage('letter', 'portrait')
    }
    isFirstPageOverall = false

    let curY = drawOwnerHeader(group, sheetIndex, totalSheetsForOwner)

    group.rows.forEach((row, idx) => {
      // Si no cabe la fila, saltar a hoja de continuación del mismo asignatario
      if (curY + rowHeight > maxContentY) {
        doc.addPage('letter', 'portrait')
        sheetIndex++
        curY = drawOwnerHeader(group, sheetIndex, totalSheetsForOwner)
      }

      // Zebra striping muy sutil
      if (idx % 2 === 1) {
        doc.setFillColor(250, 250, 250)
        doc.rect(marginX, curY, contentW, rowHeight, 'F')
      }

      // Línea inferior sutil
      doc.setDrawColor(228, 228, 231)
      doc.setLineWidth(0.2)
      doc.line(marginX, curY + rowHeight, rightX, curY + rowHeight)

      const primaryTextY = options.includeTenantSubtitle ? curY + 4.3 : curY + 4.9

      // Correlativo #
      doc.setFont('helvetica', 'normal')
      doc.setFontSize(8)
      doc.setTextColor(113, 113, 122)
      doc.text(String(idx + 1), colX.num + 2.5, primaryTextY)

      // Nombre Propiedad / Unidad
      doc.setFont('helvetica', 'bold')
      doc.setFontSize(8.5)
      doc.setTextColor(24, 24, 27)
      const propTruncated =
        row.propertyLabel.length > 44
          ? `${row.propertyLabel.slice(0, 42)}…`
          : row.propertyLabel
      doc.text(propTruncated, colX.prop + 1, primaryTextY)

      // Subtítulo Arrendatario (opcional)
      if (options.includeTenantSubtitle && row.tenantName) {
        doc.setFont('helvetica', 'normal')
        doc.setFontSize(7)
        doc.setTextColor(113, 113, 122)
        const tenantTruncated =
          row.tenantName.length > 48 ? `${row.tenantName.slice(0, 46)}…` : row.tenantName
        doc.text(tenantTruncated, colX.prop + 1, curY + 8.1)
      }

      // Fecha de Pago
      doc.setFont('helvetica', 'normal')
      doc.setFontSize(8.2)
      if (row.isPaid) {
        doc.setTextColor(24, 24, 27)
      } else {
        doc.setTextColor(180, 83, 9) // Ámbar discreto si pendiente
      }
      doc.text(
        row.paymentDate !== '-' ? row.paymentDate : row.isPaid ? 'Pagado' : 'Pendiente',
        colX.date + 12,
        primaryTextY,
        { align: 'center' }
      )

      // N° Recibo
      doc.setTextColor(39, 39, 42)
      doc.text(row.receiptNumber, colX.receipt + 10.5, primaryTextY, { align: 'center' })

      // N° Factura
      doc.text(row.invoiceNumber, colX.invoice + 10.5, primaryTextY, { align: 'center' })

      // Total ($)
      doc.setFont('helvetica', 'bold')
      doc.setFontSize(8.5)
      doc.setTextColor(15, 23, 42)
      doc.text(formatMoney(row.amount), colX.totalRight, primaryTextY, { align: 'right' })

      curY += rowHeight
    })

    // Si no alcanza el bloque de Total Final, agregar hoja
    if (curY + 20 > pageHeight - 16) {
      doc.addPage('letter', 'portrait')
      sheetIndex++
      curY = drawOwnerHeader(group, sheetIndex, totalSheetsForOwner)
    }

    // =========================================================================
    // BLOQUE TOTAL FINAL DEL ASIGNATARIO
    // =========================================================================
    curY += 3
    const totalBoxH = 13
    doc.setFillColor(244, 244, 245)
    doc.setDrawColor(24, 24, 27)
    doc.setLineWidth(0.5)
    doc.roundedRect(marginX, curY, contentW, totalBoxH, 2, 2, 'FD')

    // Izquierda: resumen de conteo
    doc.setFont('helvetica', 'bold')
    doc.setFontSize(8.5)
    doc.setTextColor(63, 63, 70)
    const countSummary =
      group.pendingCount > 0
        ? `TOTAL ${group.rows.length} PROPIEDADES (${group.paidCount} pagadas · ${group.pendingCount} pendientes)`
        : `TOTAL ${group.rows.length} ${group.rows.length === 1 ? 'PROPIEDAD' : 'PROPIEDADES'}`
    doc.text(countSummary, marginX + 4, curY + 8)

    // Derecha: TOTAL FINAL
    doc.setFont('helvetica', 'bold')
    doc.setFontSize(8.5)
    doc.setTextColor(82, 82, 91)
    doc.text('TOTAL FINAL ASIGNATARIO:', colX.totalRight - 36, curY + 8, { align: 'right' })

    doc.setFont('helvetica', 'bold')
    doc.setFontSize(12)
    doc.setTextColor(15, 23, 42)
    doc.text(formatMoney(group.totalAmount), colX.totalRight, curY + 8.3, { align: 'right' })
  })

  // Numeración global en el pie de cada página
  const totalPages = doc.getNumberOfPages()
  for (let p = 1; p <= totalPages; p++) {
    doc.setPage(p)
    doc.setDrawColor(228, 228, 231)
    doc.setLineWidth(0.25)
    doc.line(marginX, pageHeight - 13, rightX, pageHeight - 13)

    doc.setFont('helvetica', 'normal')
    doc.setFontSize(7.5)
    doc.setTextColor(113, 113, 122)
    doc.text(
      `NYS Residencial · Resumen Masivo por Asignatario (${options.periodLabel})`,
      marginX,
      pageHeight - 8.5
    )
    doc.text(`Página ${p} de ${totalPages}`, rightX, pageHeight - 8.5, { align: 'right' })
  }

  return doc
}

/**
 * Descarga el PDF masivo de resumen por asignatario
 */
export function downloadOwnerSummaryPdf(
  groups: OwnerSummaryGroup[],
  options: {
    periodLabel: string
    includeTenantSubtitle?: boolean
    filterDescription?: string
  }
): void {
  const doc = buildOwnerSummaryPdf(groups, options)
  const safePeriod = options.periodLabel
    .replace(/[^a-zA-Z0-9\s-]/g, '')
    .trim()
    .replace(/\s+/g, '_')
  doc.save(`Resumen_Asignatarios_${safePeriod || 'Vouchers'}.pdf`)
}

/**
 * Abre el PDF masivo en una nueva pestaña listo para imprimir
 */
export function printOwnerSummaryPdf(
  groups: OwnerSummaryGroup[],
  options: {
    periodLabel: string
    includeTenantSubtitle?: boolean
    filterDescription?: string
  }
): void {
  const doc = buildOwnerSummaryPdf(groups, options)
  doc.autoPrint()
  const blobUrl = doc.output('bloburl')
  window.open(blobUrl, '_blank')
}

/**
 * Exporta un Excel con 1 hoja de Resumen Global + 1 pestaña individual por cada Nuevo Asignatario
 */
export function downloadOwnerSummaryExcel(
  groups: OwnerSummaryGroup[],
  periodLabel: string
): void {
  const wb = XLSX.utils.book_new()

  // Hoja 1: Resumen Global de Asignatarios
  const summaryRows = groups.map((g) => ({
    'PROPIETARIO / ASIGNATARIO': g.ownerName,
    RUT: g.ownerRut || '',
    PROPIEDADES: g.rows.length,
    PAGADAS: g.paidCount,
    PENDIENTES: g.pendingCount,
    'TOTAL FINAL ($)': g.totalAmount,
  }))
  const grandTotal = groups.reduce((s, g) => s + g.totalAmount, 0)
  const grandCount = groups.reduce((s, g) => s + g.rows.length, 0)
  summaryRows.push({
    'PROPIETARIO / ASIGNATARIO': 'TOTAL GENERAL',
    RUT: '',
    PROPIEDADES: grandCount,
    PAGADAS: groups.reduce((s, g) => s + g.paidCount, 0),
    PENDIENTES: groups.reduce((s, g) => s + g.pendingCount, 0),
    'TOTAL FINAL ($)': grandTotal,
  })

  const wsSummary = XLSX.utils.json_to_sheet(summaryRows)
  wsSummary['!cols'] = [
    { wch: 32 },
    { wch: 16 },
    { wch: 14 },
    { wch: 12 },
    { wch: 12 },
    { wch: 18 },
  ]
  XLSX.utils.book_append_sheet(wb, wsSummary, 'RESUMEN GENERAL')

  // 1 pestaña por cada Asignatario
  const usedSheetNames = new Set<string>(['RESUMEN GENERAL'])
  groups.forEach((g) => {
    const baseName = g.ownerName
      .replace(/[\\/?*[\]:]/g, '')
      .trim()
      .slice(0, 28) || 'ASIGNATARIO'
    let sheetName = baseName
    let suffix = 2
    while (usedSheetNames.has(sheetName)) {
      sheetName = `${baseName.slice(0, 25)}_${suffix++}`
    }
    usedSheetNames.add(sheetName)

    const rows: Record<string, any>[] = g.rows.map((r, idx) => ({
      '#': idx + 1,
      'PROPIEDAD / UNIDAD': r.propertyLabel,
      ARRENDATARIO: r.tenantName,
      'FECHA PAGO': r.paymentDate,
      'N° RECIBO': r.receiptNumber,
      'N° FACTURA': r.invoiceNumber,
      ESTADO: r.paymentStatus,
      'TOTAL ($)': r.amount,
    }))

    rows.push({
      '#': '',
      'PROPIEDAD / UNIDAD': `TOTAL FINAL — ${g.ownerName}`,
      ARRENDATARIO: '',
      'FECHA PAGO': '',
      'N° RECIBO': '',
      'N° FACTURA': '',
      ESTADO: '',
      'TOTAL ($)': g.totalAmount,
    })

    const ws = XLSX.utils.json_to_sheet(rows)
    ws['!cols'] = [
      { wch: 5 },
      { wch: 34 },
      { wch: 28 },
      { wch: 14 },
      { wch: 14 },
      { wch: 14 },
      { wch: 14 },
      { wch: 16 },
    ]
    XLSX.utils.book_append_sheet(wb, ws, sheetName)
  })

  const safePeriod = periodLabel
    .replace(/[^a-zA-Z0-9\s-]/g, '')
    .trim()
    .replace(/\s+/g, '_')
  XLSX.writeFile(wb, `Resumen_Asignatarios_${safePeriod || 'Vouchers'}.xlsx`)
}
