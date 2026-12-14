export const MONTHS_ORDERED = [
  'ENERO',
  'FEBRERO',
  'MARZO',
  'ABRIL',
  'MAYO',
  'JUNIO',
  'JULIO',
  'AGOSTO',
  'SEPTIEMBRE',
  'OCTUBRE',
  'NOVIEMBRE',
  'DICIEMBRE',
] as const

const MONTH_DISPLAY: Record<string, string> = {
  ENERO: 'Enero',
  FEBRERO: 'Febrero',
  MARZO: 'Marzo',
  ABRIL: 'Abril',
  MAYO: 'Mayo',
  JUNIO: 'Junio',
  JULIO: 'Julio',
  AGOSTO: 'Agosto',
  SEPTIEMBRE: 'Septiembre',
  OCTUBRE: 'Octubre',
  NOVIEMBRE: 'Noviembre',
  DICIEMBRE: 'Diciembre',
}

export function normalizeMonthUpper(month: string): string {
  return (month || '').trim().toUpperCase()
}

export function formatMonthTitle(month: string): string {
  const upper = normalizeMonthUpper(month)
  return MONTH_DISPLAY[upper] || upper
}

export function getPreviousMonthPeriod(
  month: string,
  year: number
): { month: string; year: number } | null {
  const idx = MONTHS_ORDERED.indexOf(normalizeMonthUpper(month) as (typeof MONTHS_ORDERED)[number])
  if (idx === -1) return null
  if (idx === 0) {
    return { month: 'DICIEMBRE', year: year - 1 }
  }
  return { month: MONTHS_ORDERED[idx - 1], year }
}

export function getNextMonthPeriod(
  month: string,
  year: number
): { month: string; year: number } | null {
  const idx = MONTHS_ORDERED.indexOf(normalizeMonthUpper(month) as (typeof MONTHS_ORDERED)[number])
  if (idx === -1) return null
  if (idx === 11) {
    return { month: 'ENERO', year: year + 1 }
  }
  return { month: MONTHS_ORDERED[idx + 1], year }
}

export function buildPreviousBalanceLabel(prevMonth: string, balance: number): string | null {
  const rounded = Math.round(Number(balance) || 0)
  if (rounded === 0) return null
  const monthName = formatMonthTitle(prevMonth)
  return rounded > 0 ? `Saldo ${monthName}` : `Saldo a Favor ${monthName}`
}

/**
 * Calcula total exigible del mes, saldo de cierre con signo (+ deuda, 0 saldado, - saldo a favor)
 * y el estado correspondiente ("Pagado", "Pendiente", "Saldo a Favor").
 *
 * Regla de negocio:
 * - Si queda deuda > 0 (aunque haya abonado un parcial): estado = "Pendiente", pendingBalance = deuda > 0
 * - Si queda saldo exacto = 0: estado = "Pagado", pendingBalance = 0
 * - Si pagó de más (o el saldo a favor anterior supera el canon del mes): estado = "Saldo a Favor", pendingBalance < 0
 */
export function computeVoucherBalanceState(params: {
  totalRent: number
  guaranteeAmount?: number | null
  previousBalance?: number | null
  collectedAmount: number
  hasPaymentDate?: boolean
  nonCollectibleStatus?: string | null
}): {
  totalMonth: number
  pendingBalance: number
  paymentStatus: string
} {
  const nonCollectible = (params.nonCollectibleStatus || '').trim()
  if (['Disponible', 'Vendido', 'Nulo'].includes(nonCollectible)) {
    return {
      totalMonth: Math.max(0, Math.round(params.totalRent || 0)),
      pendingBalance: 0,
      paymentStatus: nonCollectible,
    }
  }

  const baseMonthly = Math.round(Number(params.totalRent) || 0) + Math.round(Number(params.guaranteeAmount) || 0)
  const prevBal = Math.round(Number(params.previousBalance) || 0)
  const rawTotal = baseMonthly + prevBal
  const collected = Math.max(0, Math.round(Number(params.collectedAmount) || 0))

  // Si un saldo a favor anterior supera incluso el mes actual (rawTotal < 0),
  // el cobro del mes es $0 y el remanente negativo sigue como saldo a favor para el próximo mes.
  const totalMonth = Math.max(0, rawTotal)
  const signedPending = rawTotal - collected

  if (signedPending > 0) {
    return {
      totalMonth,
      pendingBalance: signedPending,
      paymentStatus: 'Pendiente',
    }
  }

  if (signedPending < 0) {
    return {
      totalMonth,
      pendingBalance: signedPending,
      paymentStatus: 'Saldo a Favor',
    }
  }

  // signedPending === 0
  return {
    totalMonth,
    pendingBalance: 0,
    paymentStatus: 'Pagado',
  }
}

export function isNonCarryableStatus(status: string | null | undefined): boolean {
  const low = (status || '').trim().toLowerCase()
  return low === 'disponible' || low === 'vendido' || low === 'nulo'
}
