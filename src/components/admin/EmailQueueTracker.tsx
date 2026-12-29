'use client'

import React, { useCallback, useEffect, useRef, useState } from 'react'
import {
  AlertTriangle,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Loader2,
  Mail,
  RefreshCw,
  X,
} from 'lucide-react'

interface FailedOrPendingItem {
  id: string
  kind: string
  status: string
  recipientEmail: string
  recipientName: string
  propertyLabel: string
  lastError: string | null
}

interface BatchSummary {
  batchId: string
  batchLabel: string
  mode: string
  createdAt: string
  total: number
  sent: number
  pending: number
  errorCount: number
  skippedCount: number
  failedItems: FailedOrPendingItem[]
  pendingItems: FailedOrPendingItem[]
  skippedItems: FailedOrPendingItem[]
}

interface QueueResponse {
  hasActive: boolean
  pendingCount: number
  processingCount: number
  latestBatch: BatchSummary | null
}

export function EmailQueueTracker() {
  const [data, setData] = useState<QueueResponse | null>(null)
  const [expanded, setExpanded] = useState(false)
  const [dismissedBatchId, setDismissedBatchId] = useState<string | null>(null)
  const [isProcessing, setIsProcessing] = useState(false)
  const [isRetrying, setIsRetrying] = useState(false)
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  const fetchStatus = useCallback(async () => {
    try {
      const res = await fetch('/api/admin/reajustes/queue', { cache: 'no-store' })
      if (!res.ok) return
      const json = (await res.json()) as QueueResponse & { success?: boolean }
      if (json.success) {
        setData(json)
      }
    } catch {
      // Silencioso para no molestar navegación
    }
  }, [])

  const processNextBatch = useCallback(async () => {
    if (isProcessing) return
    setIsProcessing(true)
    try {
      const res = await fetch('/api/admin/reajustes/queue', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'process', limit: 5 }),
      })
      if (res.ok) {
        const json = (await res.json()) as QueueResponse & { success?: boolean }
        if (json.success) {
          setData(json)
        }
      }
    } catch {
      // Se reintentará en el siguiente tick
    } finally {
      setIsProcessing(false)
    }
  }, [isProcessing])

  useEffect(() => {
    fetchStatus()
    const onUpdated = () => {
      setDismissedBatchId(null)
      fetchStatus()
    }
    window.addEventListener('email-queue-updated', onUpdated)
    return () => {
      window.removeEventListener('email-queue-updated', onUpdated)
    }
  }, [fetchStatus])

  useEffect(() => {
    if (timerRef.current) clearTimeout(timerRef.current)
    if (data?.hasActive) {
      timerRef.current = setTimeout(() => {
        processNextBatch()
      }, 3500)
    }
    return () => {
      if (timerRef.current) clearTimeout(timerRef.current)
    }
  }, [data?.hasActive, data?.pendingCount, data?.processingCount, processNextBatch])

  async function handleRetryFailed() {
    if (!data?.latestBatch) return
    setIsRetrying(true)
    try {
      const res = await fetch('/api/admin/reajustes/queue', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'retry', batchId: data.latestBatch.batchId }),
      })
      if (res.ok) {
        const json = (await res.json()) as QueueResponse & { success?: boolean }
        if (json.success) {
          setData(json)
        }
      }
    } finally {
      setIsRetrying(false)
    }
  }

  const batch = data?.latestBatch
  if (!batch) return null

  const isRunning = data.hasActive
  const hasErrors = batch.errorCount > 0
  const shouldHide = !isRunning && !hasErrors && dismissedBatchId === batch.batchId
  if (shouldHide) return null

  // Si ya terminó hace más de 30 minutos sin errores, no estorbar
  const ageMs = Date.now() - new Date(batch.createdAt).getTime()
  if (!isRunning && !hasErrors && ageMs > 30 * 60 * 1000) return null

  const percent = batch.total > 0 ? Math.round((batch.sent / batch.total) * 100) : 0

  return (
    <div className="fixed bottom-4 right-4 z-40 w-[340px] max-w-[calc(100vw-2rem)] bg-card border border-border rounded-2xl shadow-xl overflow-hidden">
      <div className="px-4 py-3 flex items-center justify-between gap-2 bg-muted/40 border-b border-border">
        <div className="flex items-center gap-2 min-w-0">
          {isRunning ? (
            <Loader2 className="w-4 h-4 text-primary animate-spin shrink-0" />
          ) : hasErrors ? (
            <AlertTriangle className="w-4 h-4 text-rose-500 shrink-0" />
          ) : (
            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
          )}
          <div className="min-w-0">
            <p className="text-xs font-extrabold text-foreground truncate">
              {isRunning
                ? `Enviando avisos: ${batch.sent}/${batch.total}`
                : hasErrors
                  ? `Envío con ${batch.errorCount} error(es)`
                  : `Envío completado (${batch.sent}/${batch.total})`}
            </p>
            <p className="text-[10px] text-muted-foreground truncate">{batch.batchLabel}</p>
          </div>
        </div>

        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            onClick={() => setExpanded((v) => !v)}
            className="p-1 rounded-lg hover:bg-muted text-muted-foreground cursor-pointer"
            title="Ver detalle"
          >
            {expanded ? <ChevronDown className="w-4 h-4" /> : <ChevronUp className="w-4 h-4" />}
          </button>
          {!isRunning && (
            <button
              type="button"
              onClick={() => setDismissedBatchId(batch.batchId)}
              className="p-1 rounded-lg hover:bg-muted text-muted-foreground cursor-pointer"
              title="Cerrar aviso"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>

      {/* Barra de progreso */}
      <div className="h-1.5 w-full bg-muted">
        <div
          className={`h-full transition-all duration-500 ${
            hasErrors && !isRunning ? 'bg-rose-500' : 'bg-emerald-500'
          }`}
          style={{ width: `${percent}%` }}
        />
      </div>

      {expanded && (
        <div className="p-3.5 space-y-2.5 text-xs max-h-72 overflow-y-auto">
          <div className="grid grid-cols-4 gap-1.5 text-center">
            <div className="bg-emerald-500/10 rounded-lg py-1.5">
              <div className="font-black text-emerald-600 dark:text-emerald-400">{batch.sent}</div>
              <div className="text-[10px] text-muted-foreground">Enviados</div>
            </div>
            <div className="bg-amber-500/10 rounded-lg py-1.5">
              <div className="font-black text-amber-600 dark:text-amber-400">{batch.pending}</div>
              <div className="text-[10px] text-muted-foreground">Pendientes</div>
            </div>
            <div className="bg-rose-500/10 rounded-lg py-1.5">
              <div className="font-black text-rose-600 dark:text-rose-400">{batch.errorCount}</div>
              <div className="text-[10px] text-muted-foreground">Errores</div>
            </div>
            <div className="bg-muted rounded-lg py-1.5">
              <div className="font-black text-foreground">{batch.skippedCount}</div>
              <div className="text-[10px] text-muted-foreground">Omitidos</div>
            </div>
          </div>

          {batch.failedItems.length > 0 && (
            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-bold text-rose-600 dark:text-rose-400">
                  Fallidos ({batch.failedItems.length}):
                </span>
                <button
                  type="button"
                  disabled={isRetrying}
                  onClick={handleRetryFailed}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-[10px] font-bold cursor-pointer disabled:opacity-50"
                >
                  <RefreshCw className={`w-3 h-3 ${isRetrying ? 'animate-spin' : ''}`} />
                  <span>Reintentar fallidos</span>
                </button>
              </div>
              <div className="space-y-1 max-h-32 overflow-y-auto">
                {batch.failedItems.map((item) => (
                  <div
                    key={item.id}
                    className="p-2 rounded-lg bg-rose-500/5 border border-rose-500/20 text-[11px]"
                  >
                    <div className="font-bold text-foreground">{item.propertyLabel}</div>
                    <div className="text-muted-foreground truncate">
                      {item.recipientName} ({item.recipientEmail})
                    </div>
                    {item.lastError && (
                      <div className="text-[10px] text-rose-600 dark:text-rose-400 mt-0.5">
                        {item.lastError}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}

          {batch.pendingItems.length > 0 && (
            <div className="text-[11px] text-muted-foreground flex items-center gap-1.5">
              <Mail className="w-3.5 h-3.5 text-primary shrink-0" />
              <span>
                Faltan {batch.pendingItems.length} por despachar en segundo plano (lotes de 5).
              </span>
            </div>
          )}
        </div>
      )}
    </div>
  )
}
