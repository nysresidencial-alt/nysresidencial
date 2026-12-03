import React from 'react'

export default function PropertyDetailLoading() {
  return (
    <div className="container mx-auto px-4 py-6 sm:py-8 mt-20 sm:mt-24 pb-24 lg:pb-12 animate-in fade-in duration-300">
      {/* Breadcrumb Skeleton */}
      <div className="h-4 w-40 rounded-lg bg-muted animate-pulse mb-4" />

      {/* Header + Botones Compartir Skeleton */}
      <div className="mb-6 flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div className="space-y-3 flex-1">
          <div className="flex items-center gap-2">
            <div className="h-6 w-16 rounded-full bg-primary/20 animate-pulse" />
            <div className="h-6 w-28 rounded-full bg-muted animate-pulse" />
            <div className="h-6 w-16 rounded-full bg-muted animate-pulse" />
          </div>
          <div className="h-8 sm:h-11 w-full max-w-2xl rounded-2xl bg-muted animate-pulse" />
          <div className="h-5 w-64 rounded-xl bg-muted/80 animate-pulse" />
        </div>

        <div className="flex items-center gap-2">
          <div className="h-9 w-28 rounded-xl bg-emerald-500/20 animate-pulse" />
          <div className="h-9 w-28 rounded-xl bg-muted animate-pulse" />
          <div className="h-9 w-10 sm:w-28 rounded-xl bg-muted animate-pulse" />
        </div>
      </div>

      {/* Galería Mosaico 8+4 Skeleton */}
      <div className="mb-8 space-y-3">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-2.5">
          <div className="lg:col-span-8 h-[300px] sm:h-[400px] lg:h-[440px] rounded-2xl bg-muted animate-pulse" />
          <div className="hidden lg:grid lg:col-span-4 grid-cols-2 grid-rows-2 gap-2.5 h-[440px]">
            <div className="rounded-xl bg-muted animate-pulse" />
            <div className="rounded-xl bg-muted animate-pulse" />
            <div className="rounded-xl bg-muted animate-pulse" />
            <div className="rounded-xl bg-muted animate-pulse" />
          </div>
        </div>

        {/* Miniaturas Skeleton */}
        <div className="flex items-center gap-2 overflow-hidden">
          {Array.from({ length: 8 }).map((_, idx) => (
            <div
              key={idx}
              className="w-20 h-14 sm:w-24 sm:h-16 rounded-xl bg-muted animate-pulse shrink-0"
            />
          ))}
        </div>
      </div>

      {/* Cuerpo + Sidebar Skeleton */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 lg:gap-8">
        <div className="lg:col-span-2 space-y-6">
          {/* Características */}
          <div className="bg-card border border-border rounded-2xl p-5 sm:p-6 space-y-5">
            <div className="h-7 w-56 rounded-xl bg-muted animate-pulse" />
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3 sm:gap-4">
              {Array.from({ length: 4 }).map((_, i) => (
                <div key={i} className="h-20 rounded-xl bg-muted/60 animate-pulse" />
              ))}
            </div>
          </div>

          {/* Descripción */}
          <div className="bg-card border border-border rounded-2xl p-5 sm:p-6 space-y-3">
            <div className="h-7 w-40 rounded-xl bg-muted animate-pulse mb-2" />
            <div className="h-4 w-full rounded bg-muted animate-pulse" />
            <div className="h-4 w-11/12 rounded bg-muted animate-pulse" />
            <div className="h-4 w-4/5 rounded bg-muted animate-pulse" />
            <div className="h-4 w-2/3 rounded bg-muted/70 animate-pulse" />
          </div>

          {/* Mapa */}
          <div className="bg-card border border-border rounded-2xl p-5 sm:p-6 space-y-4">
            <div className="flex items-center justify-between">
              <div className="h-7 w-32 rounded-xl bg-muted animate-pulse" />
              <div className="h-8 w-40 rounded-lg bg-muted animate-pulse" />
            </div>
            <div className="h-72 sm:h-96 w-full rounded-xl bg-muted animate-pulse" />
          </div>
        </div>

        {/* Sidebar Contacto Skeleton */}
        <div className="bg-card border border-border rounded-2xl p-6 h-fit space-y-4">
          <div className="h-7 w-32 rounded-xl bg-muted animate-pulse" />
          <div className="h-4 w-full rounded bg-muted/80 animate-pulse" />
          <div className="h-10 w-full rounded-xl bg-muted animate-pulse" />
          <div className="h-10 w-full rounded-xl bg-muted animate-pulse" />
          <div className="h-24 w-full rounded-xl bg-muted animate-pulse" />
          <div className="h-12 w-full rounded-xl bg-primary/20 animate-pulse" />
        </div>
      </div>
    </div>
  )
}
