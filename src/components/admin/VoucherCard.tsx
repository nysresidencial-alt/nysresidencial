'use client'

import React from 'react'
import { Loader2 } from 'lucide-react'
import { VoucherDetail } from './VoucherPrintModal'
import { formatVoucherHeaderDate } from '@/lib/voucher-pdf'

interface VoucherCardProps {
  voucher: VoucherDetail
  id?: string
  isAssigning?: boolean
  className?: string
  customDate?: string
}

export function formatVoucherDisplayDate(dateStr: string | null | undefined): string {
  if (!dateStr) return '-'
  if (dateStr.includes('/')) return dateStr
  if (dateStr.includes('-')) {
    const parts = dateStr.split('T')[0].split('-')
    if (parts.length === 3) {
      return `${parts[2]}/${parts[1]}/${parts[0]}`
    }
  }
  return dateStr
}

export function VoucherCard({
  voucher,
  id = 'voucher-printable-card',
  isAssigning = false,
  className = '',
  customDate,
}: VoucherCardProps) {
  const c = voucher.contract
  const comp = voucher.company || c?.company
  const mgmt = c?.managementCompany

  const landlordName = (c?.newAssignee?.trim() || comp?.name || comp?.landlordName || 'PATRICIA DEL CARMEN RETAMAL BUSTOS').toUpperCase()
  const landlordRut = c?.assigneeRut || comp?.rut || '10.943.065-K'
  const landlordAddress = mgmt?.address || comp?.address || '1 SUR , Nº885 TALCA'
  const landlordPhone = mgmt?.phone || comp?.phone || '+56 9 98859496'
  const landlordEmail = mgmt?.email || comp?.email || 'administracion@sunrisechile.cl'
  const adminName = mgmt?.name || 'NyS Negocios y Soluciones Inmobiliarias'
  const adminRut = mgmt?.rut || null
  const adminLogoUrl = mgmt?.logoUrl || null

  const receiptNo = voucher.receiptNumber || 'S/N'
  const invoiceNo = voucher.invoiceNumber && voucher.invoiceNumber.trim() !== '' ? voucher.invoiceNumber.trim() : null
  const month = voucher.month || 'OCTUBRE'
  const year = voucher.year || 2026

  const isNoneOrNA =
    !voucher.paymentMethod ||
    voucher.paymentMethod === 'No Aplica' ||
    voucher.paymentMethod === 'Ninguno' ||
    voucher.paymentMethod === 'Sin Especificar' ||
    voucher.paymentMethod.toLowerCase().includes('no aplica')

  const isTransfer = !isNoneOrNA && (voucher.transferAmount > 0 || voucher.paymentMethod === 'Transferencia')
  const isCash = !isNoneOrNA && (voucher.cashAmount > 0 || voucher.paymentMethod === 'Efectivo')
  const isDoc = !isNoneOrNA && voucher.paymentMethod === 'Documento'

  const totalMonthAmount = Math.round(voucher.totalMonth || voucher.totalRent || 0)
  const monthlyRentAmount = Math.round(voucher.totalRent || voucher.baseRent || 0)
  const prevBalanceVal = Math.round(voucher.previousBalance || 0)
  const prevBalanceLabel = (voucher.previousBalanceLabel || (prevBalanceVal > 0 ? 'Saldo Mes Anterior' : 'Saldo a Favor Anterior')).toUpperCase()
  const collectedVal = Math.round(voucher.collectedAmount || 0)
  const pendingVal = Math.round(voucher.pendingBalance || 0)

  const formattedAmount = totalMonthAmount.toLocaleString('es-CL')
  const formattedMonthlyRent = monthlyRentAmount.toLocaleString('es-CL')

  // Determinar fecha activa (customDate seleccionada en modal o paymentDate registrada)
  const activeDate = customDate || voucher.paymentDate
  const hasPaymentDate = Boolean(activeDate && activeDate.trim() !== '' && activeDate !== '-')
  const isPartialPayment = hasPaymentDate && collectedVal > 0 && pendingVal > 0
  const isPaid = hasPaymentDate && pendingVal <= 0
  const headerDateStr = formatVoucherHeaderDate(activeDate, month, year)

  return (
    <div
      id={id}
      style={{
        backgroundColor: '#ffffff',
        color: '#09090b',
        border: '1px solid #e4e4e7',
        borderRadius: '16px',
        boxShadow: 'none',
        width: '740px',
        maxWidth: '100%',
        boxSizing: 'border-box',
        padding: '36px 40px',
        margin: '0 auto',
      }}
      className={`font-sans print:m-0 print:p-6 print:border-none print:w-full ${className}`}
    >
      {/* ENCABEZADO */}
      <div style={{ borderBottom: '2px solid #18181b', paddingBottom: '14px', marginBottom: '16px' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '16px' }}>
          <div style={{ display: 'flex', alignItems: 'flex-start', gap: '12px' }}>
            {adminLogoUrl && (
              <img
                src={adminLogoUrl}
                alt={adminName}
                style={{
                  maxHeight: '46px',
                  maxWidth: '96px',
                  objectFit: 'contain',
                  flexShrink: 0,
                  marginTop: '2px',
                }}
              />
            )}
            <div>
              <h2
                style={{
                  color: '#09090b',
                  fontSize: '18px',
                  fontWeight: 900,
                  letterSpacing: '-0.02em',
                  textTransform: 'uppercase',
                  margin: 0,
                  lineHeight: '1.2',
                }}
              >
                {landlordName}
              </h2>
              <div style={{ color: '#3f3f46', fontSize: '11px', fontWeight: 600, marginTop: '6px', lineHeight: '1.4' }}>
                <p style={{ margin: '1px 0' }}>RUT: {landlordRut}</p>
                <p style={{ margin: '1px 0' }}>{landlordAddress}</p>
                <p style={{ margin: '1px 0' }}>CEL: {landlordPhone}</p>
                <p style={{ margin: '1px 0' }}>E-MAIL: {landlordEmail}</p>
                {mgmt && (
                  <p style={{ margin: '3px 0 0', color: '#52525b', fontSize: '10px', fontWeight: 700, textTransform: 'uppercase' }}>
                    ADM: {adminName}{adminRut ? ` · RUT ${adminRut}` : ''}
                  </p>
                )}
              </div>
            </div>
          </div>

          {/* Número de Recibo y Número de Factura */}
          <div style={{ textAlign: 'right', display: 'flex', alignItems: 'flex-start', gap: '10px' }}>
            {invoiceNo && (
              <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end' }}>
                <span
                  style={{
                    color: '#52525b',
                    fontSize: '10px',
                    fontWeight: 800,
                    display: 'block',
                    margin: '0 0 2px 0',
                    lineHeight: '1',
                    letterSpacing: '0.02em',
                  }}
                >
                  Nº FACTURA
                </span>
                <div
                  style={{
                    color: '#09090b',
                    border: '2px solid #18181b',
                    backgroundColor: '#ffffff',
                    minWidth: '85px',
                    padding: '4px 14px',
                    borderRadius: '6px',
                    textAlign: 'center',
                    fontSize: '24px',
                    fontWeight: 900,
                    lineHeight: '1.2',
                  }}
                >
                  {invoiceNo}
                </div>
              </div>
            )}

            <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end' }}>
              <span
                style={{
                  color: '#52525b',
                  fontSize: invoiceNo ? '10px' : '11px',
                  fontWeight: 800,
                  display: 'block',
                  margin: '0 0 2px 0',
                  lineHeight: '1',
                  letterSpacing: invoiceNo ? '0.02em' : 'normal',
                }}
              >
                {invoiceNo ? 'Nº RECIBO' : 'Nº'}
              </span>
              <div
                style={{
                  color: '#09090b',
                  border: '2px solid #18181b',
                  backgroundColor: '#ffffff',
                  minWidth: '85px',
                  padding: '4px 14px',
                  borderRadius: '6px',
                  textAlign: 'center',
                  fontSize: invoiceNo ? '24px' : '26px',
                  fontWeight: 900,
                  lineHeight: '1.2',
                }}
              >
                {isAssigning ? (
                  <span
                    style={{
                      color: '#71717a',
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '6px',
                      fontSize: '12px',
                      fontWeight: 700,
                      padding: '4px 0',
                    }}
                  >
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    <span>Asignando...</span>
                  </span>
                ) : (
                  receiptNo
                )}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* TÍTULO PRINCIPAL */}
      <div style={{ textAlign: 'center', marginTop: '16px', marginBottom: '16px' }}>
        <div style={{ display: 'inline-block' }}>
          <h1
            style={{
              color: '#09090b',
              borderTop: '2px solid #18181b',
              borderBottom: '2px solid #18181b',
              fontSize: '22px',
              fontWeight: 900,
              textTransform: 'uppercase',
              letterSpacing: '0.06em',
              padding: '6px 48px',
              margin: '0 auto',
              lineHeight: '1.3',
            }}
          >
            RECIBO DE ARRIENDO
          </h1>
          <p
            style={{
              color: '#27272a',
              fontSize: '11px',
              fontWeight: 800,
              textTransform: 'uppercase',
              letterSpacing: '0.1em',
              marginTop: '6px',
              marginBottom: 0,
              textAlign: 'center',
            }}
          >
            {headerDateStr}
          </p>
        </div>
      </div>

      {/* CUERPO DEL RECIBO */}
      <div style={{ color: '#09090b', marginTop: '16px', marginBottom: '16px' }}>
        <div
          style={{
            borderBottom: '1px solid #d4d4d8',
            paddingTop: '6px',
            paddingBottom: '6px',
            display: 'flex',
            alignItems: 'baseline',
            gap: '12px',
          }}
        >
          <span
            style={{
              color: '#52525b',
              width: '190px',
              minWidth: '190px',
              fontWeight: 800,
              textTransform: 'uppercase',
              fontSize: '11px',
            }}
          >
            RECIBÍ DE DON (ÑA):
          </span>
          <span style={{ color: '#09090b', fontWeight: 700, fontSize: '14px', flex: 1 }}>
            {c.tenantName} {c.tenantRut ? `(RUT: ${c.tenantRut})` : ''}
          </span>
        </div>

        <div
          style={{
            borderBottom: '1px solid #d4d4d8',
            paddingTop: '6px',
            paddingBottom: '6px',
            display: 'flex',
            alignItems: 'baseline',
            gap: '12px',
          }}
        >
          <span
            style={{
              color: '#52525b',
              width: '190px',
              minWidth: '190px',
              fontWeight: 800,
              textTransform: 'uppercase',
              fontSize: '11px',
            }}
          >
            POR ARRIENDO DE:
          </span>
          <span style={{ color: '#09090b', fontWeight: 700, fontSize: '13px', flex: 1 }}>
            {c.propertyType.toUpperCase()} {c.unitNumber} - EDIFICIO {c.building}
            {c.parkingNumber ? ` + ESTAC. Nº ${c.parkingNumber}` : ''}
            {c.storageNumber ? ` + BODEGA Nº ${c.storageNumber}` : ''}
          </span>
        </div>

        <div
          style={{
            borderBottom: '1px solid #d4d4d8',
            paddingTop: '6px',
            paddingBottom: '6px',
            display: 'flex',
            alignItems: 'baseline',
            gap: '12px',
          }}
        >
          <span
            style={{
              color: '#52525b',
              width: '190px',
              minWidth: '190px',
              fontWeight: 800,
              textTransform: 'uppercase',
              fontSize: '11px',
            }}
          >
            UBICADO EN:
          </span>
          <span style={{ color: '#27272a', fontWeight: 600, fontSize: '13px', flex: 1 }}>
            {c.address || `EDIFICIO ${c.building}, TALCA`}
          </span>
        </div>

        <div
          style={{
            borderBottom: '1px solid #d4d4d8',
            paddingTop: '6px',
            paddingBottom: '6px',
            display: 'flex',
            alignItems: 'baseline',
            gap: '12px',
          }}
        >
          <span
            style={{
              color: '#52525b',
              width: '190px',
              minWidth: '190px',
              fontWeight: 800,
              textTransform: 'uppercase',
              fontSize: '11px',
            }}
          >
            CORRESPONDIENTE AL MES DE:
          </span>
          <span style={{ color: '#09090b', fontWeight: 900, fontSize: '13px', flex: 1 }}>
            {month} {year}
          </span>
        </div>
      </div>

      {/* FORMA DE PAGO Y TOTALES */}
      <div
        style={{
          backgroundColor: '#f8fafc',
          border: '1px solid #e4e4e7',
          padding: '14px 18px',
          borderRadius: '10px',
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          marginTop: '16px',
          marginBottom: '16px',
        }}
      >
        {/* Checkboxes de medio de pago */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '6px', fontSize: '11px', fontWeight: 800, color: '#27272a' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <div
              style={{
                border: '2px solid #18181b',
                color: '#09090b',
                width: '18px',
                height: '18px',
                borderRadius: '4px',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                fontWeight: 900,
                fontSize: '12px',
                lineHeight: 1,
                backgroundColor: '#ffffff',
              }}
            >
              {isCash ? '✓' : ''}
            </div>
            <span>EFECTIVO</span>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <div
              style={{
                border: '2px solid #18181b',
                color: '#09090b',
                width: '18px',
                height: '18px',
                borderRadius: '4px',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                fontWeight: 900,
                fontSize: '12px',
                lineHeight: 1,
                backgroundColor: '#ffffff',
              }}
            >
              {isTransfer ? '✓' : ''}
            </div>
            <span>TRANSFERENCIA</span>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <div
              style={{
                border: '2px solid #18181b',
                color: '#09090b',
                width: '18px',
                height: '18px',
                borderRadius: '4px',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                fontWeight: 900,
                fontSize: '12px',
                lineHeight: 1,
                backgroundColor: '#ffffff',
              }}
            >
              {isDoc ? '✓' : ''}
            </div>
            <span>DOCUMENTO</span>
          </div>
        </div>

        {/* Montos */}
        <div style={{ textAlign: 'right' }}>
          <div style={{ color: '#52525b', fontSize: '11px', fontWeight: 700, marginBottom: '4px' }}>
            {prevBalanceVal !== 0 ? 'ARRIENDO DEL MES: ' : 'VALOR $: '}
            <span style={{ color: '#09090b', fontWeight: 800 }}>
              ${prevBalanceVal !== 0 ? formattedMonthlyRent : formattedAmount}
            </span>
          </div>
          {prevBalanceVal !== 0 && (
            <div
              style={{
                color: prevBalanceVal > 0 ? '#b45309' : '#1d4ed8',
                fontSize: '11px',
                fontWeight: 800,
                marginBottom: '4px',
              }}
            >
              {prevBalanceLabel}:{' '}
              <span>
                {prevBalanceVal > 0
                  ? `+$${prevBalanceVal.toLocaleString('es-CL')}`
                  : `-$${Math.abs(prevBalanceVal).toLocaleString('es-CL')}`}
              </span>
            </div>
          )}
          <div
            style={{
              color: '#09090b',
              borderTop: '1px solid #d4d4d8',
              paddingTop: '6px',
              fontSize: '13px',
              fontWeight: 800,
            }}
          >
            {prevBalanceVal !== 0 ? 'TOTAL A PAGAR: ' : 'TOTAL DE ARRIENDO: '}
            <span style={{ color: '#09090b', fontSize: '16px', fontWeight: 900 }}>${formattedAmount}</span>
          </div>
          {isPartialPayment && (
            <div style={{ marginTop: '5px', fontSize: '10.5px', fontWeight: 700 }}>
              <span style={{ color: '#047857' }}>ABONADO: ${collectedVal.toLocaleString('es-CL')}</span>
              <span style={{ color: '#d4d4d8', margin: '0 6px' }}>|</span>
              <span style={{ color: '#b45309' }}>PENDIENTE: ${pendingVal.toLocaleString('es-CL')}</span>
            </div>
          )}
        </div>
      </div>

      {/* MONTO EN PALABRAS */}
      <div
        style={{
          backgroundColor: '#f4f4f5',
          border: '1px solid #e4e4e7',
          color: '#09090b',
          padding: '10px 14px',
          borderRadius: '8px',
          fontSize: '11px',
          fontWeight: 700,
          textTransform: 'uppercase',
          marginTop: '12px',
          marginBottom: '20px',
        }}
      >
        <span style={{ color: '#52525b', fontWeight: 800 }}>SON: </span>
        {voucher.amountInWords || '---'}
      </div>

      {/* PARTE INFERIOR: SELLO PAGADO Y FIRMA */}
      <div
        style={{
          marginTop: '16px',
          paddingTop: '8px',
          paddingBottom: '8px',
          display: 'flex',
          alignItems: 'flex-end',
          justifyContent: 'space-between',
          minHeight: '110px',
        }}
      >
        {/* SELLO DE PAGADO O ABONO PARCIAL */}
        {isPaid ? (
          <div style={{ padding: '4px', overflow: 'visible' }}>
            <div
              style={{
                border: '3px solid #059669',
                backgroundColor: '#ecfdf5',
                color: '#047857',
                borderRadius: '10px',
                padding: '8px 22px',
                transform: 'none',
                display: 'inline-block',
                boxShadow: 'none',
              }}
            >
              <span
                style={{
                  color: '#047857',
                  fontSize: '30px',
                  fontWeight: 900,
                  letterSpacing: '0.12em',
                  display: 'block',
                  textAlign: 'center',
                  lineHeight: '1.1',
                  textTransform: 'uppercase',
                }}
              >
                PAGADO
              </span>
              <span
                style={{
                  color: '#065f46',
                  fontSize: '10px',
                  fontWeight: 700,
                  letterSpacing: '0.04em',
                  display: 'block',
                  textAlign: 'center',
                  marginTop: '4px',
                  fontFamily: 'monospace',
                  textTransform: 'uppercase',
                }}
              >
                PAGADO EL {formatVoucherDisplayDate(activeDate)}
              </span>
            </div>
          </div>
        ) : isPartialPayment ? (
          <div style={{ padding: '4px', overflow: 'visible' }}>
            <div
              style={{
                border: '3px solid #d97706',
                backgroundColor: '#fffbeb',
                color: '#b45309',
                borderRadius: '10px',
                padding: '8px 18px',
                display: 'inline-block',
              }}
            >
              <span
                style={{
                  color: '#b45309',
                  fontSize: '20px',
                  fontWeight: 900,
                  letterSpacing: '0.08em',
                  display: 'block',
                  textAlign: 'center',
                  lineHeight: '1.1',
                  textTransform: 'uppercase',
                }}
              >
                ABONO PARCIAL
              </span>
              <span
                style={{
                  color: '#92400e',
                  fontSize: '10px',
                  fontWeight: 700,
                  display: 'block',
                  textAlign: 'center',
                  marginTop: '4px',
                  fontFamily: 'monospace',
                }}
              >
                PENDIENTE: ${pendingVal.toLocaleString('es-CL')}
              </span>
            </div>
          </div>
        ) : (
          <div style={{ width: '100px' }} />
        )}

        {/* FIRMA ARRENDADOR */}
        <div
          style={{
            borderTop: '2px solid #18181b',
            paddingTop: '8px',
            width: '240px',
            textAlign: 'center',
            marginBottom: '4px',
          }}
        >
          <span
            style={{
              color: '#09090b',
              fontSize: '11px',
              fontWeight: 900,
              letterSpacing: '0.08em',
              textTransform: 'uppercase',
              display: 'block',
            }}
          >
            ARRENDADOR
          </span>
          <span style={{ color: '#71717a', fontSize: '10px', fontWeight: 600, display: 'block', marginTop: '2px' }}>
            {adminName}
          </span>
          {(adminRut || mgmt?.email || mgmt?.phone) && (
            <span style={{ color: '#a1a1aa', fontSize: '9px', fontWeight: 500, display: 'block', marginTop: '2px' }}>
              {[adminRut ? `RUT ${adminRut}` : null, mgmt?.phone, mgmt?.email].filter(Boolean).join(' · ')}
            </span>
          )}
        </div>
      </div>
    </div>
  )
}
