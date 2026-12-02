import { jsPDF } from 'jspdf'

export interface WorkOrderTask {
  description: string
  materialsCost: number
  laborCost: number
  laborDetail: string | null
  subtotal?: number
}

export interface WorkOrderPdfData {
  id?: string
  orderNumber: number
  status?: string
  startDate: string | null
  endDate: string | null
  ownerName: string
  propertyName: string
  unitLabel: string
  unitNumber: string | null
  billedTo: string | null
  billedToRut: string | null
  description: string
  tasks?: WorkOrderTask[] | null
  materialsCost: number
  laborCost: number
  laborDetail: string | null
  totalCost: number
  providerName: string | null
  providerRut: string | null
  bankName: string | null
  accountType: string | null
  accountNumber: string | null
  providerEmail: string | null
  tenantName: string | null
  observations: string | null
}

/**
 * Normaliza la lista de tareas de una orden (compatible con órdenes antiguas de 1 sola tarea)
 */
export function resolveWorkOrderTasks(order: {
  description: string
  tasks?: WorkOrderTask[] | unknown | null
  materialsCost: number
  laborCost: number
  laborDetail: string | null
  totalCost: number
}): WorkOrderTask[] {
  if (Array.isArray(order.tasks) && order.tasks.length > 0) {
    const valid = order.tasks
      .filter((t): t is Record<string, any> => Boolean(t && typeof t === 'object'))
      .map((t) => {
        const mat = Math.round(Number(t.materialsCost) || 0)
        const lab = Math.round(Number(t.laborCost) || 0)
        const sub =
          t.subtotal !== undefined && t.subtotal !== null && !isNaN(Number(t.subtotal))
            ? Math.round(Number(t.subtotal))
            : mat + lab
        return {
          description: String(t.description || '').trim().toUpperCase(),
          materialsCost: mat,
          laborCost: lab,
          laborDetail: t.laborDetail ? String(t.laborDetail).trim().toUpperCase() : null,
          subtotal: sub,
        }
      })
    if (valid.length > 0) return valid
  }

  return [
    {
      description: (order.description || '').trim().toUpperCase(),
      materialsCost: Math.round(Number(order.materialsCost) || 0),
      laborCost: Math.round(Number(order.laborCost) || 0),
      laborDetail: order.laborDetail ? order.laborDetail.trim().toUpperCase() : null,
      subtotal: Math.round(Number(order.totalCost) || 0),
    },
  ]
}

/**
 * Formatea fecha ISO (YYYY-MM-DD) a DD-MM-YYYY como aparece en la plantilla original (ej: 07-09-2026)
 */
