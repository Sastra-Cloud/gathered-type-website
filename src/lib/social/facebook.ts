import type { PlatformOutcome, PublishInput, SocialLogger } from './types'
import { parseGraphError } from './types'

// Facebook Page posting, mirroring the proven flow in dwsposter (newlong.py /
// facecomment.py): upload the share image as multipart `source` bytes (so FB
// never has to fetch our R2 URL), then drop the article link as the FIRST
// COMMENT on the resulting feed story (better organic reach than a body link).
//
// Graceful no-op when unconfigured — returns { status: 'disabled' }, never
// throws — exactly like src/lib/cloudflare-purge.ts.

function config() {
  const pageId = process.env.FACEBOOK_PAGE_ID
  const token = process.env.FACEBOOK_PAGE_ACCESS_TOKEN
  const version = process.env.FACEBOOK_API_VERSION || 'v23.0'
  return { pageId, token, version, graph: `https://graph.facebook.com/${version}` }
}

let warnedMissing = false

export function buildPermalink(postId: string): string {
  return `https://www.facebook.com/${postId}`
}

async function postComment(
  graph: string,
  postId: string,
  token: string,
  message: string,
  logger?: SocialLogger,
): Promise<void> {
  const body = new URLSearchParams({ message, access_token: token })
  const res = await fetch(`${graph}/${postId}/comments`, { method: 'POST', body })
  if (!res.ok) {
    const err = await parseGraphError(res)
    // Non-fatal: the photo already published; we only lose the link comment.
    logger?.warn(`[facebook] link comment failed: ${err.message}`)
  }
}

export async function publish(
  { imageBytes, caption, link }: PublishInput,
  logger?: SocialLogger,
): Promise<PlatformOutcome> {
  const { pageId, token, graph } = config()
  if (!pageId || !token) {
    if (!warnedMissing) {
      warnedMissing = true
      logger?.warn(
        '[facebook] FACEBOOK_PAGE_ID/FACEBOOK_PAGE_ACCESS_TOKEN not set — skipping FB post',
      )
    }
    return { status: 'disabled' }
  }
  if (!imageBytes) {
    return { status: 'failed', error: 'share image bytes unavailable', transient: false }
  }

  try {
    const form = new FormData()
    form.append('source', new Blob([new Uint8Array(imageBytes)], { type: 'image/jpeg' }), 'image.jpg')
    form.append('caption', caption)
    form.append('published', 'true')
    form.append('access_token', token)

    const res = await fetch(`${graph}/${pageId}/photos`, { method: 'POST', body: form })
    if (!res.ok) {
      const err = await parseGraphError(res)
      return { status: 'failed', error: err.message, transient: err.transient }
    }

    const data = (await res.json()) as { id?: string; post_id?: string }
    // The /photos response returns both the photo id and the feed-story post_id.
    // Normalize to the full {pageId}_{id} form (newlong.py) so commenting works.
    const raw = data.post_id || data.id || ''
    const postId = raw.includes('_') ? raw : `${pageId}_${raw}`

    // Brief pause so the feed story is fully created before we comment (newlong.py).
    await new Promise((r) => setTimeout(r, 2000))
    await postComment(graph, postId, token, link, logger)

    return { status: 'posted', id: postId, permalink: buildPermalink(postId) }
  } catch (error) {
    return {
      status: 'failed',
      error: error instanceof Error ? error.message : String(error),
      transient: true,
    }
  }
}
