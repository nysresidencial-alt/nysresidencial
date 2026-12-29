import { formatClp } from '@/lib/rent-adjustments'
import {
  DEFAULT_EMAIL_CONFIG,
  EmailConfigData,
  FALLBACK_MANAGEMENT_COMPANY,
  ManagementCompanyInfo,
} from '@/lib/email-config-types'
import {
  buildManagementContactFooterHtml,
  buildManagementFooterBarHtml,
  resolveAbsoluteLogoUrl,
} from '@/lib/voucher-email-template'

export interface ReajusteEmailTemplateParams {
  config?: Partial<EmailConfigData>
  management?: ManagementCompanyInfo | null
  companyHeader?: string
  companyFooter?: string
  tenantName: string
  tenantEmail?: string | null
  building: string
  unitNumber?: string | null
  periodLabel: string
  effectiveDate: string
  previousRent: number
  adjustmentAmount: number
  newRent: number
  appliedRate: number
  baseRate: number
  ruleApplied: string
  monthsElapsed?: number | null
  notes?: string | null
  isTestMode: boolean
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

export function formatEffectiveDateCl(isoDate: string): string {
  const parts = (isoDate || '').split('-')
  if (parts.length === 3) {
    return `${parts[2]}/${parts[1]}/${parts[0]}`
  }
  return isoDate || '-'
}

export function buildReajusteEmail(params: ReajusteEmailTemplateParams): {
  subject: string
  html: string
} {
  const cfg: EmailConfigData = {
    ...DEFAULT_EMAIL_CONFIG,
    ...(params.config || {}),
  }

  const mgmt: ManagementCompanyInfo = params.management || {
    ...FALLBACK_MANAGEMENT_COMPANY,
    name: params.companyHeader || FALLBACK_MANAGEMENT_COMPANY.name,
  }

  const propertyLabel = `${params.building}${params.unitNumber ? ` — Unidad ${params.unitNumber}` : ''}`
  const rateLabel = `${params.appliedRate.toLocaleString('es-CL', { maximumFractionDigits: 2 })}%`
  const baseRateLabel = `${params.baseRate.toLocaleString('es-CL', { maximumFractionDigits: 2 })}%`
  const monthsLabel =
    params.monthsElapsed !== null && params.monthsElapsed !== undefined
      ? params.monthsElapsed.toLocaleString('es-CL', { maximumFractionDigits: 1 })
      : '6'
  const isProportional = params.ruleApplied.toLowerCase().includes('proporcional')

  const replaceVars = (text: string) =>
    (text || '')
      .replace(/{ARRENDATARIO}/g, params.tenantName || '')
      .replace(/{EDIFICIO}/g, params.building || '')
      .replace(/{UNIDAD}/g, params.unitNumber || '')
      .replace(/{PERIODO}/g, params.periodLabel || '')
      .replace(/{FECHA}/g, formatEffectiveDateCl(params.effectiveDate))
      .replace(/{TASA}/g, rateLabel)
      .replace(/{TASA_BASE}/g, baseRateLabel)
      .replace(/{MESES}/g, monthsLabel)
      .replace(/{MONTO_ANTERIOR}/g, formatClp(params.previousRent))
      .replace(/{MONTO_REAJUSTE}/g, formatClp(params.adjustmentAmount))
      .replace(/{NUEVO_MONTO}/g, formatClp(params.newRent))
      .replace(/{ADMINISTRACION}/g, mgmt.name)

  const subjectPrefix = params.isTestMode ? '[PRUEBA] ' : ''
  const subject = `${subjectPrefix}${replaceVars(cfg.reajusteSubject)}`

  const rawIntro =
    isProportional && params.monthsElapsed !== null && params.monthsElapsed !== undefined
      ? cfg.reajusteProportionalIntro
      : cfg.reajusteIntro

  const introHtml = escapeHtml(replaceVars(rawIntro)).replace(/\n/g, '<br/>')
  const footerNoteHtml = escapeHtml(replaceVars(cfg.reajusteFooterNote)).replace(/\n/g, '<br/>')

  const logoSrc = resolveAbsoluteLogoUrl(mgmt.logoUrl, params.siteOrigin)
  const logoHtml = logoSrc
    ? `<img src="${escapeHtml(logoSrc)}" alt="${escapeHtml(mgmt.name)}" style="max-height:44px;max-width:160px;object-fit:contain;display:block;margin-bottom:10px;background:#ffffff;padding:4px 8px;border-radius:8px;" />`
    : ''

  const targetTestEmail = params.testEmailTarget || cfg.testEmail || 'administracion@sunrisechile.cl'
  const testBannerHtml = params.isTestMode
    ? `<div style="background:#fef3c7;border:1px solid #f59e0b;color:#92400e;padding:12px 16px;border-radius:10px;font-size:12px;margin-bottom:20px;">
        <strong>MODO PRUEBA:</strong> Este correo fue redirigido a <strong>${escapeHtml(targetTestEmail)}</strong>.<br/>
        Destinatario real en producción: <strong>${escapeHtml(params.tenantEmail?.trim() || 'Sin correo registrado')}</strong>
      </div>`
    : ''

  const html = `<!DOCTYPE html>
<html lang="es">
<head>
  <meta charset="utf-8" />
  <style>
    body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Helvetica, Arial, sans-serif; background-color: #f4f4f5; color: #18181b; margin: 0; padding: 24px; }
    .container { max-width: 600px; margin: 0 auto; background: #ffffff; border-radius: 16px; border: 1px solid #e4e4e7; overflow: hidden; box-shadow: 0 4px 12px rgba(0,0,0,0.05); }
    .header { background: #18181b; color: #ffffff; padding: 26px 32px; }
    .header h1 { margin: 0 0 4px; font-size: 19px; font-weight: 800; letter-spacing: -0.3px; }
    .header p { margin: 0; font-size: 13px; color: #a1a1aa; }
    .content { padding: 28px 32px; font-size: 13.5px; line-height: 1.65; color: #334155; }
    .info-box { background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 12px; padding: 18px 20px; margin: 20px 0; }
    .row { display: flex; justify-content: space-between; gap: 12px; padding: 8px 0; border-bottom: 1px solid #e2e8f0; font-size: 13px; }
    .row:last-child { border-bottom: none; padding-bottom: 0; }
    .label { color: #64748b; font-weight: 600; }
    .val { color: #0f172a; font-weight: 700; text-align: right; }
    .highlight { background: #ecfdf5; border: 1px solid #a7f3d0; border-radius: 12px; padding: 16px 20px; margin: 18px 0; text-align: center; }
    .highlight-label { font-size: 11px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.6px; color: #047857; }
    .highlight-val { font-size: 24px; font-weight: 900; color: #065f46; margin-top: 4px; }
    .footer { background: #fafafa; border-top: 1px solid #e4e4e7; padding: 18px 32px; font-size: 12px; color: #71717a; text-align: center; line-height: 1.5; }
  </style>
</head>
<body>
  <div class="container">
    <div class="header">
      ${logoHtml}
      <h1>${escapeHtml(mgmt.name)}</h1>
      <p>${escapeHtml(cfg.reajusteSubtitle || 'Notificación de Reajuste de Arriendo')} · ${escapeHtml(params.periodLabel)}</p>
    </div>
    <div class="content">
      ${testBannerHtml}
      <p style="margin-top:0;">${introHtml}</p>

      <div class="info-box">
        <div class="row">
          <span class="label">Propiedad:</span>
          <span class="val">${escapeHtml(propertyLabel)}</span>
        </div>
        <div class="row">
          <span class="label">Período / Vigencia desde:</span>
          <span class="val">${escapeHtml(params.periodLabel)} (${escapeHtml(formatEffectiveDateCl(params.effectiveDate))})</span>
        </div>
        <div class="row">
          <span class="label">Canon anterior:</span>
          <span class="val">${formatClp(params.previousRent)} CLP</span>
        </div>
        <div class="row">
          <span class="label">Reajuste aplicado (${escapeHtml(rateLabel)}):</span>
          <span class="val" style="color:#059669;">+${formatClp(params.adjustmentAmount)} CLP</span>
        </div>
      </div>

      <div class="highlight">
        <div class="highlight-label">Nuevo Canon Mensual de Arriendo</div>
        <div class="highlight-val">${formatClp(params.newRent)} CLP</div>
      </div>

      ${
        params.notes
          ? `<p style="font-size:12.5px;color:#475569;background:#f8fafc;border:1px solid #e2e8f0;padding:10px 14px;border-radius:8px;"><strong>Observación:</strong> ${escapeHtml(params.notes)}</p>`
          : ''
      }

      <p style="font-size:12.5px;color:#64748b;margin-bottom:0;">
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

export interface IpcNoticeEmailParams {
  config?: Partial<EmailConfigData>
  management?: ManagementCompanyInfo | null
  tenantName: string
  tenantEmail?: string | null
  building: string
  unitNumber?: string | null
  periodLabel: string
  effectiveDate: string
  currentRent: number
  isTestMode: boolean
  testEmailTarget?: string
  siteOrigin?: string
}

/**
 * Genera el correo formal preventivo de reajuste por IPC (cuando el INE aún no publica el índice del período).
 */
export function buildIpcNoticeEmail(params: IpcNoticeEmailParams): {
  subject: string
  html: string
} {
  const cfg: EmailConfigData = {
    ...DEFAULT_EMAIL_CONFIG,
    ...(params.config || {}),
  }

  const mgmt: ManagementCompanyInfo = params.management || {
    ...FALLBACK_MANAGEMENT_COMPANY,
  }

  const propertyLabel = `${params.building}${params.unitNumber ? ` — Unidad ${params.unitNumber}` : ''}`
  const periodMonthName = (params.periodLabel || 'enero').split(' ')[0].toLowerCase()
  const subjectPrefix = params.isTestMode ? '[PRUEBA] ' : ''
  const subject = `${subjectPrefix}Aviso de Reajuste por IPC — ${params.periodLabel} (${propertyLabel})`

  const logoSrc = resolveAbsoluteLogoUrl(mgmt.logoUrl, params.siteOrigin)
  const logoHtml = logoSrc
    ? `<img src="${escapeHtml(logoSrc)}" alt="${escapeHtml(mgmt.name)}" style="max-height:44px;max-width:160px;object-fit:contain;display:block;margin-bottom:10px;background:#ffffff;padding:4px 8px;border-radius:8px;" />`
    : ''

  const targetTestEmail = params.testEmailTarget || cfg.testEmail || 'administracion@sunrisechile.cl'
  const testBannerHtml = params.isTestMode
    ? `<div style="background:#fef3c7;border:1px solid #f59e0b;color:#92400e;padding:12px 16px;border-radius:10px;font-size:12px;margin-bottom:20px;">
        <strong>MODO PRUEBA:</strong> Este correo fue redirigido a <strong>${escapeHtml(targetTestEmail)}</strong>.<br/>
        Destinatario real en producción: <strong>${escapeHtml(params.tenantEmail?.trim() || 'Sin correo registrado')}</strong>
      </div>`
    : ''

  const html = `<!DOCTYPE html>
<html lang="es">
<head>
  <meta charset="utf-8" />
  <style>
    body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Helvetica, Arial, sans-serif; background-color: #f4f4f5; color: #18181b; margin: 0; padding: 24px; }
    .container { max-width: 600px; margin: 0 auto; background: #ffffff; border-radius: 16px; border: 1px solid #e4e4e7; overflow: hidden; box-shadow: 0 4px 12px rgba(0,0,0,0.05); }
    .header { background: #18181b; color: #ffffff; padding: 26px 32px; }
    .header h1 { margin: 0 0 4px; font-size: 19px; font-weight: 800; letter-spacing: -0.3px; }
    .header p { margin: 0; font-size: 13px; color: #a1a1aa; }
    .content { padding: 28px 32px; font-size: 13.5px; line-height: 1.65; color: #334155; }
    .info-box { background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 12px; padding: 18px 20px; margin: 20px 0; }
    .row { display: flex; justify-content: space-between; gap: 12px; padding: 8px 0; border-bottom: 1px solid #e2e8f0; font-size: 13px; }
    .row:last-child { border-bottom: none; padding-bottom: 0; }
    .label { color: #64748b; font-weight: 600; }
    .val { color: #0f172a; font-weight: 700; text-align: right; }
    .notice-box { background: #eff6ff; border: 1px solid #bfdbfe; border-radius: 12px; padding: 16px 18px; margin: 18px 0; color: #1e3a8a; font-size: 13px; line-height: 1.6; }
    .footer { background: #fafafa; border-top: 1px solid #e4e4e7; padding: 18px 32px; font-size: 12px; color: #71717a; text-align: center; line-height: 1.5; }
  </style>
</head>
<body>
  <div class="container">
    <div class="header">
      ${logoHtml}
      <h1>${escapeHtml(mgmt.name)}</h1>
      <p>Aviso Informativo de Reajuste por IPC · ${escapeHtml(params.periodLabel)}</p>
    </div>
    <div class="content">
      ${testBannerHtml}
      <p style="margin-top:0;">Estimado/a <strong>${escapeHtml(params.tenantName)}</strong>,</p>
      <p>
        Junto con saludar cordialmente, le informamos que para el mes de <strong>${escapeHtml(periodMonthName)}</strong> (${escapeHtml(params.periodLabel)}), según lo estipulado en su contrato de arriendo, corresponde aplicar el reajuste al valor del arriendo de acuerdo con la variación del <strong>IPC</strong>.
      </p>

      <div class="info-box">
        <div class="row">
          <span class="label">Propiedad:</span>
          <span class="val">${escapeHtml(propertyLabel)}</span>
        </div>
        <div class="row">
          <span class="label">Período de aplicación:</span>
          <span class="val">${escapeHtml(params.periodLabel)} (${escapeHtml(formatEffectiveDateCl(params.effectiveDate))})</span>
        </div>
        <div class="row">
          <span class="label">Canon actual vigente:</span>
          <span class="val">${formatClp(params.currentRent)} CLP</span>
        </div>
        <div class="row">
          <span class="label">Modalidad de reajuste:</span>
          <span class="val">Según variación del IPC (INE)</span>
        </div>
      </div>

      <div class="notice-box">
        <strong>Importante sobre su recibo de ${escapeHtml(periodMonthName)}:</strong><br/>
        Dado que el Instituto Nacional de Estadísticas (INE) publica el IPC oficial durante el transcurso del mes, este reajuste se verá reflejado en el recibo del mes de ${escapeHtml(periodMonthName)} una vez calculado.<br/><br/>
        En caso de que usted haya cancelado su arriendo antes de ser aplicado el reajuste, quedará pendiente en el recibo la diferencia correspondiente respecto al monto reajustado.
      </div>

      <p style="margin-bottom:0;">
        Agradecemos de antemano su comprensión y quedamos a su disposición ante cualquier consulta.<br/><br/>
        Atentamente,<br/>
        <strong>${escapeHtml(mgmt.name)}</strong>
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
