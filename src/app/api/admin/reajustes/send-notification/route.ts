import { NextRequest, NextResponse } from 'next/server'
import nodemailer from 'nodemailer'
import prisma from '@/lib/db'
import { getAdminSession } from '@/lib/admin-auth'
import {
  getDefaultManagementCompany,
  getEmailConfig,
  type ManagementCompanyInfo,
} from '@/lib/email-config'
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

function formatFromAddress(managementName: string, smtpUser: string): string {
  const rawFrom = process.env.SMTP_FROM || smtpUser
  const cleanEmail = rawFrom.includes('<')
    ? rawFrom.match(/<([^>]+)>/)?.[1] || smtpUser
    : rawFrom
  return `"${managementName}" <${cleanEmail}>`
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
    const [emailConfig, defaultManagement] = await Promise.all([
      getEmailConfig(),
      getDefaultManagementCompany(),
    ])
    const { transporter, smtpUser } = createSmtpTransporter()
    const siteOrigin = request.nextUrl.origin

    const testEmailTarget = (
      typeof body.testEmail === 'string' && body.testEmail.includes('@')
        ? body.testEmail
        : emailConfig.testEmail || DEFAULT_TEST_EMAIL
    )
      .trim()
      .toLowerCase()

    // =========================================================================
    // MODO VISTA PREVIA / PRUEBA DIRECTA (sin requerir reajuste guardado en DB)
    // =========================================================================
    if (body.previewSample && typeof body.sample === 'object' && body.sample !== null) {
      const s = body.sample as Record<string, unknown>

      let sampleManagement: ManagementCompanyInfo = defaultManagement
      if (typeof s.managementCompanyId === 'string' && s.managementCompanyId.trim()) {
        const mc = await prisma.managementCompany.findUnique({
          where: { id: s.managementCompanyId.trim() },
        })
        if (mc) {
          sampleManagement = {
            id: mc.id,
            name: mc.name,
            rut: mc.rut,
            logoUrl: mc.logoUrl,
            email: mc.email,
            phone: mc.phone,
            address: mc.address,
            isDefault: mc.isDefault,
          }
        }
      }

      const { subject, html } = buildReajusteEmail({
        config: emailConfig,
        management: sampleManagement,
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
        monthsElapsed: typeof s.monthsElapsed === 'number' ? s.monthsElapsed : null,
        notes: typeof s.notes === 'string' && s.notes.trim() ? s.notes.trim() : null,
        isTestMode: true,
        testEmailTarget,
        siteOrigin,
      })

      if (transporter && smtpUser) {
        await transporter.sendMail({
          from: formatFromAddress(sampleManagement.name, smtpUser),
          replyTo: sampleManagement.email || undefined,
          to: testEmailTarget,
          subject,
          html,
        })
      } else {
        console.log(
          `[REAJUSTE PRUEBA SIMULADA] Admin: ${sampleManagement.name} | Para: ${testEmailTarget} | Asunto: ${subject}`
        )
      }

      return NextResponse.json({
        success: true,
        mode: 'PRUEBA',
        simulated: !transporter,
        sentTo: testEmailTarget,
        managementName: sampleManagement.name,
        message: transporter
          ? `Correo de prueba (${sampleManagement.name}) enviado exitosamente a ${testEmailTarget}`
          : `Correo de prueba (${sampleManagement.name}) preparado para ${testEmailTarget} (simulado: sin credenciales SMTP en .env)`,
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

    const isTestMode =
      body.mode === 'PRODUCCION'
        ? false
        : body.mode === 'PRUEBA'
          ? true
          : emailConfig.isTestMode

    const adjustments = await prisma.rentAdjustment.findMany({
      where: { id: { in: adjustmentIds } },
      include: {
        contract: {
          include: {
            company: { select: { name: true, code: true } },
            managementCompany: true,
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

      const mgmt: ManagementCompanyInfo = c.managementCompany
        ? {
            id: c.managementCompany.id,
            name: c.managementCompany.name,
            rut: c.managementCompany.rut,
            logoUrl: c.managementCompany.logoUrl,
            email: c.managementCompany.email,
            phone: c.managementCompany.phone,
            address: c.managementCompany.address,
            isDefault: c.managementCompany.isDefault,
          }
        : defaultManagement

      const { subject, html } = buildReajusteEmail({
        config: emailConfig,
        management: mgmt,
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
        siteOrigin,
      })

      try {
        if (transporter && smtpUser) {
          await transporter.sendMail({
            from: formatFromAddress(mgmt.name, smtpUser),
            replyTo: mgmt.email || undefined,
            to: targetEmail,
            subject,
            html,
          })
        } else {
          console.log(
            `[REAJUSTE EMAIL SIMULADO] Admin: ${mgmt.name} | Modo: ${isTestMode ? 'PRUEBA' : 'PRODUCCION'} | Para: ${targetEmail} | Asunto: ${subject}`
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
            ? `Enviado a ${targetEmail} (${mgmt.name})`
            : `Preparado (simulado sin SMTP) para ${targetEmail} (${mgmt.name})`,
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
