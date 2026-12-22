import type {
  DuplicateGroup,
  MatchPair,
  NormalizedRecord,
  ReconcileResult,
  SourceOrigin,
  SourceSummary,
} from './types'

const STOP_WORDS = new Set([
  'DE',
  'DEL',
  'LA',
  'EL',
  'LOS',
  'LAS',
  'EN',
  'PARA',
  'POR',
  'CON',
  'SIN',
  'Y',
  'A',
  'N',
  'NO',
  'NRO',
  'DEPTO',
  'DPTO',
  'DEPT',
])

function tokenize(text: string): Set<string> {
  const cleaned = text
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^A-Z0-9\s]/g, ' ')
    .trim()
  const tokens = new Set<string>()
  for (const part of cleaned.split(/\s+/)) {
    if (part.length >= 2 && !STOP_WORDS.has(part)) {
      tokens.add(part)
    }
  }
  return tokens
}

function glosaSimilarityScore(excel: NormalizedRecord, pdf: NormalizedRecord): number {
  const excelText = `${excel.glosa} ${excel.receptor ?? ''} ${excel.partida ?? ''}`
  const excelTokens = tokenize(excelText)
  const pdfTokens = tokenize(pdf.glosa)

  if (excelTokens.size === 0 || pdfTokens.size === 0) return 0

  let overlap = 0
  for (const t of pdfTokens) {
    if (excelTokens.has(t)) overlap++
  }

  // Jaccard ponderado hacia tokens del PDF encontrados en Excel (0..50)
  const unionSize = new Set([...excelTokens, ...pdfTokens]).size
  const jaccard = unionSize > 0 ? overlap / unionSize : 0
  const recallPdf = overlap / pdfTokens.size
  return Math.round((jaccard * 25 + recallPdf * 25) * 100) / 100
}

function computeCandidateScore(
  excel: NormalizedRecord,
  pdf: NormalizedRecord
): number {
  let score = 0

  // Mismo N° de rendición
  if (excel.rendicion && pdf.rendicion && excel.rendicion === pdf.rendicion) {
    score += 100
  }

  // Misma referencia documental (boleta / factura)
  if (excel.referencia && pdf.referencia && excel.referencia === pdf.referencia) {
    score += 80
  }

  // Misma empresa
  if (excel.empresa && pdf.empresa && excel.empresa === pdf.empresa) {
    score += 30
  }

  // Similitud textual de glosa / receptor
  score += glosaSimilarityScore(excel, pdf)

  return score
}

function summarizeRecords(records: NormalizedRecord[]): SourceSummary {
  let gastos = 0
  let ingresos = 0
  let neto = 0

  for (const r of records) {
    if (r.monto < 0) {
      gastos += Math.abs(r.monto)
    } else if (r.monto > 0) {
      ingresos += r.monto
    }
    neto += r.monto
  }

  return {
    count: records.length,
    gastos,
    ingresos,
    neto,
  }
}

function detectDuplicatesInSource(
  records: NormalizedRecord[],
  origen: SourceOrigin
): DuplicateGroup[] {
  const groups: DuplicateGroup[] = []

  // 1. Mismo monto y fecha dentro de la misma fuente
  const byAmountDate = new Map<string, NormalizedRecord[]>()
  for (const r of records) {
    const key = `${r.monto}|${r.fecha}`
    const list = byAmountDate.get(key)
    if (list) list.push(r)
    else byAmountDate.set(key, [r])
  }

  for (const [key, recs] of byAmountDate.entries()) {
    if (recs.length > 1) {
      groups.push({
        id: `dup-${origen}-amt-${key}`,
        origen,
        reason: 'same_amount_date',
        label: `Mismo monto y fecha (${recs[0].fechaDisplay})`,
        records: recs,
      })
    }
  }

  // 2. Misma referencia de boleta/factura en glosa dentro de la misma fuente
  const byDocRef = new Map<string, NormalizedRecord[]>()
  for (const r of records) {
    if (!r.referencia) continue
    const list = byDocRef.get(r.referencia)
    if (list) list.push(r)
    else byDocRef.set(r.referencia, [r])
  }

  for (const [ref, recs] of byDocRef.entries()) {
    if (recs.length > 1) {
      // Evitar duplicar exactamente el mismo conjunto si ya quedó en same_amount_date
      const ids = recs.map((r) => r.id).sort().join(',')
      const alreadySameSet = groups.some(
        (g) => g.records.map((r) => r.id).sort().join(',') === ids
      )
      if (!alreadySameSet) {
        groups.push({
          id: `dup-${origen}-ref-${ref}`,
          origen,
          reason: 'same_doc_ref',
          label: `Misma referencia documental (${ref})`,
          records: recs,
        })
      }
    }
  }

  return groups
}

