import type { SocialLogger, SocialResults } from './types'

export type MakeSocialPlatform = 'facebook' | 'telegram'
export type MakeSocialEvent = 'post.published' | 'post.evergreen'

type MakeWebhookPost = {
  id: number | string
  slug?: string | null
  title?: string | null
  excerpt?: string | null
  publishedAt?: string | null
}

type PublishToMakeArgs = {
  caption: string
  dedupeKey: string
  event: MakeSocialEvent
  evergreen?: {
    campaignId: number | string
    campaignName?: string | null
    cycle: number
  }
  imageUrl?: string | null
  link: string
  logger?: SocialLogger
  platforms: MakeSocialPlatform[]
  post: MakeWebhookPost
}

type MakeWebhookResult = {
  hasTransientFailure: boolean
  results: Pick<SocialResults, MakeSocialPlatform>
}

function config() {
  return {
    secret: process.env.MAKE_SOCIAL_WEBHOOK_SECRET,
    url: process.env.MAKE_SOCIAL_WEBHOOK_URL,
  }
}

export function isMakeWebhookConfigured(): boolean {
  return Boolean(config().url)
}

export function isMakeTelegramEnabled(): boolean {
  return process.env.MAKE_SOCIAL_TELEGRAM_ENABLED !== 'false'
}

function transientFromStatus(status: number): boolean {
  return status === 408 || status === 409 || status === 425 || status === 429 || status >= 500
}

function acceptedResult(postId: number | string, platform: MakeSocialPlatform, postedAt: string) {
  return {
    status: 'posted' as const,
    id: `make:${postId}:${platform}`,
    note: 'Accepted by Make webhook.',
    postedAt,
  }
}

export async function publishToMakeWebhook({
  caption,
  dedupeKey,
  event,
  evergreen,
  imageUrl,
  link,
  logger,
  platforms,
  post,
}: PublishToMakeArgs): Promise<MakeWebhookResult> {
  const { secret, url } = config()
  const nowIso = new Date().toISOString()
  const results: Pick<SocialResults, MakeSocialPlatform> = {}

  if (!url) {
    for (const platform of platforms) {
      results[platform] = { status: 'disabled', postedAt: nowIso }
    }
    return { hasTransientFailure: false, results }
  }

  if (!imageUrl) {
    for (const platform of platforms) {
      results[platform] = {
        status: 'failed',
        error: 'share image URL unavailable',
        postedAt: nowIso,
      }
    }
    return { hasTransientFailure: false, results }
  }

  const message = `${caption}\n\n${link}`.trim()
  const body = {
    event,
    source: 'gathered-type-website',
    dedupeKey,
    postId: post.id,
    slug: post.slug ?? null,
    title: post.title ?? '',
    excerpt: post.excerpt ?? '',
    publishedAt: post.publishedAt ?? nowIso,
    url: link,
    caption,
    message,
    imageUrl,
    image: {
      type: 'share-image',
      url: imageUrl,
    },
    evergreen: evergreen ?? null,
    platforms: Object.fromEntries(platforms.map((platform) => [platform, true])),
  }

  const headers: HeadersInit = { 'content-type': 'application/json' }
  if (secret) headers['x-make-apikey'] = secret

  try {
    logger?.info?.(
      `[make] sending ${event} webhook for post ${post.id} to ${platforms.join(', ')}`,
    )
    const res = await fetch(url, {
      method: 'POST',
      headers,
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(10000),
    })

    if (!res.ok) {
      const errorText = await res.text().catch(() => '')
      const error = errorText.trim() || `HTTP ${res.status}`
      const transient = transientFromStatus(res.status)
      logger?.warn(`[make] webhook ${event} failed for post ${post.id}: ${error}`)
      for (const platform of platforms) {
        results[platform] = { status: 'failed', error, postedAt: nowIso }
      }
      return { hasTransientFailure: transient, results }
    }

    for (const platform of platforms) {
      results[platform] = acceptedResult(post.id, platform, nowIso)
    }
    logger?.info?.(`[make] webhook ${event} accepted for post ${post.id}`)
    return { hasTransientFailure: false, results }
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error)
    logger?.warn(`[make] social webhook failed: ${message}`)
    for (const platform of platforms) {
      results[platform] = { status: 'failed', error: message, postedAt: nowIso }
    }
    return { hasTransientFailure: true, results }
  }
}
