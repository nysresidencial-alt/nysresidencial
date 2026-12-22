/**
 * Utilidades de parseo y normalización para Conciliación Caja Chica vs FORBI.
 */

export function normalizeText(value: unknown): string {
  if (value === null || value === undefined) return ''
  return String(value)
    .replace(/\u00a0/g, ' ')
    .trim()
    .replace(/\s+/g, ' ')
    .toLocaleUpperCase('es-CL')
}

/**
 * Parsea un monto en formato chileno o numérico.
 * Soporta:
 * - Números nativos (ej. -10700, 1222218)
 * - Paréntesis como negativo: "(-795.295)", "(-1.028.405)", "(-795,295)"
 * - Puntos o comas como separador de miles cuando van seguidos de bloques de 3 dígitos
 * - Asteriscos o signos $ sobrantes (ej. "-7,750*")
 */
export function parseChileanAmount(raw: unknown): number | null {
  if (raw === null || raw === undefined || raw === '') return null
  if (typeof raw === 'number') {
    return Number.isFinite(raw) ? Math.round(raw) : null
  }

  let str = String(raw).trim()
  if (!str) return null

  let isNegative = false
  if (str.startsWith('(') && str.endsWith(')')) {
    isNegative = true
    str = str.slice(1, -1).trim()
  }

  // Quitar símbolo de moneda, asteriscos y espacios
  str = str.replace(/[$\s*]/g, '')
  if (!str) return null

  if (str.startsWith('-')) {
    isNegative = true
    str = str.slice(1)
  } else if (str.startsWith('+')) {
    str = str.slice(1)
  }

  if (!str || !/\d/.test(str)) return null

  // Detectar si tiene separadores de miles (. o ,) vs decimal
  // En Chile/FORBI: 1.222.218 o 795,295 (separador de miles)
  const hasDot = str.includes('.')
  const hasComma = str.includes(',')

  if (hasDot && hasComma) {
    // El último separador suele ser decimal si tiene <=2 dígitos después, si tiene 3 son miles
    const lastDot = str.lastIndexOf('.')
    const lastComma = str.lastIndexOf(',')
    const sepIdx = Math.max(lastDot, lastComma)
    const afterLen = str.length - sepIdx - 1
    if (afterLen === 3) {
      str = str.replace(/[.,]/g, '')
    } else {
      const intPart = str.slice(0, sepIdx).replace(/[.,]/g, '')
      const decPart = str.slice(sepIdx + 1)
      str = `${intPart}.${decPart}`
    }
  } else if (hasDot || hasComma) {
    const sep = hasDot ? '.' : ','
    const parts = str.split(sep)
    const allGroupsOfThreeAfterFirst =
      parts.length > 1 && parts.slice(1).every((p) => p.length === 3 && /^\d+$/.test(p))
    if (allGroupsOfThreeAfterFirst) {
      str = parts.join('')
    } else if (parts.length === 2 && parts[1].length <= 2) {
      str = `${parts[0]}.${parts[1]}`
    } else {
      str = parts.join('')
    }
  }

  const num = Number(str)
  if (!Number.isFinite(num)) return null
  const rounded = Math.round(num)
  return isNegative ? -Math.abs(rounded) : rounded
}

/**
 * Convierte un serial de fecha Excel (epoch 1899-12-30) a YYYY-MM-DD sin desfase de zona horaria.
 */
export function excelSerialToISO(serial: number): string | null {
  if (!Number.isFinite(serial) || serial < 1) return null
  const wholeDays = Math.floor(serial)
  // Epoch de Excel: 1899-12-30 (considerando el bug bisiesto 1900 de Excel)
  const utcMs = Date.UTC(1899, 11, 30) + wholeDays * 86400000
  const d = new Date(utcMs)
  if (Number.isNaN(d.getTime())) return null
  const yyyy = d.getUTCFullYear()
  const mm = String(d.getUTCMonth() + 1).padStart(2, '0')
  const dd = String(d.getUTCDate()).padStart(2, '0')
  return `${yyyy}-${mm}-${dd}`
}

/**
 * Parsea una fecha (Date, serial Excel o string dd-mm-aaaa / dd/mm/aaaa / YYYY-MM-DD)
 * a formato ISO YYYY-MM-DD.
 */
