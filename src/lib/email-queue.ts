import nodemailer from 'nodemailer'
import prisma from '@/lib/db'
import {
  getDefaultManagementCompany,
  getEmailConfig,
  type ManagementCompanyInfo,
} from '@/lib/email-config'
import { buildIpcNoticeEmail, buildReajusteEmail } from '@/lib/reajuste-email-template'
import { calculateSemiannualRateAdjustment } from '@/lib/rent-adjustments'

const DEFAULT_TEST_EMAIL = 'administracion@sunrisechile.cl'

export interface EnqueueNoticeItem {
  contractId: string
  adjustmentId?: string | null
  kind: 'TASA' | 'IPC' | 'UF'
}

function createPooledSmtpTransporter() {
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
    pool: true,
    maxConnections: 1,
    maxMessages: 25,
    rateDelta: 1000,
    rateLimit: 3,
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

/**
 * Encola los avisos de reajuste (Tasa, IPC, UF) en la tabla EmailJob para envío por lotes en segundo plano.
 */
export async function enqueueReajusteEmailBatch(params: {
  items: EnqueueNoticeItem[]
  periodLabel: string
  effectiveDate: string
  baseRatePercent?: number
  mode: 'PRUEBA' | 'PRODUCCION'
  testEmail?: string
  siteOrigin: string
  createdBy: string
}) {
  const [emailConfig, defaultManagement] = await Promise.all([
    getEmailConfig(),
    getDefaultManagementCompany(),
  ])

  const isTestMode = params.mode === 'PRUEBA'
  const testEmailTarget = (
    params.testEmail && params.testEmail.includes('@')
      ? params.testEmail
      : emailConfig.testEmail || DEFAULT_TEST_EMAIL
  )
    .trim()
    .toLowerCase()

  const contractIds = Array.from(new Set(params.items.map((i) => i.contractId)))
  const adjustmentIds = Array.from(
    new Set(params.items.map((i) => i.adjustmentId).filter((id): id is string => Boolean(id)))
  )

  const [contracts, adjustments] = await Promise.all([
    prisma.rentalContract.findMany({
      where: { id: { in: contractIds } },
      include: { managementCompany: true },
    }),
    adjustmentIds.length > 0
      ? prisma.rentAdjustment.findMany({
          where: { id: { in: adjustmentIds } },
        })
      : Promise.resolve([]),
  ])

  const contractMap = new Map(contracts.map((c) => [c.id, c]))
  const adjMap = new Map(adjustments.map((a) => [a.id, a]))

  const batchId = `batch_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`
  const batchLabel = `Reajustes ${params.periodLabel} (${params.mode})`

  const jobsData: Array<{
    batchId: string
    batchLabel: string
    kind: string
    mode: string
    status: string
    contractId: string
    adjustmentId: string | null
    recipientEmail: string
    recipientName: string
    propertyLabel: string
    managementName: string
    managementEmail: string | null
    subject: string
    htmlBody: string
    lastError: string | null
    createdBy: string
  }> = []

  for (const item of params.items) {
    const c = contractMap.get(item.contractId)
    if (!c) continue

    const propertyLabel = `${c.building}${c.unitNumber ? ` — Unidad ${c.unitNumber}` : ''}`
    const tenantEmail = c.tenantEmail?.trim().toLowerCase() || ''
    const hasValidEmail = tenantEmail.includes('@')
    const targetEmail = isTestMode ? testEmailTarget : tenantEmail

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

    let subject = ''
    let html = ''

    if (item.kind === 'TASA') {
      const adj = item.adjustmentId ? adjMap.get(item.adjustmentId) : undefined
      if (adj) {
        const built = buildReajusteEmail({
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
          siteOrigin: params.siteOrigin,
        })
        subject = built.subject
        html = built.html
      } else {
        const currentRent = Math.round(c.totalRent || c.baseRent || 0)
        const calc = calculateSemiannualRateAdjustment({
          contractDate: c.contractDate,
          effectiveDate: params.effectiveDate,
          currentRent,
          baseRatePercent: params.baseRatePercent ?? 3,
        })
        const built = buildReajusteEmail({
          config: emailConfig,
          management: mgmt,
          tenantName: c.tenantName,
          tenantEmail: c.tenantEmail,
          building: c.building,
          unitNumber: c.unitNumber,
          periodLabel: params.periodLabel,
          effectiveDate: params.effectiveDate,
          previousRent: calc.previousRent,
          adjustmentAmount: calc.adjustmentAmount,
          newRent: calc.newRent,
          appliedRate: calc.appliedRate,
          baseRate: calc.baseRate,
          ruleApplied: calc.ruleLabel,
          monthsElapsed: calc.monthsElapsed,
          notes: null,
          isTestMode,
          testEmailTarget,
          siteOrigin: params.siteOrigin,
        })
        subject = built.subject
        html = built.html
      }
    } else {
      const currentRent = Math.round(c.totalRent || c.baseRent || 0)
      const built = buildIpcNoticeEmail({
        config: emailConfig,
        management: mgmt,
        tenantName: c.tenantName,
        tenantEmail: c.tenantEmail,
        building: c.building,
        unitNumber: c.unitNumber,
        periodLabel: params.periodLabel,
        effectiveDate: params.effectiveDate,
        currentRent,
        isTestMode,
        testEmailTarget,
        siteOrigin: params.siteOrigin,
      })
      subject = built.subject
      html = built.html
    }

    const skipMissingEmail = !isTestMode && !hasValidEmail
    jobsData.push({
      batchId,
      batchLabel,
      kind: item.kind,
      mode: params.mode,
      status: skipMissingEmail ? 'SKIPPED' : 'PENDING',
      contractId: c.id,
      adjustmentId: item.adjustmentId ?? null,
      recipientEmail: targetEmail || 'sin-correo',
      recipientName: c.tenantName,
      propertyLabel,
      managementName: mgmt.name,
      managementEmail: mgmt.email || null,
      subject,
      htmlBody: html,
      lastError: skipMissingEmail ? 'Arrendatario sin correo registrado' : null,
      createdBy: params.createdBy,
    })
  }

  if (jobsData.length > 0) {
    await prisma.emailJob.createMany({ data: jobsData })
  }

  const pendingCount = jobsData.filter((j) => j.status === 'PENDING').length
  const skippedCount = jobsData.filter((j) => j.status === 'SKIPPED').length

  return {
    batchId,
    batchLabel,
    totalCount: jobsData.length,
    pendingCount,
    skippedCount,
  }
}

/**
 * Procesa el siguiente lote de correos pendientes (seguro para Vercel Hobby: lotes chicos de 5).
 * Recupera automáticamente trabajos que quedaron en PROCESSING por más de 3 minutos.
 */
export async function processNextEmailBatch(limit = 5) {
  const staleThreshold = new Date(Date.now() - 3 * 60 * 1000)
  await prisma.emailJob.updateMany({
    where: {
      status: 'PROCESSING',
      updatedAt: { lt: staleThreshold },
    },
    data: {
      status: 'PENDING',
      lastError: 'Reencolado automáticamente tras interrupción previa',
    },
  })

  const pendingJobs = await prisma.emailJob.findMany({
    where: { status: 'PENDING' },
    orderBy: { createdAt: 'asc' },
    take: limit,
  })

  if (pendingJobs.length === 0) {
    return { processed: 0, sent: 0, errors: 0, remaining: 0 }
  }

  const claimIds = pendingJobs.map((j) => j.id)
  await prisma.emailJob.updateMany({
    where: { id: { in: claimIds }, status: 'PENDING' },
    data: { status: 'PROCESSING' },
  })

  const { transporter, smtpUser } = createPooledSmtpTransporter()
  let sent = 0
  let errors = 0

  try {
    for (const job of pendingJobs) {
      try {
        if (transporter && smtpUser) {
          await transporter.sendMail({
            from: formatFromAddress(job.managementName || 'Administración', smtpUser),
            replyTo: job.managementEmail || undefined,
            to: job.recipientEmail,
            subject: job.subject,
            html: job.htmlBody,
          })
        } else {
          console.log(
            `[EMAIL QUEUE SIMULADO] ${job.kind} (${job.mode}) -> ${job.recipientEmail} | ${job.subject}`
          )
        }

        const now = new Date()
        await prisma.emailJob.update({
          where: { id: job.id },
          data: {
            status: 'SENT',
            sentAt: now,
            attempts: { increment: 1 },
            lastError: null,
          },
        })

        if (job.adjustmentId) {
          await prisma.rentAdjustment.updateMany({
            where: { id: job.adjustmentId },
            data: {
              notifiedAt: now,
              notifiedTo: job.recipientEmail,
              notifiedMode: job.mode,
            },
          })
        }

        sent++
      } catch (err: unknown) {
        const msg = err instanceof Error ? err.message : 'Error SMTP al enviar'
        await prisma.emailJob.update({
          where: { id: job.id },
          data: {
            status: 'ERROR',
            attempts: { increment: 1 },
            lastError: msg,
          },
        })
        errors++
      }
    }
  } finally {
    if (transporter) {
      transporter.close()
    }
  }

  const remaining = await prisma.emailJob.count({ where: { status: 'PENDING' } })
  return {
    processed: pendingJobs.length,
    sent,
    errors,
    remaining,
  }
}

/**
 * Reintenta todos los trabajos con ERROR (opcionalmente filtrando por batchId).
 */
export async function retryFailedEmailJobs(batchId?: string) {
  const res = await prisma.emailJob.updateMany({
    where: {
      status: 'ERROR',
      ...(batchId ? { batchId } : {}),
    },
    data: {
      status: 'PENDING',
      lastError: null,
    },
  })
  return { retriedCount: res.count }
}

/**
 * Obtiene el resumen de la cola activa y el último lote para saber exactamente qué salió y qué faltó.
 */
export async function getEmailQueueSummary() {
  const [pendingCount, processingCount, latestJob] = await Promise.all([
    prisma.emailJob.count({ where: { status: 'PENDING' } }),
    prisma.emailJob.count({ where: { status: 'PROCESSING' } }),
    prisma.emailJob.findFirst({
      orderBy: { createdAt: 'desc' },
      select: { batchId: true, batchLabel: true, createdAt: true, mode: true },
    }),
  ])

  if (!latestJob) {
    return {
      hasActive: false,
      pendingCount: 0,
      processingCount: 0,
      latestBatch: null,
    }
  }

  const batchJobs = await prisma.emailJob.findMany({
    where: { batchId: latestJob.batchId },
    select: {
      id: true,
      kind: true,
      status: true,
      recipientEmail: true,
      recipientName: true,
      propertyLabel: true,
      lastError: true,
      sentAt: true,
    },
    orderBy: { createdAt: 'asc' },
  })

  const total = batchJobs.length
  const sent = batchJobs.filter((j) => j.status === 'SENT').length
  const pending = batchJobs.filter((j) => j.status === 'PENDING' || j.status === 'PROCESSING').length
  const errors = batchJobs.filter((j) => j.status === 'ERROR')
  const skipped = batchJobs.filter((j) => j.status === 'SKIPPED')

  return {
    hasActive: pendingCount > 0 || processingCount > 0,
    pendingCount,
    processingCount,
    latestBatch: {
      batchId: latestJob.batchId,
      batchLabel: latestJob.batchLabel,
      mode: latestJob.mode,
      createdAt: latestJob.createdAt.toISOString(),
      total,
      sent,
      pending,
      errorCount: errors.length,
      skippedCount: skipped.length,
      failedItems: errors,
      pendingItems: batchJobs.filter((j) => j.status === 'PENDING' || j.status === 'PROCESSING'),
      skippedItems: skipped,
    },
  }
}
