import { contentLocale } from '../i18n/locale'
import { sql } from '@payloadcms/db-postgres'
import type { Payload } from 'payload'

type SQL = ReturnType<typeof sql>

// U+200B (zero-width space) — Khmer editors and IMEs sprinkle these between
// "words" to support line-breaking, but they break naive substring search
// because the user's query never contains them.
const ZWSP = '​'
const ZERO_WIDTH_RE = /[\u200b-\u200d\u2060\ufeff\u00ad]/g
const SPACE_OR_ZWSP_RE = /[\s\u200b-\u200d\u2060\ufeff]+/
// Not global, so `.test` keeps no state between calls.
const HAS_ZERO_WIDTH_RE = /[\u200b-\u200d\u2060\ufeff\u00ad]/

export const KHMER_QUERY_MAX_LEN = 120

/** Strip zero-width characters (and soft hyphens) from a string. */
export function normalizeKhmer(value: string | null | undefined): string {
  if (!value) return ''
  return value.replace(ZERO_WIDTH_RE, '')
}

const COENG_DA_RE = /\u17d2\u178a/g

/**
 * What search compares: `normalizeKhmer`, with subscript ដ written as subscript ត. The two look
 * the same in most fonts and are typed either way; the database's `normalize_khmer_search` does the
 * same. Both are two code points, so positions in the key line up with the displayed text.
 */
export function searchKeyKhmer(value: string | null | undefined): string {
  return normalizeKhmer(value).replace(COENG_DA_RE, '\u17d2\u178f')
}

/** Tier 2 split: spaces *and* ZWSPs are word boundaries. */
export function splitOnSpacesAndZwsp(value: string): string[] {
  return value.split(SPACE_OR_ZWSP_RE).filter(Boolean)
}

/**
 * Tier 3 segmentation: let ICU guess word boundaries inside a continuous
 * Khmer string. Falls back to whitespace+ZWSP split if Intl.Segmenter or ICU
 * data for `km` is missing at runtime.
 */
export function segmentKhmer(value: string, locale = 'km'): string[] {
  const cleaned = normalizeKhmer(value)
  if (!cleaned) return []

  const SegmenterCtor = (Intl as unknown as { Segmenter?: typeof Intl.Segmenter }).Segmenter
  if (!SegmenterCtor) return splitOnSpacesAndZwsp(value)

  try {
    const seg = new SegmenterCtor(locale, { granularity: 'word' })
    return Array.from(seg.segment(cleaned))
      .map((s) => s.segment.trim())
      .filter((s) => s.length > 0 && !HAS_ZERO_WIDTH_RE.test(s))
  } catch {
    return splitOnSpacesAndZwsp(value)
  }
}

export type KhmerSearchOptions = {
  /** Posts table name in Postgres. Defaults to `posts`. */
  table?: string
  /** Columns to search across (OR within a tier). Must be safe identifiers. */
  columns?: string[]
  /** SQL fragment ANDed into every WHERE clause. Use it for status/date gating. */
  baseWhere?: SQL
  /** Maximum IDs to return per tier. */
  limit?: number
  /** Pagination offset. */
  offset?: number
  /** ORDER BY fragment, e.g. sql`published_at DESC NULLS LAST, id DESC`. */
  orderBy?: SQL
}

export type KhmerSearchResult = {
  ids: number[]
  total: number
  /** Which tier produced the hits. 0 = no query / no hits. */
  tier: 0 | 1 | 2 | 3
  /**
   * The exact substrings the SQL matched against — caller can pass these to
   * `buildHighlightSnippet` / `<HighlightedText>` to mark them in the UI.
   * All tokens are already ZWSP-stripped.
   */
  tokens: string[]
}

const DEFAULT_TABLE = 'posts'
const DEFAULT_COLUMNS = ['title', 'excerpt']
const DEFAULT_LIMIT = 10

const SAFE_IDENT = /^[a-z_][a-z0-9_]*$/i

function assertSafeIdent(name: string, kind: string) {
  if (!SAFE_IDENT.test(name)) {
    throw new Error(`Unsafe ${kind} identifier passed to khmerSearch: ${name}`)
  }
}

