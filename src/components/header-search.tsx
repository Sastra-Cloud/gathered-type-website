'use client'

import { message } from '@/i18n'

import { X } from 'lucide-react'
import Link from 'next/link'
import { FormEvent, useEffect, useId, useRef, useState } from 'react'

import { CdnImage as Image } from '@/components/cdn-image'
import { SearchIcon } from '@/components/editorial-icons'
import { formatDate } from '@/lib/utils'

type Suggestion = {
  categoryName?: string
  href: string
  image?: string
  imageAlt?: string
  publishedAt?: string
  title: string
}

// Inline so Khmer in the search input/results renders in the Content face
// (Roboto/Source Serif 4 have no Khmer glyphs — fallback chain works but
// applying Content first keeps the Khmer kerning consistent across browsers).
const contentFontStyle = { fontFamily: 'var(--font-content), sans-serif' } as const

function normalizeQuery(value: string) {
  return value.replace(/[\u200B-\u200D\uFEFF]/g, '').trim()
}

export function HeaderSearch() {
  const [open, setOpen] = useState(false)
  const [q, setQ] = useState('')
  const [loading, setLoading] = useState(false)
  const [suggestions, setSuggestions] = useState<Suggestion[]>([])
  const inputRef = useRef<HTMLInputElement>(null)
  const triggerRef = useRef<HTMLButtonElement>(null)
  const wrapperRef = useRef<HTMLDivElement>(null)
  const wasOpenRef = useRef(false)
  const listboxID = useId()
  const trimmedQuery = normalizeQuery(q)
  const canSuggest = trimmedQuery.length >= 2

  useEffect(() => {
    if (!open) {
      if (wasOpenRef.current) {
        wasOpenRef.current = false
        triggerRef.current?.focus()
      }
      return
    }

    wasOpenRef.current = true
    inputRef.current?.focus()
  }, [open])

  useEffect(() => {
    if (!open) return

    function handlePointerDown(event: PointerEvent) {
      const target = event.target
      if (target instanceof Node && wrapperRef.current?.contains(target)) return

      setOpen(false)
      setQ('')
    }

    document.addEventListener('pointerdown', handlePointerDown)

    return () => {
      document.removeEventListener('pointerdown', handlePointerDown)
    }
  }, [open])

  useEffect(() => {
    if (!open || !canSuggest) {
      setLoading(false)
      setSuggestions([])
      return
    }

    // Flip to loading synchronously the moment a query qualifies so the
    // 350ms debounce window doesn't flash the empty-state message before
    // the fetch has had a chance to run.
    setLoading(true)
    setSuggestions([])

    const controller = new AbortController()
    const timer = window.setTimeout(async () => {
      try {
        const response = await fetch(
          `/api/search-suggestions?q=${encodeURIComponent(trimmedQuery)}`,
          {
            signal: controller.signal,
          },
        )
        if (!response.ok) return

        const data = (await response.json()) as { suggestions?: Suggestion[] }
        setSuggestions(Array.isArray(data.suggestions) ? data.suggestions : [])
      } catch (error) {
        if ((error as DOMException).name !== 'AbortError') {
          setSuggestions([])
        }
      } finally {
        if (!controller.signal.aborted) {
          setLoading(false)
        }
      }
    }, 350)

    return () => {
      controller.abort()
      window.clearTimeout(timer)
    }
  }, [canSuggest, open, trimmedQuery])

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    if (!trimmedQuery) {
      event.preventDefault()
      return
    }
  }

  if (!open) {
    return (
      <button
        ref={triggerRef}
        type="button"
        className="inline-flex shrink-0 items-center gap-2 self-stretch px-4 transition-colors hover:bg-foreground/15 focus-visible:bg-foreground/15 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-foreground/80 lg:px-3"
        aria-expanded="false"
        aria-label={message('search')}
        onClick={() => setOpen(true)}
      >
        <SearchIcon className="size-5 lg:size-4" />
        <span className="hidden font-display text-[18px] font-normal tracking-normal lg:inline">
          {message('search')}
        </span>
      </button>
    )
  }

  return (
    <div ref={wrapperRef} className="relative flex items-center self-stretch">
      <form
        action="/search/"
        className="flex items-center gap-1.5"
        role="search"
        onSubmit={handleSubmit}
      >
        <label className="sr-only" htmlFor="header-search">
          {message('searchArticles')}
        </label>
        {/* Wrapper holds the leading icon inside the input so the search affordance
            sits with the typed glyphs instead of competing with a second submit
            button on the right. Enter still submits the form. */}
        <div className="relative">
          <SearchIcon
            className="pointer-events-none absolute start-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground/70"
            aria-hidden
          />
          <input
            ref={inputRef}
            id="header-search"
            name="q"
            value={q}
            onChange={(event) => setQ(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === 'Escape') {
                setOpen(false)
                setQ('')
              }
            }}
            role="combobox"
            aria-autocomplete="list"
            aria-controls={listboxID}
            aria-expanded={canSuggest}
            autoComplete="off"
            placeholder={message('searchPlaceholder')}
            style={contentFontStyle}
            className={`h-10 w-44 border border-primary-foreground/25 bg-background ps-9 pe-3 text-[15px] leading-none text-foreground shadow-sm outline-none placeholder:text-muted-foreground/70 focus:border-primary-foreground focus:ring-2 focus:ring-primary-foreground/40 sm:w-56 lg:w-64 xl:w-72 ${
              canSuggest ? 'rounded-t-md rounded-b-none' : 'rounded-md'
            }`}
          />
        </div>
        <button
          type="button"
          className="inline-flex size-10 shrink-0 items-center justify-center rounded-md text-primary-foreground transition-[background-color,transform] duration-150 hover:bg-foreground/15 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-foreground/80 active:scale-[0.96]"
          aria-label={message('closeSearch')}
          onClick={() => {
            setOpen(false)
            setQ('')
          }}
        >
          <X className="size-4" aria-hidden />
        </button>
      </form>

      {canSuggest && (
        <div
          id={listboxID}
          role="listbox"
          style={contentFontStyle}
          // On mobile the search affordance lives at the right edge of the
          // orange nav, so the dropdown anchors right (`right-0`) and grows
          // leftward to stay on-screen. From lg+ the dropdown sits under
          // the input itself (`left-0`) so its borders trace the input's
          // borders exactly. Negative top -1px closes the seam where the
          // input's bottom border would stack with the panel's top border.
          className="absolute end-0 top-full z-40 -mt-px w-[calc(100vw-1rem)] max-w-[26rem] overflow-hidden rounded-b-md border border-t-0 border-primary-foreground/25 bg-background text-foreground shadow-[0_18px_40px_-12px_rgba(0,0,0,0.35),0_8px_16px_-8px_rgba(0,0,0,0.2)] lg:start-0 lg:end-auto lg:w-[26rem] lg:max-w-[calc(100vw-2rem)]"
        >
          <div className="border-b border-border/40 bg-muted/40 px-4 py-2 font-label text-[11px] font-bold uppercase tracking-wide text-muted-foreground">
            {loading ? message('searching') : suggestions.length > 0 ? message('quickResults') : message('results')}
          </div>
          {!loading && suggestions.length > 0 && (
            <ul className="divide-y divide-border/40">
              {suggestions.map((suggestion) => (
                <li key={suggestion.href}>
                  <Link
                    href={suggestion.href}
                    role="option"
                    className="group flex items-stretch gap-3 px-3 py-2.5 transition-colors hover:bg-muted/60"
                    onClick={() => {
                      setOpen(false)
                      setQ('')
                    }}
                  >
                    <div className="relative aspect-[4/3] w-20 shrink-0 overflow-hidden rounded-md bg-muted ring-1 ring-black/10">
                      {suggestion.image ? (
                        <Image
                          src={suggestion.image}
                          alt={suggestion.imageAlt || ''}
                          fill
                          sizes="80px"
                          className="object-cover transition-transform duration-300 group-hover:scale-[1.04]"
                        />
                      ) : (
                        <div className="flex h-full w-full items-center justify-center text-muted-foreground/40">
                          <SearchIcon className="size-5" aria-hidden />
                        </div>
                      )}
                    </div>
                    <div className="min-w-0 flex-1 self-center">
                      {/* Latin-first stack — Roboto covers Latin glyphs
                          (so the trailing "?" / parens render in a clean
                          face that matches Content's tone), Khmer chars fall
                          through to Content per-glyph. Inline style is
                          required because the base layer forces every h1–h6
                          to var(--font-display) (Bayon for Khmer), which we
                          need to override here. (Was Poppins — dropped sitewide
                          to avoid its Devanagari subset loading for Khmer.) */}
                      <h3
                        className="line-clamp-2 text-[15px] leading-[1.45] text-foreground transition-colors group-hover:text-primary"
                        style={{
                          fontFamily:
                            'var(--font-roboto), var(--font-content), sans-serif',
                          // Roboto lands on 600 (semi-bold) for Latin glyphs —
                          // a touch lighter than full bold so the "?" and
                          // parentheses don't overpower the Khmer. Content only
                          // ships 400/700 so Khmer rounds to 700; that's still
                          // the right weight for the Khmer body face.
                          fontWeight: 600,
                        }}
                      >
                        {suggestion.title}
                      </h3>
                      {(suggestion.categoryName || suggestion.publishedAt) && (
                        <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 font-label text-[11px] font-bold uppercase tracking-wide text-muted-foreground">
                          {suggestion.categoryName && (
                            <span className="text-primary/85">{suggestion.categoryName}</span>
                          )}
                          {suggestion.categoryName && suggestion.publishedAt && (
                            <span aria-hidden className="text-muted-foreground/40">•</span>
                          )}
                          {suggestion.publishedAt && (
                            <time dateTime={suggestion.publishedAt}>
                              {formatDate(suggestion.publishedAt)}
                            </time>
                          )}
                        </div>
                      )}
                    </div>
                  </Link>
                </li>
              ))}
            </ul>
          )}
          {!loading && suggestions.length === 0 && (
            <p className="px-4 py-5 text-center text-[14px] text-muted-foreground">
              {message('noResults')}
            </p>
          )}
          {!loading && (
            <Link
              href={`/search/?q=${encodeURIComponent(trimmedQuery)}`}
              onClick={() => {
                setOpen(false)
                setQ('')
              }}
              className="group/all flex items-center justify-between border-t border-border/60 px-4 py-3 font-label text-[12px] font-bold uppercase tracking-wide text-primary transition-colors hover:bg-muted/60"
            >
              <span>
                {suggestions.length > 0 ? message('allResults') : message('advancedSearch')}
              </span>
              <span
                aria-hidden
                className="text-[18px] leading-none transition-transform duration-200 group-hover/all:translate-x-1"
              >
                →
              </span>
            </Link>
          )}
        </div>
      )}
    </div>
  )
}
