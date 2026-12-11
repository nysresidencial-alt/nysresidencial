import { NextRequest, NextResponse } from 'next/server'
import nodemailer from 'nodemailer'
import prisma from '@/lib/db'
import { getAdminSession } from '@/lib/admin-auth'
import { getEmailConfig } from '@/lib/email-config'
import { buildReajusteEmail } from '@/lib/reajuste-email-template'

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

function createSmtpTransporter() {
  const smtpHost = process.env.SMTP_HOST
  const smtpUser = process.env.SMTP_USER
  const smtpPass = process.env.SMTP_PASS
  const smtpPort = process.env.SMTP_PORT ? Number(process.env.SMTP_PORT) : 465

  if (!smtpHost || !smtpUser || !smtpPass) {
    return { transporter: null, smtpUser: null }
  }

  const transporter = nodemailer.createTransport({
    host: smtpHost,
    port: smtpPort,
    secure: smtpPort === 465,
    auth: {
      user: smtpUser,
      pass: smtpPass,
    },
  })

  return { transporter, smtpUser }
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
    const emailConfig = await getEmailConfig()
    const { transporter, smtpUser } = createSmtpTransporter()

    const testEmailTarget = (
      typeof body.testEmail === 'string' && body.testEmail.includes('@')
        ? body.testEmail
        : DEFAULT_TEST_EMAIL
    )
      .trim()
      .toLowerCase()

    // =========================================================================
    // MODO VISTA PREVIA / PRUEBA DIRECTA (sin requerir reajuste guardado en DB)
    // =========================================================================
    if (body.previewSample && typeof body.sample === 'object' && body.sample !== null) {
      const s = body.sample as Record<string, unknown>
      const { subject, html } = buildReajusteEmail({
        companyHeader: emailConfig.companyHeader,
        companyFooter: emailConfig.companyFooter,
        tenantName: String(s.tenantName || 'Juan Pérez González'),
        tenantEmail: typeof s.tenantEmail === 'string' ? s.tenantEmail : null,
        building: String(s.building || 'EDIFICIO EJEMPLO'),
        unitNumber: typeof s.unitNumber === 'string' ? s.unitNumber : 'D-301',
        periodLabel: String(s.periodLabel || 'Enero 2027'),
        effectiveDate: String(s.effectiveDate || '2027-01-01'),
        previousRent: Number(s.previousRent) || 500000,
        adjustmentAmount: Number(s.adjustmentAmount) || 15000,
        newRent: Number(s.newRent) || 515000,
        appliedRate: Number(s.appliedRate) || 3,
        baseRate: Number(s.baseRate) || 3,
        ruleApplied: String(s.ruleApplied || 'Completa (3%)'),
        monthsElapsed:
          typeof s.monthsElapsed === 'number' ? s.monthsElapsed : null,
        notes: typeof s.notes === 'string' && s.notes.trim() ? s.notes.trim() : null,
        isTestMode: true,
        testEmailTarget,
      })

      if (transporter && smtpUser) {
        await transporter.sendMail({
          from: process.env.SMTP_FROM || `"NyS Arriendos" <${smtpUser}>`,
          to: testEmailTarget,
          subject,
          html,
        })
      } else {
        console.log(
          `[REAJUSTE PRUEBA SIMULADA] Para: ${testEmailTarget} | Asunto: ${subject}`
        )
      }

      return NextResponse.json({
        success: true,
        mode: 'PRUEBA',
        simulated: !transporter,
        sentTo: testEmailTarget,
        message: transporter
          ? `Correo de prueba enviado exitosamente a ${testEmailTarget}`
          : `Correo de prueba preparado para ${testEmailTarget} (simulado: sin credenciales SMTP en .env)`,
      })
    }

    // =========================================================================
    // ENVÍO NORMAL SOBRE REAJUSTES REGISTRADOS (PRUEBA O PRODUCCIÓN)
    // =========================================================================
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

      const { subject, html } = buildReajusteEmail({
        companyHeader: emailConfig.companyHeader,
        companyFooter: emailConfig.companyFooter,
        tenantName: c.tenantName,
        tenantEmail: c.tenantEmail,
        building: c.building,
        unitNumber: c.unitNumber,
        periodLabel: adj.periodLabel,
        effectiveDate: adj.effectiveDate,
        previousRent: adj.previousRent,
        adjustmentAmount: adj.adjustmentAmount,
        newRent: adj.newRent,
        appliedRate: adj.appliedRate,
        baseRate: adj.baseRate,
        ruleApplied: adj.ruleApplied,
        monthsElapsed: adj.monthsElapsed,
        notes: adj.notes,
        isTestMode,
        testEmailTarget,
      })

      try {
        if (transporter && smtpUser) {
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
      simulated: !transporter,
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
