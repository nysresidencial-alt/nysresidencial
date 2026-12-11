import { NextRequest, NextResponse } from 'next/server'
import nodemailer from 'nodemailer'
import prisma from '@/lib/db'
import { getAdminSession } from '@/lib/admin-auth'
import { getEmailConfig } from '@/lib/email-config'
import { formatClp } from '@/lib/rent-adjustments'

export const dynamic = 'force-dynamic'
export const maxDuration = 60

const DEFAULT_TEST_EMAIL = 'administracion@sunrisechile.cl'

interface NotificationItemResult {
  adjustmentId: string
  contractId: string
  property: string
  tenantName: string
  status: 'sent' | 'skipped' | 'error'
  sentTo?: string
  simulated?: boolean
  message: string
  notifiedAt?: string
  notifiedMode?: 'PRUEBA' | 'PRODUCCION'
}

function escapeHtml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;')
}

function formatEffectiveDate(isoDate: string): string {
  const parts = isoDate.split('-')
  if (parts.length === 3) {
    return `${parts[2]}/${parts[1]}/${parts[0]}`
  }
  return isoDate
}

export async function POST(request: NextRequest) {
  const session = await getAdminSession()
  if (!session) {
    return NextResponse.json({ error: 'No autorizado' }, { status: 401 })
  }

  const isContabilidad = session.roleName?.toLowerCase().includes('contabilidad')
  if (!session.isSuperadmin && !isContabilidad) {
    return NextResponse.json(
      { error: 'Acceso no autorizado: Solo Contabilidad o Superadmin puede enviar notificaciones de reajuste' },
      { status: 403 }
    )
  }

  try {
    const body = await request.json()
    const adjustmentIds: string[] = Array.isArray(body.adjustmentIds)
      ? body.adjustmentIds.filter((id: unknown): id is string => typeof id === 'string' && id.trim().length > 0)
      : typeof body.adjustmentId === 'string' && body.adjustmentId.trim()
        ? [body.adjustmentId.trim()]
        : []

    if (adjustmentIds.length === 0) {
      return NextResponse.json(
        { error: 'Selecciona al menos un reajuste registrado para notificar' },
        { status: 400 }
      )
    }

    const isTestMode = body.mode === 'PRODUCCION' ? false : true
    const testEmailTarget = (
      typeof body.testEmail === 'string' && body.testEmail.includes('@')
        ? body.testEmail
        : DEFAULT_TEST_EMAIL
    )
      .trim()
      .toLowerCase()

    const emailConfig = await getEmailConfig()

    const adjustments = await prisma.rentAdjustment.findMany({
      where: { id: { in: adjustmentIds } },
      include: {
        contract: {
          include: {
            company: {
              select: { name: true, code: true },
            },
          },
        },
      },
      orderBy: { createdAt: 'desc' },
    })

    if (adjustments.length === 0) {
      return NextResponse.json(
        { error: 'No se encontraron los registros de reajuste solicitados' },
        { status: 404 }
      )
    }

    const smtpHost = process.env.SMTP_HOST
    const smtpUser = process.env.SMTP_USER
    const smtpPass = process.env.SMTP_PASS
    const smtpPort = process.env.SMTP_PORT ? Number(process.env.SMTP_PORT) : 465
    const hasSmtp = Boolean(smtpHost && smtpUser && smtpPass)

    const transporter = hasSmtp
      ? nodemailer.createTransport({
          host: smtpHost,
          port: smtpPort,
          secure: smtpPort === 465,
          auth: {
            user: smtpUser,
            pass: smtpPass,
          },
        })
      : null

    const results: NotificationItemResult[] = []

    for (const adj of adjustments) {
      const c = adj.contract
      const propertyLabel = `${c.building}${c.unitNumber ? ` — Unidad ${c.unitNumber}` : ''}`
      const tenantEmail = c.tenantEmail?.trim().toLowerCase() || ''

      let targetEmail = ''
      if (isTestMode) {
        targetEmail = testEmailTarget
      } else {
        if (!tenantEmail || !tenantEmail.includes('@')) {
          results.push({
            adjustmentId: adj.id,
            contractId: c.id,
            property: propertyLabel,
            tenantName: c.tenantName,
            status: 'skipped',
            message: 'Arrendatario sin correo registrado (omitido)',
          })
          continue
        }
        targetEmail = tenantEmail
      }

      const rateLabel = `${adj.appliedRate.toLocaleString('es-CL', { maximumFractionDigits: 2 })}%`
      const isProportional = adj.ruleApplied.toLowerCase().includes('proporcional')
      const subjectPrefix = isTestMode ? '[PRUEBA] ' : ''
      const subject = `${subjectPrefix}Notificación de Reajuste de Arriendo (${adj.periodLabel}) - ${c.building} ${c.unitNumber}`

      const ruleExplanation = isProportional && adj.monthsElapsed !== null
        ? `De acuerdo con las condiciones vigentes y considerando ${adj.monthsElapsed.toLocaleString('es-CL', { maximumFractionDigits: 1 })} meses transcurridos desde el inicio del contrato, se aplicó un reajuste proporcional del ${rateLabel} (sobre la tasa semestral base del ${adj.baseRate}%).`
        : `De acuerdo con las condiciones vigentes de su contrato de arriendo, corresponde aplicar el reajuste semestral del ${rateLabel} para el período ${adj.periodLabel}.`

      const testBannerHtml = isTestMode
        ? `<div style="background:#fef3c7;border:1px solid #f59e0b;color:#92400e;padding:12px 16px;border-radius:10px;font-size:12px;margin-bottom:20px;">
            <strong>MODO PRUEBA:</strong> Este correo fue redirigido a <strong>${escapeHtml(targetEmail)}</strong>.<br/>
            Destinatario real en producción: <strong>${escapeHtml(tenantEmail || 'Sin correo registrado')}</strong>
          </div>`
        : ''

      const companyFooterHtml = escapeHtml(emailConfig.companyFooter || 'NyS Negocios y Soluciones Inmobiliarias / Administración Sunrise\n1 Sur Nº885, Talca | administracion@sunrisechile.cl').replace(/\n/g, '<br/>')

      const html = `
        <!DOCTYPE html>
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
            .row { display: flex; justify-content: space-between; padding: 8px 0; border-bottom: 1px solid #e2e8f0; font-size: 13px; }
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
              <h1>${escapeHtml(emailConfig.companyHeader || 'NyS Negocios y Soluciones Inmobiliarias')}</h1>
              <p>Notificación de Reajuste de Arriendo · ${escapeHtml(adj.periodLabel)}</p>
            </div>
            <div class="content">
              ${testBannerHtml}
              <p style="margin-top:0;">Estimado(a) <strong>${escapeHtml(c.tenantName)}</strong>,</p>
              <p>${escapeHtml(ruleExplanation)}</p>

              <div class="info-box">
                <div class="row">
                  <span class="label">Propiedad:</span>
                  <span class="val">${escapeHtml(propertyLabel)}</span>
                </div>
                <div class="row">
                  <span class="label">Período / Vigencia desde:</span>
                  <span class="val">${escapeHtml(adj.periodLabel)} (${escapeHtml(formatEffectiveDate(adj.effectiveDate))})</span>
                </div>
                <div class="row">
                  <span class="label">Canon anterior:</span>
                  <span class="val">${formatClp(adj.previousRent)} CLP</span>
                </div>
                <div class="row">
                  <span class="label">Reajuste aplicado (${escapeHtml(rateLabel)}):</span>
                  <span class="val" style="color:#059669;">+${formatClp(adj.adjustmentAmount)} CLP</span>
                </div>
              </div>

              <div class="highlight">
                <div class="highlight-label">Nuevo Canon Mensual de Arriendo</div>
                <div class="highlight-val">${formatClp(adj.newRent)} CLP</div>
              </div>

              ${
                adj.notes
                  ? `<p style="font-size:12.5px;color:#475569;background:#f8fafc;border-left:3px solid #94a3b8;padding:10px 14px;border-radius:6px;"><strong>Observación:</strong> ${escapeHtml(adj.notes)}</p>`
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
        </html>
      `

      try {
        if (transporter) {
          await transporter.sendMail({
            from: process.env.SMTP_FROM || `"NyS Arriendos" <${smtpUser}>`,
            to: targetEmail,
            subject,
            html,
          })
        } else {
          console.log(
            `[REAJUSTE EMAIL SIMULADO] Modo: ${isTestMode ? 'PRUEBA' : 'PRODUCCION'} | Para: ${targetEmail} | Asunto: ${subject}`
          )
        }

        const notifiedAt = new Date()
        const notifiedMode: 'PRUEBA' | 'PRODUCCION' = isTestMode ? 'PRUEBA' : 'PRODUCCION'

        await prisma.rentAdjustment.update({
          where: { id: adj.id },
          data: {
            notifiedAt,
            notifiedTo: targetEmail,
            notifiedMode,
          },
        })

        results.push({
          adjustmentId: adj.id,
          contractId: c.id,
          property: propertyLabel,
          tenantName: c.tenantName,
          status: 'sent',
          sentTo: targetEmail,
          simulated: !transporter,
          notifiedAt: notifiedAt.toISOString(),
          notifiedMode,
          message: transporter
            ? `Enviado a ${targetEmail}`
            : `Preparado (simulado sin SMTP) para ${targetEmail}`,
        })
      } catch (mailErr: unknown) {
        const errMsg = mailErr instanceof Error ? mailErr.message : 'Error SMTP al enviar'
        results.push({
          adjustmentId: adj.id,
          contractId: c.id,
          property: propertyLabel,
          tenantName: c.tenantName,
          status: 'error',
          message: errMsg,
        })
      }
    }

    const sentCount = results.filter((r) => r.status === 'sent').length
    const skippedCount = results.filter((r) => r.status === 'skipped').length
    const errorCount = results.filter((r) => r.status === 'error').length

    return NextResponse.json({
      success: true,
      mode: isTestMode ? 'PRUEBA' : 'PRODUCCION',
      simulated: !hasSmtp,
      summary: {
        sentCount,
        skippedCount,
        errorCount,
      },
      results,
    })
  } catch (err: unknown) {
    console.error('Error enviando notificaciones de reajuste:', err)
    const msg = err instanceof Error ? err.message : 'Error al procesar el envío de notificaciones'
    return NextResponse.json({ error: msg }, { status: 500 })
  }
}