function compareDiffOrder(a: NormalizedRecord, b: NormalizedRecord): number {
  if (a.fecha !== b.fecha) return a.fecha.localeCompare(b.fecha)
  if (a.monto !== b.monto) return a.monto - b.monto
  return String(a.filaORegistro).localeCompare(String(b.filaORegistro), 'es', {
    numeric: true,
  })
}

/**
 * Concilia por multiconjunto (consumo 1-a-1) los movimientos de Excel y PDF.
 */
export function reconcileRecords(
  excelRecords: NormalizedRecord[],
  pdfRecords: NormalizedRecord[]
): ReconcileResult {
  const usedExcelIndices = new Set<number>()
  const usedPdfIndices = new Set<number>()

  const coincidentes: MatchPair[] = []
  const coincidentesFechaDistinta: MatchPair[] = []

  // Fase 1: Coincidencia exacta de monto + fecha (consumo 1-a-1 por mejor puntaje)
  const exactCandidates: {
    pdfIdx: number
    excelIdx: number
    score: number
  }[] = []

  for (let pIdx = 0; pIdx < pdfRecords.length; pIdx++) {
    const pdf = pdfRecords[pIdx]
    for (let eIdx = 0; eIdx < excelRecords.length; eIdx++) {
      const excel = excelRecords[eIdx]
      if (pdf.monto === excel.monto && pdf.fecha === excel.fecha) {
        exactCandidates.push({
          pdfIdx: pIdx,
          excelIdx: eIdx,
          score: computeCandidateScore(excel, pdf),
        })
      }
    }
  }

  // Ordenar por mayor score y luego por orden de aparición para emparejamiento estable
  exactCandidates.sort((a, b) => {
    if (b.score !== a.score) return b.score - a.score
    if (a.pdfIdx !== b.pdfIdx) return a.pdfIdx - b.pdfIdx
    return a.excelIdx - b.excelIdx
  })

  for (const cand of exactCandidates) {
    if (usedPdfIndices.has(cand.pdfIdx) || usedExcelIndices.has(cand.excelIdx)) {
      continue
    }
    usedPdfIndices.add(cand.pdfIdx)
    usedExcelIndices.add(cand.excelIdx)
    coincidentes.push({
      id: `match-${pdfRecords[cand.pdfIdx].id}-${excelRecords[cand.excelIdx].id}`,
      excel: excelRecords[cand.excelIdx],
      pdf: pdfRecords[cand.pdfIdx],
      matchType: 'exact',
      score: cand.score,
    })
  }

  // Fase 2: Con los sobrantes, coincidencia por monto + mismo mes (fecha distinta)
  const monthCandidates: {
    pdfIdx: number
    excelIdx: number
    score: number
  }[] = []

  for (let pIdx = 0; pIdx < pdfRecords.length; pIdx++) {
    if (usedPdfIndices.has(pIdx)) continue
    const pdf = pdfRecords[pIdx]
    for (let eIdx = 0; eIdx < excelRecords.length; eIdx++) {
      if (usedExcelIndices.has(eIdx)) continue
      const excel = excelRecords[eIdx]
      if (pdf.monto === excel.monto && pdf.mes === excel.mes) {
        monthCandidates.push({
          pdfIdx: pIdx,
          excelIdx: eIdx,
          score: computeCandidateScore(excel, pdf),
        })
      }
    }
  }

  monthCandidates.sort((a, b) => {
    if (b.score !== a.score) return b.score - a.score
    if (a.pdfIdx !== b.pdfIdx) return a.pdfIdx - b.pdfIdx
    return a.excelIdx - b.excelIdx
  })

  for (const cand of monthCandidates) {
    if (usedPdfIndices.has(cand.pdfIdx) || usedExcelIndices.has(cand.excelIdx)) {
      continue
    }
    usedPdfIndices.add(cand.pdfIdx)
    usedExcelIndices.add(cand.excelIdx)
    const pair: MatchPair = {
      id: `match-${pdfRecords[cand.pdfIdx].id}-${excelRecords[cand.excelIdx].id}`,
      excel: excelRecords[cand.excelIdx],
      pdf: pdfRecords[cand.pdfIdx],
      matchType: 'same_month_diff_date',
      score: cand.score,
    }
    coincidentes.push(pair)
    coincidentesFechaDistinta.push(pair)
  }

  // Ordenar coincidentes por fecha PDF
  coincidentes.sort((a, b) => compareDiffOrder(a.pdf, b.pdf))

  const soloPdf = pdfRecords
    .filter((_, idx) => !usedPdfIndices.has(idx))
    .sort(compareDiffOrder)
  const soloExcel = excelRecords
    .filter((_, idx) => !usedExcelIndices.has(idx))
    .sort(compareDiffOrder)

  const excelSummary = summarizeRecords(excelRecords)
  const pdfSummary = summarizeRecords(pdfRecords)

  const diferenciaGastos = pdfSummary.gastos - excelSummary.gastos
  const diferenciaIngresos = pdfSummary.ingresos - excelSummary.ingresos
  const diferenciaNeto = pdfSummary.neto - excelSummary.neto

  const totalSoloPdfGasto = soloPdf.reduce(
    (acc, r) => (r.monto < 0 ? acc + Math.abs(r.monto) : acc),
    0
  )
  const totalSoloExcelGasto = soloExcel.reduce(
    (acc, r) => (r.monto < 0 ? acc + Math.abs(r.monto) : acc),
    0
  )

  const totalSoloPdfNeto = soloPdf.reduce((acc, r) => acc + r.monto, 0)
  const totalSoloExcelNeto = soloExcel.reduce((acc, r) => acc + r.monto, 0)

  const cuadraturaGastosCalculada = totalSoloPdfGasto - totalSoloExcelGasto
  const cuadraturaNetoCalculada = totalSoloPdfNeto - totalSoloExcelNeto

  const cuadraturaCalza =
    cuadraturaGastosCalculada === diferenciaGastos &&
    cuadraturaNetoCalculada === diferenciaNeto

  const duplicadosGrupos = [
    ...detectDuplicatesInSource(pdfRecords, 'pdf'),
    ...detectDuplicatesInSource(excelRecords, 'excel'),
  ]
  const duplicadosIdsSet = new Set<string>()
  for (const g of duplicadosGrupos) {
    for (const r of g.records) {
      duplicadosIdsSet.add(r.id)
    }
  }

  return {
    excelSummary,
    pdfSummary,
    diferenciaGastos,
    diferenciaGastosAbs: Math.abs(diferenciaGastos),
    gastoMayorFuente:
      diferenciaGastos > 0 ? 'pdf' : diferenciaGastos < 0 ? 'excel' : 'igual',
    diferenciaIngresos,
    diferenciaNeto,
    diferenciaNetoAbs: Math.abs(diferenciaNeto),
    netoMayorFuente:
      diferenciaNeto > 0 ? 'pdf' : diferenciaNeto < 0 ? 'excel' : 'igual',
    cuadra:
      diferenciaNeto === 0 &&
      diferenciaGastos === 0 &&
      soloPdf.length === 0 &&
      soloExcel.length === 0,
    soloPdf,
    soloExcel,
    coincidentes,
    coincidentesFechaDistinta,
    totalSoloPdfGasto,
    totalSoloExcelGasto,
    totalSoloPdfNeto,
    totalSoloExcelNeto,
    cuadraturaGastosCalculada,
    cuadraturaNetoCalculada,
    cuadraturaCalza,
    duplicadosIds: Array.from(duplicadosIdsSet),
    duplicadosGrupos,
  }
}