export function formatWorkOrderDate(dateStr: string | null | undefined): string {
  if (!dateStr || !dateStr.trim()) return ''
  const raw = dateStr.trim()
  if (/^\d{4}-\d{2}-\d{2}/.test(raw)) {
    const [y, m, d] = raw.split('T')[0].split('-')
    return `${d}-${m}-${y}`
  }
  if (/^\d{2}\/\d{2}\/\d{4}$/.test(raw)) {
    return raw.replace(/\//g, '-')
  }
  return raw
}

/**
 * Formatea monto en CLP con signo $ y separador de miles con punto (ej: $1.901.506)
 */
export function formatWorkOrderMoney(amount: number | null | undefined): string {
  const num = Math.round(Number(amount) || 0)
  return `$${num.toLocaleString('es-CL')}`
}

/**
 * Formatea el detalle opcional de mano de obra entre paréntesis sin duplicarlos
 */
export function formatLaborDetail(detail: string | null | undefined): string {
  if (!detail || !detail.trim()) return ''
  const trimmed = detail.trim()
  if (trimmed.startsWith('(') && trimmed.endsWith(')')) return trimmed
  return `(${trimmed})`
}

/**
 * Combina Banco + Tipo de cuenta como en la plantilla: BANCO FALABELLA-CUENTA CORRIENTE
 */
export function formatBankLine(bankName: string | null | undefined, accountType: string | null | undefined): string {
  const b = (bankName || '').trim()
  const t = (accountType || '').trim()
  if (b && t) return `${b}-${t}`
  return b || t || ''
}

/**
 * Genera el PDF vectorial de la Orden de Trabajo idéntico a la plantilla física/Excel oficial
 */
export function buildWorkOrderPdfDocument(order: WorkOrderPdfData): jsPDF {
  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'letter', // 215.9 x 279.4 mm
  })

  const pageWidth = 215.9
  const marginX = 14
  const boxWidth = pageWidth - marginX * 2 // 187.9 mm
  const rightX = marginX + boxWidth
  const boxTop = 14

  const setTextBlack = () => doc.setTextColor(15, 15, 15)
  const drawDivider = (y: number, weight = 0.55) => {
    doc.setDrawColor(15, 15, 15)
    doc.setLineWidth(weight)
    doc.line(marginX, y, rightX, y)
  }

  setTextBlack()

  // =========================================================================
  // 1. TÍTULO: ORDEN DE TRABAJO N°: XX
  // =========================================================================
  let cursorY = boxTop
  const titleH = 9
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(11.5)
  doc.text(`ORDEN DE TRABAJO N°: ${order.orderNumber}`, pageWidth / 2, cursorY + 6, {
    align: 'center',
  })
  cursorY += titleH
  drawDivider(cursorY, 0.55)

  // =========================================================================
  // 2. BLOQUE DE DATOS DE PROPIEDAD, FECHAS Y CARGO
  // =========================================================================
  const metaTop = cursorY
  const lineH = 6.2
  const labelRightX = marginX + 43 // Eje vertical de etiquetas alineadas a la derecha
  const valueStartX = labelRightX + 2.5

  doc.setFontSize(10.5)
  doc.setFont('helvetica', 'normal')

  // Fila 1: FECHA/INICIO y FECHA/ TERM.
  let rowY = metaTop + 5.6
  doc.text('FECHA/INICIO:', labelRightX, rowY, { align: 'right' })
  doc.text(formatWorkOrderDate(order.startDate), valueStartX, rowY)

  const rightLabelX = marginX + 150
  doc.text('FECHA/ TERM.:', rightLabelX, rowY, { align: 'right' })
  const endDateStr = formatWorkOrderDate(order.endDate)
  if (endDateStr) {
    doc.text(endDateStr, rightLabelX + 2.5, rowY)
  }

  // Fila 2: PROPIETARIO
  rowY += lineH
  doc.text('PROPIETARIO:', labelRightX, rowY, { align: 'right' })
  doc.text((order.ownerName || '').trim().toUpperCase(), valueStartX, rowY, {
    maxWidth: boxWidth - (valueStartX - marginX) - 3,
  })

  // Fila 3: PROPIEDAD
  rowY += lineH
  doc.text('PROPIEDAD:', labelRightX, rowY, { align: 'right' })
  doc.text((order.propertyName || '').trim().toUpperCase(), valueStartX, rowY, {
    maxWidth: boxWidth - (valueStartX - marginX) - 3,
  })

  // Fila 4: CASA / DEPTO / BODEGA / etc.
  rowY += lineH
  const unitLabelClean = (order.unitLabel || 'CASA').trim().toUpperCase().replace(/:$/, '')
  doc.text(`${unitLabelClean}:`, labelRightX, rowY, { align: 'right' })
  doc.text((order.unitNumber || '').trim().toUpperCase(), valueStartX, rowY)

  // Fila 5: COMPRA O CARGO y RUT
  rowY += lineH
  doc.text('COMPRA O CARGO:', labelRightX, rowY, { align: 'right' })
  doc.text((order.billedTo || '').trim().toUpperCase(), valueStartX, rowY, {
    maxWidth: 74,
  })

  const rutLabelX = marginX + 135
  doc.text('RUT:', rutLabelX, rowY, { align: 'right' })
  doc.text((order.billedToRut || '').trim().toUpperCase(), rutLabelX + 2.5, rowY)

  cursorY = rowY + 3.5
  drawDivider(cursorY, 0.55)

  // =========================================================================
  // 3. CABECERA DESCRIPCION :
  // =========================================================================
  const descHeaderH = 7.5
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(10.5)
  doc.text('DESCRIPCION :', marginX + 8, cursorY + 5.2)
  cursorY += descHeaderH
  drawDivider(cursorY, 0.55)

  // =========================================================================
  // 4. CUERPO DE DESCRIPCIÓN + DESGLOSE DE COSTOS (1 O MÚLTIPLES TAREAS)
  // =========================================================================
  const descTop = cursorY
  const tasks = resolveWorkOrderTasks(order)
  const costLabelX = marginX + 109
  const costValX = costLabelX + 2.5

  if (tasks.length <= 1) {
    // Formato 100% idéntico a la plantilla original para 1 tarea
    const single = tasks[0]
    doc.setFont('helvetica', 'normal')
    doc.setFontSize(10.5)

    const descText = (single?.description || order.description || '').trim().toUpperCase()
    const descLines = doc.splitTextToSize(descText, boxWidth - 6)
    if (descLines.length > 0 && descText) {
      doc.text(descLines, marginX + 2.5, descTop + 6)
    }

    const descEndY = descTop + 6 + Math.max(descLines.length, 1) * 5.2
    const costsStartY = Math.max(descTop + 26, descEndY + 8)

    // MATERIALES
    doc.setFont('helvetica', 'normal')
    doc.text('MATERIALES:', costLabelX, costsStartY, { align: 'right' })
    doc.text(formatWorkOrderMoney(order.materialsCost), costValX, costsStartY)

    // MANO DE OBRA + detalle personalizable
    const laborY = costsStartY + 6.4
    doc.text('MANO DE OBRA:', costLabelX, laborY, { align: 'right' })
    const laborMoneyStr = formatWorkOrderMoney(order.laborCost)
    doc.text(laborMoneyStr, costValX, laborY)

    const laborDetailStr = formatLaborDetail(single?.laborDetail ?? order.laborDetail).toUpperCase()
    if (laborDetailStr) {
      const moneyWidth = doc.getTextWidth(laborMoneyStr)
      doc.text(laborDetailStr, costValX + moneyWidth + 5, laborY, {
        maxWidth: rightX - (costValX + moneyWidth + 7),
      })
    }

    // TOTAL (negrita)
    const totalY = laborY + 6.8
    doc.setFont('helvetica', 'bold')
    doc.text('TOTAL:', costLabelX, totalY, { align: 'right' })
    doc.text(formatWorkOrderMoney(order.totalCost), costValX, totalY)

    cursorY = Math.max(descTop + 50, totalY + 7)
  } else {
    // Múltiples tareas dentro del mismo recuadro de DESCRIPCION
    let taskY = descTop + 5.5
    const taskFontSize = tasks.length >= 4 ? 9.2 : 9.8
    const taskLineGap = tasks.length >= 4 ? 4.4 : 4.9

    tasks.forEach((task, idx) => {
      doc.setFont('helvetica', 'normal')
      doc.setFontSize(taskFontSize)
      const numberedText = `${idx + 1}. ${task.description}`
      const lines = doc.splitTextToSize(numberedText, boxWidth - 6)
      doc.text(lines, marginX + 2.5, taskY)

      let costY = taskY + Math.max(lines.length, 1) * (taskLineGap - 0.3) + 1.5

      // MATERIALES
      doc.text('MATERIALES:', costLabelX, costY, { align: 'right' })
      doc.text(formatWorkOrderMoney(task.materialsCost), costValX, costY)

      // MANO DE OBRA + detalle
      costY += taskLineGap
      doc.text('MANO DE OBRA:', costLabelX, costY, { align: 'right' })
      const laborStr = formatWorkOrderMoney(task.laborCost)
      doc.text(laborStr, costValX, costY)

      const detailStr = formatLaborDetail(task.laborDetail).toUpperCase()
      if (detailStr) {
        const w = doc.getTextWidth(laborStr)
        doc.text(detailStr, costValX + w + 4, costY, {
          maxWidth: rightX - (costValX + w + 6),
        })
      }

      // SUBTOTAL TAREA
      const subVal =
        task.subtotal !== undefined ? task.subtotal : task.materialsCost + task.laborCost
      costY += taskLineGap
      doc.setFont('helvetica', 'bold')
      doc.text('SUBTOTAL:', costLabelX, costY, { align: 'right' })
      doc.text(formatWorkOrderMoney(subVal), costValX, costY)

      taskY = costY + 3.5

      // Línea sutil separadora entre tareas
      if (idx < tasks.length - 1) {
        doc.setDrawColor(195, 195, 195)
        doc.setLineWidth(0.2)
        doc.line(marginX + 3, taskY - 1, rightX - 3, taskY - 1)
        doc.setDrawColor(15, 15, 15)
        taskY += 3.5
      }
    })

    // TOTAL GENERAL (negrita)
    const totalY = taskY + 3.5
    doc.setFont('helvetica', 'bold')
    doc.setFontSize(10.5)
    doc.text('TOTAL:', costLabelX, totalY, { align: 'right' })
    doc.text(formatWorkOrderMoney(order.totalCost), costValX, totalY)

    cursorY = Math.max(descTop + 50, totalY + 6.5)
  }

  drawDivider(cursorY, 0.55)

  // =========================================================================
  // 5. TRABAJO REALIZADO POR + RUT
  // =========================================================================
  const providerTop = cursorY
  doc.setFont('helvetica', 'normal')
  doc.setFontSize(10.5)

  doc.text(
    `TRABAJO REALIZADO POR: ${(order.providerName || '').trim().toUpperCase()}`,
    marginX + 2.5,
    providerTop + 6,
    { maxWidth: boxWidth - 5 }
  )
  doc.text(`RUT: ${(order.providerRut || '').trim().toUpperCase()}`, marginX + 2.5, providerTop + 13)

  cursorY = providerTop + 22
  drawDivider(cursorY, 0.55)

  // =========================================================================
  // 6. DATOS BANCARIOS
  // =========================================================================
  const bankTop = cursorY
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(10.5)
  doc.text('DATOS BANCARIOS', marginX + 2.5, bankTop + 6)

  doc.setFont('helvetica', 'normal')
  const bankLine = formatBankLine(order.bankName, order.accountType).toUpperCase()
  doc.text(bankLine, marginX + 2.5, bankTop + 12.8, { maxWidth: boxWidth - 5 })
  doc.text(
    `N° CUENTA:${(order.accountNumber || '').trim().toUpperCase()}`,
    marginX + 2.5,
    bankTop + 19.6
  )
  doc.text(
    `CORREO:${(order.providerEmail || '').trim().toLowerCase()}`,
    marginX + 2.5,
    bankTop + 26.4
  )

  cursorY = bankTop + 34
  drawDivider(cursorY, 0.55)

  // =========================================================================
  // 7. ARRENDATARIO
  // =========================================================================
  const tenantTop = cursorY
  doc.setFont('helvetica', 'normal')
  doc.setFontSize(10.5)
  doc.text(
    `ARRENDATARIO: ${(order.tenantName || '').trim().toUpperCase()}`,
    marginX + 2.5,
    tenantTop + 6.5,
    { maxWidth: boxWidth - 5 }
  )

  cursorY = tenantTop + 15
  drawDivider(cursorY, 0.55)

  // =========================================================================
  // 8. OBSERVACIONES
  // =========================================================================
  const obsTop = cursorY
  doc.setFont('helvetica', 'normal')
  doc.setFontSize(10.5)
  const obsText = (order.observations || '').trim().toUpperCase()
  if (obsText) {
    const obsLines = doc.splitTextToSize(`OBSERVACIONES: ${obsText}`, boxWidth - 5)
    doc.text(obsLines, marginX + 2.5, obsTop + 6.5)
    const obsHeight = Math.max(22, 10 + obsLines.length * 5.2)
    cursorY = obsTop + obsHeight
  } else {
    doc.text('OBSERVACIONES:', marginX + 2.5, obsTop + 6.5)
    cursorY = obsTop + 22
  }

  // =========================================================================
  // BORDE EXTERIOR GRUESO DE TODA LA ORDEN
  // =========================================================================
  doc.setDrawColor(15, 15, 15)
  doc.setLineWidth(0.75)
  doc.rect(marginX, boxTop, boxWidth, cursorY - boxTop)

  // =========================================================================
  // 9. FIRMAS INFERIORES: APROBADO / REVISADO
  // =========================================================================
  const sigLabelY = Math.min(252, cursorY + 14)
  const sigLineY = sigLabelY + 15

  doc.setFont('helvetica', 'normal')
  doc.setFontSize(11)
  const leftSigCenter = marginX + 54
  const rightSigCenter = marginX + 144

  doc.text('APROBADO', leftSigCenter, sigLabelY, { align: 'center' })
  doc.text('REVISADO', rightSigCenter, sigLabelY, { align: 'center' })

  doc.setLineWidth(0.45)
  doc.line(leftSigCenter - 19, sigLineY, leftSigCenter + 19, sigLineY)
  doc.line(rightSigCenter - 19, sigLineY, rightSigCenter + 19, sigLineY)

  return doc
}

/**
 * Descarga el archivo PDF de la Orden de Trabajo
 */
export function downloadWorkOrderPdf(order: WorkOrderPdfData): void {
  const doc = buildWorkOrderPdfDocument(order)
  const safeProp = (order.propertyName || 'OT')
    .replace(/[^a-zA-Z0-9\s-]/g, '')
    .trim()
    .replace(/\s+/g, '_')
    .slice(0, 30)
  const filename = `OT_${order.orderNumber}_${safeProp || 'Mantencion'}.pdf`
  doc.save(filename)
}

/**
 * Abre el PDF en una nueva pestaña para imprimir directamente
 */
export function printWorkOrderPdf(order: WorkOrderPdfData): void {
  const doc = buildWorkOrderPdfDocument(order)
  doc.autoPrint()
  const blobUrl = doc.output('bloburl')
  window.open(blobUrl, '_blank')
}
