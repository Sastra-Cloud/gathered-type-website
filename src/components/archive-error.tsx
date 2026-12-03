'use client'

import { message } from '@/i18n'

import Link from 'next/link'

type ArchiveErrorProps = {
  reset: () => void
}

export function ArchiveError({ reset }: ArchiveErrorProps) {
  return (
    <main className="editorial-shell mx-auto px-6 py-16">
      <div className="border-y border-border py-10 font-sans">
        <p className="text-xs font-semibold tracking-normal text-primary">{message('error')}</p>
        <h1 className="mt-3 text-3xl font-semibold text-foreground">{message('genericError')}</h1>
        <p className="mt-3 max-w-xl text-sm leading-relaxed text-muted-foreground">
          {message('archiveError')}
        </p>
        <div className="mt-6 flex flex-wrap gap-3">
          <button
            type="button"
            onClick={reset}
            className="rounded-sm bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground transition-colors hover:bg-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            {message('retry')}
          </button>
          <Link
            href="/"
            className="rounded-sm border border-border px-4 py-2 text-sm font-semibold text-foreground transition-colors hover:border-primary hover:text-primary"
          >
            {message('home')}
          </Link>
        </div>
      </div>
    </main>
  )
}
