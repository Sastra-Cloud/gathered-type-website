'use client'

import { useField } from '@payloadcms/ui'
import React from 'react'

// Custom read-only Field for `social.results` — renders the per-platform posting
// status as a compact table of status pills instead of raw JSON. Styling lives
// in (payload)/custom.scss.

const PLATFORM_LABELS: Record<string, string> = {
  facebook: 'Facebook',
  telegram: 'Telegram',
}

// Map each status to a pill modifier class (posted/failed/pending get their own
// hue; skipped/disabled/unknown are neutral).
const PILL_MODIFIER: Record<string, string> = {
  posted: 'posted',
  failed: 'failed',
  pending: 'pending',
  skipped: 'neutral',
  disabled: 'neutral',
}

type Result = {
  status?: string
  id?: string
  permalink?: string
  error?: string
  note?: string
  postedAt?: string
}

// Hoisted once — constructing an Intl formatter is comparatively expensive, so
// we don't rebuild it per row per render. The locale AND timeZone are pinned so
// the server (SSR, UTC container) and the browser format the timestamp to the
// EXACT same string — `undefined` would resolve to each runtime's defaults and
// cause a hydration mismatch (React #418). Cambodia time matches the editors.
const TIME_FMT = new Intl.DateTimeFormat('en-US', {
  month: 'short',
  day: 'numeric',
  hour: 'numeric',
  minute: '2-digit',
  timeZone: 'Asia/Phnom_Penh',
})

function formatWhen(iso?: string): string {
  if (!iso) return ''
  const t = new Date(iso).getTime()
  if (!Number.isFinite(t)) return ''
  return TIME_FMT.format(t)
}

export function SocialResults() {
  const { value } = useField<Record<string, Result>>({ path: 'social.results' })
  const results = value && typeof value === 'object' ? value : {}
  const keys = ['facebook', 'telegram']
  const hasAny = keys.some((k) => results[k]?.status)

  return (
    <div style={{ marginBottom: '1.5rem' }}>
      <div className="admin-field-heading">Posting status</div>
      {!hasAny ? (
        <p className="share-image-help">
          Not posted yet. Posting runs automatically when the post is published.
        </p>
      ) : (
        <table className="social-results">
          <tbody>
            {keys.map((key) => {
              const r = results[key]
              const status = r?.status ?? '—'
              const modifier = PILL_MODIFIER[status] ?? 'neutral'
              const when = formatWhen(r?.postedAt)
              return (
                <tr key={key} className="social-results__row">
                  <td className="social-results__platform">{PLATFORM_LABELS[key]}</td>
                  <td>
                    <span className={`status-pill status-pill--${modifier}`}>
                      <span className="status-pill__dot" />
                      {status}
                    </span>
                  </td>
                  <td>
                    {r?.permalink ? (
                      <a
                        href={r.permalink}
                        target="_blank"
                        rel="noreferrer"
                        className="social-results__link"
                      >
                        view post
                      </a>
                    ) : null}
                    {r?.error ? <span className="social-results__error">{r.error}</span> : null}
                    {r?.note ? <span className="social-results__note">{r.note}</span> : null}
                  </td>
                  <td className="social-results__time">{when}</td>
                </tr>
              )
            })}
          </tbody>
        </table>
      )}
    </div>
  )
}
