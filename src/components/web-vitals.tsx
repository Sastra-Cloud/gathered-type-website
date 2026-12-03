'use client'

import { useReportWebVitals } from 'next/web-vitals'

type GtagWindow = Window & { gtag?: (...args: unknown[]) => void }

type LcpAttribution = {
  element?: unknown
  elementRenderDelay?: unknown
  resourceLoadDelay?: unknown
  resourceLoadDuration?: unknown
  timeToFirstByte?: unknown
  url?: unknown
}

function stringParam(value: unknown, maxLength = 120): string | undefined {
  return typeof value === 'string' ? value.slice(0, maxLength) : undefined
}

function numberParam(value: unknown): number | undefined {
  return typeof value === 'number' && Number.isFinite(value) ? Math.round(value) : undefined
}

function sendToGa(name: string, params: Record<string, unknown>): boolean {
  const gtag = (window as GtagWindow).gtag
  if (typeof gtag !== 'function') return false
  gtag('event', name, params)
  return true
}

/**
 * Reports real-user Core Web Vitals (LCP, INP, CLS, FCP, TTFB) to GA4.
 *
 * CrUX field data needs a lot of traffic and lags ~28 days; this gives us our
 * own real-user numbers immediately, per page. Read them in GA4 under
 * Reports/Explore by event name (LCP/INP/CLS) — register `metric_rating` as a
 * custom dimension to bucket good/needs-improvement/poor.
 *
 * GA itself is mounted lazily (see DeferredAnalytics), so `gtag` may not exist
 * yet when an early metric (TTFB/FCP) fires. We try once, then retry on an
 * interval until gtag loads. Most CWV (LCP/CLS/INP) finalize on pagehide, by
 * which point GA has loaded, so the retry rarely runs.
 */
export function WebVitals() {
  useReportWebVitals((metric) => {
    const params: Record<string, unknown> = {
      // GA4 event value must be an integer; CLS is unitless so scale it up.
      value: Math.round(metric.name === 'CLS' ? metric.value * 1000 : metric.value),
      metric_id: metric.id,
      metric_value: metric.value,
      metric_rating: metric.rating, // 'good' | 'needs-improvement' | 'poor'
      metric_navigation_type: metric.navigationType,
    }

    if (metric.name === 'LCP') {
      const attribution = (metric as { attribution?: LcpAttribution }).attribution
      const element = stringParam(attribution?.element)
      const url = stringParam(attribution?.url, 220)
      const timeToFirstByte = numberParam(attribution?.timeToFirstByte)
      const resourceLoadDelay = numberParam(attribution?.resourceLoadDelay)
      const resourceLoadDuration = numberParam(attribution?.resourceLoadDuration)
      const elementRenderDelay = numberParam(attribution?.elementRenderDelay)

      if (element) params.lcp_element = element
      if (url) params.lcp_url = url
      if (timeToFirstByte != null) params.lcp_ttfb = timeToFirstByte
      if (resourceLoadDelay != null) params.lcp_resource_delay = resourceLoadDelay
      if (resourceLoadDuration != null) params.lcp_resource_duration = resourceLoadDuration
      if (elementRenderDelay != null) params.lcp_render_delay = elementRenderDelay
    }

    if (sendToGa(metric.name, params)) return

    let tries = 0
    const timer = window.setInterval(() => {
      if (sendToGa(metric.name, params) || (tries += 1) >= 20) {
        window.clearInterval(timer)
      }
    }, 1000)
  })

  return null
}
