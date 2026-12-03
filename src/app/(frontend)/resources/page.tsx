import { message, siteLocale } from '@/i18n'
import { getSiteIdentity } from '@/lib/get-site-identity'
import type { Metadata } from 'next'
import Image from 'next/image'
import Link from 'next/link'
import { ArrowRight, Search } from 'lucide-react'

import { BookGrid } from '@/components/books/book-grid'
import { BookShelf } from '@/components/books/book-shelf'
import { BooksInfiniteGrid } from '@/components/books/books-infinite-grid'
import { CategoryChips } from '@/components/books/category-chips'
import {
  assetUrl,
  authorNames,
  bookPath,
  bookTitle,
} from '@/lib/books/display'
import {
  getBooks,
  getCategories,
  getFeaturedBooks,
} from '@/lib/books/queries'
import { seoTitle } from '@/lib/seo'
import type { Book } from '@/lib/books/types'

export async function generateMetadata(): Promise<Metadata> {
  const brand = await getSiteIdentity()
  return {
    title: seoTitle(message('resources'), brand.name),
    alternates: { canonical: '/resources/' },
    openGraph: {
      locale: siteLocale.openGraph,
      title: message('resources'),
      url: '/resources/',
      siteName: brand.name,
    },
  }
}

const NEW_ARRIVALS_PAGE_SIZE = 10

function BooksUnavailable() {
  return (
    <div className="border-y border-foreground/12 py-12 font-sans text-sm text-muted-foreground">
      {message('bookListUnavailable')}
    </div>
  )
}

function SearchForm() {
  return (
    <form
      action="/resources/search/"
      className="mt-8 flex items-stretch border border-foreground/15 bg-background"
      role="search"
    >
      <label className="flex flex-1 items-center gap-2 px-4 py-3 font-sans text-sm">
        <Search aria-hidden size={16} className="shrink-0 text-muted-foreground/70" />
        <input
          type="search"
          name="q"
          placeholder={message('resourceSearchPlaceholder')}
          className="min-w-0 flex-1 bg-transparent outline-none placeholder:text-muted-foreground/65"
        />
      </label>
      <button
        type="submit"
        className="inline-flex items-center gap-2 bg-foreground px-5 font-label text-[0.85rem] text-background transition-colors hover:bg-primary"
      >
        {message('search')}
        <ArrowRight aria-hidden size={14} />
      </button>
    </form>
  )
}

function HeroAnchor({ book }: { book: Book }) {
  const cover = assetUrl(book.cover, 'medium')
  const title = bookTitle(book)
  const authors = authorNames(book).slice(0, 3)

  return (
    <section className="grid gap-10 lg:grid-cols-[minmax(260px,380px)_minmax(0,1fr)] lg:gap-14 xl:gap-16">
      <div className="relative">
        <Link
          href={bookPath(book.documentId)}
          className="group relative block aspect-[2/3] overflow-hidden bg-foreground shadow-[0_18px_42px_-18px_rgba(0,0,0,0.55)] transition-[transform,box-shadow] duration-500 ease-out hover:-translate-y-1 hover:shadow-[0_30px_56px_-22px_rgba(0,0,0,0.65)]"
        >
          {cover ? (
            <Image
              src={cover}
              alt={title}
              fill
              preload
              sizes="(min-width: 1280px) 380px, (min-width: 768px) 40vw, 80vw"
              className="object-cover transition-transform duration-700 ease-out group-hover:scale-[1.03]"
            />
          ) : (
            <div className="flex size-full items-center justify-center bg-foreground px-6 text-center font-display text-3xl font-normal leading-tight text-background">
              {title}
            </div>
          )}
          <span
            aria-hidden
            className="absolute inset-x-0 bottom-0 h-[55%] bg-gradient-to-t from-black/55 to-transparent opacity-0 transition-opacity duration-500 group-hover:opacity-100"
          />
          <span className="absolute left-0 top-5 bg-background px-4 py-2.5 font-display text-xl uppercase leading-none text-foreground shadow-[0_8px_18px_-12px_rgba(0,0,0,0.4)]">
            {message('library')}
          </span>
        </Link>
      </div>
      <div className="flex flex-col justify-center">
        <p className="font-label text-[0.85rem] text-primary">
          {message('featuredBooks')}
        </p>
        <h1 className="mt-3 text-[2.7rem] font-normal leading-[1.18] sm:text-[3.4rem] lg:text-[3.8rem] xl:text-[4.4rem]">
          {message('resourcesHeading')}
        </h1>
        <p className="mt-5 max-w-xl font-serif text-lg leading-[1.6] text-foreground/80">
          {message('resourcesDescription')} <span className="text-muted-foreground">{message('resourcesPurpose')}</span>
        </p>
        <SearchForm />
        <div className="mt-8 flex items-center gap-4 border-t border-foreground/12 pt-5 font-sans text-sm">
          <Link
            href={bookPath(book.documentId)}
            className="group inline-flex min-w-0 flex-1 items-center justify-between gap-4"
          >
            <span className="min-w-0">
              <span className="block font-label text-[0.78rem] text-muted-foreground/75">
                {message('recommendedBooks')}
              </span>
              <span className="mt-1 block truncate font-display text-[1.15rem] leading-[1.4] transition-colors group-hover:text-primary">
                {title}
              </span>
              {authors.length > 0 ? (
                <span className="mt-0.5 block truncate text-xs text-muted-foreground">
                  {authors.join(' · ')}
                </span>
              ) : null}
            </span>
            <ArrowRight
              aria-hidden
              size={20}
              className="shrink-0 text-muted-foreground/60 transition-transform duration-300 ease-out group-hover:translate-x-1 group-hover:text-primary"
            />
          </Link>
        </div>
      </div>
    </section>
  )
}

