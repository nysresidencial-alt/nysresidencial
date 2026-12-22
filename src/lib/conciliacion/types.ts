export type SourceOrigin = 'excel' | 'pdf'

export interface NormalizedRecord {
  id: string
  origen: SourceOrigin
  /** Fecha en formato ISO YYYY-MM-DD */
  fecha: string
  /** Fecha en formato chileno dd-mm-aaaa */
  fechaDisplay: string
  /** Mes en formato YYYY-MM */
  mes: string
  /** Monto con signo: negativo = gasto, positivo = ingreso/reposición */
  monto: number
  /** Glosa o detalle normalizado en mayúsculas */
  glosa: string
  /** Receptor del pago (disponible en Excel) */
  receptor?: string
  /** N° de rendición normalizado (ej. "17", "20") o "" */
  rendicion: string
  /** Código de empresa normalizado (ej. "GP", "JM", "SUNRISE") o "" */
  empresa: string
  /** Referencia de boleta/factura/boleta honorarios extraída de glosa */
  referencia: string
  /** Número de fila en Excel (1-indexed) o N° de registro en PDF */
  filaORegistro: number | string
  /** Campos informativos de Excel */
  granPartida?: string
  partida?: string
}

export interface ExcelParseResult {
  records: NormalizedRecord[]
  totalRawRows: number
  headerRowNumber: number
  warnings: string[]
}

export interface PdfParseResult {
  records: NormalizedRecord[]
  saldoInicial: number | null
  saldoFinal: number | null
  sumaMovimientos: number
  saldoCuadra: boolean
  minDate: string | null
  maxDate: string | null
  pageCount: number
  warnings: string[]
}

export interface MatchPair {
  id: string
  excel: NormalizedRecord
  pdf: NormalizedRecord
  matchType: 'exact' | 'same_month_diff_date'
  score: number
}

export interface DuplicateGroup {
  id: string
  origen: SourceOrigin
  reason: 'same_amount_date' | 'same_doc_ref'
  label: string
  records: NormalizedRecord[]
}

export interface SourceSummary {
  count: number
  /** Suma positiva de los gastos (movimientos con monto < 0) */
  gastos: number
  /** Suma positiva de los ingresos/reposiciones (movimientos con monto > 0) */
  ingresos: number
  /** ingresos - gastos (suma algebraica de montos) */
  neto: number
}

export interface ReconcileResult {
  excelSummary: SourceSummary
  pdfSummary: SourceSummary
  /** pdfSummary.gastos - excelSummary.gastos */
  diferenciaGastos: number
  /** |pdfSummary.gastos - excelSummary.gastos| */
  diferenciaGastosAbs: number
  gastoMayorFuente: 'pdf' | 'excel' | 'igual'
  /** pdfSummary.ingresos - excelSummary.ingresos */
  diferenciaIngresos: number
  /** pdfSummary.neto - excelSummary.neto */
  diferenciaNeto: number
  /** |pdfSummary.neto - excelSummary.neto| */
  diferenciaNetoAbs: number
  netoMayorFuente: 'pdf' | 'excel' | 'igual'
  cuadra: boolean
  soloPdf: NormalizedRecord[]
  soloExcel: NormalizedRecord[]
  coincidentes: MatchPair[]
  coincidentesFechaDistinta: MatchPair[]
  /** Suma de gastos (valor absoluto de montos < 0) en soloPdf */
  totalSoloPdfGasto: number
  /** Suma de gastos (valor absoluto de montos < 0) en soloExcel */
  totalSoloExcelGasto: number
  /** Suma algebraica de montos en soloPdf */
  totalSoloPdfNeto: number
  /** Suma algebraica de montos en soloExcel */
  totalSoloExcelNeto: number
  /** totalSoloPdfGasto - totalSoloExcelGasto */
  cuadraturaGastosCalculada: number
  /** totalSoloPdfNeto - totalSoloExcelNeto */
  cuadraturaNetoCalculada: number
  /** Verifica que la cuadratura de solo-PDF - solo-Excel calce con la diferencia de totales */
  cuadraturaCalza: boolean
  /** IDs de registros que presentan posible duplicidad dentro de su propia fuente */
  duplicadosIds: string[]
  duplicadosGrupos: DuplicateGroup[]
}
