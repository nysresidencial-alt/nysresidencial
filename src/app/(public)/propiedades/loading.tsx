import React from 'react'

export default function PropiedadesCatalogLoading() {
  return (
    <div className="pt-20 sm:pt-24 pb-16 min-h-screen bg-zinc-50 dark:bg-background animate-in fade-in duration-300">
      {/* Header oscuro Skeleton */}
      <div className="bg-zinc-900 py-10 md:py-16">
        <div className="container mx-auto px-4 md:px-6 space-y-3">
          <div className="h-9 sm:h-12 w-64 sm:w-80 rounded-2xl bg-zinc-800 animate-pulse" />
          <div className="h-5 w-full max-w-md rounded-xl bg-zinc-800/80 animate-pulse" />
        </div>
      </div>

      <div className="container mx-auto px-4 md:px-6 -mt-8 relative z-10">
        {/* Barra de Filtros Skeleton */}
        <div className="bg-card border border-border p-4 md:p-6 rounded-2xl shadow-lg mb-8 md:mb-10 grid grid-cols-1 md:grid-cols-12 gap-3">
          <div className="md:col-span-5 h-12 rounded-xl bg-muted animate-pulse" />
          <div className="grid grid-cols-2 md:col-span-5 gap-3">
            <div className="h-12 rounded-xl bg-muted animate-pulse" />
            <div className="h-12 rounded-xl bg-muted animate-pulse" />
          </div>
          <div className="md:col-span-2 h-12 rounded-xl bg-primary/20 animate-pulse" />
        </div>

        {/* Contador resultados Skeleton */}
        <div className="mb-6 flex items-center justify-between">
          <div className="h-7 w-52 rounded-xl bg-muted animate-pulse" />
          <div className="h-5 w-24 rounded-lg bg-muted animate-pulse hidden sm:block" />
        </div>

        {/* Tarjetas Skeleton */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-5">
          {Array.from({ length: 9 }).map((_, idx) => (
            <div
              key={idx}
              className="flex flex-row h-[136px] rounded-2xl border border-border bg-card overflow-hidden shadow-2xs"
            >
              <div className="w-[125px] sm:w-[155px] shrink-0 bg-muted animate-pulse" />
              <div className="flex-1 p-3.5 flex flex-col justify-center gap-2.5">
                <div className="flex items-center gap-2">
                  <div className="h-4 w-14 rounded-full bg-primary/20 animate-pulse" />
                  <div className="h-4 w-20 rounded-md bg-muted animate-pulse" />
                </div>
                <div className="h-4 w-full rounded-md bg-muted animate-pulse" />
                <div className="h-3.5 w-3/4 rounded-md bg-muted/80 animate-pulse" />
                <div className="h-3 w-2/3 rounded-md bg-muted/60 animate-pulse" />
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}