function FallbackHero() {
  return (
    <section className="border-b border-foreground/12 pb-12">
      <p className="font-label text-[0.85rem] text-primary">
        {message('library')}
      </p>
      <h1 className="mt-3 text-[2.7rem] font-normal leading-[1.18] sm:text-[3.4rem] lg:text-[3.8rem]">
        {message('resourcesHeading')}
      </h1>
      <p className="mt-5 max-w-xl font-serif text-lg leading-[1.6] text-foreground/80">
        {message('resourcesDescription')}
      </p>
      <SearchForm />
    </section>
  )
}

function SectionTitle({
  id,
  title,
  aside,
}: {
  id?: string
  title: string
  aside?: React.ReactNode
}) {
  return (
    <div className="flex items-center gap-4 border-b border-foreground/12 pb-3">
      <h2 id={id} className="editorial-section-title">
        {title}
      </h2>
      <span aria-hidden className="h-[3px] flex-1 bg-primary" />
      {aside ? <div className="font-sans text-sm">{aside}</div> : null}
    </div>
  )
}

export default async function ResourcesHome() {
  const result = await Promise.all([
    getFeaturedBooks(),
    getCategories(),
    getBooks({ pageSize: NEW_ARRIVALS_PAGE_SIZE }),
  ]).catch(() => null)

  const featured = result?.[0] || []
  const categories = result?.[1]?.data || []
  const books = result?.[2]?.data || []
  const pagination = result?.[2]?.meta?.pagination

  const SHELF_TARGET = 4
  const heroBook = featured[0] || null
  const shelfFromFeatured = heroBook ? featured.slice(1) : featured.slice()
  const shelfBooks = shelfFromFeatured.slice(0, SHELF_TARGET)
  if (shelfBooks.length < SHELF_TARGET) {
    const usedIds = new Set(shelfBooks.map((b) => b.documentId))
    if (heroBook) usedIds.add(heroBook.documentId)
    for (const candidate of books) {
      if (shelfBooks.length >= SHELF_TARGET) break
      if (usedIds.has(candidate.documentId)) continue
      shelfBooks.push(candidate)
      usedIds.add(candidate.documentId)
    }
  }

  return (
    <div className="editorial-shell mx-auto px-6 py-12 xl:py-16 2xl:py-20">
      {!result ? (
        <>
          <FallbackHero />
          <div className="mt-12">
            <BooksUnavailable />
          </div>
        </>
      ) : (
        <>
          {heroBook ? <HeroAnchor book={heroBook} /> : <FallbackHero />}

          {categories.length > 0 ? (
            <section className="mt-20 xl:mt-24" aria-labelledby="categories-heading">
              <SectionTitle id="categories-heading" title={message('categories')} />
              <div className="mt-8">
                <CategoryChips categories={categories} />
              </div>
            </section>
          ) : null}

          {shelfBooks.length > 0 ? (
            <section className="mt-20 xl:mt-24" aria-labelledby="featured-shelf-heading">
              <SectionTitle id="featured-shelf-heading" title={message('featured')} />
              <div className="mt-10">
                <BookShelf books={shelfBooks} />
              </div>
            </section>
          ) : null}

          <section className="mt-20 xl:mt-24" aria-labelledby="new-arrivals-heading">
            <SectionTitle
              id="new-arrivals-heading"
              title={message('latest')}
              aside={
                <Link
                  href="/resources/search/"
                  className="font-label text-[0.9rem] text-muted-foreground transition-colors hover:text-primary"
                >
                  {message('searchAllBooks')}
                </Link>
              }
            />
            <div className="mt-10">
              {books.length > 0 ? (
                <>
                  <BookGrid books={books} priorityCount={4} />
                  {pagination && pagination.pageCount > 1 ? (
                    <BooksInfiniteGrid
                      initialPage={1}
                      pageCount={pagination.pageCount}
                      pageSize={pagination.pageSize}
                    />
                  ) : null}
                </>
              ) : (
                <BooksUnavailable />
              )}
            </div>
          </section>
        </>
      )}
    </div>
  )
}
