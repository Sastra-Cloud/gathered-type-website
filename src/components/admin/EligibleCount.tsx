'use client'

import { useFormFields } from '@payloadcms/ui'
import React, { useEffect, useState } from 'react'

// Custom Description for the campaign's `categories` field: the normal help
// text PLUS a live "N eligible articles" count for the current categories +
// min-age selection. Rendering it as the field's Description keeps it INSIDE the
// Categories field (grouped with it, cleanly separated from the next field)
// instead of floating as its own block. Watches just those two fields (so it
// only re-renders when they change), debounces, and asks the shared
// /api/evergreen/eligible-count endpoint — the SAME pool query selection uses,
// so the number shown is the number that actually rotates. A post in several of
// the chosen categories is counted once.

const HELP =
  'Only published articles in these categories are eligible. Leave blank to draw from every category. (An article in several of these counts — and posts — only once.)'

const NUM = new Intl.NumberFormat('en-US')

// hasMany relationship (single relationTo) → array of ids; be liberal about the
// in-form shape (number, numeric string, or {value}/{id} object).
function toIds(value: unknown): number[] {
  if (!Array.isArray(value)) return []
  const out: number[] = []
  for (const v of value) {
    let n: number | null = null
    if (typeof v === 'number') n = v
    else if (typeof v === 'string' && v.trim() !== '') n = Number(v)
    else if (v && typeof v === 'object') {
      const raw = (v as { value?: unknown; id?: unknown }).value ?? (v as { id?: unknown }).id
      if (typeof raw === 'number') n = raw
      else if (typeof raw === 'string') n = Number(raw)
    }
    if (n != null && Number.isInteger(n) && n > 0) out.push(n)
  }
  return out
}

type State = { count: number | null; loading: boolean; error: boolean }

export function EligibleCount() {
  const { categories, minAgeDays } = useFormFields(([fields]) => ({
    categories: fields?.categories?.value,
    minAgeDays: fields?.minAgeDays?.value,
  }))

  const catKey = toIds(categories)
    .sort((a, b) => a - b)
    .join(',')
  const minAge =
    typeof minAgeDays === 'number'
      ? String(minAgeDays)
      : typeof minAgeDays === 'string'
        ? minAgeDays.trim()
        : ''

  const [state, setState] = useState<State>({ count: null, loading: true, error: false })

  useEffect(() => {
    let cancelled = false
    setState((s) => ({ ...s, loading: true, error: false }))
    const t = setTimeout(() => {
      const params = new URLSearchParams()
      if (catKey) params.set('categories', catKey)
      if (minAge !== '') params.set('minAgeDays', minAge)
      fetch(`/api/evergreen/eligible-count/?${params.toString()}`, { credentials: 'same-origin' })
        .then((res) => {
          if (!res.ok) throw new Error(String(res.status))
          return res.json()
        })
        .then((data: { count?: number }) => {
          if (!cancelled) setState({ count: data.count ?? 0, loading: false, error: false })
        })
        .catch(() => {
          if (!cancelled) setState((s) => ({ count: s.count, loading: false, error: true }))
        })
    }, 350)
    return () => {
      cancelled = true
      clearTimeout(t)
    }
  }, [catKey, minAge])

  const isZero = state.count === 0 && !state.loading
  const dotClass = state.error
    ? 'is-error'
    : state.count == null || state.loading
      ? 'is-loading'
      : isZero
        ? 'is-zero'
        : 'is-ok'

  return (
    <div className="evergreen-eligible-wrap">
      <div className="field-description evergreen-eligible__help">{HELP}</div>
      <div className="evergreen-eligible" aria-live="polite">
        <span className={`evergreen-eligible__dot ${dotClass}`} />
        <span className="evergreen-eligible__text">
        {state.error && state.count == null ? (
          "Couldn't load the eligible count."
        ) : state.count == null ? (
          'Counting eligible articles…'
        ) : isZero ? (
          'No eligible articles yet — add categories or lower the min age.'
        ) : (
          <>
            <strong className="evergreen-eligible__n tabular-nums">{NUM.format(state.count)}</strong>{' '}
            eligible {state.count === 1 ? 'article' : 'articles'} in rotation
            {state.loading ? <span className="evergreen-eligible__updating"> · updating…</span> : null}
          </>
        )}
        </span>
      </div>
    </div>
  )
}
