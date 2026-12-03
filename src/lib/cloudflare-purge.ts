import { absoluteUrl, withTrailingSlash } from './urls'

// Server-only secrets (NOT NEXT_PUBLIC — the token must never reach the client).
const CF_API_TOKEN = process.env.CLOUDFLARE_API_TOKEN
const CF_ZONE_ID = process.env.CLOUDFLARE_ZONE_ID

// Cloudflare's purge-by-URL endpoint accepts at most 30 files per request.
const PURGE_BATCH_SIZE = 30

let warnedMissingConfig = false

/**
 * Best-effort purge of the Cloudflare edge cache for the given site paths.
 *
 * We edge-cache post/page HTML via a Cloudflare Cache Rule (respecting the
 * `s-maxage` Next emits). Next's `revalidatePath` only clears the *origin* ISR
 * cache, so without this the edge copy would stay stale until `s-maxage`
 * expires (up to an hour for posts). Calling this alongside the revalidate
 * helpers keeps publishes/edits instant on the public site too.
 *
 * Contract:
 *  - Fire-and-forget and fully swallowed — a failed purge must NEVER break a
 *    publish. (Safe on the long-lived `next start` server; the async work
 *    finishes on the event loop after the hook returns.)
 *  - No-ops cleanly when CLOUDFLARE_API_TOKEN / CLOUDFLARE_ZONE_ID are unset
 *    (local dev, preview branches) — the cache just falls back to time-based
 *    expiry there.
 *  - Skips Next route patterns like `/[slug]` (not real URLs; can't be purged
 *    by URL — those rely on `s-maxage` expiry).
 */
export function purgeCloudflarePaths(paths: string[]): void {
  if (!CF_API_TOKEN || !CF_ZONE_ID) {
    if (!warnedMissingConfig) {
      warnedMissingConfig = true
      console.warn(
        '[cf-purge] CLOUDFLARE_API_TOKEN/CLOUDFLARE_ZONE_ID not set — skipping edge purge (HTML falls back to s-maxage expiry)',
      )
    }
    return
  }

  // Build absolute, trailing-slash URLs that match the cached edge keys (the
  // site uses trailingSlash: true). Drop route patterns and dedupe.
  const urls = Array.from(
    new Set(
      paths
        .filter((path) => !path.includes('[') && path.startsWith('/'))
        .map((path) => absoluteUrl(withTrailingSlash(path))),
    ),
  )
  if (urls.length === 0) return

  void (async () => {
    try {
      for (let i = 0; i < urls.length; i += PURGE_BATCH_SIZE) {
        const batch = urls.slice(i, i + PURGE_BATCH_SIZE)
        const res = await fetch(
          `https://api.cloudflare.com/client/v4/zones/${CF_ZONE_ID}/purge_cache`,
          {
            method: 'POST',
            headers: {
              Authorization: `Bearer ${CF_API_TOKEN}`,
              'Content-Type': 'application/json',
            },
            body: JSON.stringify({ files: batch }),
          },
        )
        if (!res.ok) {
          const detail = await res.text().catch(() => '')
          console.warn(`[cf-purge] purge failed (${res.status}): ${detail.slice(0, 300)}`)
        }
      }
    } catch (error) {
      console.warn(
        `[cf-purge] purge error: ${error instanceof Error ? error.message : String(error)}`,
      )
    }
  })()
}
