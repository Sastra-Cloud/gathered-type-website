import { message } from '@/i18n'
import { getSiteIdentity } from '@/lib/get-site-identity'
import type { Metadata } from 'next'

import { Breadcrumbs } from '@/components/breadcrumbs'
import { BookGrid } from '@/components/books/book-grid'
import { BookPagination } from '@/components/books/book-pagination'
import { normalizeBooksPage, searchBooks } from '@/lib/books/queries'
import { seoTitle } from '@/lib/seo'

type Props = {
  searchParams?: Promise<{ page?: string; q?: string }>
}

export async function generateMetadata(): Promise<Metadata> {
  const brand = await getSiteIdentity()
  return {
    title: seoTitle(message('searchBooks'), brand.name),
    alternates: { canonical: '/resources/search/' },
  }
}

export default async function BookSearchPage({ searchParams }: Props) {
  const query = await searchParams
  const q = (query?.q || '').trim()
  const page = normalizeBooksPage(query?.page)
  const result = q ? await searchBooks({ page, query: q }).catch(() => null) : null

  return (
    <div className="editorial-shell mx-auto px-6 py-16">
      <Breadcrumbs items={[{ href: '/', label: message('home') }, { href: '/resources/', label: message('resources') }, { label: message('search') }]} />
      <header className="max-w-3xl">
        <p className="font-label text-xs tracking-normal text-primary">{message('library')}</p>
        <h1 className="mt-3 text-[2.25rem] font-normal leading-[1.16] sm:text-[3rem]">
          {message('searchBooks')}
        </h1>
        <form action="/resources/search/" className="mt-6 flex gap-2 font-sans">
          <input
            type="search"
            name="q"
            defaultValue={q}
            placeholder={message('searchTerm')}
            className="min-w-0 flex-1 border border-border bg-background px-3 py-3 outline-none focus:border-primary"
          />
          <button type="submit" className="bg-foreground px-4 py-3 text-background">
            {message('search')}
          </button>
        </form>
      </header>

      <section className="mt-12" aria-label={message('searchResults')}>
        {q ? (
          result ? (
            <>
              <BookGrid books={result.data} />
              <BookPagination
                basePath="/resources/search/"
                params={{ q }}
                pagination={result.meta.pagination}
              />
            </>
          ) : (
            <div className="border-y border-border/70 py-12 font-sans text-sm text-muted-foreground">
              {message('bookSearchUnavailable')}
            </div>
          )
        ) : (
          <div className="border-y border-border/70 py-12 font-sans text-sm text-muted-foreground">
            {message('bookSearchPrompt')}
          </div>
        )}
      </section>
    </div>
  )
}
