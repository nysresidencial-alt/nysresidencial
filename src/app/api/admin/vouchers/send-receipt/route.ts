import { NextRequest, NextResponse } from 'next/server'
import { getAdminSession } from '@/lib/admin-auth'
import nodemailer from 'nodemailer'
import prisma from '@/lib/db'
import {
  getDefaultManagementCompany,
  getEmailConfig,
  type ManagementCompanyInfo,
} from '@/lib/email-config'
import { buildVoucherEmail } from '@/lib/voucher-email-template'

export const dynamic = 'force-dynamic'
export const maxDuration = 60

export async function POST(request: NextRequest) {
  const session = await getAdminSession()
  if (!session) {
    return NextResponse.json({ error: 'No autorizado' }, { status: 401 })
  }

  const isContabilidad = session.roleName?.toLowerCase().includes('contabilidad')
  if (!session.isSuperadmin && !isContabilidad) {
    return NextResponse.json(
      { error: 'Acceso no autorizado: Solo el rol de Contabilidad puede despachar comprobantes' },
      { status: 403 }
    )
  }

  try {
    const body = await request.json()
    const {
      voucherId,
      pdfBase64,
      receiptNumber,
      tenantName,
      tenantEmail,
      building,
      unitNumber,
      month,
      year,
      totalAmount,
      paymentDate,
    } = body

    if (!pdfBase64) {
      return NextResponse.json({ error: 'Falta el archivo PDF del comprobante' }, { status: 400 })
    }

    const config = await getEmailConfig()
    const isTestMode = config.isTestMode
    let targetEmail: string

    if (isTestMode) {
      targetEmail = (body.targetEmail?.trim() || config.testEmail || 'administracion@sunrisechile.cl')
        .trim()
        .toLowerCase()
    } else {
      const cleanTenantEmail = tenantEmail?.trim()?.toLowerCase()
      if (!cleanTenantEmail || !cleanTenantEmail.includes('@')) {
        return NextResponse.json({
          success: true,
          skipped: true,
          message: 'El arrendatario no tiene correo registrado; se omitió el envío automáticamente.',
        })
      }
      targetEmail = cleanTenantEmail
    }

    // Resolver Empresa Administradora y saldos del voucher en DB
    let management: ManagementCompanyInfo | null = null
    let dbPreviousBalance = Number(body.previousBalance) || 0
    let dbPreviousBalanceLabel: string | null = body.previousBalanceLabel || null
    let dbPendingBalance = Number(body.pendingBalance) || 0
    let dbTotalMonth = Number(body.totalMonth) || Number(totalAmount) || 0

    if (voucherId) {
      const vRow = await prisma.leaseVoucher.findUnique({
        where: { id: String(voucherId) },
        select: {
          previousBalance: true,
          previousBalanceLabel: true,
          pendingBalance: true,
          totalMonth: true,
          contract: {
            select: {
              managementCompany: true,
            },
          },
        },
      })
      if (vRow) {
        dbPreviousBalance = vRow.previousBalance || 0
        dbPreviousBalanceLabel = vRow.previousBalanceLabel || null
        dbPendingBalance = vRow.pendingBalance || 0
        dbTotalMonth = vRow.totalMonth || dbTotalMonth
      }
      const mc = vRow?.contract?.managementCompany
      if (mc) {
        management = {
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
    if (!management) {
      management = await getDefaultManagementCompany()
    }

    const cleanReceipt = receiptNumber && receiptNumber !== 'S/N' ? receiptNumber : 'S/N'
    const fileName = `Recibo_Arriendo_N${cleanReceipt}_${(building || 'Inmueble').replace(/\s+/g, '_')}_${(unitNumber || '').replace(/\s+/g, '_')}.pdf`

    const cleanBase64 = pdfBase64.includes(',') ? pdfBase64.split(',')[1] : pdfBase64
    const pdfBuffer = Buffer.from(cleanBase64, 'base64')

    const siteOrigin = request.nextUrl.origin
    const { subject, html: htmlContent } = buildVoucherEmail({
      config,
      management,
      receiptNumber: cleanReceipt,
      tenantName: tenantName || '',
      tenantEmail: tenantEmail || null,
      building: building || '',
      unitNumber: unitNumber || null,
      month: month || '',
      year: Number(year) || new Date().getFullYear(),
      totalAmount: Number(totalAmount) || 0,
      totalMonth: dbTotalMonth,
      previousBalance: dbPreviousBalance,
      previousBalanceLabel: dbPreviousBalanceLabel,
      pendingBalance: dbPendingBalance,
      paymentDate: paymentDate || null,
      isTestMode,
      testEmailTarget: targetEmail,
      siteOrigin,
    })

    const smtpHost = process.env.SMTP_HOST
    const smtpUser = process.env.SMTP_USER
    const smtpPass = process.env.SMTP_PASS
    const smtpPort = process.env.SMTP_PORT ? Number(process.env.SMTP_PORT) : 465

    if (smtpHost && smtpUser && smtpPass) {
      const transporter = nodemailer.createTransport({
        host: smtpHost,
        port: smtpPort,
        secure: smtpPort === 465,
        auth: {
          user: smtpUser,
          pass: smtpPass,
        },
      })

      const rawFrom = process.env.SMTP_FROM || smtpUser
      const cleanFromEmail = rawFrom.includes('<')
        ? rawFrom.match(/<([^>]+)>/)?.[1] || smtpUser
        : rawFrom

      const info = await transporter.sendMail({
        from: `"${management.name}" <${cleanFromEmail}>`,
        replyTo: management.email || undefined,
        to: targetEmail,
        subject,
        html: htmlContent,
        attachments: [
          {
            filename: fileName,
            content: pdfBuffer,
            contentType: 'application/pdf',
          },
        ],
      })

      return NextResponse.json({
        success: true,
        sentTo: targetEmail,
        messageId: info.messageId,
        isTestMode,
        managementName: management.name,
        fileName,
      })
    }

    console.log(
      `[CORREO PREPARADO] Admin: ${management.name} | Modo test: ${isTestMode ? 'SI' : 'NO'} | Destino: ${targetEmail}`
    )

    return NextResponse.json({
      success: true,
      simulated: true,
      sentTo: targetEmail,
      isTestMode,
      managementName: management.name,
      fileName,
      message: `Comprobante generado y preparado (${management.name}) para ${targetEmail}`,
    })
  } catch (error: unknown) {
    console.error('Error al enviar correo del comprobante:', error)
    const msg = error instanceof Error ? error.message : 'Error al procesar el envío del correo'
    return NextResponse.json({ error: msg }, { status: 500 })
  }
}