function joinWith(parts: SQL[], glue: 'AND' | 'OR'): SQL {
  return parts.reduce((acc, cur, i) =>
    i === 0 ? cur : sql`(${acc}) ${sql.raw(glue)} (${cur})`,
  )
}

function buildTokenCondition(columns: string[], pattern: string): SQL {
  const orParts = columns.map(
    (col) => sql`normalize_khmer_search(${sql.raw(`"${col}"`)}) ILIKE ${pattern}`,
  )
  return joinWith(orParts, 'OR')
}

/** A literal ILIKE pattern: `%`, `_` and backslashes in the query match themselves. */
function wrapLike(value: string) {
  return `%${value.replace(/[\\%_]/g, '\\$&')}%`
}

async function runTier(
  payload: Payload,
  table: string,
  whereExpr: SQL,
  baseWhere: SQL | undefined,
  limit: number,
  offset: number,
  orderBy: SQL,
): Promise<{ ids: number[]; total: number }> {
  const tableIdent = sql.raw(`"${table}"`)
  const fullWhere: SQL = baseWhere ? sql`(${baseWhere}) AND (${whereExpr})` : whereExpr

  // Drizzle handle is exposed by the postgres adapter at runtime.
  const drizzle = (payload.db as unknown as {
    drizzle: { execute: (q: SQL) => Promise<{ rows: Array<Record<string, unknown>> }> }
  }).drizzle

  const idResult = await drizzle.execute(sql`
    SELECT id FROM ${tableIdent}
    WHERE ${fullWhere}
    ORDER BY ${orderBy}
    LIMIT ${limit} OFFSET ${offset}
  `)

  const ids = idResult.rows
    .map((r) => Number((r as { id: number | string }).id))
    .filter((n) => Number.isFinite(n))

  if (ids.length === 0) {
    return { ids: [], total: 0 }
  }

  const countResult = await drizzle.execute(sql`
    SELECT COUNT(*)::int AS count FROM ${tableIdent}
    WHERE ${fullWhere}
  `)

  const total = Number(
    (countResult.rows[0] as { count: number | string } | undefined)?.count ?? 0,
  )

  return { ids, total }
}

/**
 * Run the three-tier Khmer search cascade and return matching row IDs in
 * relevance order. Hydrate via `payload.find({ where: { id: { in } }})` to
 * keep access control and relations intact, then re-order with `orderByIds`.
 */
export async function khmerSearch(
  payload: Payload,
  rawQuery: string,
  options: KhmerSearchOptions = {},
): Promise<KhmerSearchResult> {
  const table = options.table ?? DEFAULT_TABLE
  const columns = options.columns ?? DEFAULT_COLUMNS
  const limit = options.limit ?? DEFAULT_LIMIT
  const offset = options.offset ?? 0
  const orderBy = options.orderBy ?? sql`id DESC`

  assertSafeIdent(table, 'table')
  columns.forEach((c) => assertSafeIdent(c, 'column'))

  const cleanedQuery = searchKeyKhmer(rawQuery).slice(0, KHMER_QUERY_MAX_LEN)
  if (cleanedQuery.length === 0) {
    return { ids: [], total: 0, tier: 0, tokens: [] }
  }

  // Tier 1 — phrase match against the normalized text.
  const tier1 = await runTier(
    payload,
    table,
    buildTokenCondition(columns, wrapLike(cleanedQuery)),
    options.baseWhere,
    limit,
    offset,
    orderBy,
  )
  if (tier1.ids.length > 0) return { ...tier1, tier: 1, tokens: [cleanedQuery] }

  // Tier 2 — split on whitespace AND ZWSP. AND across tokens, OR across columns.
  const splitTokens = splitOnSpacesAndZwsp(rawQuery)
    .map((t) => searchKeyKhmer(t))
    .filter(Boolean)
  if (splitTokens.length > 1) {
    const where = joinWith(
      splitTokens.map((t) => buildTokenCondition(columns, wrapLike(t))),
      'AND',
    )
    const tier2 = await runTier(payload, table, where, options.baseWhere, limit, offset, orderBy)
    if (tier2.ids.length > 0) return { ...tier2, tier: 2, tokens: splitTokens }
  }

  // Tier 3 — let ICU guess where the words are inside the original query.
  const segments = segmentKhmer(rawQuery, contentLocale.tag).map((t) => searchKeyKhmer(t)).filter(Boolean)
  if (segments.length > 1) {
    const where = joinWith(
      segments.map((t) => buildTokenCondition(columns, wrapLike(t))),
      'AND',
    )
    const tier3 = await runTier(payload, table, where, options.baseWhere, limit, offset, orderBy)
    if (tier3.ids.length > 0) return { ...tier3, tier: 3, tokens: segments }
  }

  return { ids: [], total: 0, tier: 0, tokens: [] }
}

