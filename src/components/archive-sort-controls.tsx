import { message } from '@/i18n'
import Link from 'next/link'

import { archivePagePath } from '@/lib/urls'

type ArchiveSortControlsProps = {
  basePath: string
  sort: ArchiveSort
}

export type ArchiveSort = 'comments' | 'newest' | 'oldest' | 'views'

export function normalizeArchiveSort(value: string | undefined) {
  if (value === 'oldest' || value === 'views' || value === 'comments') return value
  return 'newest'
}

export function archiveHref({
  basePath,
  page,
  sort,
}: {
  basePath: string
  page?: number
  sort: ArchiveSort
}) {
  const params = new URLSearchParams()

  if (sort !== 'newest') params.set('sort', sort)

  const query = params.toString()
  const path = archivePagePath(basePath, page || 1)
  return query ? `${path}?${query}` : path
}

export function ArchiveSortControls({ basePath, sort }: ArchiveSortControlsProps) {
  const items = [
    { label: message('newest'), value: 'newest' },
    { label: message('oldest'), value: 'oldest' },
    { label: message('mostViewed'), value: 'views' },
    { label: message('mostCommented'), value: 'comments' },
  ] satisfies Array<{ label: string; value: ArchiveSort }>

  return (
    <nav className="mt-6 flex flex-wrap items-center gap-2 font-sans text-sm" aria-label={message('sort')}>
      <span className="mr-1 text-muted-foreground">{message('sort')}</span>
      {items.map((item) => {
        const active = sort === item.value

        return (
          <Link
            key={item.value}
            href={archiveHref({ basePath, sort: item.value })}
            className={
              active
                ? 'rounded bg-primary px-3 py-1.5 font-semibold text-primary-foreground'
                : 'rounded border border-foreground/15 px-3 py-1.5 text-muted-foreground transition-colors hover:border-primary hover:text-foreground'
            }
            aria-current={active ? 'page' : undefined}
          >
            {item.label}
          </Link>
        )
      })}
    </nav>
  )
}
