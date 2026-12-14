'use client'

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from 'react'
import { createPortal } from 'react-dom'
import { AlertCircle, CheckCircle2, Info, X } from 'lucide-react'
import { useAdminPortalContainer } from '@/components/admin/AdminThemeProvider'
import { cn } from '@/lib/utils'

export type AdminToastTone = 'success' | 'error' | 'info'

export interface AdminToastItem {
  id: string
  message: string
  tone: AdminToastTone
  durationMs: number
}

interface AdminToastContextValue {
  notify: (message: string, tone?: AdminToastTone, durationMs?: number) => void
  dismiss: (id: string) => void
}

const AdminToastContext = createContext<AdminToastContextValue | null>(null)

export function AdminToastProvider({ children }: { children: React.ReactNode }) {
  const [toasts, setToasts] = useState<AdminToastItem[]>([])
  const pausedIdsRef = useRef<Set<string>>(new Set())

  const dismiss = useCallback((id: string) => {
    pausedIdsRef.current.delete(id)
    setToasts((prev) => prev.filter((t) => t.id !== id))
  }, [])

  const notify = useCallback(
    (message: string, tone: AdminToastTone = 'info', durationMs = 4500) => {
      const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`
      setToasts((prev) => [...prev.slice(-3), { id, message, tone, durationMs }])
    },
    []
  )

  const value = useMemo(() => ({ notify, dismiss }), [notify, dismiss])

  return (
    <AdminToastContext.Provider value={value}>
      {children}
      <AdminToasterViewport
        toasts={toasts}
        dismiss={dismiss}
        pausedIdsRef={pausedIdsRef}
      />
    </AdminToastContext.Provider>
  )
}

function AdminToastRow({
  item,
  onDismiss,
  pausedIdsRef,
}: {
  item: AdminToastItem
  onDismiss: (id: string) => void
  pausedIdsRef: React.MutableRefObject<Set<string>>
}) {
  useEffect(() => {
    const timer = window.setInterval(() => {
      if (!pausedIdsRef.current.has(item.id)) {
        onDismiss(item.id)
      }
    }, item.durationMs)
    return () => window.clearInterval(timer)
  }, [item.id, item.durationMs, onDismiss, pausedIdsRef])

  const toneStyles: Record<AdminToastTone, string> = {
    success:
      'border-[var(--adm-success-border)] bg-[var(--adm-surface)] text-[var(--adm-ink)]',
    error:
      'border-[var(--adm-danger-border)] bg-[var(--adm-surface)] text-[var(--adm-ink)]',
    info: 'border-[var(--adm-border)] bg-[var(--adm-surface)] text-[var(--adm-ink)]',
  }

  const iconByTone: Record<AdminToastTone, React.ReactNode> = {
    success: (
      <CheckCircle2
        className="size-4 shrink-0 text-[var(--adm-success-ink)]"
        aria-hidden="true"
      />
    ),
    error: (
      <AlertCircle
        className="size-4 shrink-0 text-[var(--adm-danger-ink)]"
        aria-hidden="true"
      />
    ),
    info: (
      <Info
        className="size-4 shrink-0 text-[var(--adm-info-ink)]"
        aria-hidden="true"
      />
    ),
  }

  return (
    <div
      role={item.tone === 'error' ? 'alert' : 'status'}
      aria-live={item.tone === 'error' ? 'assertive' : 'polite'}
      onMouseEnter={() => pausedIdsRef.current.add(item.id)}
      onMouseLeave={() => pausedIdsRef.current.delete(item.id)}
      onFocus={() => pausedIdsRef.current.add(item.id)}
      onBlur={() => pausedIdsRef.current.delete(item.id)}
      className={cn(
        'adm-animate-popover pointer-events-auto flex w-full max-w-sm items-start gap-2.5',
        'rounded-[var(--adm-radius-lg)] border px-3.5 py-3 text-[13px] font-medium shadow-[var(--adm-shadow-md)]',
        toneStyles[item.tone]
      )}
    >
      <span className="mt-0.5">{iconByTone[item.tone]}</span>
      <span className="flex-1 leading-snug">{item.message}</span>
      <button
        type="button"
        onClick={() => onDismiss(item.id)}
        aria-label="Cerrar notificación"
        className="adm-focus-ring -mr-1 -mt-0.5 inline-flex size-6 shrink-0 items-center justify-center rounded-[var(--adm-radius-xs)] text-[var(--adm-ink-secondary)] hover:bg-[var(--adm-surface-hover)] hover:text-[var(--adm-ink)] cursor-pointer transition-colors"
      >
        <X className="size-3.5" aria-hidden="true" />
      </button>
    </div>
  )
}

const emptySubscribe = () => () => {}

function AdminToasterViewport({
  toasts,
  dismiss,
  pausedIdsRef,
}: {
  toasts: AdminToastItem[]
  dismiss: (id: string) => void
  pausedIdsRef: React.MutableRefObject<Set<string>>
}) {
  const portalContainer = useAdminPortalContainer()
  const mounted = useSyncExternalStore(
    emptySubscribe,
    () => true,
    () => false
  )

  if (!mounted || toasts.length === 0) return null

  const target = portalContainer?.current ?? null
  if (!target) return null

  return createPortal(
    <div
      data-slot="admin-toaster"
      className="pointer-events-none fixed bottom-4 right-4 z-[85] flex w-[calc(100vw-2rem)] max-w-sm flex-col gap-2 print:hidden"
    >
      {toasts.map((item) => (
        <AdminToastRow
          key={item.id}
          item={item}
          onDismiss={dismiss}
          pausedIdsRef={pausedIdsRef}
        />
      ))}
    </div>,
    target
  )
}

export function useAdminToast() {
  const ctx = useContext(AdminToastContext)
  if (!ctx) {
    throw new Error('useAdminToast debe utilizarse dentro de <AdminToastProvider>.')
  }
  return ctx
}