export type SnippetPart = {
  text: string
  match: boolean
}

export type BuildSnippetOptions = {
  /** Maximum visible characters in the snippet (excluding ellipses). */
  maxLen?: number
  /** Characters of context to keep before the first match. */
  lead?: number
}

const ELLIPSIS = '…'

function escapeForRegex(value: string) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

/**
 * Khmer Aksara (orthographic syllable) safety:
 *   base = consonant or independent vowel (U+1780–U+17B5)
 *   coeng = U+17D2 — invisible stacker; the consonant after it is a subscript
 *   dependent signs = U+17B6–U+17DD (vowels, anusvara, niqahit, reahmuk, …)
 *
 * A snippet must never start (or end) such that any of those dependent pieces
 * is orphaned from its base. V8's `Intl.Segmenter('km', 'grapheme')` does not
 * implement UAX #29 GB9c (Indic conjunct) for Khmer at the time of writing —
 * it splits `ព្រះ` into `ព្` + `រះ` — so we roll our own boundary check.
 */
function isInvalidKhmerStart(text: string, idx: number): boolean {
  if (idx <= 0 || idx >= text.length) return false
  const code = text.charCodeAt(idx)
  // Coeng itself, or any dependent vowel / sign (U+17B6–U+17DD except coeng,
  // which falls in the same range as U+17D2).
  if (code === 0x17d2) return true
  if (code >= 0x17b6 && code <= 0x17dd && code !== 0x17d2) return true
  // A base consonant that follows a coeng is the second half of a subscript
  // pair — its base is on the other side of the cut.
  if (text.charCodeAt(idx - 1) === 0x17d2) return true
  return false
}

/** Walk forward (snippet start) or backward (snippet end) until idx lands on a valid Khmer cluster boundary. */
function snapToKhmerBoundary(text: string, idx: number, dir: 'forward' | 'backward'): number {
  const step = dir === 'forward' ? 1 : -1
  let i = Math.max(0, Math.min(idx, text.length))
  // Cap iterations at a small number; one Aksara is rarely >6 code points.
  for (let guard = 0; guard < 12; guard++) {
    if (!isInvalidKhmerStart(text, i)) return i
    i += step
    if (i < 0 || i > text.length) return Math.max(0, Math.min(idx, text.length))
  }
  return Math.max(0, Math.min(idx, text.length))
}

function dedupeTokens(tokens: string[]): string[] {
  const seen = new Set<string>()
  const out: string[] = []
  for (const t of tokens) {
    const key = t.toLocaleLowerCase()
    if (!key || seen.has(key)) continue
    seen.add(key)
    out.push(t)
  }
  // Longest first so 'ព្រះបន្ទូល' wins over 'ព្រះ' when both match the same span.
  return out.sort((a, b) => b.length - a.length)
}

/**
 * Pick a window around the first place any token appears, and return the
 * window as alternating { text, match } parts. Ideal for rendering as
 * `parts.map(p => p.match ? <mark>{p.text}</mark> : p.text)`.
 *
 * Operates on ZWSP-stripped text so substring math lines up with the user's
 * (also ZWSP-stripped) query. The returned snippet is the cleaned form —
 * acceptable because ZWSPs are invisible and a one-line preview doesn't need
 * Khmer line-break opportunities.
 */
