'use client'

import React, { useState, useEffect, useCallback } from 'react'
import Image from 'next/image'
import {
  ChevronLeft,
  ChevronRight,
  X,
  Maximize2,
  Camera,
  Map,
  Ban,
} from 'lucide-react'

interface PropertyGalleryProps {
  title: string
  images: string[]
  blueprints?: string[]
  formattedPrice: string
  isUnavailable: boolean
  statusLabel: string
}

export function PropertyGallery({
  title,
  images,
  blueprints = [],
  formattedPrice,
  isUnavailable,
  statusLabel,
}: PropertyGalleryProps) {
  const cleanImages = (images || []).filter(Boolean)
  const cleanBlueprints = (blueprints || []).filter(Boolean)

  const [activeTab, setActiveTab] = useState<'fotos' | 'planos'>('fotos')
  const [currentIndex, setCurrentIndex] = useState(0)
  const [lightboxOpen, setLightboxOpen] = useState(false)

  const activeList = activeTab === 'planos' && cleanBlueprints.length > 0
    ? cleanBlueprints
    : cleanImages

  const safeIndex = activeList.length > 0 ? Math.min(currentIndex, activeList.length - 1) : 0
  const currentSrc = activeList[safeIndex]

  const goPrev = useCallback(() => {
    if (activeList.length <= 1) return
    setCurrentIndex((prev) => (prev - 1 + activeList.length) % activeList.length)
  }, [activeList.length])

  const goNext = useCallback(() => {
    if (activeList.length <= 1) return
    setCurrentIndex((prev) => (prev + 1) % activeList.length)
  }, [activeList.length])

  // Navegación por teclado cuando está abierto el visor en pantalla completa
  useEffect(() => {
    if (!lightboxOpen) return
    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape') setLightboxOpen(false)
      else if (e.key === 'ArrowLeft') goPrev()
      else if (e.key === 'ArrowRight') goNext()
    }
    window.addEventListener('keydown', handleKeyDown)
    document.body.style.overflow = 'hidden'
    return () => {
      window.removeEventListener('keydown', handleKeyDown)
      document.body.style.overflow = ''
    }
  }, [lightboxOpen, goPrev, goNext])

  function handleSwitchTab(tab: 'fotos' | 'planos') {
    setActiveTab(tab)
    setCurrentIndex(0)
  }

  return (
    <div className="mb-8 space-y-3">
      {/* Selector Fotos / Planos si existen planos */}
      {cleanBlueprints.length > 0 && (
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => handleSwitchTab('fotos')}
            className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-xs font-bold border transition-colors cursor-pointer ${
              activeTab === 'fotos'
                ? 'bg-primary text-primary-foreground border-primary shadow-xs'
                : 'bg-card text-muted-foreground border-border hover:text-foreground'
            }`}
          >
            <Camera className="w-3.5 h-3.5" />
            <span>Fotografías ({cleanImages.length})</span>
          </button>
          <button
            type="button"
            onClick={() => handleSwitchTab('planos')}
            className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-xs font-bold border transition-colors cursor-pointer ${
              activeTab === 'planos'
                ? 'bg-primary text-primary-foreground border-primary shadow-xs'
                : 'bg-card text-muted-foreground border-border hover:text-foreground'
            }`}
          >
            <Map className="w-3.5 h-3.5" />
            <span>Planos ({cleanBlueprints.length})</span>
          </button>
        </div>
      )}

      {/* Imagen Principal */}
      <div className="relative h-[380px] sm:h-[480px] md:h-[560px] w-full rounded-2xl overflow-hidden bg-muted border border-border group">
        {currentSrc ? (
          <Image
            src={currentSrc}
            alt={`${title} - Imagen ${safeIndex + 1}`}
            fill
            unoptimized
            onClick={() => setLightboxOpen(true)}
            className={`${
              activeTab === 'planos' ? 'object-contain bg-white p-4' : 'object-cover'
            } cursor-zoom-in transition-all duration-300 ${
              isUnavailable && activeTab === 'fotos'
                ? 'grayscale-[60%] contrast-75 brightness-90'
                : ''
            }`}
          />
        ) : (
          <div className="w-full h-full bg-zinc-800 flex items-center justify-center text-zinc-400 text-sm">
            Sin imagen disponible
          </div>
        )}

        {/* Badge central si no está disponible */}
        {isUnavailable && activeTab === 'fotos' && (
          <div className="absolute inset-0 bg-black/55 backdrop-blur-[1px] flex items-center justify-center z-10 pointer-events-none">
            <span className="px-5 py-2.5 text-sm sm:text-base font-black tracking-widest text-white bg-rose-950/95 border-2 border-rose-500/80 rounded-full shadow-2xl uppercase flex items-center gap-2">
              <Ban className="w-5 h-5 text-rose-400 shrink-0" />
              <span>{statusLabel.toUpperCase()}</span>
            </span>
          </div>
        )}

        {/* Contador + Botón pantalla completa (esquina superior izquierda/derecha) */}
        {activeList.length > 0 && (
          <div className="absolute top-4 left-4 right-4 flex items-center justify-between z-20 pointer-events-none">
            <span className="pointer-events-auto inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-black/65 backdrop-blur-md text-white text-xs font-bold shadow-md">
              <Camera className="w-3.5 h-3.5" />
              <span>
                {safeIndex + 1} / {activeList.length}
              </span>
            </span>

            <button
              type="button"
              onClick={() => setLightboxOpen(true)}
              className="pointer-events-auto inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-black/65 hover:bg-black/85 backdrop-blur-md text-white text-xs font-bold shadow-md transition-colors cursor-pointer"
            >
              <Maximize2 className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Ver pantalla completa</span>
            </button>
          </div>
        )}

        {/* Flechas anterior / siguiente */}
        {activeList.length > 1 && (
          <>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation()
                goPrev()
              }}
              aria-label="Imagen anterior"
              className="absolute left-3 sm:left-4 top-1/2 -translate-y-1/2 z-20 w-10 h-10 sm:w-11 sm:h-11 rounded-full bg-black/55 hover:bg-black/80 text-white backdrop-blur-sm flex items-center justify-center shadow-lg transition-all cursor-pointer"
            >
              <ChevronLeft className="w-6 h-6" />
            </button>

            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation()
                goNext()
              }}
              aria-label="Imagen siguiente"
              className="absolute right-3 sm:right-4 top-1/2 -translate-y-1/2 z-20 w-10 h-10 sm:w-11 sm:h-11 rounded-full bg-black/55 hover:bg-black/80 text-white backdrop-blur-sm flex items-center justify-center shadow-lg transition-all cursor-pointer"
            >
              <ChevronRight className="w-6 h-6" />
            </button>
          </>
        )}

        {/* Precio destacado */}
        <div className="absolute bottom-4 right-4 sm:bottom-6 sm:right-6 z-20 bg-background/90 backdrop-blur-md px-4 py-2 sm:px-6 sm:py-3 rounded-xl shadow-lg border border-border">
          <p className="text-xl sm:text-3xl font-bold">{formattedPrice}</p>
        </div>
      </div>

      {/* Tira de Miniaturas */}
      {activeList.length > 1 && (
        <div className="flex items-center gap-2.5 overflow-x-auto pb-1.5 scrollbar-thin">
          {activeList.map((src, idx) => {
            const isActive = idx === safeIndex
            return (
              <button
                key={`${src}-${idx}`}
                type="button"
                onClick={() => setCurrentIndex(idx)}
                className={`relative w-20 h-16 sm:w-28 sm:h-20 rounded-xl overflow-hidden shrink-0 border-2 transition-all cursor-pointer bg-muted ${
                  isActive
                    ? 'border-primary ring-2 ring-primary/30 scale-[1.02] opacity-100'
                    : 'border-transparent opacity-65 hover:opacity-100 hover:border-border'
                }`}
                title={`Ver imagen ${idx + 1}`}
              >
                <Image
                  src={src}
                  alt={`${title} miniatura ${idx + 1}`}
                  fill
                  unoptimized
                  className={activeTab === 'planos' ? 'object-contain bg-white p-1' : 'object-cover'}
                />
              </button>
            )
          })}
        </div>
      )}

      {/* Visor en Pantalla Completa (Lightbox) */}
      {lightboxOpen && currentSrc && (
        <div
          className="fixed inset-0 z-[100] bg-black/95 backdrop-blur-sm flex flex-col animate-in fade-in duration-150"
          onClick={() => setLightboxOpen(false)}
        >
          {/* Barra superior del lightbox */}
          <div
            className="flex items-center justify-between px-4 sm:px-6 py-4 text-white shrink-0"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="min-w-0">
              <p className="text-sm font-bold truncate">{title}</p>
              <p className="text-xs text-white/70">
                {activeTab === 'planos' ? 'Plano' : 'Foto'} {safeIndex + 1} de {activeList.length}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setLightboxOpen(false)}
              className="p-2.5 rounded-full bg-white/10 hover:bg-white/20 text-white transition-colors cursor-pointer"
              aria-label="Cerrar visor"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Imagen central sin recorte */}
          <div
            className="relative flex-1 flex items-center justify-center px-4 sm:px-16 pb-4 min-h-0"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="relative w-full h-full max-w-6xl">
              <Image
                src={currentSrc}
                alt={`${title} - Vista ampliada ${safeIndex + 1}`}
                fill
                unoptimized
                className="object-contain"
              />
            </div>

            {activeList.length > 1 && (
              <>
                <button
                  type="button"
                  onClick={goPrev}
                  aria-label="Anterior"
                  className="absolute left-3 sm:left-6 top-1/2 -translate-y-1/2 w-12 h-12 rounded-full bg-white/15 hover:bg-white/25 text-white flex items-center justify-center transition-colors cursor-pointer"
                >
                  <ChevronLeft className="w-7 h-7" />
                </button>
                <button
                  type="button"
                  onClick={goNext}
                  aria-label="Siguiente"
                  className="absolute right-3 sm:right-6 top-1/2 -translate-y-1/2 w-12 h-12 rounded-full bg-white/15 hover:bg-white/25 text-white flex items-center justify-center transition-colors cursor-pointer"
                >
                  <ChevronRight className="w-7 h-7" />
                </button>
              </>
            )}
          </div>

          {/* Miniaturas inferiores en lightbox */}
          {activeList.length > 1 && (
            <div
              className="px-4 py-3 flex items-center justify-center gap-2 overflow-x-auto shrink-0"
              onClick={(e) => e.stopPropagation()}
            >
              {activeList.map((src, idx) => (
                <button
                  key={`lb-${src}-${idx}`}
                  type="button"
                  onClick={() => setCurrentIndex(idx)}
                  className={`relative w-16 h-12 rounded-lg overflow-hidden shrink-0 border-2 transition-all cursor-pointer ${
                    idx === safeIndex
                      ? 'border-white opacity-100 scale-105'
                      : 'border-transparent opacity-50 hover:opacity-90'
                  }`}
                >
                  <Image
                    src={src}
                    alt={`Miniatura ${idx + 1}`}
                    fill
                    unoptimized
                    className="object-cover"
                  />
                </button>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  )
}
