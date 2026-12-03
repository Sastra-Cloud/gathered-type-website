import { message } from '@/i18n'
import { getSiteIdentity } from '@/lib/get-site-identity'
import type { Metadata } from 'next'

import { Breadcrumbs } from '@/components/breadcrumbs'
import { BookGrid } from '@/components/books/book-grid'
import { bookAuthorPath } from '@/lib/books/display'
import { getBooksByAuthor } from '@/lib/books/queries'
import { seoTitle } from '@/lib/seo'

type Props = {
  params: Promise<{ name: string }>
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const brand = await getSiteIdentity()
  const { name } = await params
  const decoded = decodeURIComponent(name)
  return {
    title: seoTitle(decoded, brand.name),
    alternates: { canonical: bookAuthorPath(decoded) },
  }
}

export default async function BookAuthorPage({ params }: Props) {
  const { name } = await params
  const decoded = decodeURIComponent(name)
  const result = await getBooksByAuthor(decoded).catch(() => null)

  return (
    <div className="editorial-shell mx-auto px-6 py-16">
      <Breadcrumbs items={[{ href: '/', label: message('home') }, { href: '/resources/', label: message('resources') }, { label: decoded }]} />
      <header>
        <p className="font-label text-xs tracking-normal text-primary">{message('author')}</p>
        <h1 className="mt-3 text-[2.25rem] font-normal leading-[1.16] sm:text-[3rem]">
          {decoded}
        </h1>
      </header>
      <section className="mt-12">
        {result ? (
          <BookGrid books={result.data} />
        ) : (
          <div className="border-y border-border/70 py-12 font-sans text-sm text-muted-foreground">
            {message('booksUnavailable')}
          </div>
        )}
      </section>
    </div>
  )
}
