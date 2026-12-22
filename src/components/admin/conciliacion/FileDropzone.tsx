'use client'

import React, { useRef, useState } from 'react'
import {
  AlertCircle,
  CheckCircle2,
  FileSpreadsheet,
  FileText,
  Loader2,
  Replace,
  Trash2,
  Upload,
} from 'lucide-react'
import { AdminBadge } from '@/components/admin/ui/AdminBadge'
import { AdminButton } from '@/components/admin/ui/AdminButton'
import { cn } from '@/lib/utils'

export interface FileDropzoneProps {
  kind: 'excel' | 'pdf'
  title: string
  accept: string
  helpText: string
  fileName: string | null
  recordCount: number | null
  extraInfo?: string | null
  status: 'idle' | 'loading' | 'loaded' | 'error'
  errorMessage?: string | null
  onFileSelected: (file: File) => void
  onClear: () => void
}

export function FileDropzone({
  kind,
  title,
  accept,
  helpText,
  fileName,
  recordCount,
  extraInfo,
  status,
  errorMessage,
  onFileSelected,
  onClear,
}: FileDropzoneProps) {
  const inputRef = useRef<HTMLInputElement | null>(null)
  const [isDragging, setIsDragging] = useState(false)

  const Icon = kind === 'excel' ? FileSpreadsheet : FileText

  const handleFiles = (files: FileList | null) => {
    if (!files || files.length === 0) return
    onFileSelected(files[0])
  }

  return (
    <div
      onDragOver={(e) => {
        e.preventDefault()
        setIsDragging(true)
      }}
      onDragLeave={() => setIsDragging(false)}
      onDrop={(e) => {
        e.preventDefault()
        setIsDragging(false)
        handleFiles(e.dataTransfer.files)
      }}
      className={cn(
        'rounded-[var(--adm-radius-lg)] border-2 border-dashed p-4 transition-colors',
        isDragging
          ? 'border-[var(--adm-brand)] bg-[var(--adm-brand-tint)]'
          : status === 'error'
          ? 'border-[var(--adm-danger-border)] bg-[var(--adm-danger-bg)]/40'
          : status === 'loaded'
          ? 'border-[var(--adm-success-border)] bg-[var(--adm-surface)]'
          : 'border-[var(--adm-border-control)] bg-[var(--adm-surface)] hover:border-[var(--adm-brand)]/60'
      )}
    >
      <input
        ref={inputRef}
        type="file"
        accept={accept}
        className="hidden"
        onChange={(e) => {
          handleFiles(e.target.files)
          e.target.value = ''
        }}
      />

      <div className="flex items-start justify-between gap-3">
        <div className="flex items-start gap-3 min-w-0">
          <div
            className={cn(
              'size-10 rounded-[var(--adm-radius-md)] flex items-center justify-center shrink-0 border',
              kind === 'excel'
                ? 'bg-[var(--adm-success-bg)] text-[var(--adm-success-ink)] border-[var(--adm-success-border)]'
                : 'bg-[var(--adm-info-bg)] text-[var(--adm-info-ink)] border-[var(--adm-info-border)]'
            )}
          >
            <Icon className="size-5" aria-hidden="true" />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <h3 className="text-[14px] font-semibold text-[var(--adm-ink)]">
                {title}
              </h3>
              {status === 'loaded' && (
                <AdminBadge tone="success" dot>
                  Cargado
                </AdminBadge>
              )}
              {status === 'loading' && (
                <AdminBadge tone="info">Leyendo...</AdminBadge>
              )}
              {status === 'error' && (
                <AdminBadge tone="danger" dot>
                  Error
                </AdminBadge>
              )}
            </div>
            <p className="text-[12px] text-[var(--adm-ink-muted)] mt-0.5">
              {helpText}
            </p>
          </div>
        </div>
      </div>

      {/* Estado del archivo */}
      <div className="mt-3 pt-3 border-t border-[var(--adm-border-subtle)] flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        {status === 'loading' ? (
          <div className="flex items-center gap-2 text-[13px] text-[var(--adm-ink-secondary)]">
            <Loader2 className="size-4 animate-spin text-[var(--adm-brand)]" />
            <span>Procesando archivo en memoria...</span>
          </div>
        ) : status === 'error' ? (
          <div className="flex items-start gap-2 text-[12px] text-[var(--adm-danger-ink)]">
            <AlertCircle className="size-4 shrink-0 mt-0.5" />
            <span>{errorMessage || 'Error al leer el archivo.'}</span>
          </div>
        ) : status === 'loaded' && fileName ? (
          <div className="min-w-0">
            <div className="flex items-center gap-1.5 text-[13px] font-medium text-[var(--adm-ink)] truncate">
              <CheckCircle2 className="size-4 text-[var(--adm-success-ink)] shrink-0" />
              <span className="truncate" title={fileName}>
                {fileName}
              </span>
            </div>
            <div className="text-[12px] text-[var(--adm-ink-secondary)] mt-0.5">
              <span className="font-semibold adm-tabular">
                {recordCount ?? 0}
              </span>{' '}
              registros leídos
              {extraInfo ? ` · ${extraInfo}` : ''}
            </div>
          </div>
        ) : (
          <div className="text-[12px] text-[var(--adm-ink-muted)]">
            Arrastra el archivo aquí o selecciona desde tu equipo.
          </div>
        )}

        <div className="flex items-center gap-1.5 shrink-0">
          {status === 'loaded' || status === 'error' ? (
            <>
              <AdminButton
                variant="secondary"
                size="sm"
                onClick={() => inputRef.current?.click()}
              >
                <Replace />
                Reemplazar
              </AdminButton>
              <AdminButton
                variant="destructive-ghost"
                size="sm"
                onClick={onClear}
                aria-label={`Quitar ${title}`}
              >
                <Trash2 />
                Quitar
              </AdminButton>
            </>
          ) : (
            <AdminButton
              variant="secondary"
              size="sm"
              disabled={status === 'loading'}
              onClick={() => inputRef.current?.click()}
            >
              <Upload />
              Seleccionar archivo
            </AdminButton>
          )}
        </div>
      </div>
    </div>
  )
}
