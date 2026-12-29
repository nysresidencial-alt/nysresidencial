import { NextRequest, NextResponse } from 'next/server'
import { getAdminSession } from '@/lib/admin-auth'
import { logActivity } from '@/lib/activity-log'
import {
  enqueueReajusteEmailBatch,
  getEmailQueueSummary,
  processNextEmailBatch,
  retryFailedEmailJobs,
  type EnqueueNoticeItem,
} from '@/lib/email-queue'

export const dynamic = 'force-dynamic'
export const maxDuration = 60

async function ensureQueueAccess() {
  const session = await getAdminSession()
  if (!session) {
    return { error: NextResponse.json({ error: 'No autorizado' }, { status: 401 }) }
  }
  const isContabilidad = session.roleName?.toLowerCase().includes('contabilidad')
  if (!session.isSuperadmin && !isContabilidad) {
    return {
      error: NextResponse.json(
        { error: 'Acceso no autorizado: Solo Contabilidad o Superadmin' },
        { status: 403 }
      ),
    }
  }
  return { session }
}

export async function GET() {
  const { error } = await ensureQueueAccess()
  if (error) return error

  try {
    const summary = await getEmailQueueSummary()
    return NextResponse.json({ success: true, ...summary })
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Error al consultar la cola de correos'
    return NextResponse.json({ error: msg }, { status: 500 })
  }
}

export async function POST(request: NextRequest) {
  const { session, error } = await ensureQueueAccess()
  if (error || !session) return error!

  try {
    const body = await request.json()
    const action = String(body.action || 'enqueue')

    if (action === 'process') {
      const limit = Math.min(Math.max(Number(body.limit) || 5, 1), 10)
      const result = await processNextEmailBatch(limit)
      const summary = await getEmailQueueSummary()
      return NextResponse.json({ success: true, ...result, ...summary })
    }

    if (action === 'retry') {
      const batchId = typeof body.batchId === 'string' ? body.batchId : undefined
      const retried = await retryFailedEmailJobs(batchId)
      const summary = await getEmailQueueSummary()
      return NextResponse.json({ success: true, ...retried, ...summary })
    }

    const rawItems = Array.isArray(body.items) ? body.items : []
    const items: EnqueueNoticeItem[] = rawItems
      .filter(
        (i: unknown): i is { contractId: string; adjustmentId?: string; kind?: string } =>
          typeof i === 'object' &&
          i !== null &&
          typeof (i as { contractId?: unknown }).contractId === 'string'
      )
      .map((i: { contractId: string; adjustmentId?: string; kind?: string }) => ({
        contractId: i.contractId,
        adjustmentId: i.adjustmentId ?? null,
        kind: i.kind === 'IPC' ? 'IPC' : i.kind === 'UF' ? 'UF' : 'TASA',
      }))

    if (items.length === 0) {
      return NextResponse.json(
        { error: 'Selecciona al menos un contrato para encolar' },
        { status: 400 }
      )
    }

    const periodLabel = String(body.periodLabel || 'Enero 2027')
    const effectiveDate = String(body.effectiveDate || '2027-01-01')
    const baseRatePercent = Number.isFinite(Number(body.baseRatePercent))
      ? Number(body.baseRatePercent)
      : 3
    const mode = body.mode === 'PRODUCCION' ? 'PRODUCCION' : 'PRUEBA'
    const testEmail = typeof body.testEmail === 'string' ? body.testEmail : undefined

    const enqueued = await enqueueReajusteEmailBatch({
      items,
      periodLabel,
      effectiveDate,
      baseRatePercent,
      mode,
      testEmail,
      siteOrigin: request.nextUrl.origin,
      createdBy: session.name || session.email,
    })

    await logActivity({
      userId: session.id,
      userName: session.name || session.email,
      module: 'reajustes',
      action: 'EMAIL_ENQUEUED',
      entityType: 'EmailJobBatch',
      entityId: enqueued.batchId,
      entityLabel: enqueued.batchLabel,
      changes: {
        totalCount: enqueued.totalCount,
        pendingCount: enqueued.pendingCount,
        skippedCount: enqueued.skippedCount,
        mode,
      },
    })

    const summary = await getEmailQueueSummary()
    return NextResponse.json({
      success: true,
      enqueued,
      ...summary,
    })
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Error al procesar cola de notificaciones'
    return NextResponse.json({ error: msg }, { status: 500 })
  }
}