export function buildHighlightSnippet(
  text: string | null | undefined,
  tokens: string[],
  options: BuildSnippetOptions = {},
): SnippetPart[] {
  const maxLen = options.maxLen ?? 160
  const lead = options.lead ?? 24

  const cleaned = normalizeKhmer(text)
  if (!cleaned) return []

  const dedup = dedupeTokens(tokens.map((t) => searchKeyKhmer(t)))
  if (dedup.length === 0) {
    // Caller wants an unhighlighted preview — just return the head.
    const head = cleaned.length > maxLen ? cleaned.slice(0, maxLen) + ELLIPSIS : cleaned
    return [{ text: head, match: false }]
  }

  // Find matches in the search-key form, which has the same length as `cleaned`.
  const key = searchKeyKhmer(cleaned)
  const lower = key.toLocaleLowerCase()
  let earliest = -1
  let earliestLen = 0
  for (const token of dedup) {
    const idx = lower.indexOf(token.toLocaleLowerCase())
    if (idx >= 0 && (earliest < 0 || idx < earliest)) {
      earliest = idx
      earliestLen = token.length
    }
  }

  // Token didn't actually appear (e.g. match was in a column we didn't pass).
  // Return a clean head so the UI still shows context — without highlights.
  if (earliest < 0) {
    const headEnd = snapToKhmerBoundary(cleaned, Math.min(cleaned.length, maxLen), 'backward')
    const head = headEnd < cleaned.length ? cleaned.slice(0, headEnd) + ELLIPSIS : cleaned
    return [{ text: head, match: false }]
  }

  let start = Math.max(0, earliest - lead)
  let end = Math.min(cleaned.length, start + maxLen)
  if (end - start < maxLen) {
    start = Math.max(0, end - maxLen)
  }

  // Snap to Khmer Aksara boundaries so we never orphan a coeng or vowel sign.
  start = snapToKhmerBoundary(cleaned, start, 'forward')
  end = snapToKhmerBoundary(cleaned, end, 'backward')
  // Don't let snapping eat the match itself — extend forward past the match
  // to the next clean boundary if we cut into it.
  const matchEnd = earliest + earliestLen
  if (end < matchEnd) {
    end = snapToKhmerBoundary(cleaned, Math.min(cleaned.length, matchEnd), 'forward')
  }
  // Same for start (only relevant if `lead` is 0 and the match begins after
  // a dependent sign — pathological but cheap to guard).
  if (start > earliest) {
    start = snapToKhmerBoundary(cleaned, earliest, 'backward')
  }

  const window = cleaned.slice(start, end)
  const windowKey = key.slice(start, end)
  const hasPrefix = start > 0
  const hasSuffix = end < cleaned.length

  // Build a regex that matches any token (case-insensitive).
  const pattern = new RegExp(dedup.map(escapeForRegex).join('|'), 'giu')

  const parts: SnippetPart[] = []
  if (hasPrefix) parts.push({ text: ELLIPSIS, match: false })

  let cursor = 0
  for (const m of windowKey.matchAll(pattern)) {
    const idx = m.index ?? 0
    if (idx > cursor) {
      parts.push({ text: window.slice(cursor, idx), match: false })
    }
    parts.push({ text: window.slice(idx, idx + m[0].length), match: true })
    cursor = idx + m[0].length
  }
  if (cursor < window.length) {
    parts.push({ text: window.slice(cursor), match: false })
  }

  if (hasSuffix) parts.push({ text: ELLIPSIS, match: false })

  // Collapse adjacent same-flag parts (mostly cosmetic for the JSX output).
  const merged: SnippetPart[] = []
  for (const part of parts) {
    if (!part.text) continue
    const last = merged[merged.length - 1]
    if (last && last.match === part.match) {
      last.text += part.text
    } else {
      merged.push({ ...part })
    }
  }
  return merged
}

/** Re-order hydrated docs to match the SQL result order. */
export function orderByIds<T extends { id: number | string }>(docs: T[], ids: number[]): T[] {
  const byId = new Map<number, T>()
  for (const d of docs) {
    byId.set(Number(d.id), d)
  }
  return ids.map((id) => byId.get(id)).filter((d): d is T => Boolean(d))
}

export { ZWSP }
