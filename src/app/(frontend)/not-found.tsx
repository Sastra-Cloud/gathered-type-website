import { message } from '@/i18n'
import type { Metadata } from 'next'
import Link from 'next/link'

export const metadata: Metadata = {
  title: message('notFound'),
}

export default function NotFound() {
  return (
    <main className="editorial-shell mx-auto px-6 py-16">
      <div className="border-y border-border py-10 font-sans">
        <p className="text-xs font-semibold uppercase tracking-normal text-primary">404</p>
        <h1 className="mt-3 text-3xl font-semibold text-foreground">{message('pageNotFound')}</h1>
        <p className="mt-3 max-w-xl text-sm leading-relaxed text-muted-foreground">
          {message('pageNotFoundDescription')}
        </p>
        <div className="mt-6 flex flex-wrap gap-3">
          <Link
            href="/"
            className="rounded-sm bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground transition-colors hover:bg-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            {message('home')}
          </Link>
          <Link
            href="/search/"
            className="rounded-sm border border-border px-4 py-2 text-sm font-semibold text-foreground transition-colors hover:border-primary hover:text-primary"
          >
            {message('search')}
          </Link>
        </div>
      </div>
    </main>
  )
}
