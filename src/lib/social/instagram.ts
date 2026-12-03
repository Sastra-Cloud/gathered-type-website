import type { PlatformOutcome, PublishInput, SocialLogger } from './types'
import { parseGraphError } from './types'

// Instagram posting via the Graph API, mirroring dwsposter/instapost2.py:
// create a media container from a PUBLIC image URL (Instagram cannot accept raw
// bytes), poll/publish it (it processes asynchronously), then post the article
// link as the first comment. Note: links aren't clickable on IG, so the caption
// convention elsewhere is "link in bio" — we still comment it for parity.
//
// Graceful no-op when unconfigured, or when there's no public image URL
// (e.g. R2_PUBLIC_URL unset) since IG strictly requires a reachable URL.

function config() {
  const userId = process.env.INSTAGRAM_USER_ID
  const token = process.env.INSTAGRAM_ACCESS_TOKEN
  const version = process.env.FACEBOOK_API_VERSION || 'v23.0'
  return { userId, token, graph: `https://graph.facebook.com/${version}` }
}

let warnedMissing = false

// Container processing can lag; these Graph codes mean "not ready yet".
const NOT_READY_CODES = new Set([1, 100, 368])

async function fetchPermalink(
  graph: string,
  mediaId: string,
  token: string,
): Promise<string | undefined> {
  try {
    const res = await fetch(
      `${graph}/${mediaId}?fields=permalink&access_token=${encodeURIComponent(token)}`,
    )
    if (!res.ok) return undefined
    const data = (await res.json()) as { permalink?: string }
    return data.permalink
  } catch {
    return undefined
  }
}

export async function publish(
  { imageUrl, caption, link }: PublishInput,
  logger?: SocialLogger,
): Promise<PlatformOutcome> {
  const { userId, token, graph } = config()
  if (!userId || !token) {
    if (!warnedMissing) {
      warnedMissing = true
      logger?.warn('[instagram] INSTAGRAM_USER_ID/INSTAGRAM_ACCESS_TOKEN not set — skipping IG post')
    }
    return { status: 'disabled' }
  }
  if (!imageUrl) {
    // IG needs a public URL; bytes won't work. Most likely R2_PUBLIC_URL unset.
    logger?.warn('[instagram] no public image URL available — skipping IG post')
    return { status: 'disabled' }
  }

  try {
    // 1) Create the media container.
    const createBody = new URLSearchParams({ image_url: imageUrl, caption, access_token: token })
    const createRes = await fetch(`${graph}/${userId}/media`, { method: 'POST', body: createBody })
    if (!createRes.ok) {
      const err = await parseGraphError(createRes)
      return { status: 'failed', error: err.message, transient: err.transient }
    }
    const creationId = ((await createRes.json()) as { id?: string }).id
    if (!creationId) {
      return { status: 'failed', error: 'no creation id returned', transient: true }
    }

    // 2) Publish, retrying while IG is still processing the container.
    let mediaId: string | undefined
    let lastErr = 'publish failed'
    for (let attempt = 0; attempt < 4; attempt++) {
      const pubBody = new URLSearchParams({ creation_id: creationId, access_token: token })
      const pubRes = await fetch(`${graph}/${userId}/media_publish`, { method: 'POST', body: pubBody })
      if (pubRes.ok) {
        mediaId = ((await pubRes.json()) as { id?: string }).id
        break
      }
      const err = await parseGraphError(pubRes)
      lastErr = err.message
      if (err.code && NOT_READY_CODES.has(err.code) && attempt < 3) {
        await new Promise((r) => setTimeout(r, 5000))
        continue
      }
      return { status: 'failed', error: err.message, transient: err.transient }
    }
    if (!mediaId) {
      return { status: 'failed', error: lastErr, transient: true }
    }

    // 3) Post the link as the first comment (non-fatal; not clickable on IG).
    try {
      const commentBody = new URLSearchParams({ message: link, access_token: token })
      const commentRes = await fetch(`${graph}/${mediaId}/comments`, {
        method: 'POST',
        body: commentBody,
      })
      if (!commentRes.ok) {
        const err = await parseGraphError(commentRes)
        logger?.warn(`[instagram] link comment failed: ${err.message}`)
      }
    } catch (error) {
      logger?.warn(
        `[instagram] link comment error: ${error instanceof Error ? error.message : String(error)}`,
      )
    }

    const permalink = await fetchPermalink(graph, mediaId, token)
    return {
      status: 'posted',
      id: mediaId,
      permalink,
      note: 'Instagram links are not clickable; link added as a comment.',
    }
  } catch (error) {
    return {
      status: 'failed',
      error: error instanceof Error ? error.message : String(error),
      transient: true,
    }
  }
}
