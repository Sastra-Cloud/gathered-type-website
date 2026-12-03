import { TwitterApi } from 'twitter-api-v2'

import { truncateForTweet } from './caption'
import type { PlatformOutcome, PublishInput, SocialLogger } from './types'

// X (Twitter) posting via twitter-api-v2, mirroring dwsposter/posttotwitter.py:
// OAuth 1.0a, upload the share image bytes, then tweet the caption with the
// article link IN THE BODY (X doesn't penalize links the way FB does).
//
// Graceful no-op when the four OAuth keys aren't set.

function config() {
  const appKey = process.env.TWITTER_API_KEY
  const appSecret = process.env.TWITTER_API_SECRET
  const accessToken = process.env.TWITTER_ACCESS_TOKEN
  const accessSecret = process.env.TWITTER_ACCESS_TOKEN_SECRET
  return { appKey, appSecret, accessToken, accessSecret }
}

let warnedMissing = false

export async function publish(
  { imageBytes, caption, link }: PublishInput,
  logger?: SocialLogger,
): Promise<PlatformOutcome> {
  const { appKey, appSecret, accessToken, accessSecret } = config()
  if (!appKey || !appSecret || !accessToken || !accessSecret) {
    if (!warnedMissing) {
      warnedMissing = true
      logger?.warn('[twitter] TWITTER_* keys not set — skipping tweet')
    }
    return { status: 'disabled' }
  }
  if (!imageBytes) {
    return { status: 'failed', error: 'share image bytes unavailable', transient: false }
  }

  try {
    const client = new TwitterApi({ appKey, appSecret, accessToken, accessSecret })
    const mediaId = await client.v1.uploadMedia(imageBytes, { mimeType: 'image/jpeg' })
    const text = truncateForTweet(caption, link)
    const { data } = await client.v2.tweet(text, { media: { media_ids: [mediaId] } })
    return {
      status: 'posted',
      id: data.id,
      permalink: `https://x.com/i/web/status/${data.id}`,
    }
  } catch (error) {
    // twitter-api-v2 surfaces rate limits (429) and 5xx as retryable; treat
    // auth/permission/validation (4xx) as permanent.
    const code = (error as { code?: number })?.code
    const transient = typeof code === 'number' ? code === 429 || code >= 500 : true
    return {
      status: 'failed',
      error: error instanceof Error ? error.message : String(error),
      transient,
    }
  }
}
