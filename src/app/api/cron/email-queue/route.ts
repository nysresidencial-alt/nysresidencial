import { NextRequest, NextResponse } from 'next/server'
import { processNextEmailBatch } from '@/lib/email-queue'

export const dynamic = 'force-dynamic'
export const maxDuration = 60

function isAuthorizedCron(request: NextRequest): boolean {
  const cronSecret = process.env.CRON_SECRET
  if (!cronSecret) return false
  const authHeader = request.headers.get('authorization') || ''
  const tokenParam = request.nextUrl.searchParams.get('secret') || ''
  return authHeader === `Bearer ${cronSecret}` || tokenParam === cronSecret
}

export async function GET(request: NextRequest) {
  if (!isAuthorizedCron(request)) {
    return NextResponse.json({ error: 'No autorizado' }, { status: 401 })
  }

  try {
    const result = await processNextEmailBatch(10)
    return NextResponse.json({ success: true, ...result })
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Error ejecutando cron de cola de correos'
    return NextResponse.json({ error: msg }, { status: 500 })
  }
}

export async function POST(request: NextRequest) {
  return GET(request)
}
