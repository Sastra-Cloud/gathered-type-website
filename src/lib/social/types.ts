// The three platforms we auto-post to. Key order is the display + iteration order.
export const PLATFORM_KEYS = ['facebook', 'twitter', 'instagram'] as const
export type PlatformKey = (typeof PLATFORM_KEYS)[number]
export type MakeSocialPlatformKey = 'telegram'
export type SocialResultKey = PlatformKey | MakeSocialPlatformKey

// Result of a single platform publish attempt. Stored on the post under
// `social.results[platform]` so editors see exactly what happened.
//   disabled — env not configured (a no-op, not an error)
//   posted   — succeeded; id + permalink recorded
//   failed   — attempted but errored; `transient` decides whether to retry
export type PlatformOutcome =
  | { status: 'disabled' }
  | { status: 'posted'; id: string; permalink?: string; note?: string }
  | { status: 'failed'; error: string; transient: boolean }

// Persisted shape (with a timestamp added by the job).
export type StoredResult =
  | { status: 'disabled' | 'skipped'; postedAt?: string }
  | { status: 'posted'; id: string; permalink?: string; note?: string; postedAt: string }
  | { status: 'pending'; postedAt?: string }
  | { status: 'failed'; error: string; postedAt: string }

export type SocialResults = Partial<Record<SocialResultKey, StoredResult>>

// Engagement pulled back from a platform after a post has aged (evergreen
// adaptive timing). `score` is the platform's combined interaction count;
// `breakdown` keeps the raw per-metric numbers for the dashboard.
export type EngagementResult = { score: number; breakdown: Record<string, number> }

// Everything a platform needs to publish one post.
export type PublishInput = {
  // Raw JPEG bytes — Facebook and X upload these directly.
  imageBytes?: Buffer | null
  // Public image URL — Instagram requires this (it cannot accept bytes).
  imageUrl?: string | null
  // Pre-built caption (title + excerpt, or the editor's override).
  caption: string
  // Canonical article URL, placed per-platform convention.
  link: string
}

export type SocialLogger = { warn: (msg: string) => void; info?: (msg: string) => void }

// Graph API error codes that are worth retrying vs. ones that won't fix
// themselves (bad/expired token, missing permission, malformed request).
const TRANSIENT_CODES = new Set([1, 2, 4, 17, 32, 341, 368, 613])

export function classifyGraphError(status: number, code?: number): boolean {
  if (status >= 500) return true
  if (typeof code === 'number') return TRANSIENT_CODES.has(code)
  return false
}

// Pull Meta's `{ error: { message, code } }` envelope out of a failed response.
export async function parseGraphError(
  res: Response,
): Promise<{ message: string; code?: number; transient: boolean }> {
  let message = `HTTP ${res.status}`
  let code: number | undefined
  try {
    const body = (await res.json()) as { error?: { message?: string; code?: number } }
    if (body?.error?.message) message = body.error.message
    if (typeof body?.error?.code === 'number') code = body.error.code
  } catch {
    // non-JSON body; keep the HTTP status message
  }
  return {
    message: code ? `${message} (code ${code})` : message,
    code,
    transient: classifyGraphError(res.status, code),
  }
}
