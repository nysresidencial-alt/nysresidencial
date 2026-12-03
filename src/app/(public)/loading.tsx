import React from 'react'

export default function PublicHomeLoading() {
  return (
    <div className="min-h-screen bg-background pt-20 pb-16 animate-in fade-in duration-300">
      {/* Hero Skeleton */}
      <div className="relative h-[380px] sm:h-[480px] w-full bg-muted/60 overflow-hidden">
        <div className="absolute inset-0 bg-gradient-to-r from-transparent via-white/10 to-transparent animate-pulse" />
        <div className="container mx-auto px-4 md:px-8 h-full flex flex-col justify-center gap-4 max-w-3xl">
          <div className="h-5 w-36 rounded-full bg-muted-foreground/20 animate-pulse" />
          <div className="h-10 sm:h-14 w-4/5 rounded-2xl bg-muted-foreground/20 animate-pulse" />
          <div className="h-5 w-2/3 rounded-xl bg-muted-foreground/15 animate-pulse" />
          <div className="h-12 w-full max-w-xl rounded-2xl bg-muted-foreground/20 animate-pulse mt-2" />
        </div>
      </div>

      {/* Grid de Propiedades Skeleton */}
      <div className="max-w-[1500px] mx-auto px-4 md:px-8 py-10 space-y-6">
        <div className="flex items-end justify-between border-b border-border pb-3">
          <div className="h-7 w-56 rounded-xl bg-muted animate-pulse" />
          <div className="h-4 w-24 rounded-lg bg-muted animate-pulse" />
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {Array.from({ length: 6 }).map((_, idx) => (
            <div
              key={idx}
              className="flex flex-row h-[132px] rounded-2xl border border-border bg-card overflow-hidden"
            >
              <div className="w-[125px] sm:w-[155px] shrink-0 bg-muted animate-pulse" />
              <div className="flex-1 p-3.5 flex flex-col justify-center gap-2.5">
                <div className="h-3.5 w-3/4 rounded-md bg-muted animate-pulse" />
                <div className="h-4 w-full rounded-md bg-muted animate-pulse" />
                <div className="h-3 w-2/3 rounded-md bg-muted/70 animate-pulse" />
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}
