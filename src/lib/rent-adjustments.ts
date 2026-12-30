import { parseContractDate } from '@/lib/contract-renewals'

export type AdjustmentCategory = 'Tasa' | 'IPC' | 'UF' | 'Sin Reajuste' | 'Sin Definir'
export type IpcFrequency = 'SEMESTRAL' | 'ANUAL' | 'SIN_DEFINIR'
export type ClassificationCode =
  | ''
  | 'Tasa'
  | 'IPC_SEMESTRAL'
  | 'IPC_ANUAL'
  | 'IPC'
  | 'UF'
  | 'Sin Reajuste'

export type RateRuleType =
  | 'COMPLETA'
  | 'PROPORCIONAL'
  | 'EXENTO'
  | 'SIN_FECHA'

export interface RateCalculationResult {
  rule: RateRuleType
  ruleLabel: string
  ruleReason: string
  eligible: boolean
  monthsElapsed: number | null
  baseRate: number // ej. 3 (%)
  appliedRate: number // ej. 3, 1.5, 0 (%)
  previousRent: number
  adjustmentAmount: number
  newRent: number
}

export interface AdjustmentPeriodOption {
  label: string // ej. "Enero 2027"
  effectiveDate: string // ej. "2027-01-01"
  semester: 'ENERO' | 'JULIO'
  year: number
}

/**
 * Normaliza el campo adjustmentType guardado en DB a una categoría consistente.
 * Mantiene compatibilidad con valores heredados ("Porcentaje Fijo", "Fijo", etc.).
 */
export function normalizeAdjustmentCategory(raw: string | null | undefined): AdjustmentCategory {
  if (!raw || !raw.trim()) return 'Sin Definir'
  const val = raw.trim().toLowerCase()
  if (val.includes('ipc')) return 'IPC'
  if (val === 'uf' || val.includes('en uf')) return 'UF'
  if (val.includes('sin reajuste') || val === 'ninguno' || val === 'no aplica') return 'Sin Reajuste'
  if (val.includes('tasa') || val.includes('fijo') || val.includes('porcentaje')) return 'Tasa'
  return 'Sin Definir'
}

/**
 * Determina si un contrato IPC se reajusta semestralmente (Cada 6 meses) o anualmente (Cada 12 meses).
 */
export function normalizeIpcFrequency(
  adjustmentType: string | null | undefined,
  adjustmentFrequency: string | null | undefined
): IpcFrequency {
  const combined = `${adjustmentType || ''} ${adjustmentFrequency || ''}`.toLowerCase()
  if (combined.includes('semestral') || combined.includes('6 mes')) return 'SEMESTRAL'
  if (combined.includes('anual') || combined.includes('12 mes')) return 'ANUAL'
  return 'SIN_DEFINIR'
}

/**
 * Convierte (adjustmentType, adjustmentFrequency) al código unificado de clasificación en UI.
 */
export function getClassificationCode(
  adjustmentType: string | null | undefined,
  adjustmentFrequency: string | null | undefined
): ClassificationCode {
  const cat = normalizeAdjustmentCategory(adjustmentType)
  if (cat === 'Sin Definir') return ''
  if (cat === 'IPC') {
    const freq = normalizeIpcFrequency(adjustmentType, adjustmentFrequency)
    if (freq === 'SEMESTRAL') return 'IPC_SEMESTRAL'
    if (freq === 'ANUAL') return 'IPC_ANUAL'
    return 'IPC'
  }
  return cat
}

/**
 * Convierte adjustmentPercentage guardado en DB (puede venir como 0.03 o como 3) a porcentaje legible (ej. 3).
 */
export function normalizePercentToDisplay(raw: number | null | undefined): number {
  const num = Number(raw || 0)
  if (!Number.isFinite(num) || num === 0) return 0
  // Convención histórica de NyS: valores <= 1 se guardan en decimal (0.03 = 3%)
  const pct = num > 0 && num <= 1 ? num * 100 : num
  return Math.round(pct * 100) / 100
}

