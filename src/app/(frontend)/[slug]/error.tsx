'use client'

import { message } from '@/i18n'

import Link from 'next/link'

export default function Error({ reset }: { error: Error; reset: () => void }) {
  return (
    <main className="editorial-shell mx-auto px-6 py-16">
      <div className="border-y border-border py-10 font-sans">
        <p className="text-xs font-semibold tracking-normal text-primary">{message('articleError')}</p>
        <h1 className="mt-3 text-3xl font-semibold text-foreground">{message('articleLoadError')}</h1>
        <p className="mt-3 max-w-xl text-sm leading-relaxed text-muted-foreground">
          {message('articleErrorHelp')}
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
            href="/search/"
            className="rounded-sm border border-border px-4 py-2 text-sm font-semibold text-foreground transition-colors hover:border-primary hover:text-primary"
          >
            {message('search')}
          </Link>
          <Link
            href="/latest/"
            className="rounded-sm border border-border px-4 py-2 text-sm font-semibold text-foreground transition-colors hover:border-primary hover:text-primary"
          >
            {message('latest')}
          </Link>
        </div>
      </div>
    </main>
  )
}
