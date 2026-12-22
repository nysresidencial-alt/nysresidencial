import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import {
  extractDocReference,
  extractRendicionInfo,
  parseChileanAmount,
  parseDateToISO,
} from '../parsers'
import { parseForbiRows, type PdfTextToken } from '../pdf-reader'
import { reconcileRecords } from '../reconcile'
import type { NormalizedRecord } from '../types'

describe('parsers', () => {
  it('parsea montos chilenos con puntos, comas y paréntesis negativos', () => {
    assert.equal(parseChileanAmount('43.588'), 43588)
    assert.equal(parseChileanAmount('1.222.218'), 1222218)
    assert.equal(parseChileanAmount('(-795.295)'), -795295)
    assert.equal(parseChileanAmount('(-795,295)'), -795295)
    assert.equal(parseChileanAmount('(-1.028.405)'), -1028405)
    assert.equal(parseChileanAmount('-7,750*'), -7750)
    assert.equal(parseChileanAmount(0), 0)
  })

  it('parsea fechas dd-mm-aaaa, M/D/YYYY y seriales Excel', () => {
    assert.equal(parseDateToISO('13-02-2026', 'dmy'), '2026-02-13')
    assert.equal(parseDateToISO('2/13/2026', 'mdy'), '2026-02-13')
    assert.equal(parseDateToISO(46066), '2026-02-13')
    assert.equal(parseDateToISO('2026-02-02'), '2026-02-02')
  })

  it('extrae rendición y empresa desde variaciones de FORBI', () => {
    assert.deepEqual(extractRendicionInfo('ABASTIBLE A-301 LIBERTADOR RENDICI 17 RB'), {
      rendicion: '17',
      empresa: 'RB',
      cleanGlosa: 'ABASTIBLE A-301 LIBERTADOR',
    })
    assert.deepEqual(extractRendicionInfo('CGE 908 COSTAAZUL RENDIC17GP'), {
      rendicion: '17',
      empresa: 'GP',
      cleanGlosa: 'CGE 908 COSTAAZUL',
    })
    assert.deepEqual(extractRendicionInfo('GGCC 908 COSTAAZUL RENDICION20GP'), {
      rendicion: '20',
      empresa: 'GP',
      cleanGlosa: 'GGCC 908 COSTAAZUL',
    })
    assert.deepEqual(extractRendicionInfo('REEMBOLSO DE CAJA CHICA RENDICIO20'), {
      rendicion: '20',
      empresa: '',
      cleanGlosa: 'REEMBOLSO DE CAJA CHICA',
    })
    assert.deepEqual(extractRendicionInfo('B°5045786 DEPTO 511 ESP.TALCA RENDICIO 17 G'), {
      rendicion: '17',
      empresa: 'GP',
      cleanGlosa: 'B°5045786 DEPTO 511 ESP.TALCA',
    })
  })

  it('extrae referencias de boletas y facturas', () => {
    assert.equal(
      extractDocReference('B°468584358 DEPTO A -301 LIBERTADOR'),
      'B:468584358'
    )
    assert.equal(extractDocReference('FACT N°2832496 DEPTO 1603'), 'FACT:2832496')
    assert.equal(extractDocReference('BHE N°777 CAMBIO MEDIDOR'), 'BHE:777')
  })
})

function makePdfRowTokens(
  y: number,
  reg: string,
  date: string,
  middle: string,
  debe: string,
  haber: string,
  saldo: string
): PdfTextToken[] {
  return [
    { str: reg, x: 10, y },
    { str: date, x: 40, y },
    { str: middle, x: 100, y },
    { str: debe, x: 400, y },
    { str: haber, x: 460, y },
    { str: saldo, x: 520, y },
  ]
}