/**
 * Genera opciones de períodos semestrales (Enero y Julio) alrededor de la fecha actual.
 */
export function getSemiannualPeriodOptions(referenceDate: Date = new Date()): AdjustmentPeriodOption[] {
  const currentYear = referenceDate.getFullYear()
  const years = [currentYear - 1, currentYear, currentYear + 1]
  const options: AdjustmentPeriodOption[] = []

  for (const year of years) {
    options.push({
      label: `Enero ${year}`,
      effectiveDate: `${year}-01-01`,
      semester: 'ENERO',
      year,
    })
    options.push({
      label: `Julio ${year}`,
      effectiveDate: `${year}-07-01`,
      semester: 'JULIO',
      year,
    })
  }
  return options
}

/**
 * Sugiere el período semestral activo/próximo (Enero o Julio) según la fecha actual.
 * - Nov, Dic, Ene, Feb -> Enero del ciclo correspondiente
 * - Mar..Oct -> Julio del año actual
 */
export function getDefaultSemiannualPeriod(referenceDate: Date = new Date()): AdjustmentPeriodOption {
  const year = referenceDate.getFullYear()
  const month = referenceDate.getMonth() + 1 // 1..12

  if (month >= 11) {
    return {
      label: `Enero ${year + 1}`,
      effectiveDate: `${year + 1}-01-01`,
      semester: 'ENERO',
      year: year + 1,
    }
  }
  if (month <= 2) {
    return {
      label: `Enero ${year}`,
      effectiveDate: `${year}-01-01`,
      semester: 'ENERO',
      year,
    }
  }
  return {
    label: `Julio ${year}`,
    effectiveDate: `${year}-07-01`,
    semester: 'JULIO',
    year,
  }
}

/**
 * Calcula los meses transcurridos entre dos fechas (calendario exacto con fracción por días sobre 30).
 */
export function calculateMonthsElapsed(startDate: Date, effectiveDate: Date): number {
  const yearDiff = effectiveDate.getFullYear() - startDate.getFullYear()
  const monthDiff = effectiveDate.getMonth() - startDate.getMonth()
  const dayDiff = effectiveDate.getDate() - startDate.getDate()
  const rawMonths = yearDiff * 12 + monthDiff + dayDiff / 30
  return Math.round(rawMonths * 100) / 100
}

/**
 * Aplica las reglas de negocio de reajuste semestral por tasa (ej: 3% en Enero y Julio):
 * - Si han transcurrido <= 2 meses desde inicio de contrato: EXENTO (0%, no se reajusta)
 * - Si han transcurrido > 2 meses y < 6 meses: PROPORCIONAL = (meses / 6) * tasaBase
 * - Si han transcurrido >= 6 meses: TASA COMPLETA = tasaBase
 * - Si no hay fecha de inicio registrada: advierte SIN_FECHA y propone tasa completa para revisión
 */
