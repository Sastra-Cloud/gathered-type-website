import { mediaDoc } from '../content'
import { absoluteUrl } from '../urls'

const MAX_BYTES = 25 * 1024 * 1024 // 25 MB ceiling to bound memory
const FETCH_TIMEOUT_MS = 8000

type Logger = { warn: (msg: string) => void }

// Candidate source URLs for the card background, best-first. Prefers the SEO
// plugin's meta.image (a share-specific crop) over the featured image — matching
// generateMetadata's precedence in [slug]/page.tsx — and the original (uncropped)
// file over sized variants so the portrait cover-crop has full resolution. The
// sized variants are fallbacks in case the original wasn't uploaded (e.g. some
// WordPress-migrated media only have generated sizes on R2).
export function resolveBackgroundCandidates(post: {
  featuredImage?: unknown
  meta?: { image?: unknown }
}): string[] {
  const source = mediaDoc(post?.meta?.image) ?? mediaDoc(post?.featuredImage)
  if (!source) return []
  const urls: string[] = []
  if (source.url) urls.push(source.url)
  // Fall back through the largest surviving cropped variants (see the trimmed
  // imageSizes set in src/collections/Media.ts) only when the original is absent
  // — e.g. some WordPress-migrated media have generated sizes on R2 but no
  // original. The original above is preferred so the portrait cover-crop keeps
  // full resolution.
  for (const size of ['feature', 'wideCard', 'card']) {
    const u = source.sizes?.[size]?.url
    if (u) urls.push(u)
  }
  return [...new Set(urls)].map((u) => absoluteUrl(u))
}

// Fetch the featured image bytes, trying each candidate URL until one returns a
// valid image. Returns null (builder then uses the default banner) when none
// work — missing URL, all 404, non-image, oversize, timeout, network.
export async function fetchFeaturedImageBuffer(
  post: { featuredImage?: unknown; meta?: { image?: unknown } },
  logger?: Logger,
): Promise<Buffer | null> {
  const candidates = resolveBackgroundCandidates(post)
  if (candidates.length === 0) return null

  for (const url of candidates) {
    try {
      const res = await fetch(url, { signal: AbortSignal.timeout(FETCH_TIMEOUT_MS) })
      if (!res.ok) {
        logger?.warn(`[share-image] featured image fetch ${res.status} for ${url}`)
        continue
      }
      const contentType = res.headers.get('content-type') ?? ''
      if (!contentType.startsWith('image/')) {
        logger?.warn(`[share-image] featured image not an image (${contentType}) for ${url}`)
        continue
      }
      const buf = Buffer.from(await res.arrayBuffer())
      if (buf.byteLength > MAX_BYTES) {
        logger?.warn(`[share-image] featured image too large (${buf.byteLength}B) for ${url}`)
        continue
      }
      return buf
    } catch (error) {
      logger?.warn(
        `[share-image] featured image fetch failed for ${url}: ${
          error instanceof Error ? error.message : String(error)
        }`,
      )
    }
  }
  return null
}
