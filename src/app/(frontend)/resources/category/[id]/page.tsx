import { message } from '@/i18n'
import { getSiteIdentity } from '@/lib/get-site-identity'
import type { Metadata } from 'next'

import { Breadcrumbs } from '@/components/breadcrumbs'
import { BookGrid } from '@/components/books/book-grid'
import { BookPagination } from '@/components/books/book-pagination'
import { bookCategoryPath } from '@/lib/books/display'
import { getBooksByCategory, getCategories, normalizeBooksPage } from '@/lib/books/queries'
import { seoTitle } from '@/lib/seo'

type Props = {
  params: Promise<{ id: string }>
  searchParams?: Promise<{ page?: string }>
}

async function categoryName(id: string) {
  const categories = await getCategories().catch(() => null)
  const category = categories?.data.find((item) => String(item.id) === id)
  return category?.name || category?.name_en || `Category ${id}`
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const brand = await getSiteIdentity()
  const { id } = await params
  const name = await categoryName(id)
  return {
    title: seoTitle(name, brand.name),
    alternates: { canonical: bookCategoryPath(id) },
  }
}

export default async function BookCategoryPage({ params, searchParams }: Props) {
  const { id } = await params
  const query = await searchParams
  const page = normalizeBooksPage(query?.page)
  const [name, result] = await Promise.all([
    categoryName(id),
    getBooksByCategory({ id, page }).catch(() => null),
  ])

  return (
    <div className="editorial-shell mx-auto px-6 py-16">
      <Breadcrumbs items={[{ href: '/', label: message('home') }, { href: '/resources/', label: message('resources') }, { label: name }]} />
      <header>
        <p className="font-label text-xs tracking-normal text-primary">{message('bookCategory')}</p>
        <h1 className="mt-3 text-[2.25rem] font-normal leading-[1.16] sm:text-[3rem]">
          {name}
        </h1>
      </header>
      <section className="mt-12">
        {result ? (
          <>
            <BookGrid books={result.data} />
            <BookPagination basePath={bookCategoryPath(id)} pagination={result.meta.pagination} />
          </>
        ) : (
          <div className="border-y border-border/70 py-12 font-sans text-sm text-muted-foreground">
            {message('booksUnavailable')}
          </div>
        )}
      </section>
    </div>
  )
}
