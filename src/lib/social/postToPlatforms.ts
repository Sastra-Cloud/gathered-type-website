import type { Payload } from 'payload'

import { ensureShareImage } from '../share-image/ensure'
import { buildCaption, linkUrl } from './caption'
import { PLATFORMS } from './index'
import type { PlatformKey, SocialLogger, SocialResults } from './types'

type EnsurePost = Parameters<typeof ensureShareImage>[1]
type CaptionPost = Parameters<typeof buildCaption>[0]

export type PostToPlatformsResult = {
  results: SocialResults
  hasTransientFailure: boolean
  imageMissing: boolean
}

export async function fetchImageBytes(url: string): Promise<Buffer | null> {
  try {
    const res = await fetch(url, { signal: AbortSignal.timeout(8000) })
    if (!res.ok) return null
    return Buffer.from(await res.arrayBuffer())
  } catch {
    return null
  }
}

// The shared posting core: ensure the share image, then post one post to an
// EXPLICIT list of platforms (caller decides which — no toggle gating) with the
// share card + link in the first comment. Returns fresh per-platform outcomes
// and does NOT persist anything. Used by both the on-publish job (socialPublish,
// which reads the post's toggles) and the evergreen job (which uses a campaign's
// channels). `publish()` never throws, so Promise.all never rejects.
export async function postToPlatforms(
  payload: Payload,
  post: EnsurePost & CaptionPost & { id: number },
  platformKeys: PlatformKey[],
  opts: { captionOverride?: string; logger?: SocialLogger } = {},
): Promise<PostToPlatformsResult> {
  const logger = opts.logger ?? (payload.logger as SocialLogger)
  const nowIso = new Date().toISOString()
  const results: SocialResults = {}

  const ensured = await ensureShareImage(payload, post)
  if (!ensured) {
    for (const key of platformKeys) {
      results[key] = { status: 'failed', error: 'share image unavailable', postedAt: nowIso }
    }
    return { results, hasTransientFailure: false, imageMissing: true }
  }

  const caption = opts.captionOverride ?? buildCaption(post)
  const link = linkUrl(post)

  // FB + X upload bytes; reuse the freshly rendered buffer, else fetch from R2.
  let imageBytes = ensured.buffer ?? null
  const needBytes = platformKeys.some((key) => key !== 'instagram')
  if (needBytes && !imageBytes && ensured.url) {
    imageBytes = await fetchImageBytes(ensured.url)
  }

  const settled = await Promise.all(
    platformKeys.map((key) =>
      PLATFORMS[key]
        .publish({ imageBytes, imageUrl: ensured.url, caption, link }, logger)
        .then((outcome) => ({ key, outcome })),
    ),
  )

  let hasTransientFailure = false
  for (const { key, outcome } of settled) {
    if (outcome.status === 'posted') {
      results[key] = {
        status: 'posted',
        id: outcome.id,
        permalink: outcome.permalink,
        note: outcome.note,
        postedAt: nowIso,
      }
    } else if (outcome.status === 'disabled') {
      results[key] = { status: 'disabled', postedAt: nowIso }
    } else {
      results[key] = { status: 'failed', error: outcome.error, postedAt: nowIso }
      if (outcome.transient) hasTransientFailure = true
    }
  }

  return { results, hasTransientFailure, imageMissing: false }
}
