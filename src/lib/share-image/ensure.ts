import { createHash } from 'node:crypto'

import type { Payload } from 'payload'

import { resolveSiteIdentity, type SiteIdentity } from '../site-identity'
import { mediaDoc } from '../content'
import { revalidatePostPaths } from '../revalidate'
import { buildShareImageBuffer } from './build'
import { SHARE_IMAGE_LAYOUT_VERSION } from './constants'
import { fetchFeaturedImageBuffer } from './source'

type EnsurePost = {
  id: number | string
  slug?: string | null
  title?: string | null
  featuredImage?: unknown
  meta?: { image?: unknown }
  social?: Record<string, unknown> | null
}

export type EnsureResult = {
  mediaId: number
  url: string | undefined
  // The freshly rendered JPEG bytes — present only when we regenerated this run
  // (so FB/X can upload bytes without a redundant R2 round-trip). Undefined when
  // the existing image was reused.
  buffer?: Buffer
}

function relId(value: unknown): number | string | '' {
  if (value && typeof value === 'object' && 'id' in value) {
    return (value as { id?: number | string }).id ?? ''
  }
  return (value as number | string | null | undefined) ?? ''
}

// Hash everything that affects the rendered card so we only regenerate when the
// inputs actually change (LAYOUT_VERSION lets a design change force a global
// refresh). featuredImage drives the background; title drives the text.
function shareImageHash(post: EnsurePost, brand: SiteIdentity): string {
  const featuredId = relId(post.meta?.image) || relId(post.featuredImage)
  const identity = brand.bundledBrand && !brand.logo && !brand.accent
    ? brand.name
    : JSON.stringify([brand.name, brand.logo, brand.accent])
  return createHash('sha256')
    .update(`${post.title ?? ''}\0${featuredId}\0${identity}\0${SHARE_IMAGE_LAYOUT_VERSION}`)
    .digest('hex')
}

// Generate (if needed), store in R2 via the media collection, and link the
// share image onto the post. Idempotent: skips regeneration when the hash is
// unchanged and an image is already linked. Returns the media id + public URL
// (+ the fresh buffer when regenerated). Returns null only when rendering fails.
export async function ensureShareImage(
  payload: Payload,
  post: EnsurePost,
): Promise<EnsureResult | null> {
  const logger = payload.logger
  const settings = await payload.findGlobal({ slug: 'siteSettings', depth: 1 })
  const brand = resolveSiteIdentity(settings)
  const hash = shareImageHash(post, brand)
  const existing = mediaDoc(post.social?.shareImage)
  const existingId = relId(post.social?.shareImage)

  if (existing && post.social?.shareImageHash === hash && typeof existingId === 'number') {
    return { mediaId: existingId, url: existing.url ?? undefined }
  }

  const [backgroundSource, logoSource] = await Promise.all([
    fetchFeaturedImageBuffer(post, logger),
    fetchFeaturedImageBuffer({ featuredImage: settings.logo }, logger),
  ])
  const buffer = await buildShareImageBuffer({ title: post.title ?? '', brand, backgroundSource, logoSource }, logger)
  if (!buffer) return null

  const created = await payload.create({
    collection: 'media',
    data: { alt: `${post.title ?? brand.name} — share image` },
    file: {
      data: buffer,
      mimetype: 'image/jpeg',
      name: `share-${post.slug ?? post.id}-${hash.slice(0, 8)}.jpg`,
      size: buffer.byteLength,
    },
    context: { fromShareImage: true, skipRevalidate: true },
    overrideAccess: true,
  })

  if (!created?.url) {
    // R2 not configured (generateFileURL returns '') — nothing public to link.
    logger.warn('[share-image] media created without a URL (R2_PUBLIC_URL unset?) — skipping link')
  }

  const existingSocial = (post.social ?? {}) as Record<string, unknown>
  await payload.update({
    collection: 'posts',
    id: post.id,
    data: {
      social: { ...existingSocial, shareImage: created.id, shareImageHash: hash },
    } as Record<string, unknown>,
    context: { fromShareImage: true, skipRevalidate: true },
    overrideAccess: true,
    depth: 0,
  })

  // Clean up the previous share-image object so R2 doesn't accumulate orphans.
  if (typeof existingId === 'number' && existingId !== created.id) {
    try {
      await payload.delete({
        collection: 'media',
        id: existingId,
        context: { fromShareImage: true, skipRevalidate: true },
        overrideAccess: true,
      })
    } catch (error) {
      logger.warn(
        `[share-image] could not delete old share image ${existingId}: ${
          error instanceof Error ? error.message : String(error)
        }`,
      )
    }
  }

  // Surface the new image on the public post page.
  if (post.slug) revalidatePostPaths(post as Record<string, unknown>)

  return {
    mediaId: created.id as number,
    url: created.url ?? undefined,
    buffer,
  }
}

export { shareImageHash }
