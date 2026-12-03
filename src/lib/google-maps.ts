/**
 * Convierte cualquier enlace de Google Maps (enlace corto maps.app.goo.gl, enlace normal,
 * o etiqueta <iframe> completa) en una URL segura embebible en <iframe>, resolviendo
 * redirecciones en el servidor cuando es un link corto.
 */

function buildEmbedFromQuery(query: string, zoom = 16): string {
  return `https://maps.google.com/maps?q=${encodeURIComponent(query)}&t=&z=${zoom}&ie=UTF8&iwloc=&output=embed`
}

function extractEmbedFromGoogleUrl(url: string): string | null {
  const trimmed = url.trim()
  if (!trimmed) return null

  // 1. Si pegaron el código <iframe ... src="..."> completo
  const iframeSrcMatch = trimmed.match(/<iframe[^>]+src=["']([^"']+)["']/i)
  if (iframeSrcMatch?.[1]) {
    return extractEmbedFromGoogleUrl(iframeSrcMatch[1]) || iframeSrcMatch[1]
  }

  // 2. Si ya es una URL embebible oficial de Google Maps
  if (
    /google\.[^/]+\/maps\/embed/i.test(trimmed) ||
    /[?&]output=embed(?:&|$)/i.test(trimmed)
  ) {
    return trimmed
  }

  // 3. Coordenadas exactas del pin (!3dLAT!4dLNG)
  const pinMatch = trimmed.match(/!3d(-?\d+\.\d+)!4d(-?\d+\.\d+)/)
  if (pinMatch) {
    return `https://maps.google.com/maps?q=${pinMatch[1]},${pinMatch[2]}&t=&z=16&ie=UTF8&iwloc=&output=embed`
  }

  // 4. Coordenadas en parámetro ?q=LAT,LNG o ?query=LAT,LNG o ?ll=LAT,LNG
  const qCoordMatch = trimmed.match(/[?&](?:q|query|ll)=(-?\d+\.\d+)[,%2C]+(-?\d+\.\d+)/i)
  if (qCoordMatch) {
    return `https://maps.google.com/maps?q=${qCoordMatch[1]},${qCoordMatch[2]}&t=&z=16&ie=UTF8&iwloc=&output=embed`
  }

  // 5. Texto de búsqueda en ?q=... o ?query=...
  const qTextMatch = trimmed.match(/[?&](?:q|query)=([^&]+)/i)
  if (qTextMatch?.[1]) {
    try {
      const decoded = decodeURIComponent(qTextMatch[1].replace(/\+/g, ' '))
      if (decoded.trim()) return buildEmbedFromQuery(decoded.trim())
    } catch {
      return buildEmbedFromQuery(qTextMatch[1])
    }
  }

  // 6. Nombre del lugar en /maps/place/NOMBRE/
  const placeMatch = trimmed.match(/\/maps\/place\/([^/@?]+)/i)
  if (placeMatch?.[1]) {
    try {
      const decoded = decodeURIComponent(placeMatch[1].replace(/\+/g, ' '))
      if (decoded.trim()) return buildEmbedFromQuery(decoded.trim())
    } catch {
      return buildEmbedFromQuery(placeMatch[1])
    }
  }

  // 7. Coordenadas del centro de cámara /@LAT,LNG
  const atCoordMatch = trimmed.match(/@(-?\d+\.\d+),(-?\d+\.\d+)/)
  if (atCoordMatch) {
    return `https://maps.google.com/maps?q=${atCoordMatch[1]},${atCoordMatch[2]}&t=&z=16&ie=UTF8&iwloc=&output=embed`
  }

  return null
}

function isShortMapsLink(url: string): boolean {
  return /^https?:\/\/(maps\.app\.goo\.gl|goo\.gl\/maps|g\.co\/kgs)/i.test(url.trim())
}

async function expandShortUrl(shortUrl: string): Promise<string | null> {
  const controller = new AbortController()
  const timeout = setTimeout(() => controller.abort(), 3500)

  try {
    const res = await fetch(shortUrl, {
      method: 'GET',
      redirect: 'follow',
      signal: controller.signal,
      headers: {
        'User-Agent': 'Mozilla/5.0 (compatible; NySResidencial/1.0)',
      },
      next: { revalidate: 86400 },
    })
    if (res.url && res.url !== shortUrl) {
      return res.url
    }
    return null
  } catch {
    return null
  } finally {
    clearTimeout(timeout)
  }
}

export async function resolveGoogleMapsEmbedUrl(
  rawLink: string | null | undefined,
  fallbackAddress: string
): Promise<{ embedUrl: string; externalUrl: string }> {
  const cleanFallback = fallbackAddress.trim()
  const defaultEmbed = buildEmbedFromQuery(cleanFallback || 'Chile', 15)
  const defaultExternal = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
    cleanFallback || 'Chile'
  )}`

  const raw = (rawLink || '').trim()
  if (!raw) {
    return { embedUrl: defaultEmbed, externalUrl: defaultExternal }
  }

  // Si pegaron un <iframe> completo, sacar su URL para enlace externo
  const iframeSrcMatch = raw.match(/<iframe[^>]+src=["']([^"']+)["']/i)
  const externalUrl = iframeSrcMatch?.[1]
    ? defaultExternal
    : /^https?:\/\//i.test(raw)
      ? raw
      : defaultExternal

  // 1. Intentar parsear directamente
  const directEmbed = extractEmbedFromGoogleUrl(raw)
  if (directEmbed) {
    return { embedUrl: directEmbed, externalUrl }
  }

  // 2. Si es enlace corto (ej: https://maps.app.goo.gl/...), resolver redirección en servidor
  if (isShortMapsLink(raw)) {
    const expanded = await expandShortUrl(raw)
    if (expanded) {
      const expandedEmbed = extractEmbedFromGoogleUrl(expanded)
      if (expandedEmbed) {
        return { embedUrl: expandedEmbed, externalUrl }
      }
    }
  }

  // 3. Respaldo seguro por dirección para que NUNCA salga "rechazó la conexión"
  return { embedUrl: defaultEmbed, externalUrl }
}
