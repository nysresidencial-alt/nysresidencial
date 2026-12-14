import {
  DEFAULT_EMAIL_CONFIG,
  EmailConfigData,
  FALLBACK_MANAGEMENT_COMPANY,
  ManagementCompanyInfo,
} from '@/lib/email-config-types'

export interface VoucherEmailParams {
  config?: Partial<EmailConfigData>
  management?: ManagementCompanyInfo | null
  receiptNumber?: string | null
  tenantName: string
  tenantEmail?: string | null
  building: string
  unitNumber?: string | null
  month: string
  year: number
  totalAmount: number
  totalMonth?: number
  previousBalance?: number
  previousBalanceLabel?: string | null
  pendingBalance?: number
  paymentDate?: string | null
  isTestMode?: boolean
  testEmailTarget?: string
  siteOrigin?: string
}

function escapeHtml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;')
}

export function resolveAbsoluteLogoUrl(logoUrl: string | null | undefined, siteOrigin?: string): string | null {
  if (!logoUrl || !logoUrl.trim()) return null
  const trimmed = logoUrl.trim()
  if (/^https?:\/\//i.test(trimmed) || trimmed.startsWith('data:')) return trimmed
  const base = (siteOrigin || process.env.NEXT_PUBLIC_SITE_URL || '').replace(/\/$/, '')
  if (base && trimmed.startsWith('/')) {
    return `${base}${trimmed}`
  }
  return trimmed
}

export function buildManagementContactFooterHtml(management: ManagementCompanyInfo): string {
  const contactParts: string[] = []
  if (management.email) {
    contactParts.push(
      `<span><strong>Correo:</strong> <a href="mailto:${escapeHtml(management.email)}" style="color:#18181b;text-decoration:none;font-weight:600;">${escapeHtml(management.email)}</a></span>`
    )
  }
  if (management.phone) {
    contactParts.push(
      `<span><strong>Celular:</strong> <a href="tel:${escapeHtml(management.phone)}" style="color:#18181b;text-decoration:none;font-weight:600;">${escapeHtml(management.phone)}</a></span>`
    )
  }

  return `
    <div style="background:#f8fafc;border:1px solid #e2e8f0;border-radius:12px;padding:14px 18px;margin-top:20px;font-size:12px;color:#334155;">
      <div style="font-size:10px;font-weight:800;text-transform:uppercase;letter-spacing:0.6px;color:#64748b;margin-bottom:6px;">
        Contacto de Administración
      </div>
      <div style="font-weight:700;color:#0f172a;font-size:13px;">
        ${escapeHtml(management.name)}${management.rut ? ` <span style="font-weight:600;color:#64748b;font-size:11.5px;">· RUT ${escapeHtml(management.rut)}</span>` : ''}
      </div>
      ${
        contactParts.length > 0
          ? `<div style="margin-top:6px;display:flex;flex-wrap:wrap;gap:12px;font-size:12px;color:#475569;">${contactParts.join('')}</div>`
          : ''
      }
      ${
        management.address
          ? `<div style="margin-top:4px;font-size:11.5px;color:#64748b;">${escapeHtml(management.address)}</div>`
          : ''
      }
    </div>
  `
}

export function buildManagementFooterBarHtml(management: ManagementCompanyInfo): string {
  const line1 = management.rut
    ? `${escapeHtml(management.name)} · RUT ${escapeHtml(management.rut)}`
    : escapeHtml(management.name)
  const line2Parts = [management.address, management.email, management.phone]
    .filter((v): v is string => Boolean(v && v.trim()))
    .map((v) => escapeHtml(v))
  return `
    <p style="margin:0;font-weight:700;color:#3f3f46;">${line1}</p>
    ${line2Parts.length > 0 ? `<p style="margin:4px 0 0;color:#71717a;">${line2Parts.join(' · ')}</p>` : ''}
  `
}

export function buildVoucherEmail(params: VoucherEmailParams): {
  subject: string
  html: string
} {
  const cfg: EmailConfigData = {
    ...DEFAULT_EMAIL_CONFIG,
    ...(params.config || {}),
  }
  const mgmt: ManagementCompanyInfo = params.management || FALLBACK_MANAGEMENT_COMPANY

  const cleanReceipt = params.receiptNumber && params.receiptNumber !== 'S/N' ? params.receiptNumber : 'S/N'
  const formattedAmount = Math.round(Number(params.totalAmount || 0)).toLocaleString('es-CL')
  const paymentDateText = params.paymentDate || new Date().toLocaleDateString('es-CL')

  const replaceVars = (text: string) =>
    (text || '')
      .replace(/{RECIBO}/g, cleanReceipt)
      .replace(/{EDIFICIO}/g, params.building || '')
      .replace(/{UNIDAD}/g, params.unitNumber || '')
      .replace(/{MES}/g, params.month || '')
      .replace(/{ANO}/g, String(params.year || ''))
      .replace(/{ARRENDATARIO}/g, params.tenantName || '')
      .replace(/{MONTO}/g, formattedAmount)
      .replace(/{FECHA}/g, paymentDateText)
      .replace(/{ADMINISTRACION}/g, mgmt.name)

  const subjectPrefix = params.isTestMode ? '[PRUEBA] ' : ''
  const subject = `${subjectPrefix}${replaceVars(cfg.subject)}`
  const introHtml = escapeHtml(replaceVars(cfg.introMessage)).replace(/\n/g, '<br/>')
  const footerNoteHtml = escapeHtml(replaceVars(cfg.footerNote)).replace(/\n/g, '<br/>')

  const logoSrc = resolveAbsoluteLogoUrl(mgmt.logoUrl, params.siteOrigin)
  const logoHtml = logoSrc
    ? `<img src="${escapeHtml(logoSrc)}" alt="${escapeHtml(mgmt.name)}" style="max-height:44px;max-width:160px;object-fit:contain;display:block;margin-bottom:10px;background:#ffffff;padding:4px 8px;border-radius:8px;" />`
    : ''

  const testTarget = params.testEmailTarget || cfg.testEmail || 'administracion@sunrisechile.cl'
  const testBannerHtml = params.isTestMode
    ? `<div style="background:#fef3c7;border:1px solid #f59e0b;color:#92400e;padding:12px 16px;border-radius:10px;font-size:12px;margin-bottom:20px;">
        <strong>MODO PRUEBA:</strong> Este correo fue redirigido a <strong>${escapeHtml(testTarget)}</strong>.<br/>
        Destinatario real en producción: <strong>${escapeHtml(params.tenantEmail?.trim() || 'Sin correo registrado')}</strong>
      </div>`
    : ''

  const html = `<!DOCTYPE html>
<html lang="es">
<head>
  <meta charset="utf-8" />
  <style>
    body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; background-color: #f4f4f5; color: #18181b; margin: 0; padding: 24px; }
    .container { max-width: 620px; margin: 0 auto; background: #ffffff; border-radius: 16px; border: 1px solid #e4e4e7; overflow: hidden; box-shadow: 0 4px 12px rgba(0,0,0,0.05); }
    .header { background: #18181b; color: #ffffff; padding: 26px 32px; text-align: left; }
    .header h1 { margin: 0 0 4px; font-size: 19px; font-weight: 800; letter-spacing: -0.4px; }
    .header p { margin: 0; font-size: 13px; color: #a1a1aa; }
    .content { padding: 28px 32px; font-size: 13.5px; line-height: 1.6; color: #334155; }
    .info-box { background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 12px; padding: 18px 20px; margin: 20px 0; }
    .info-row { display: flex; justify-content: space-between; gap: 12px; padding: 8px 0; border-bottom: 1px solid #edf2f7; font-size: 13px; }
    .info-row:last-child { border-bottom: none; padding-bottom: 0; }
    .info-label { color: #64748b; font-weight: 600; }
    .info-val { color: #0f172a; font-weight: 700; text-align: right; }
    .stamp-paid { display: inline-block; background: #ecfdf5; border: 2px solid #10b981; color: #047857; font-weight: 900; font-size: 13px; letter-spacing: 1px; padding: 6px 14px; border-radius: 8px; margin-top: 8px; }
    .footer { background: #fafafa; border-top: 1px solid #e4e4e7; padding: 18px 32px; font-size: 12px; color: #71717a; text-align: center; line-height: 1.5; }
  </style>
</head>
<body>
  <div class="container">
    <div class="header">
      ${logoHtml}
      <h1>${escapeHtml(mgmt.name)}</h1>
      <p>${escapeHtml(cfg.companySubtitle || 'Comprobante Oficial de Pago de Arriendo')}</p>
    </div>
    <div class="content">
      ${testBannerHtml}
      <p style="color:#334155;line-height:1.6;margin-top:0;">${introHtml}</p>

      <div class="info-box">
        <div class="info-row">
          <span class="info-label">N° de Recibo:</span>
          <span class="info-val">#${escapeHtml(cleanReceipt)}</span>
        </div>
        <div class="info-row">
          <span class="info-label">Propiedad:</span>
          <span class="info-val">${escapeHtml(params.building)}${params.unitNumber ? ` - Unidad ${escapeHtml(params.unitNumber)}` : ''}</span>
        </div>
        <div class="info-row">
          <span class="info-label">Período:</span>
          <span class="info-val">${escapeHtml(params.month)} ${params.year}</span>
        </div>
        <div class="info-row">
          <span class="info-label">Fecha de Pago Acreditada:</span>
          <span class="info-val">${escapeHtml(paymentDateText)}</span>
        </div>
        ${
          params.previousBalance && Math.round(params.previousBalance) !== 0
            ? `<div class="info-row">
          <span class="info-label">${escapeHtml(params.previousBalanceLabel || (params.previousBalance > 0 ? 'Saldo mes anterior' : 'Saldo a favor anterior'))}:</span>
          <span class="info-val" style="color:${params.previousBalance > 0 ? '#b45309' : '#1d4ed8'};">${params.previousBalance > 0 ? '+' : '-'}$${Math.abs(Math.round(params.previousBalance)).toLocaleString('es-CL')} CLP</span>
        </div>`
            : ''
        }
        <div class="info-row">
          <span class="info-label">Monto Recaudado:</span>
          <span class="info-val" style="color:#059669;font-size:15px;">$${formattedAmount} CLP</span>
        </div>
        ${
          params.pendingBalance && Math.round(params.pendingBalance) > 0
            ? `<div class="info-row">
          <span class="info-label">Saldo Pendiente (se arrastrará al próximo mes):</span>
          <span class="info-val" style="color:#b45309;">$${Math.round(params.pendingBalance).toLocaleString('es-CL')} CLP</span>
        </div>`
            : ''
        }
      </div>

      <div style="text-align:center;margin:20px 0 12px;">
        ${
          params.pendingBalance && Math.round(params.pendingBalance) > 0
            ? '<span style="display:inline-block;background:#fffbeb;border:2px solid #d97706;color:#b45309;font-weight:900;font-size:13px;letter-spacing:1px;padding:6px 14px;border-radius:8px;margin-top:8px;">ABONO PARCIAL REGISTRADO</span>'
            : '<span class="stamp-paid">✓ PAGO REGISTRADO Y ACREDITADO</span>'
        }
      </div>

      <p style="font-size:12px;color:#71717a;line-height:1.5;margin-top:18px;text-align:center;">
        ${footerNoteHtml}
      </p>

      ${buildManagementContactFooterHtml(mgmt)}
    </div>
    <div class="footer">
      ${buildManagementFooterBarHtml(mgmt)}
    </div>
  </div>
</body>
</html>`

  return { subject, html }
}
