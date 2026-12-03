type RelationDoc = {
  id?: string | number
  name?: string | null
  email?: string | null
  slug?: string | null
}

type MediaDoc = {
  alt?: string | null
  filename?: string | null
  height?: number | null
  url?: string | null
  width?: number | null
  sizes?: Record<
    string,
    {
      height?: number | null
      url?: string | null
      width?: number | null
    }
  > | null
}

export function relationDocs<T extends RelationDoc>(value: unknown): T[] {
  if (!Array.isArray(value)) return []
  return value.filter((item): item is T => Boolean(item) && typeof item === 'object')
}

export function relationDoc<T extends RelationDoc>(value: unknown): T | null {
  if (!value || typeof value !== 'object') return null
  return value as T
}

export function authorNames(value: unknown): string[] {
  return relationDocs(value)
    .map((author) => author.name || author.email)
    .filter((name): name is string => Boolean(name))
}

export function mediaDoc(value: unknown): MediaDoc | null {
  if (!value || typeof value !== 'object') return null
  return value as MediaDoc
}

function normalizeMediaSrc(value: string | undefined) {
  if (!value) return undefined

  try {
    const url = new URL(value)
    const serverUrl = process.env.NEXT_PUBLIC_SERVER_URL
      ? new URL(process.env.NEXT_PUBLIC_SERVER_URL)
      : null
    const isLocalhost = url.hostname === 'localhost' || url.hostname === '127.0.0.1'
    const isConfiguredOrigin = serverUrl ? url.origin === serverUrl.origin : false

    if (isLocalhost || isConfiguredOrigin) {
      return `${url.pathname}${url.search}`
    }
  } catch {
    return value
  }

  return value
}

export function mediaUrl(value: unknown, preferredSize = 'feature'): string | undefined {
  const media = mediaDoc(value)
  if (!media) return undefined
  return normalizeMediaSrc(media.sizes?.[preferredSize]?.url || media.url || undefined)
}

export function mediaAlt(value: unknown): string {
  const media = mediaDoc(value)
  return media?.alt || media?.filename || ''
}

export function mediaDimensions(value: unknown, preferredSize = 'feature') {
  const media = mediaDoc(value)
  const sized = media?.sizes?.[preferredSize]
  return {
    height: sized?.height || media?.height || 1080,
    width: sized?.width || media?.width || 1920,
  }
}

// Build a responsive srcset straight from Payload's pre-generated R2 size
// variants, so images are served from the CDN-fronted bucket (Cloudflare edge,
// near readers) instead of the origin /_next/image optimizer — which is far
// from the Cambodia audience and the source of the LCP long tail on cache
// misses. `rungs` MUST be passed ascending and share an aspect ratio (they form
// a same-shape resolution ladder, so width/height stays consistent → no CLS).
// Returns the largest present rung as the default `src` + its real dimensions;
// `srcSet` lists every present rung. Falls back to the original (single src)
// when no variant exists, so it degrades safely for un-resized media.
export function mediaSrcSet(
  value: unknown,
  rungs: Array<{ size: string; width: number }>,
): { src: string; srcSet?: string; width: number; height: number } | undefined {
  const media = mediaDoc(value)
  if (!media) return undefined

  const present: Array<{ url: string; width: number; height: number }> = []
  for (const rung of rungs) {
    const sized = media.sizes?.[rung.size]
    const url = normalizeMediaSrc(sized?.url || undefined)
    if (url) {
      const width = sized?.width || rung.width
      present.push({ url, width, height: sized?.height || Math.round((width * 9) / 16) })
    }
  }

  if (present.length === 0) {
    const src = normalizeMediaSrc(media.url || undefined)
    if (!src) return undefined
    return { src, width: media.width || 1920, height: media.height || 1080 }
  }

  const largest = present[present.length - 1]
  return {
    src: largest.url,
    srcSet: present.length > 1 ? present.map((p) => `${p.url} ${p.width}w`).join(', ') : undefined,
    width: largest.width,
    height: largest.height,
  }
}
