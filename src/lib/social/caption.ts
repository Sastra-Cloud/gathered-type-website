// Caption helpers shared by the platform modules.

import { absoluteUrl, postPath } from '../urls'

type CaptionPost = {
  title?: string | null
  excerpt?: string | null
  slug?: string | null
  social?: { caption?: string | null } | null
}

// Default caption = title + excerpt (the editor can override via social.caption).
// Used verbatim by Facebook + Instagram; truncated for X by truncateForTweet.
export function buildCaption(post: CaptionPost): string {
  const override = post.social?.caption?.trim()
  if (override) return override
  const title = (post.title ?? '').trim()
  const excerpt = (post.excerpt ?? '').trim()
  return excerpt ? `${title}\n\n${excerpt}` : title
}

// Canonical article URL — placed in the FB/IG first comment and the X tweet body.
export function linkUrl(post: CaptionPost): string {
  return absoluteUrl(postPath(post.slug ?? ''))
}

const TWEET_LIMIT = 280
// X wraps every URL to a fixed-width t.co link (~23 chars) regardless of length.
const TCO_LENGTH = 23

// Fit "<caption>\n<link>" inside the 280-char tweet budget, truncating the
// caption (by code point) and reserving the t.co length + newline for the link.
export function truncateForTweet(caption: string, link: string): string {
  const budget = TWEET_LIMIT - TCO_LENGTH - 1 // newline
  const chars = [...caption]
  const trimmed =
    chars.length <= budget ? caption : `${chars.slice(0, Math.max(1, budget - 1)).join('').trimEnd()}…`
  return `${trimmed}\n${link}`
}
