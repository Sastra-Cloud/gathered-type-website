import { message } from '@/i18n'
import Link from 'next/link'

import type { StrapiPagination } from '@/lib/books/types'

function pageHref(basePath: string, page: number, params?: Record<string, string>) {
  const query = new URLSearchParams(params)
  if (page > 1) query.set('page', String(page))
  const qs = query.toString()
  return qs ? `${basePath}?${qs}` : basePath
}

export function BookPagination({
  basePath,
  params,
  pagination,
}: {
  basePath: string
  params?: Record<string, string>
  pagination: StrapiPagination
}) {
  if (pagination.pageCount <= 1) return null

  const page = pagination.page
  const previous = page > 1 ? page - 1 : null
  const next = page < pagination.pageCount ? page + 1 : null

  return (
    <nav
      className="mt-12 flex flex-wrap items-center justify-between gap-3 border-t border-border/70 pt-6 font-sans text-sm"
      aria-label={message('bookPagination')}
    >
      {previous ? (
        <Link
          href={pageHref(basePath, previous, params)}
          className="border border-border px-4 py-2 transition-colors hover:border-primary hover:text-primary"
        >
          {message('previous')}
        </Link>
      ) : (
        <span />
      )}
      <span className="text-muted-foreground">
        {message('page')} {page} / {pagination.pageCount}
      </span>
      {next ? (
        <Link
          href={pageHref(basePath, next, params)}
          className="border border-border px-4 py-2 transition-colors hover:border-primary hover:text-primary"
        >
          {message('next')}
        </Link>
      ) : (
        <span />
      )}
    </nav>
  )
}