export function calculateSemiannualRateAdjustment(params: {
  contractDate: string | null | undefined
  effectiveDate: string
  currentRent: number
  baseRatePercent?: number
  overrideRatePercent?: number | null
}): RateCalculationResult {
  const baseRate = Number.isFinite(Number(params.baseRatePercent))
    ? Number(params.baseRatePercent)
    : 3
  const previousRent = Math.max(0, Math.round(Number(params.currentRent) || 0))

  const startDate = parseContractDate(params.contractDate)
  const refDate = parseContractDate(params.effectiveDate)

  // Si hay override manual de tasa
  if (
    params.overrideRatePercent !== undefined &&
    params.overrideRatePercent !== null &&
    Number.isFinite(Number(params.overrideRatePercent))
  ) {
    const manualRate = Math.max(0, Math.round(Number(params.overrideRatePercent) * 100) / 100)
    const monthsElapsed =
      startDate && refDate ? calculateMonthsElapsed(startDate, refDate) : null
    const adjustmentAmount = Math.round(previousRent * (manualRate / 100))
    return {
      rule: manualRate === 0 ? 'EXENTO' : 'COMPLETA',
      ruleLabel: `Manual (${manualRate}%)`,
      ruleReason: 'Porcentaje definido manualmente',
      eligible: manualRate > 0,
      monthsElapsed,
      baseRate,
      appliedRate: manualRate,
      previousRent,
      adjustmentAmount,
      newRent: previousRent + adjustmentAmount,
    }
  }

  if (!startDate || !refDate) {
    const adjustmentAmount = Math.round(previousRent * (baseRate / 100))
    return {
      rule: 'SIN_FECHA',
      ruleLabel: `Sin fecha inicio (${baseRate}%)`,
      ruleReason: 'No registra fecha de inicio; verificar antigüedad antes de aplicar',
      eligible: true,
      monthsElapsed: null,
      baseRate,
      appliedRate: baseRate,
      previousRent,
      adjustmentAmount,
      newRent: previousRent + adjustmentAmount,
    }
  }

  const monthsElapsed = calculateMonthsElapsed(startDate, refDate)

  // Excepción 1: 2 meses o menos -> NO se reajusta
  if (monthsElapsed <= 2) {
    return {
      rule: 'EXENTO',
      ruleLabel: 'Exento (≤ 2 meses)',
      ruleReason:
        monthsElapsed < 0
          ? 'Inicio de contrato posterior a la fecha de reajuste'
          : `Solo ${monthsElapsed.toLocaleString('es-CL', { maximumFractionDigits: 1 })} mes(es) transcurridos (≤ 2 meses)`,
      eligible: false,
      monthsElapsed,
      baseRate,
      appliedRate: 0,
      previousRent,
      adjustmentAmount: 0,
      newRent: previousRent,
    }
  }

  // Excepción 2: Más de 2 meses y menos de 6 meses -> Proporcional sobre semestre (6 meses)
  if (monthsElapsed < 6) {
    const proportionalRate = Math.round(((monthsElapsed / 6) * baseRate) * 100) / 100
    const adjustmentAmount = Math.round(previousRent * (proportionalRate / 100))
    const monthsLabel = monthsElapsed.toLocaleString('es-CL', { maximumFractionDigits: 1 })
    return {
      rule: 'PROPORCIONAL',
      ruleLabel: `Proporcional (${monthsLabel}m → ${proportionalRate}%)`,
      ruleReason: `${monthsLabel} meses transcurridos de 6 (${monthsLabel}/6 × ${baseRate}% = ${proportionalRate}%)`,
      eligible: true,
      monthsElapsed,
      baseRate,
      appliedRate: proportionalRate,
      previousRent,
      adjustmentAmount,
      newRent: previousRent + adjustmentAmount,
    }
  }

  // Regla general: 6 meses o más -> Tasa completa
  const adjustmentAmount = Math.round(previousRent * (baseRate / 100))
  return {
    rule: 'COMPLETA',
    ruleLabel: `Completa (${baseRate}%)`,
    ruleReason: `${Math.floor(monthsElapsed)} meses de vigencia (≥ 6 meses)`,
    eligible: true,
    monthsElapsed,
    baseRate,
    appliedRate: baseRate,
    previousRent,
    adjustmentAmount,
    newRent: previousRent + adjustmentAmount,
  }
}

/**
 * Formatea moneda CLP ($1.234.567)
 */
export function formatClp(amount: number | null | undefined): string {
  return `$${Math.round(Number(amount) || 0).toLocaleString('es-CL')}`
}

export interface NoticeEvaluation {
  category: AdjustmentCategory
  ipcFrequency: IpcFrequency
  monthsElapsed: number | null
  isLessThanOneYear: boolean
  rateCalc: RateCalculationResult | null
  eligibleForNotice: boolean
  defaultSelected: boolean
  recentlyModified: boolean
  warnings: string[]
}

/**
 * Evalúa un contrato para el simulador / modal de pre-envío de avisos (Tasa, IPC, UF).
 * - Tasa: aplica reglas <=2m exento, 2-6m proporcional, >=6m completa.
 * - IPC: no usa proporcional automático; si lleva < 1 año (< 12 meses), marca alerta para revisión manual.
 * - UF: se muestra separado y desmarcado por defecto.
 */
