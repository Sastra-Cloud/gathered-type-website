import type { PayloadRequest } from 'payload'

type RateEntry = {
  count: number
  resetAt: number
}

type RateLimitOptions = {
  max: number
  scope: string
}

const DEFAULT_WINDOW_MS = 60_000
const CLEANUP_INTERVAL_MS = 60_000

function getRequestIP(req: Pick<PayloadRequest, 'headers'>) {
  const forwarded = req.headers.get('x-forwarded-for')?.split(',')[0]?.trim()

  return (
    req.headers.get('cf-connecting-ip') ||
    forwarded ||
    req.headers.get('x-real-ip') ||
    'unknown'
  )
}

export function createRateLimiter(windowMs = DEFAULT_WINDOW_MS) {
  const buckets = new Map<string, RateEntry>()
  let lastCleanup = 0

  function cleanup(now: number) {
    if (now - lastCleanup < CLEANUP_INTERVAL_MS) return

    for (const [key, entry] of buckets) {
      if (entry.resetAt <= now) {
        buckets.delete(key)
      }
    }

    lastCleanup = now
  }

  return function rateLimit(req: Pick<PayloadRequest, 'headers'>, { max, scope }: RateLimitOptions) {
    const now = Date.now()
    cleanup(now)

    const key = `${scope}:${getRequestIP(req)}`
    const current = buckets.get(key)

    if (!current || current.resetAt <= now) {
      buckets.set(key, {
        count: 1,
        resetAt: now + windowMs,
      })
      return false
    }

    current.count += 1

    return current.count > max
  }
}
