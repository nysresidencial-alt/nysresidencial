import * as XLSX from 'xlsx'
import {
  extractDocReference,
  normalizeText,
  parseChileanAmount,
  parseDateToISO,
  formatISOToDisplay,
} from './parsers'
import type { ExcelParseResult, NormalizedRecord } from './types'

function normalizeHeaderKey(val: unknown): string {
  return normalizeText(val)
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
}

export function parseCajaChicaExcel(buffer: ArrayBuffer): ExcelParseResult {
  const workbook = XLSX.read(buffer, { type: 'array', raw: true })

  const bdSheetName = workbook.SheetNames.find(
    (name) => name.trim().toUpperCase() === 'BD'
  )
  if (!bdSheetName) {
    throw new Error(
      `No se encontró la hoja "BD" en el archivo Excel. Hojas encontradas: ${workbook.SheetNames.join(', ') || 'ninguna'}.`
    )
  }

  const sheet = workbook.Sheets[bdSheetName]
  const rows = XLSX.utils.sheet_to_json<unknown[]>(sheet, {
    header: 1,
    raw: true,
    defval: '',
  })

  // Buscar fila de encabezados buscando "EMPRESA" y "FECHA"
  let headerIdx = -1
  let headersNorm: string[] = []
  for (let i = 0; i < Math.min(rows.length, 25); i++) {
    const row = rows[i]
    if (!Array.isArray(row)) continue
    const normRow = row.map((cell) => normalizeHeaderKey(cell))
    if (normRow.includes('EMPRESA') && normRow.includes('FECHA')) {
      headerIdx = i
      headersNorm = normRow
      break
    }
  }

  if (headerIdx === -1) {
    throw new Error(
      'No se encontraron los encabezados esperados ("EMPRESA" y "FECHA") en la hoja "BD".'
    )
  }

  const idxEmpresa = headersNorm.indexOf('EMPRESA')
  const idxRendicion = headersNorm.findIndex(
    (h) => h === 'RENDICION' || h.startsWith('RENDIC')
  )
  const idxFecha = headersNorm.indexOf('FECHA')
  const idxReceptor = headersNorm.findIndex((h) => h.includes('RECEPTOR'))
  const idxGranPartida = headersNorm.findIndex((h) => h === 'GRAN PARTIDA')
  const idxPartida = headersNorm.findIndex((h) => h === 'PARTIDA')
  const idxDetalle = headersNorm.findIndex((h) => h === 'DETALLE')

  // Columna de monto: suele llamarse "Columna2", o "MONTO", o estar entre MES DE CARGO y FORMA DE PAGO
  let idxMonto = headersNorm.findIndex(
    (h) => h === 'COLUMNA2' || h === 'MONTO' || h === 'IMPORTE'
  )
  if (idxMonto === -1) {
    const idxMesCargo = headersNorm.findIndex((h) => h.includes('MES DE CARGO'))
    const idxFormaPago = headersNorm.findIndex((h) => h.includes('FORMA DE PAGO'))
    if (idxMesCargo !== -1 && idxFormaPago === idxMesCargo + 2) {
      idxMonto = idxMesCargo + 1
    }
  }

  if (idxMonto === -1 || idxDetalle === -1) {
    throw new Error(
      'Faltan columnas requeridas en la hoja "BD" (monto "Columna2" o "DETALLE").'
    )
  }

  const records: NormalizedRecord[] = []
  const warnings: string[] = []
  let totalRawRows = 0

  for (let i = headerIdx + 1; i < rows.length; i++) {
    const row = rows[i]
    if (!Array.isArray(row)) continue

    const empresa = normalizeText(row[idxEmpresa])
    const detalle = idxDetalle !== -1 ? normalizeText(row[idxDetalle]) : ''
    const receptor = idxReceptor !== -1 ? normalizeText(row[idxReceptor]) : ''
    const rawFecha = row[idxFecha]
    const rawMonto = row[idxMonto]

    // Ignorar filas vacías o sin datos relevantes
    if (!empresa && !detalle && (rawFecha === '' || rawFecha === null) && (rawMonto === '' || rawMonto === null)) {
      continue
    }

    // Ignorar filas de subtotales o totales
    if (
      empresa.includes('TOTAL') ||
      empresa.includes('SUBTOTAL') ||
      detalle.startsWith('TOTAL ') ||
      detalle.startsWith('SUBTOTAL')
    ) {
      continue
    }

    totalRawRows++

    const fecha = parseDateToISO(rawFecha, 'mdy')
    const monto = parseChileanAmount(rawMonto)

    if (!fecha || monto === null) {
      // Si tiene contenido significativo pero no fecha/monto, reportar advertencia sin romper
      if (empresa && (detalle || receptor)) {
        warnings.push(`Fila ${i + 1} de Excel omitida por fecha o monto inválido.`)
      }
      continue
    }

    const rendicionRaw = idxRendicion !== -1 ? normalizeText(row[idxRendicion]) : ''
    const rendicionMatch = rendicionRaw.match(/\d+/)
    const rendicion = rendicionMatch ? rendicionMatch[0] : rendicionRaw

    const granPartida =
      idxGranPartida !== -1 ? normalizeText(row[idxGranPartida]) : undefined
    const partida = idxPartida !== -1 ? normalizeText(row[idxPartida]) : undefined

    const glosa = detalle || receptor || partida || '(SIN DETALLE)'
    const referencia = extractDocReference(`${glosa} ${receptor}`)

    records.push({
      id: `excel-${i + 1}`,
      origen: 'excel',
      fecha,
      fechaDisplay: formatISOToDisplay(fecha),
      mes: fecha.slice(0, 7),
      monto,
      glosa,
      receptor: receptor || undefined,
      rendicion,
      empresa,
      referencia,
      filaORegistro: i + 1,
      granPartida,
      partida,
    })
  }

  return {
    records,
    totalRawRows,
    headerRowNumber: headerIdx + 1,
    warnings,
  }
}

export function filterRecordsByDateRange(
  records: NormalizedRecord[],
  minDate?: string | null,
  maxDate?: string | null
): NormalizedRecord[] {
  return records.filter((r) => {
    if (minDate && r.fecha < minDate) return false
    if (maxDate && r.fecha > maxDate) return false
    return true
  })
}
