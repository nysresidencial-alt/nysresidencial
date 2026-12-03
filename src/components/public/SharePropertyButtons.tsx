'use client'

import React, { useState, useRef, useEffect } from 'react'
import { Share2, Link2, Check, Mail, ExternalLink, MessageSquare } from 'lucide-react'

interface SharePropertyButtonsProps {
  propertyId: string
  title: string
  operation: string
  propertyType: string
  formattedPrice: string
  locationText: string
  specsSummary?: string
  variant?: 'header' | 'sidebar' | 'mobile-sticky'
}

function WhatsAppIcon({ className = 'w-4 h-4' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="currentColor"
      className={className}
      aria-hidden="true"
    >
      <path d="M20.52 3.48A11.86 11.86 0 0 0 12.06 0C5.5 0 .16 5.34.16 11.9c0 2.1.55 4.15 1.6 5.95L0 24l6.33-1.66a11.86 11.86 0 0 0 5.73 1.46h.01c6.56 0 11.9-5.34 11.9-11.9 0-3.18-1.24-6.17-3.45-8.42ZM12.07 21.8h-.01a9.86 9.86 0 0 1-5.03-1.38l-.36-.21-3.76.99 1-3.66-.24-.38a9.86 9.86 0 0 1-1.51-5.26c0-5.45 4.44-9.89 9.9-9.89 2.64 0 5.13 1.03 7 2.9a9.84 9.84 0 0 1 2.9 7c0 5.45-4.44 9.89-9.89 9.89Zm5.43-7.41c-.3-.15-1.76-.87-2.03-.97-.27-.1-.47-.15-.67.15-.2.3-.77.97-.94 1.17-.17.2-.35.22-.64.07-.3-.15-1.26-.46-2.4-1.48-.89-.79-1.49-1.77-1.66-2.07-.17-.3-.02-.46.13-.61.13-.13.3-.35.45-.52.15-.17.2-.3.3-.5.1-.2.05-.37-.02-.52-.08-.15-.67-1.61-.92-2.2-.24-.58-.49-.5-.67-.51h-.57c-.2 0-.52.07-.8.37-.27.3-1.04 1.02-1.04 2.48 0 1.46 1.07 2.88 1.22 3.08.15.2 2.1 3.21 5.09 4.5.71.31 1.27.49 1.7.63.71.23 1.36.2 1.87.12.57-.09 1.76-.72 2.01-1.41.25-.7.25-1.29.17-1.41-.07-.12-.27-.2-.57-.35Z" />
    </svg>
  )
}

