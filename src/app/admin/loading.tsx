import React from 'react'

export default function AdminSectionLoading() {
  return (
    <div className="p-4 sm:p-6 lg:p-8 max-w-[1600px] mx-auto space-y-6 animate-in fade-in duration-300">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-2">
          <div className="h-8 w-56 rounded-xl bg-muted animate-pulse" />
          <div className="h-4 w-80 max-w-full rounded-lg bg-muted/70 animate-pulse" />
        </div>
        <div className="flex items-center gap-2">
          <div className="h-10 w-28 rounded-xl bg-muted animate-pulse" />
          <div className="h-10 w-40 rounded-xl bg-primary/20 animate-pulse" />
        </div>
      </div>

      {/* KPIs */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        {Array.from({ length: 4 }).map((_, i) => (
          <div
            key={i}
            className="bg-card border border-border rounded-2xl p-4 h-24 flex flex-col justify-between"
          >
            <div className="h-3.5 w-24 rounded bg-muted animate-pulse" />
            <div className="h-7 w-28 rounded-lg bg-muted animate-pulse" />
          </div>
        ))}
      </div>

      {/* Filtros + Tabla */}
      <div className="bg-card border border-border rounded-2xl p-4 space-y-3">
        <div className="h-10 w-full rounded-xl bg-muted animate-pulse" />
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
          {Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="h-9 rounded-lg bg-muted/70 animate-pulse" />
          ))}
        </div>
      </div>

      <div className="bg-card border border-border rounded-2xl overflow-hidden divide-y divide-border">
        <div className="h-11 bg-muted/40 animate-pulse" />
        {Array.from({ length: 7 }).map((_, i) => (
          <div key={i} className="p-4 flex items-center justify-between gap-4">
            <div className="flex items-center gap-3 flex-1">
              <div className="w-9 h-9 rounded-lg bg-muted animate-pulse shrink-0" />
              <div className="space-y-2 flex-1 max-w-md">
                <div className="h-4 w-3/4 rounded bg-muted animate-pulse" />
                <div className="h-3 w-1/2 rounded bg-muted/70 animate-pulse" />
              </div>
            </div>
            <div className="h-6 w-24 rounded-full bg-muted animate-pulse hidden sm:block" />
            <div className="h-5 w-20 rounded bg-muted animate-pulse" />
          </div>
        ))}
      </div>
    </div>
  )
}
