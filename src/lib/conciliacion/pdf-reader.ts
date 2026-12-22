import {
  extractDocReference,
  extractRendicionInfo,
  formatISOToDisplay,
  normalizeText,
  parseChileanAmount,
  parseDateToISO,
} from './parsers'
import type { NormalizedRecord, PdfParseResult } from './types'

export interface PdfTextToken {
  str: string
  x: number
  y: number
}

const DATE_TOKEN_REGEX = /^\d{2}-\d{2}-\d{4}$/
const INT_TOKEN_REGEX = /^\d+$/

function isAmountToken(str: string): boolean {
  const s = str.trim()
  if (!s) return false
  // Debe parecer número chileno o negativo entre paréntesis
  if (!/^(\(?-?\$?\s*\d[\d.,]*\)?)$/.test(s)) return false
  return parseChileanAmount(s) !== null
}

/**
 * Agrupa tokens con coordenadas (x, y) de una página PDF en filas lógicas.
 */
export function groupTokensIntoRows(
  tokens: PdfTextToken[],
  yTolerance = 3.5
): PdfTextToken[][] {
  const filtered = tokens
    .map((t) => ({ ...t, str: t.str.replace(/\u00a0/g, ' ').trim() }))
    .filter((t) => t.str.length > 0)

  if (filtered.length === 0) return []

  // Ordenar de arriba hacia abajo (y descendente) y luego izquierda a derecha (x ascendente)
  filtered.sort((a, b) => {
    if (Math.abs(b.y - a.y) > yTolerance) return b.y - a.y
    return a.x - b.x
  })

  const rows: { anchorY: number; tokens: PdfTextToken[] }[] = []

  for (const token of filtered) {
    const lastRow = rows[rows.length - 1]
    if (lastRow && Math.abs(lastRow.anchorY - token.y) <= yTolerance) {
      lastRow.tokens.push(token)
    } else {
      rows.push({ anchorY: token.y, tokens: [token] })
    }
  }

  return rows.map((r) => r.tokens.sort((a, b) => a.x - b.x))
}

/**
 * Parsea las filas agrupadas (de todas las páginas) de un reporte FORBI.
 * Función pura y testeable sin depender de pdf.js en tests unitarios.
 */
export function parseForbiRows(
  pagesTokens: PdfTextToken[][]
): PdfParseResult {
  const records: NormalizedRecord[] = []
  const warnings: string[] = []
  let saldoInicial: number | null = null
  let saldoFinal: number | null = null
  let minDate: string | null = null
  let maxDate: string | null = null

  for (let pageIdx = 0; pageIdx < pagesTokens.length; pageIdx++) {
    const rows = groupTokensIntoRows(pagesTokens[pageIdx])

    for (const rowTokens of rows) {
      if (rowTokens.length < 5) continue

      const first = rowTokens[0].str
      const second = rowTokens[1].str

      // Cada fila válida empieza con: N° de registro (entero) + Fecha (dd-mm-aaaa)
      if (!INT_TOKEN_REGEX.test(first) || !DATE_TOKEN_REGEX.test(second)) {
        continue
      }

      const fecha = parseDateToISO(second, 'dmy')
      if (!fecha) continue

      // Los últimos 3 tokens de la fila deben ser debe, haber y saldo acumulado
      const tailTokens = rowTokens.slice(-3)
      if (!tailTokens.every((t) => isAmountToken(t.str))) {
        warnings.push(
          `Página ${pageIdx + 1}, registro #${first}: no se pudieron leer las columnas debe/haber/saldo.`
        )
        continue
      }

      const debe = parseChileanAmount(tailTokens[0].str) ?? 0
      const haber = parseChileanAmount(tailTokens[1].str) ?? 0
      const saldo = parseChileanAmount(tailTokens[2].str)

      if (saldo === null) continue

      const middleText = rowTokens
        .slice(2, rowTokens.length - 3)
        .map((t) => t.str)
        .join(' ')
      const middleNorm = normalizeText(middleText)

      // Primera fila: SALDO PERIODO ANTERIOR
      if (middleNorm.includes('SALDO PERIODO ANTERIOR')) {
        if (saldoInicial === null) {
          saldoInicial = saldo
        }
        saldoFinal = saldo
        continue
      }

      saldoFinal = saldo

      const monto = haber - debe
      const { rendicion, empresa, cleanGlosa } = extractRendicionInfo(middleNorm)
      const glosa = cleanGlosa || middleNorm
      const referencia = extractDocReference(glosa)

      if (!minDate || fecha < minDate) minDate = fecha
      if (!maxDate || fecha > maxDate) maxDate = fecha

      records.push({
        id: `pdf-${first}-${records.length + 1}`,
        origen: 'pdf',
        fecha,
        fechaDisplay: formatISOToDisplay(fecha),
        mes: fecha.slice(0, 7),
        monto,
        glosa,
        rendicion,
        empresa,
        referencia,
        filaORegistro: Number(first),
      })
    }
  }

  if (records.length === 0) {
    throw new Error(
      'No se encontraron movimientos válidos en el PDF. Verifica que sea un reporte de FORBI con texto seleccionable (no escaneado).'
    )
  }

  const sumaMovimientos = records.reduce((acc, r) => acc + r.monto, 0)
  const saldoCuadra =
    saldoInicial !== null && saldoFinal !== null
      ? sumaMovimientos === saldoFinal - saldoInicial
      : true

  if (saldoInicial !== null && saldoFinal !== null && !saldoCuadra) {
    warnings.push(
      `Posible error de lectura del PDF: la suma de movimientos (${sumaMovimientos}) no coincide con saldo final − saldo inicial (${saldoFinal - saldoInicial}).`
    )
  }

  return {
    records,
    saldoInicial,
    saldoFinal,
    sumaMovimientos,
    saldoCuadra,
    minDate,
    maxDate,
    pageCount: pagesTokens.length,
    warnings,
  }
}

/**
 * Extrae texto con coordenadas (x, y) desde un archivo PDF en el navegador usando pdfjs-dist.
 */
export async function parseForbiPdf(buffer: ArrayBuffer): Promise<PdfParseResult> {
  const pdfjsLib = await import('pdfjs-dist')

  if (typeof window !== 'undefined' && !pdfjsLib.GlobalWorkerOptions.workerSrc) {
    pdfjsLib.GlobalWorkerOptions.workerSrc = new URL(
      'pdfjs-dist/build/pdf.worker.min.mjs',
      import.meta.url
    ).toString()
  }

  const loadingTask = pdfjsLib.getDocument({ data: new Uint8Array(buffer) })
  const pdf = await loadingTask.promise

  const pagesTokens: PdfTextToken[][] = []

  for (let p = 1; p <= pdf.numPages; p++) {
    const page = await pdf.getPage(p)
    const content = await page.getTextContent()
    const tokens: PdfTextToken[] = []

    for (const item of content.items) {
      if ('str' in item && item.str.trim()) {
        const transform = item.transform as number[]
        tokens.push({
          str: item.str,
          x: transform[4] ?? 0,
          y: transform[5] ?? 0,
        })
      }
    }
    pagesTokens.push(tokens)
  }

  return parseForbiRows(pagesTokens)
}