export function parseDateToISO(
  raw: unknown,
  hint: 'dmy' | 'mdy' | 'auto' = 'dmy'
): string | null {
  if (raw === null || raw === undefined || raw === '') return null

  if (typeof raw === 'number') {
    return excelSerialToISO(raw)
  }

  if (raw instanceof Date) {
    if (Number.isNaN(raw.getTime())) return null
    const yyyy = raw.getFullYear()
    const mm = String(raw.getMonth() + 1).padStart(2, '0')
    const dd = String(raw.getDate()).padStart(2, '0')
    return `${yyyy}-${mm}-${dd}`
  }

  const str = String(raw).trim()
  if (!str) return null

  // ISO YYYY-MM-DD
  const isoMatch = str.match(/^(\d{4})[-/](\d{1,2})[-/](\d{1,2})/)
  if (isoMatch) {
    const [, y, m, d] = isoMatch
    return buildValidISO(Number(y), Number(m), Number(d))
  }

  // DD-MM-YYYY o DD/MM/YYYY o M/D/YYYY
  const slashMatch = str.match(/^(\d{1,2})[-/](\d{1,2})[-/](\d{2,4})$/)
  if (slashMatch) {
    const first = Number(slashMatch[1])
    const second = Number(slashMatch[2])
    let year = Number(slashMatch[3])
    if (year < 100) year += 2000

    let day: number
    let month: number
    if (first > 12) {
      day = first
      month = second
    } else if (second > 12) {
      month = first
      day = second
    } else if (hint === 'mdy') {
      month = first
      day = second
    } else {
      day = first
      month = second
    }
    return buildValidISO(year, month, day)
  }

  return null
}

function buildValidISO(year: number, month: number, day: number): string | null {
  if (year < 1990 || year > 2100 || month < 1 || month > 12 || day < 1 || day > 31) {
    return null
  }
  const d = new Date(Date.UTC(year, month - 1, day))
  if (
    d.getUTCFullYear() !== year ||
    d.getUTCMonth() !== month - 1 ||
    d.getUTCDate() !== day
  ) {
    return null
  }
  return `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`
}

export function formatISOToDisplay(iso: string): string {
  const m = iso.match(/^(\d{4})-(\d{2})-(\d{2})$/)
  if (!m) return iso
  return `${m[3]}-${m[2]}-${m[1]}`
}

export function formatCLP(amount: number): string {
  const rounded = Math.round(amount)
  const formatted = new Intl.NumberFormat('es-CL', {
    maximumFractionDigits: 0,
  }).format(Math.abs(rounded))
  return rounded < 0 ? `-$${formatted}` : `$${formatted}`
}

const COMPANY_TRUNCATION_MAP: Record<string, string> = {
  G: 'GP',
  R: 'RB',
  B: 'BC',
  J: 'JM',
  A: 'AMB',
  S: 'SR',
}

/**
 * Extrae el número de rendición y código de empresa desde variaciones como:
 * "RENDICI 17 RB", "RENDICIO 17 G", "RENDIC17GP", "RENDICION20GP", "RENDICIO20"
 */
export function extractRendicionInfo(text: string): {
  rendicion: string
  empresa: string
  cleanGlosa: string
} {
  const upper = normalizeText(text)
  const regex = /(?:^|\s)RENDIC(?:I|IO|ION)?\s*(\d{1,3})\s*([A-Z]{1,10})?$/i
  const match = upper.match(regex)
  if (!match) {
    // Intentar si viene sin espacio después de la glosa
    const inlineMatch = upper.match(/RENDIC(?:I|IO|ION)?\s*(\d{1,3})\s*([A-Z]{1,10})?\s*$/i)
    if (!inlineMatch) {
      return { rendicion: '', empresa: '', cleanGlosa: upper }
    }
    const rawEmp = (inlineMatch[2] || '').trim()
    const empresa = COMPANY_TRUNCATION_MAP[rawEmp] || rawEmp
    const cleanGlosa = upper.slice(0, inlineMatch.index).trim()
    return {
      rendicion: inlineMatch[1],
      empresa,
      cleanGlosa: cleanGlosa || upper,
    }
  }

  const rawEmp = (match[2] || '').trim()
  const empresa = COMPANY_TRUNCATION_MAP[rawEmp] || rawEmp
  const cleanGlosa = upper.slice(0, match.index).trim()

  return {
    rendicion: match[1],
    empresa,
    cleanGlosa: cleanGlosa || upper,
  }
}

/**
 * Extrae referencia de boleta/factura/BHE/BHT desde la glosa para detectar duplicados.
 * Ej: "B°468584358 DEPTO A-301" -> "B:468584358"
 *     "FACT N°2832496" -> "FACT:2832496"
 */
export function extractDocReference(glosa: string): string {
  const upper = normalizeText(glosa)
  if (!upper) return ''

  const patterns: [RegExp, string][] = [
    [/\bFACT(?:URA)?\.?\s*(?:N[°º]?|NRO\.?|N)?\s*0*(\d{2,})\b/, 'FACT'],
    [/\bBHE\.?\s*(?:N[°º]?|NRO\.?|N)?\s*0*(\d{1,})\b/, 'BHE'],
    [/\bBHT\.?\s*(?:N[°º]?|NRO\.?|N)?\s*0*(\d{1,})\b/, 'BHT'],
    [/\bNC\.?\s*(?:N[°º]?|NRO\.?|N)?\s*0*(\d{2,})\b/, 'NC'],
    [/\bB[°º]\s*0*(\d{3,})\b/, 'B'],
    [/\bBOLETA\s*(?:N[°º]?|NRO\.?|N)?\s*0*(\d{3,})\b/, 'B'],
  ]

  for (const [regex, prefix] of patterns) {
    const m = upper.match(regex)
    if (m && m[1]) {
      return `${prefix}:${m[1]}`
    }
  }

  return ''
}
