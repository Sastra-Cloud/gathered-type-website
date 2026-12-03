'use client'

import { message } from '@/i18n'

import { useCallback, useEffect, useRef, useState } from 'react'

import { BookCard } from './book-card'
import type { Book, BookList } from '@/lib/books/types'

type Props = {
  initialPage?: number
  pageCount: number
  pageSize: number
}

const ROMAN: Record<number, string> = {
  1: 'I',
  2: 'II',
  3: 'III',
  4: 'IV',
  5: 'V',
  6: 'VI',
  7: 'VII',
  8: 'VIII',
  9: 'IX',
  10: 'X',
}

function romanNumeral(n: number) {
  if (ROMAN[n]) return ROMAN[n]
  // Beyond 10 stay readable; fine to fall back to digits.
  return String(n)
}

export function BooksInfiniteGrid({ initialPage = 1, pageCount, pageSize }: Props) {
  const [batches, setBatches] = useState<Book[][]>([])
  const [nextPage, setNextPage] = useState(initialPage + 1)
  const [isLoading, setIsLoading] = useState(false)
  const [error, setError] = useState<null | string>(null)
  const sentinelRef = useRef<HTMLDivElement>(null)

  const hasMore = nextPage <= pageCount

  const loadNext = useCallback(async () => {
    if (isLoading || !hasMore) return
    setIsLoading(true)
    setError(null)
    try {
      const response = await fetch(
        `/api/books/list/?page=${nextPage}&pageSize=${pageSize}`,
        { headers: { Accept: 'application/json' } },
      )
      if (!response.ok) throw new Error(`HTTP ${response.status}`)
      const payload = (await response.json()) as BookList
      const books = payload.data || []
      setBatches((current) => [...current, books])
      setNextPage((current) => current + 1)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'unknown')
    } finally {
      setIsLoading(false)
    }
  }, [hasMore, isLoading, nextPage, pageSize])

  useEffect(() => {
    if (!hasMore) return
    const node = sentinelRef.current
    if (!node) return
    if (typeof IntersectionObserver === 'undefined') return

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            void loadNext()
            break
          }
        }
      },
      { rootMargin: '320px 0px' },
    )
    observer.observe(node)
    return () => observer.disconnect()
  }, [hasMore, loadNext])

  if (pageCount <= 1) return null

  return (
    <>
      {batches.map((batch, index) => {
        const pageNumber = initialPage + index + 1
        if (batch.length === 0) return null
        return (
          <div
            key={pageNumber}
            className="mt-12 grid grid-cols-2 gap-x-6 gap-y-12 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 xl:gap-x-8 2xl:gap-x-10"
          >
            {batch.map((book) => (
              <BookCard key={book.documentId} book={book} />
            ))}
          </div>
        )
      })}

      {hasMore ? (
        <div
          ref={sentinelRef}
          className="mt-12 flex flex-col items-center gap-4"
          aria-live="polite"
        >
          {error ? (
            <p className="font-sans text-sm text-muted-foreground">
              {message('moreBooksError')}
            </p>
          ) : null}
          <button
            type="button"
            onClick={() => void loadNext()}
            disabled={isLoading}
            className="inline-flex items-center gap-3 border border-foreground/15 px-6 py-3 font-label text-[0.95rem] text-foreground transition-colors hover:border-primary hover:text-primary disabled:cursor-default disabled:opacity-60"
          >
            {isLoading ? (
              <>
                <span
                  aria-hidden
                  className="size-2 animate-pulse rounded-full bg-primary"
                />
                {message('loading')}
              </>
            ) : (
              <>{message('loadMore')}</>
            )}
          </button>
          <p className="font-sans text-[0.75rem] uppercase tracking-[0.18em] text-muted-foreground/60 tabular">
            {romanNumeral(initialPage)}{batches.length > 0 ? `–${romanNumeral(initialPage + batches.length)}` : ''} / {romanNumeral(pageCount)}
          </p>
        </div>
      ) : batches.length > 0 ? (
        <p className="mt-12 text-center font-label text-[0.9rem] text-muted-foreground/60">
          {message('endOfResults')}
        </p>
      ) : null}
    </>
  )
}
