'use client'

import React, { useState, useEffect, useCallback, useRef } from 'react'
import Image from 'next/image'
import {
  ChevronLeft,
  ChevronRight,
  X,
  Maximize2,
  Camera,
  Map,
  Ban,
  Images,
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
  const [mainLoaded, setMainLoaded] = useState(false)
  const touchStartX = useRef<number | null>(null)
  const touchStartY = useRef<number | null>(null)

  const activeList =
    activeTab === 'planos' && cleanBlueprints.length > 0
      ? cleanBlueprints
      : cleanImages

  const safeIndex =
    activeList.length > 0 ? Math.min(currentIndex, activeList.length - 1) : 0
  const currentSrc = activeList[safeIndex]

  useEffect(() => {
    setMainLoaded(false)
  }, [currentSrc])

  const goPrev = useCallback(() => {
    if (activeList.length <= 1) return
    setCurrentIndex((prev) => (prev - 1 + activeList.length) % activeList.length)
  }, [activeList.length])

  const goNext = useCallback(() => {
    if (activeList.length <= 1) return
    setCurrentIndex((prev) => (prev + 1) % activeList.length)
  }, [activeList.length])

  function handleTouchStart(e: React.TouchEvent) {
    touchStartX.current = e.touches[0].clientX
    touchStartY.current = e.touches[0].clientY
  }

  function handleTouchEnd(e: React.TouchEvent) {
    if (touchStartX.current === null || touchStartY.current === null) return
    const deltaX = e.changedTouches[0].clientX - touchStartX.current
    const deltaY = e.changedTouches[0].clientY - touchStartY.current
    touchStartX.current = null
    touchStartY.current = null
    // Solo disparar swipe si el gesto es predominantemente horizontal (> 40px)
    if (Math.abs(deltaX) > 40 && Math.abs(deltaX) > Math.abs(deltaY)) {
      if (deltaX < 0) goNext()
      else goPrev()
    }
  }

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

  // Hasta 4 fotos laterales para el mosaico profesional en escritorio
  const showSideMosaic = activeList.length >= 3 && activeTab === 'fotos'
  const sideTiles = showSideMosaic
    ? Array.from({ length: Math.min(4, activeList.length - 1) }, (_, offset) => {
        const idx = (safeIndex + 1 + offset) % activeList.length
        return { src: activeList[idx], index: idx }
      })
    : []
  const remainingPhotosCount = Math.max(0, activeList.length - 5)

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

      {/* Bloque Principal (Mosaico Editorial 8+4 en escritorio / Visor equilibrado en móvil) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-2.5">
        {/* Foto Activa Principal (sin zoom excesivo ni recortes + swipe táctil en celular) */}
        <div
          onTouchStart={handleTouchStart}
          onTouchEnd={handleTouchEnd}
          className={`relative h-[280px] sm:h-[390px] lg:h-[440px] w-full rounded-2xl overflow-hidden bg-zinc-950 border border-border group select-none ${
            showSideMosaic ? 'lg:col-span-8' : 'lg:col-span-12'
          }`}
        >
          {currentSrc ? (
            <>
              {/* Shimmer mientras carga la imagen */}
              {!mainLoaded && (
                <div className="absolute inset-0 bg-zinc-900 animate-pulse z-10" />
              )}

              {/* Fondo difuminado ambiental sutil para rellenar proporciones sin bordes bruscos */}
              {activeTab === 'fotos' && (
                <Image
                  src={currentSrc}
                  alt=""
                  fill
                  unoptimized
                  aria-hidden="true"
                  className="object-cover scale-110 blur-2xl opacity-45 brightness-75 pointer-events-none select-none transition-opacity duration-300"
                />
              )}

              {/* Imagen completa nítida sin recorte */}
              <Image
                src={currentSrc}
                alt={`${title} - Imagen ${safeIndex + 1}`}
                fill
                unoptimized
                onLoad={() => setMainLoaded(true)}
                onClick={() => setLightboxOpen(true)}
                className={`relative z-10 object-contain cursor-zoom-in transition-opacity duration-300 ${
                  mainLoaded ? 'opacity-100' : 'opacity-0'
                } ${activeTab === 'planos' ? 'bg-white p-4' : ''} ${
                  isUnavailable && activeTab === 'fotos'
                    ? 'grayscale-[60%] contrast-75 brightness-90'
                    : ''
                }`}
              />
            </>
          ) : (
            <div className="w-full h-full bg-zinc-800 flex items-center justify-center text-zinc-400 text-sm">
              Sin imagen disponible
            </div>
          )}

          {/* Badge central si no está disponible */}
          {isUnavailable && activeTab === 'fotos' && (
            <div className="absolute inset-0 bg-black/50 backdrop-blur-[1px] flex items-center justify-center z-20 pointer-events-none">
              <span className="px-5 py-2.5 text-sm sm:text-base font-black tracking-widest text-white bg-rose-950/95 border-2 border-rose-500/80 rounded-full shadow-2xl uppercase flex items-center gap-2">
                <Ban className="w-5 h-5 text-rose-400 shrink-0" />
                <span>{statusLabel.toUpperCase()}</span>
              </span>
            </div>
          )}

          {/* Controles superiores: Contador + Pantalla completa */}
          {activeList.length > 0 && (
            <div className="absolute top-3.5 left-3.5 right-3.5 flex items-center justify-between z-20 pointer-events-none">
              <span className="pointer-events-auto inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-black/65 backdrop-blur-md text-white text-xs font-bold shadow-md">
                <Camera className="w-3.5 h-3.5" />
                <span>
                  {safeIndex + 1} / {activeList.length}
                </span>
              </span>

              <button
                type="button"
                onClick={() => setLightboxOpen(true)}
                className="pointer-events-auto inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-black/65 hover:bg-black/85 backdrop-blur-md text-white text-xs font-bold shadow-md transition-colors cursor-pointer"
              >
                <Maximize2 className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Ampliar</span>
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
                className="absolute left-3 top-1/2 -translate-y-1/2 z-20 w-9 h-9 sm:w-10 sm:h-10 rounded-full bg-black/55 hover:bg-black/80 text-white backdrop-blur-sm flex items-center justify-center shadow-lg transition-all cursor-pointer"
              >
                <ChevronLeft className="w-5 h-5" />
              </button>

              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation()
                  goNext()
                }}
                aria-label="Imagen siguiente"
                className="absolute right-3 top-1/2 -translate-y-1/2 z-20 w-9 h-9 sm:w-10 sm:h-10 rounded-full bg-black/55 hover:bg-black/80 text-white backdrop-blur-sm flex items-center justify-center shadow-lg transition-all cursor-pointer"
              >
                <ChevronRight className="w-5 h-5" />
              </button>
            </>
          )}

          {/* Precio destacado */}
          <div className="absolute bottom-3.5 right-3.5 sm:bottom-4 sm:right-4 z-20 bg-background/95 backdrop-blur-md px-4 py-2 sm:px-5 sm:py-2.5 rounded-xl shadow-lg border border-border">
            <p className="text-lg sm:text-2xl font-extrabold tracking-tight">{formattedPrice}</p>
          </div>
        </div>

        {/* Mosaico lateral 2x2 en escritorio */}
        {showSideMosaic && (
          <div className="hidden lg:grid lg:col-span-4 grid-cols-2 grid-rows-2 gap-2.5 h-[440px]">
            {sideTiles.map((tile, tilePos) => {
              const isLastTile = tilePos === sideTiles.length - 1 && remainingPhotosCount > 0
              return (
                <button
                  key={`tile-${tile.src}-${tilePos}`}
                  type="button"
                  onClick={() => {
                    if (isLastTile) {
                      setLightboxOpen(true)
                    } else {
                      setCurrentIndex(tile.index)
                    }
                  }}
                  className="relative w-full h-full rounded-xl overflow-hidden bg-muted border border-border group cursor-pointer"
                  title={isLastTile ? 'Ver todas las fotos' : `Ver foto ${tile.index + 1}`}
                >
                  <Image
                    src={tile.src}
                    alt={`${title} - Vista ${tile.index + 1}`}
                    fill
                    unoptimized
                    className={`object-cover transition-transform duration-300 group-hover:scale-105 ${
                      isUnavailable ? 'grayscale-[60%] brightness-90' : ''
                    }`}
                  />

                  {isLastTile ? (
                    <div className="absolute inset-0 bg-black/55 group-hover:bg-black/65 transition-colors flex flex-col items-center justify-center text-white gap-1">
                      <Images className="w-5 h-5" />
                      <span className="text-sm font-extrabold">+{remainingPhotosCount} fotos</span>
                    </div>
                  ) : (
                    <div className="absolute inset-0 bg-black/0 group-hover:bg-black/15 transition-colors" />
                  )}
                </button>
              )
            })}
          </div>
        )}
      </div>

      {/* Tira de Miniaturas */}
      {activeList.length > 1 && (
        <div className="flex items-center gap-2 overflow-x-auto pb-1.5 scrollbar-thin">
          {activeList.map((src, idx) => {
            const isActive = idx === safeIndex
            return (
              <button
                key={`${src}-${idx}`}
                type="button"
                onClick={() => setCurrentIndex(idx)}
                className={`relative w-18 h-14 sm:w-24 sm:h-16 rounded-xl overflow-hidden shrink-0 border-2 transition-all cursor-pointer bg-muted ${
                  isActive
                    ? 'border-primary ring-2 ring-primary/30 opacity-100'
                    : 'border-transparent opacity-65 hover:opacity-100 hover:border-border'
                }`}
                title={`Ver imagen ${idx + 1}`}
              >
                <Image
                  src={src}
                  alt={`${title} miniatura ${idx + 1}`}
                  fill
                  unoptimized
                  className={
                    activeTab === 'planos' ? 'object-contain bg-white p-1' : 'object-cover'
                  }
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

          {/* Imagen central sin recorte (con swipe táctil) */}
          <div
            className="relative flex-1 flex items-center justify-center px-3 sm:px-16 pb-4 min-h-0"
            onTouchStart={handleTouchStart}
            onTouchEnd={handleTouchEnd}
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
