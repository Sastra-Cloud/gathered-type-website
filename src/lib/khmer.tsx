import { Fragment, type ReactNode } from 'react'

/**
 * Wraps « and » (U+00AB / U+00BB) Khmer quotation marks in a span with
 * the `.khmer-quote` class so they render smaller and slightly raised —
 * Content's Latin guillemet glyphs are very heavy at body weight without
 * this treatment. Mirrors the Lexical converter behavior used in
 * post-content.tsx, but for static-string fields like post.title.
 */
export function withKhmerQuotes(text: null | string | undefined): ReactNode {
  if (!text) return null
  if (!text.includes('«') && !text.includes('»')) return text
  return text.split(/(«|»)/).map((part, i) =>
    part === '«' || part === '»' ? (
      <span key={i} className="khmer-quote">
        {part}
      </span>
    ) : (
      <Fragment key={i}>{part}</Fragment>
    ),
  )
}
