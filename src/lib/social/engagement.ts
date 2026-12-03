import { TwitterApi } from 'twitter-api-v2'

import type { EngagementResult, PlatformKey } from './types'

// Read back how a posted item performed, per platform. Mirrors the publish
// modules' contract: GRACEFUL — returns `null` on any error (unconfigured,
// missing scope, rate limit, network) and NEVER throws. A null result just
// means "no signal this time"; the adaptive picker degrades to random timing.
//
// Re-reads env directly (the publish modules' config() helpers aren't exported)
// so this stays decoupled from them.

export type { EngagementResult } from './types'

const graphBase = () => `https://graph.facebook.com/${process.env.FACEBOOK_API_VERSION || 'v23.0'}`

async function getFacebookEngagement(postId: string): Promise<EngagementResult | null> {
  const token = process.env.FACEBOOK_PAGE_ACCESS_TOKEN
  if (!token) return null
  try {
    const url = `${graphBase()}/${postId}?fields=reactions.summary(total_count),comments.summary(total_count),shares&access_token=${encodeURIComponent(token)}`
    const res = await fetch(url, { signal: AbortSignal.timeout(8000) })
    if (!res.ok) return null
    const data = (await res.json()) as {
      reactions?: { summary?: { total_count?: number } }
      comments?: { summary?: { total_count?: number } }
      shares?: { count?: number }
    }
    const reactions = data.reactions?.summary?.total_count ?? 0
    const comments = data.comments?.summary?.total_count ?? 0
    const shares = data.shares?.count ?? 0
    return { score: reactions + comments + shares, breakdown: { reactions, comments, shares } }
  } catch {
    return null
  }
}

async function getInstagramEngagement(mediaId: string): Promise<EngagementResult | null> {
  const token = process.env.INSTAGRAM_ACCESS_TOKEN
  if (!token) return null
  try {
    const url = `${graphBase()}/${mediaId}?fields=like_count,comments_count&access_token=${encodeURIComponent(token)}`
    const res = await fetch(url, { signal: AbortSignal.timeout(8000) })
    if (!res.ok) return null
    const data = (await res.json()) as { like_count?: number; comments_count?: number }
    const likes = data.like_count ?? 0
    const comments = data.comments_count ?? 0
    return { score: likes + comments, breakdown: { likes, comments } }
  } catch {
    return null
  }
}

async function getTwitterEngagement(tweetId: string): Promise<EngagementResult | null> {
  const appKey = process.env.TWITTER_API_KEY
  const appSecret = process.env.TWITTER_API_SECRET
  const accessToken = process.env.TWITTER_ACCESS_TOKEN
  const accessSecret = process.env.TWITTER_ACCESS_TOKEN_SECRET
  if (!appKey || !appSecret || !accessToken || !accessSecret) return null
  try {
    const client = new TwitterApi({ appKey, appSecret, accessToken, accessSecret })
    // X Free tier can't read public_metrics → 403/429 → caught → null (no learning from X).
    const tweet = await client.v2.singleTweet(tweetId, { 'tweet.fields': ['public_metrics'] })
    const m = tweet.data?.public_metrics
    if (!m) return null
    const likes = m.like_count ?? 0
    const retweets = m.retweet_count ?? 0
    const replies = m.reply_count ?? 0
    const quotes = m.quote_count ?? 0
    return {
      score: likes + retweets + replies + quotes,
      breakdown: { likes, retweets, replies, quotes },
    }
  } catch {
    return null
  }
}

export function getEngagement(
  platform: PlatformKey,
  id: string,
): Promise<EngagementResult | null> {
  switch (platform) {
    case 'facebook':
      return getFacebookEngagement(id)
    case 'instagram':
      return getInstagramEngagement(id)
    case 'twitter':
      return getTwitterEngagement(id)
    default:
      return Promise.resolve(null)
  }
}