export function SharePropertyButtons({
  propertyId,
  title,
  operation,
  propertyType,
  formattedPrice,
  locationText,
  specsSummary,
  variant = 'header',
}: SharePropertyButtonsProps) {
  const [copied, setCopied] = useState(false)
  const [menuOpen, setMenuOpen] = useState(false)
  const menuRef = useRef<HTMLDivElement | null>(null)

  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setMenuOpen(false)
      }
    }
    document.addEventListener('mousedown', handleClickOutside)
    return () => document.removeEventListener('mousedown', handleClickOutside)
  }, [])

  function getShareUrl(): string {
    if (typeof window !== 'undefined' && window.location?.href) {
      return window.location.href
    }
    return `https://nysresidencial.cl/propiedades/${propertyId}`
  }

  function buildWhatsAppMessage(): string {
    const url = getShareUrl()
    const lines = [
      `🏡 *${propertyType} en ${operation}*`,
      `*${title}*`,
      '',
      `💰 *${formattedPrice}*`,
      `📍 ${locationText}`,
    ]
    if (specsSummary) {
      lines.push(`✨ ${specsSummary}`)
    }
    lines.push('', '👉 Ver fotos, ubicación y detalles aquí:', url)
    return lines.join('\n')
  }

  function handleWhatsAppShare() {
    const text = buildWhatsAppMessage()
    const waUrl = `https://wa.me/?text=${encodeURIComponent(text)}`
    window.open(waUrl, '_blank', 'noopener,noreferrer')
    setMenuOpen(false)
  }

  async function handleCopyLink() {
    const url = getShareUrl()
    try {
      if (navigator.clipboard && window.isSecureContext) {
        await navigator.clipboard.writeText(url)
      } else {
        const textarea = document.createElement('textarea')
        textarea.value = url
        textarea.style.position = 'fixed'
        textarea.style.opacity = '0'
        document.body.appendChild(textarea)
        textarea.select()
        document.execCommand('copy')
        document.body.removeChild(textarea)
      }
      setCopied(true)
      setTimeout(() => setCopied(false), 2500)
    } catch {
      // Fallback silencioso
    }
    setMenuOpen(false)
  }

  async function handleNativeOrMenuShare() {
    const url = getShareUrl()
    if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
      try {
        await navigator.share({
          title: `${operation} · ${formattedPrice} — ${title}`,
          text: `${propertyType} en ${operation} en ${locationText} (${formattedPrice})`,
          url,
        })
        return
      } catch (err: any) {
        if (err?.name === 'AbortError') return
      }
    }
    setMenuOpen((prev) => !prev)
  }

  function handleEmailShare() {
    const url = getShareUrl()
    const subject = `${propertyType} en ${operation}: ${title} (${formattedPrice})`
    const body = `Hola,\n\nTe comparto esta propiedad de NYS Residencial:\n\n${title}\nOperación: ${operation}\nPrecio: ${formattedPrice}\nUbicación: ${locationText}${specsSummary ? `\nDetalles: ${specsSummary}` : ''}\n\nPuedes ver las fotos y toda la información aquí:\n${url}`
    window.location.href = `mailto:?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`
    setMenuOpen(false)
  }

  function handleFacebookShare() {
    const url = getShareUrl()
    window.open(
      `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(url)}`,
      '_blank',
      'noopener,noreferrer'
    )
    setMenuOpen(false)
  }

  if (variant === 'mobile-sticky') {
    return (
      <div className="lg:hidden fixed bottom-0 inset-x-0 z-40 bg-background/95 backdrop-blur-md border-t border-border px-4 py-3 shadow-[0_-8px_24px_rgba(0,0,0,0.08)]">
        <div className="max-w-xl mx-auto flex items-center justify-between gap-2.5">
          <div className="min-w-0">
            <span className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground block leading-none">
              {operation}
            </span>
            <span className="text-base sm:text-lg font-black text-foreground tracking-tight truncate block">
              {formattedPrice}
            </span>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handleWhatsAppShare}
              aria-label="Compartir por WhatsApp"
              className="inline-flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-xl bg-[#25D366] hover:bg-[#1fb85a] text-white text-xs font-bold shadow-xs transition-all cursor-pointer"
            >
              <WhatsAppIcon className="w-4 h-4 shrink-0" />
              <span className="hidden xs:inline">WhatsApp</span>
            </button>

            <a
              href="#contacto-propiedad"
              className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-primary hover:bg-primary/90 text-primary-foreground text-xs font-bold shadow-sm transition-all"
            >
              <MessageSquare className="w-3.5 h-3.5 shrink-0" />
              <span>Consultar</span>
            </a>
          </div>
        </div>
      </div>
    )
  }

  if (variant === 'sidebar') {
    return (
      <div className="pt-5 mt-5 border-t border-border space-y-2.5">
        <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">
          Compartir esta propiedad
        </p>
        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={handleWhatsAppShare}
            className="inline-flex items-center justify-center gap-2 px-3.5 py-2.5 rounded-xl bg-[#25D366] hover:bg-[#1fb85a] text-white text-xs font-bold shadow-xs transition-all cursor-pointer"
          >
            <WhatsAppIcon className="w-4 h-4 shrink-0" />
            <span>WhatsApp</span>
          </button>

          <button
            type="button"
            onClick={handleCopyLink}
            className={`inline-flex items-center justify-center gap-2 px-3.5 py-2.5 rounded-xl border text-xs font-bold transition-all cursor-pointer ${
              copied
                ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-600 dark:text-emerald-400'
                : 'bg-background hover:bg-muted border-border text-foreground'
            }`}
          >
            {copied ? (
              <>
                <Check className="w-4 h-4 shrink-0" />
                <span>¡Copiado!</span>
              </>
            ) : (
              <>
                <Link2 className="w-4 h-4 shrink-0" />
                <span>Copiar link</span>
              </>
            )}
          </button>
        </div>
      </div>
    )
  }

  return (
    <div ref={menuRef} className="relative flex flex-wrap items-center gap-2 shrink-0">
      {/* Botón directo WhatsApp */}
      <button
        type="button"
        onClick={handleWhatsAppShare}
        className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-[#25D366] hover:bg-[#1fb85a] text-white text-xs font-bold shadow-sm transition-all cursor-pointer"
        title="Compartir propiedad por WhatsApp"
      >
        <WhatsAppIcon className="w-4 h-4 shrink-0" />
        <span>WhatsApp</span>
      </button>

      {/* Botón directo Copiar enlace */}
      <button
        type="button"
        onClick={handleCopyLink}
        className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border text-xs font-bold transition-all cursor-pointer ${
          copied
            ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-600 dark:text-emerald-400'
            : 'bg-card hover:bg-muted border-border text-foreground'
        }`}
        title="Copiar enlace de la publicación"
      >
        {copied ? (
          <>
            <Check className="w-3.5 h-3.5 shrink-0" />
            <span>¡Link copiado!</span>
          </>
        ) : (
          <>
            <Link2 className="w-3.5 h-3.5 shrink-0" />
            <span>Copiar link</span>
          </>
        )}
      </button>

      {/* Botón Compartir (nativo móvil o menú desplegable) */}
      <button
        type="button"
        onClick={handleNativeOrMenuShare}
        className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-border bg-card hover:bg-muted text-muted-foreground hover:text-foreground text-xs font-semibold transition-all cursor-pointer"
        title="Más opciones para compartir"
      >
        <Share2 className="w-3.5 h-3.5 shrink-0" />
        <span className="hidden sm:inline">Compartir</span>
      </button>

      {menuOpen && (
        <div className="absolute right-0 top-full mt-2 w-56 rounded-2xl bg-popover border border-border shadow-xl z-40 overflow-hidden py-1.5 animate-in fade-in zoom-in-95 duration-150">
          <button
            type="button"
            onClick={handleWhatsAppShare}
            className="w-full px-3.5 py-2.5 text-left text-xs font-semibold text-foreground hover:bg-muted/70 flex items-center gap-2.5 transition-colors cursor-pointer"
          >
            <WhatsAppIcon className="w-4 h-4 text-[#25D366] shrink-0" />
            <span>Enviar por WhatsApp</span>
          </button>

          <button
            type="button"
            onClick={handleCopyLink}
            className="w-full px-3.5 py-2.5 text-left text-xs font-semibold text-foreground hover:bg-muted/70 flex items-center gap-2.5 transition-colors cursor-pointer"
          >
            <Link2 className="w-4 h-4 text-primary shrink-0" />
            <span>Copiar enlace directo</span>
          </button>

          <button
            type="button"
            onClick={handleEmailShare}
            className="w-full px-3.5 py-2.5 text-left text-xs font-semibold text-foreground hover:bg-muted/70 flex items-center gap-2.5 transition-colors cursor-pointer"
          >
            <Mail className="w-4 h-4 text-muted-foreground shrink-0" />
            <span>Enviar por correo</span>
          </button>

          <button
            type="button"
            onClick={handleFacebookShare}
            className="w-full px-3.5 py-2.5 text-left text-xs font-semibold text-foreground hover:bg-muted/70 flex items-center gap-2.5 transition-colors cursor-pointer"
          >
            <ExternalLink className="w-4 h-4 text-blue-600 shrink-0" />
            <span>Compartir en Facebook</span>
          </button>
        </div>
      )}
    </div>
  )
}
