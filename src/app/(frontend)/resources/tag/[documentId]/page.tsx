import { message } from '@/i18n'
import { getSiteIdentity } from '@/lib/get-site-identity'
import type { Metadata } from 'next'

import { Breadcrumbs } from '@/components/breadcrumbs'
import { BookGrid } from '@/components/books/book-grid'
import { bookTagPath } from '@/lib/books/display'
import { getBooksByTag } from '@/lib/books/queries'
import { seoTitle } from '@/lib/seo'

type Props = {
  params: Promise<{ documentId: string }>
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const brand = await getSiteIdentity()
  const { documentId } = await params
  return {
    title: seoTitle(message('bookTag'), brand.name),
    alternates: { canonical: bookTagPath(documentId) },
  }
}

export default async function BookTagPage({ params }: Props) {
  const { documentId } = await params
  const result = await getBooksByTag(documentId).catch(() => null)
  const tagName = result?.data.flatMap((book) => book.tags || []).find((tag) => tag.documentId === documentId)?.name

  return (
    <div className="editorial-shell mx-auto px-6 py-16">
      <Breadcrumbs items={[{ href: '/', label: message('home') }, { href: '/resources/', label: message('resources') }, { label: tagName || message('bookTag') }]} />
      <header>
        <p className="font-label text-xs tracking-normal text-primary">{message('bookTag')}</p>
        <h1 className="mt-3 text-[2.25rem] font-normal leading-[1.16] sm:text-[3rem]">
          {tagName || message('bookTag')}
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