export function evaluateContractForNotice(params: {
  adjustmentType: string | null | undefined
  adjustmentFrequency: string | null | undefined
  contractDate: string | null | undefined
  effectiveDate: string
  currentRent: number
  baseRatePercent: number
  tenantEmail: string | null | undefined
  updatedAt?: string | null
  auditedAt?: string | null
  alreadyNotifiedInProd?: boolean
}): NoticeEvaluation {
  const category = normalizeAdjustmentCategory(params.adjustmentType)
  const ipcFrequency = normalizeIpcFrequency(params.adjustmentType, params.adjustmentFrequency)
  const startDate = parseContractDate(params.contractDate)
  const refDate = parseContractDate(params.effectiveDate)
  const isJulyPeriod = (params.effectiveDate || '').includes('-07-')
  const monthsElapsed = startDate && refDate ? calculateMonthsElapsed(startDate, refDate) : null
  const isLessThanOneYear = monthsElapsed !== null && monthsElapsed < 12

  const nowMs = Date.now()
  const sevenDaysMs = 7 * 24 * 60 * 60 * 1000
  const updatedRecent =
    Boolean(params.updatedAt) && nowMs - new Date(params.updatedAt!).getTime() <= sevenDaysMs
  const auditedRecent =
    Boolean(params.auditedAt) && nowMs - new Date(params.auditedAt!).getTime() <= sevenDaysMs
  const recentlyModified = updatedRecent || auditedRecent

  const warnings: string[] = []
  if (!params.tenantEmail || !params.tenantEmail.includes('@')) {
    warnings.push('Sin correo registrado')
  }
  if (recentlyModified) {
    warnings.push('Editado o auditado recientemente')
  }
  if (params.alreadyNotifiedInProd) {
    warnings.push('Ya notificado en este período')
  }

  if (category === 'Tasa') {
    const rateCalc = calculateSemiannualRateAdjustment({
      contractDate: params.contractDate,
      effectiveDate: params.effectiveDate,
      currentRent: params.currentRent,
      baseRatePercent: params.baseRatePercent,
    })
    if (rateCalc.rule === 'SIN_FECHA') {
      warnings.push('Sin fecha de inicio de contrato')
    }
    const eligibleForNotice = rateCalc.eligible && params.currentRent > 0
    return {
      category,
      ipcFrequency,
      monthsElapsed,
      isLessThanOneYear,
      rateCalc,
      eligibleForNotice,
      defaultSelected: eligibleForNotice && !params.alreadyNotifiedInProd,
      recentlyModified,
      warnings,
    }
  }

  if (category === 'IPC') {
    const isAnnualInJuly = ipcFrequency === 'ANUAL' && isJulyPeriod
    if (monthsElapsed === null) {
      warnings.push('Sin fecha de inicio — verificar antigüedad IPC')
    } else if (isLessThanOneYear) {
      warnings.push('Menos de 1 año — revisar caso particular')
    }
    if (isAnnualInJuly) {
      warnings.push('IPC Anual — verificar si corresponde en Julio')
    }
    return {
      category,
      ipcFrequency,
      monthsElapsed,
      isLessThanOneYear,
      rateCalc: null,
      eligibleForNotice: true,
      defaultSelected:
        !isLessThanOneYear &&
        !isAnnualInJuly &&
        monthsElapsed !== null &&
        !params.alreadyNotifiedInProd,
      recentlyModified,
      warnings,
    }
  }

  if (category === 'UF') {
    return {
      category,
      ipcFrequency,
      monthsElapsed,
      isLessThanOneYear,
      rateCalc: null,
      eligibleForNotice: true,
      defaultSelected: false, // UF viene desmarcado por defecto
      recentlyModified,
      warnings,
    }
  }

  return {
    category,
    ipcFrequency,
    monthsElapsed,
    isLessThanOneYear,
    rateCalc: null,
    eligibleForNotice: false,
    defaultSelected: false,
    recentlyModified,
    warnings,
  }
}
