import { formatClp } from '@/lib/rent-adjustments'

export interface ReajusteEmailTemplateParams {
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
  const propertyLabel = `${params.building}${params.unitNumber ? ` — Unidad ${params.unitNumber}` : ''}`
  const rateLabel = `${params.appliedRate.toLocaleString('es-CL', { maximumFractionDigits: 2 })}%`
  const isProportional = params.ruleApplied.toLowerCase().includes('proporcional')
  const subjectPrefix = params.isTestMode ? '[PRUEBA] ' : ''
  const subject = `${subjectPrefix}Notificación de Reajuste de Arriendo (${params.periodLabel}) - ${params.building}${params.unitNumber ? ` ${params.unitNumber}` : ''}`

  const ruleExplanation =
    isProportional && params.monthsElapsed !== null && params.monthsElapsed !== undefined
      ? `De acuerdo con las condiciones vigentes y considerando ${params.monthsElapsed.toLocaleString('es-CL', { maximumFractionDigits: 1 })} meses transcurridos desde el inicio del contrato, se aplicó un reajuste proporcional del ${rateLabel} (sobre la tasa semestral base del ${params.baseRate}%).`
      : `De acuerdo con las condiciones vigentes de su contrato de arriendo, corresponde aplicar el reajuste semestral del ${rateLabel} para el período ${params.periodLabel}.`

  const targetTestEmail = params.testEmailTarget || 'administracion@sunrisechile.cl'
  const testBannerHtml = params.isTestMode
    ? `<div style="background:#fef3c7;border:1px solid #f59e0b;color:#92400e;padding:12px 16px;border-radius:10px;font-size:12px;margin-bottom:20px;">
        <strong>MODO PRUEBA:</strong> Este correo fue redirigido a <strong>${escapeHtml(targetTestEmail)}</strong>.<br/>
        Destinatario real en producción: <strong>${escapeHtml(params.tenantEmail?.trim() || 'Sin correo registrado')}</strong>
      </div>`
    : ''

  const companyHeader = params.companyHeader || 'NyS Negocios y Soluciones Inmobiliarias'
  const companyFooterHtml = escapeHtml(
    params.companyFooter ||
      'NyS Negocios y Soluciones Inmobiliarias / Administración Sunrise\n1 Sur Nº885, Talca | administracion@sunrisechile.cl'
  ).replace(/\n/g, '<br/>')

  const html = `<!DOCTYPE html>
<html lang="es">
<head>
  <meta charset="utf-8" />
  <style>
    body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; background-color: #f4f4f5; color: #18181b; margin: 0; padding: 24px; }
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
      <h1>${escapeHtml(companyHeader)}</h1>
      <p>Notificación de Reajuste de Arriendo · ${escapeHtml(params.periodLabel)}</p>
    </div>
    <div class="content">
      ${testBannerHtml}
      <p style="margin-top:0;">Estimado(a) <strong>${escapeHtml(params.tenantName)}</strong>,</p>
      <p>${escapeHtml(ruleExplanation)}</p>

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
          ? `<p style="font-size:12.5px;color:#475569;background:#f8fafc;border-left:3px solid #94a3b8;padding:10px 14px;border-radius:6px;"><strong>Observación:</strong> ${escapeHtml(params.notes)}</p>`
          : ''
      }

      <p style="font-size:12.5px;color:#64748b;margin-bottom:0;">
        Ante cualquier consulta respecto a este reajuste, puede responder directamente a <strong>administracion@sunrisechile.cl</strong>.
      </p>
    </div>
    <div class="footer">
      ${companyFooterHtml}
    </div>
  </div>
</body>
</html>`

  return { subject, html }
}
