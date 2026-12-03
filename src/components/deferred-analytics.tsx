'use client'

import { GoogleAnalytics } from '@next/third-parties/google'
import { useEffect, useState } from 'react'

/**
 * Mounts Google Analytics only after the page is idle or the user first
 * interacts — never during the initial critical path.
 *
 * Rendering `@next/third-parties`' `<GoogleAnalytics>` directly in the layout
 * makes Next emit a high-priority `<link rel=preload as=script>` for gtag.js
 * (~143KB). On throttled mobile that preload competes with the LCP hero image
 * for bandwidth before the user can even see anything. GA isn't needed until
 * after the page is usable, so we delay mounting the whole thing until after
 * LCP. The initial `page_view` still fires when `<GoogleAnalytics>` mounts, and
 * route-change pageviews work exactly as before — we've only moved the load off
 * the critical path.
 *
 * Trade-off: sessions that bounce within the idle/timeout window before any
 * interaction won't be counted. The 5s idle cap keeps that window small.
 */
export function DeferredAnalytics({ gaId }: { gaId: string }) {
  const [ready, setReady] = useState(false)

  useEffect(() => {
    if (ready) return

    let done = false
    const start = () => {
      if (done) return
      done = true
      setReady(true)
    }

    // Load on the first sign of engagement…
    const events = ['pointerdown', 'keydown', 'scroll', 'touchstart'] as const
    events.forEach((event) =>
      window.addEventListener(event, start, { once: true, passive: true }),
    )

    // …or once the main thread goes idle, with a hard cap so analytics always
    // loads even on a page the user never touches.
    const supportsIdle = typeof window.requestIdleCallback === 'function'
    const idleHandle = supportsIdle
      ? window.requestIdleCallback(start, { timeout: 5000 })
      : window.setTimeout(start, 3000)

    return () => {
      events.forEach((event) => window.removeEventListener(event, start))
      if (supportsIdle) {
        window.cancelIdleCallback(idleHandle as number)
      } else {
        window.clearTimeout(idleHandle as number)
      }
    }
  }, [ready])

  if (!ready) return null
  return <GoogleAnalytics gaId={gaId} />
}