describe('parseForbiRows + reconcileRecords (Febrero 2026 referencia)', () => {
  it('reproduce exactamente el caso de referencia de febrero 2026', () => {
    // 57 movimientos coincidentes + 2 duplicados/específicos = 60 PDF y 61 Excel
    // Datos base del caso de referencia:
    // - 56 gastos comunes coincidentes que suman 4.560.707
    // - 4 ingresos coincidentes que suman 5.159.219
    // - Excel agrega:
    //   1) GGCC LOCAL 104 DICIEMBRE (ADMON MANUEL SOLAR), 13-02-2026, -9.036
    //   2) CGE B°468584358 DEPTO A-301 LIBERTADOR (JM), 02-02-2026, -1.500 (misma boleta que RB)
    //   Total Excel = 61 registros; gasto = 4.560.707 + 9.036 + 1.500 = 4.571.243; ingresos = 5.159.219
    // - PDF agrega:
    //   1) GGCC 908 ENERO, 13-02-2026, debe 43.588 (duplicado con GGCC 908 COSTAAZUL, mismo monto)
    //   Total PDF = 60 registros; gasto = 4.560.707 + 43.588 = 4.604.295; ingresos = 5.159.219
    // - Saldo PDF: (-795.295) a (-240.371), suma = 5.159.219 - 4.604.295 = 554.924

    const excel: NormalizedRecord[] = []
    const pdfTokens: PdfTextToken[] = []
    let y = 780

    // Fila 0 PDF: SALDO PERIODO ANTERIOR
    pdfTokens.push(
      ...makePdfRowTokens(y, '0', '01-02-2026', 'SALDO PERIODO ANTERIOR', '0', '0', '(-795.295)')
    )
    y -= 12

    // 4 ingresos coincidentes (suman 5.159.219)
    const ingresos = [
      { fecha: '2026-02-04', disp: '04-02-2026', monto: 1222218, rend: '17' },
      { fecha: '2026-02-10', disp: '10-02-2026', monto: 1215669, rend: '18' },
      { fecha: '2026-02-12', disp: '12-02-2026', monto: 1223760, rend: '19' },
      { fecha: '2026-02-13', disp: '13-02-2026', monto: 1497572, rend: '20' },
    ]
    ingresos.forEach((ing, i) => {
      excel.push({
        id: `excel-ing-${i}`,
        origen: 'excel',
        fecha: ing.fecha,
        fechaDisplay: ing.disp,
        mes: '2026-02',
        monto: ing.monto,
        glosa: 'REPOSICION DE CAJA CHICA',
        receptor: 'C.CHICA SCOTIA',
        rendicion: ing.rend,
        empresa: 'SUNRISE',
        referencia: '',
        filaORegistro: 400 + i,
      })
      pdfTokens.push(
        ...makePdfRowTokens(
          y,
          String(52 + i),
          ing.disp,
          `REEMBOLSO DE CAJA CHICA RENDICION ${ing.rend}`,
          '0',
          String(ing.monto),
          '0'
        )
      )
      y -= 12
    })

    // 3 gastos repetidos de 45.510 (aseo domiciliario, 05-02-2026) -> prueba multiconjunto 1-a-1
    for (let i = 0; i < 3; i++) {
      excel.push({
        id: `excel-aseo-${i}`,
        origen: 'excel',
        fecha: '2026-02-05',
        fechaDisplay: '05-02-2026',
        mes: '2026-02',
        monto: -45510,
        glosa: `PAGO 4 CUOTAS DEPTO ${500 + i}`,
        receptor: 'MUNICIPALIDAD DE TALCA',
        rendicion: '17',
        empresa: i === 0 ? 'GP' : 'BC',
        referencia: '',
        filaORegistro: 422 + i,
      })
      pdfTokens.push(
        ...makePdfRowTokens(
          y,
          String(74 + i),
          '05-02-2026',
          `ASEO DOMICILIARIO RENDICI 17 ${i === 0 ? 'GP' : 'BC'}`,
          '45.510',
          '0',
          '0'
        )
      )
      y -= 12
    }

    // 1 gasto coincidente CGE B°468584358 (RB, 1.500)
    excel.push({
      id: 'excel-cge-rb',
      origen: 'excel',
      fecha: '2026-02-02',
      fechaDisplay: '02-02-2026',
      mes: '2026-02',
      monto: -1500,
      glosa: 'B°468584358 DEPTO A -301 LIBERTADOR',
      receptor: 'CGE',
      rendicion: '17',
      empresa: 'RB',
      referencia: 'B:468584358',
      filaORegistro: 410,
    })
    pdfTokens.push(
      ...makePdfRowTokens(
        y,
        '62',
        '02-02-2026',
        'CGE A-301 LIBERTADOR RENDICI 17 RB',
        '1.500',
        '0',
        '0'
      )
    )
    y -= 12

    // 1 gasto coincidente GGCC 908 COSTAAZUL (43.588)
    excel.push({
      id: 'excel-908',
      origen: 'excel',
      fecha: '2026-02-13',
      fechaDisplay: '13-02-2026',
      mes: '2026-02',
      monto: -43588,
      glosa: 'GGCC 908 ENERO',
      receptor: 'ADMON COSTA AZUL',
      rendicion: '20',
      empresa: 'GP',
      referencia: '',
      filaORegistro: 452,
    })
    pdfTokens.push(
      ...makePdfRowTokens(
        y,
        '104',
        '13-02-2026',
        'GGCC 908 COSTAAZUL RENDICION20GP',
        '43.588',
        '0',
        '0'
      )
    )
    y -= 12

    // 50 gastos coincidentes restantes para completar 55 gastos comunes
    // Suma actual de gastos coincidentes = 3*45510 (136530) + 1500 + 43588 = 181.618
    // Restante para llegar a 4.560.707 = 4.379.089
    const remainingGastos = 4379089
    for (let i = 0; i < 50; i++) {
      const amt = i === 0 ? remainingGastos - 49 * 10000 : 10000
      excel.push({
        id: `excel-g-${i}`,
        origen: 'excel',
        fecha: '2026-02-13',
        fechaDisplay: '13-02-2026',
        mes: '2026-02',
        monto: -amt,
        glosa: `GASTO COMUN ${i}`,
        receptor: 'PROVEEDOR',
        rendicion: '19',
        empresa: 'GP',
        referencia: '',
        filaORegistro: 430 + i,
      })
      pdfTokens.push(
        ...makePdfRowTokens(
          y,
          String(80 + i),
          '13-02-2026',
          `GGCC ${i} RENDIC 19 GP`,
          String(amt),
          '0',
          '0'
        )
      )
      y -= 12
    }

    // Diferencia 1: Solo en Excel (GGCC LOCAL 104 DICIEMBRE, 9.036)
    excel.push({
      id: 'excel-solo-1',
      origen: 'excel',
      fecha: '2026-02-13',
      fechaDisplay: '13-02-2026',
      mes: '2026-02',
      monto: -9036,
      glosa: 'GGCC LOCAL 104 DICIEMBRE',
      receptor: 'ADMON MANUEL SOLAR',
      rendicion: '19',
      empresa: 'BC',
      referencia: '',
      filaORegistro: 447,
    })

    // Diferencia 2: Solo en Excel (CGE B°468584358 JM, 1.500 - misma boleta que RB)
    excel.push({
      id: 'excel-solo-2',
      origen: 'excel',
      fecha: '2026-02-02',
      fechaDisplay: '02-02-2026',
      mes: '2026-02',
      monto: -1500,
      glosa: 'B°468584358 DEPTO A -301 LIBERTADOR',
      receptor: 'CGE',
      rendicion: '17',
      empresa: 'JM',
      referencia: 'B:468584358',
      filaORegistro: 412,
    })

    // Diferencia 3: Solo en PDF (GGCC 908 ENERO, 43.588 - duplicado en PDF con GGCC 908 COSTAAZUL)
    pdfTokens.push(
      ...makePdfRowTokens(
        y,
        '103',
        '13-02-2026',
        'GGCC 908 ENERO RENDICI 20',
        '43.588',
        '0',
        '(-240.371)'
      )
    )

    // 59 movimientos? Contemos: 4 ingresos + 3 aseos + 1 cge + 1 908 + 50 gastos + 1 soloPdf = 60!
    const pdfParsed = parseForbiRows([pdfTokens])

    assert.equal(pdfParsed.records.length, 60)
    assert.equal(pdfParsed.saldoInicial, -795295)
    assert.equal(pdfParsed.saldoFinal, -240371)
    assert.equal(pdfParsed.sumaMovimientos, 554924)
    assert.equal(pdfParsed.saldoCuadra, true)

    const result = reconcileRecords(excel, pdfParsed.records)

    assert.equal(result.excelSummary.count, 61)
    assert.equal(result.pdfSummary.count, 60)
    assert.equal(result.excelSummary.gastos, 4571243)
    assert.equal(result.pdfSummary.gastos, 4604295)
    assert.equal(result.diferenciaGastos, 33052)
    assert.equal(result.gastoMayorFuente, 'pdf')
    assert.equal(result.excelSummary.ingresos, 5159219)
    assert.equal(result.pdfSummary.ingresos, 5159219)

    assert.equal(result.soloPdf.length, 1)
    assert.equal(result.soloPdf[0].monto, -43588)
    assert.equal(result.soloExcel.length, 2)
    assert.equal(result.totalSoloPdfGasto, 43588)
    assert.equal(result.totalSoloExcelGasto, 10536)
    assert.equal(result.cuadraturaGastosCalculada, 33052)
    assert.equal(result.cuadraturaCalza, true)

    // Duplicados detectados: GGCC 908 en PDF (mismo monto y fecha) y B°468584358 en Excel
    assert.ok(result.duplicadosIds.includes(result.soloPdf[0].id))
    assert.ok(result.duplicadosIds.includes('excel-solo-2'))
  })
})
