import { message, siteLocale } from '@/i18n'
import { getSiteIdentity } from '@/lib/get-site-identity'
import type { Metadata } from 'next'
import Image from 'next/image'
import Link from 'next/link'
import { notFound } from 'next/navigation'

import { Breadcrumbs } from '@/components/breadcrumbs'
import { BookActions } from '@/components/books/book-actions'
import { BookPlaylistEmbed } from '@/components/books/book-playlist-embed'
import { BookViewBeacon } from '@/components/books/book-view-beacon'
import { ChapterList } from '@/components/books/chapter-list'
import {
  assetUrl,
  authorNames,
  bookAuthorPath,
  bookPath,
  bookTagPath,
  bookTitle,
  chapterAudioUrl,
  compactBookCount,
} from '@/lib/books/display'
import { getBookDetail } from '@/lib/books/queries'
import { youtubePlaylistEmbedUrl } from '@/lib/books/youtube'
import type { Book } from '@/lib/books/types'
import { serializeJsonLd } from '@/lib/jsonld'
import { seoTitle } from '@/lib/seo'
import { absoluteUrl } from '@/lib/urls'

type Props = {
  params: Promise<{ documentId: string }>
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const brand = await getSiteIdentity()
  const { documentId } = await params
  const book = await getBookDetail(documentId).catch(() => null)
  if (!book) return {}

  const title = bookTitle(book)
  const description = book.description?.slice(0, 160) || book.subtitle || undefined
  const image = assetUrl(book.cover, 'medium') || undefined

  return {
    title: seoTitle(title, brand.name),
    description,
    alternates: { canonical: bookPath(book.documentId) },
    openGraph: {
      locale: siteLocale.openGraph,
      title,
      description,
      images: image ? [image] : undefined,
      url: bookPath(book.documentId),
      siteName: brand.name,
    },
  }
}

function CoverColumn({ book }: { book: Book }) {
  const title = bookTitle(book)
  const cover = assetUrl(book.cover, 'medium')

  return (
    <div className="relative mx-auto w-full max-w-[240px] sm:mx-0">
      <div className="relative aspect-[2/3] overflow-hidden bg-foreground shadow-[0_18px_38px_-18px_rgba(0,0,0,0.5)]">
        {cover ? (
          <Image
            src={cover}
            alt={title}
            fill
            preload
            sizes="(min-width: 1280px) 240px, (min-width: 640px) 220px, 60vw"
            className="object-cover"
          />
        ) : (
          <div className="flex size-full items-center justify-center bg-foreground p-5 text-center font-display text-2xl font-normal leading-[1.4] text-background">
            {title}
          </div>
        )}
        <span className="absolute left-0 top-4 bg-background px-3 py-1.5 font-display text-sm leading-none text-foreground shadow-[0_8px_18px_-12px_rgba(0,0,0,0.4)]">
          {message('book')}
        </span>
      </div>
    </div>
  )
}

function MetaColumn({ book }: { book: Book }) {
  const title = bookTitle(book)
  const authors = authorNames(book)
  const stats: string[] = []
  if (book.duration) stats.push(book.duration)
  if (book.num_chapters) stats.push(message('chapterCount', book.num_chapters))
  if (book.views) stats.push(message('viewCount', compactBookCount(book.views)))

  return (
    <div className="flex flex-col">
      <h1 className="text-[2.1rem] font-normal leading-[1.2] sm:text-[2.4rem] xl:text-[2.6rem]">
        {title}
      </h1>
      {book.subtitle ? (
        <p className="mt-3 font-serif text-lg italic leading-[1.5] text-foreground/75">
          {book.subtitle}
        </p>
      ) : null}
      {authors.length > 0 ? (
        <ul className="mt-5 flex flex-wrap gap-2 font-sans">
          {authors.map((author) => (
            <li key={author}>
              <Link
                href={bookAuthorPath(author)}
                className="inline-block border border-foreground/15 px-3 py-1.5 text-sm transition-colors hover:border-primary hover:text-primary"
              >
                {author}
              </Link>
            </li>
          ))}
        </ul>
      ) : null}
      {stats.length > 0 ? (
        <p className="mt-6 flex flex-wrap items-center gap-x-3 gap-y-1 font-sans text-[0.95rem] text-foreground/80">
          {stats.map((stat, index) => (
            <span key={stat} className="flex items-center gap-3">
              {index > 0 ? (
                <span aria-hidden className="text-muted-foreground/40">
                  —
                </span>
              ) : null}
              <span>{stat}</span>
            </span>
          ))}
        </p>
      ) : null}
      <BookActions
        documentId={book.documentId}
        ebookUrl={book.ebook?.url}
        purchaseUrl={book.purchase_url}
        title={title}
      />
    </div>
  )
}

function DescriptionColumn({ book }: { book: Book }) {
  if (!book.description) return null
  const paragraphs = book.description.split(/\n{2,}/).filter((p) => p.trim().length > 0)
  if (paragraphs.length === 0) return null

  return (
    <section className="font-serif text-[1.02rem] leading-[1.75] text-foreground/90 xl:border-l xl:border-foreground/12 xl:pl-10">
      <p className="mb-5 font-label text-[0.85rem] not-italic text-muted-foreground/70">
        {message('description')}
      </p>
      <div className="prose-article max-w-none">
        {paragraphs.map((paragraph) => (
          <p key={paragraph}>{paragraph}</p>
        ))}
      </div>
    </section>
  )
}

function SectionDivider({
  eyebrow,
  title,
  meta,
  aside,
  id,
}: {
  eyebrow?: string
  title: string
  meta?: string
  aside?: React.ReactNode
  id?: string
}) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-3 border-t border-foreground/12 pt-6">
      <div>
        {eyebrow ? (
          <p className="mb-2 font-label text-[0.85rem] text-primary">{eyebrow}</p>
        ) : null}
        <div className="flex items-baseline gap-4">
          <h2
            id={id}
            className="font-display text-[1.85rem] font-normal leading-[1.3] sm:text-[2.1rem]"
          >
            {title}
          </h2>
          {meta ? (
            <span className="font-sans text-sm text-muted-foreground/80">{meta}</span>
          ) : null}
        </div>
        <div className="mt-3 h-[3px] w-20 bg-primary" />
      </div>
      {aside ? <div className="font-sans text-sm">{aside}</div> : null}
    </div>
  )
}

function BookTags({ book }: { book: Book }) {
  const tags = book.tags || []
  if (tags.length === 0) return null

  return (
    <section className="mt-16">
      <div className="border-t border-foreground/12 pt-6">
        <p className="font-label text-[0.85rem] text-muted-foreground/75">{message('topics')}</p>
        <div className="mt-3 flex flex-wrap gap-2 font-sans text-xs">
          {tags.map((tag) =>
            tag.name ? (
              <Link
                key={tag.documentId}
                href={bookTagPath(tag.documentId)}
                className="border border-foreground/15 px-3 py-1.5 text-muted-foreground transition-colors hover:border-primary hover:text-primary"
              >
                {tag.name}
              </Link>
            ) : null,
          )}
        </div>
      </div>
    </section>
  )
}

export default async function BookDetailPage({ params }: Props) {
  const { documentId } = await params
  const book = await getBookDetail(documentId).catch(() => null)
  if (!book) notFound()

  const title = bookTitle(book)
  const coverUrl = assetUrl(book.cover, 'thumbnail')
  const chapters = (book.chapters || [])
    .map((chapter) => {
      const url = chapterAudioUrl(chapter)
      if (!url) return null
      return {
        documentId: chapter.audio_file?.documentId || chapter.documentId,
        duration: chapter.duration,
        title: chapter.title || message('audioChapter'),
        url,
      }
    })
    .filter((chapter): chapter is NonNullable<typeof chapter> => Boolean(chapter))

  const hasChapters = chapters.length > 0
  const hasDescription = Boolean(book.description?.trim())
  const hasPlaylist = Boolean(youtubePlaylistEmbedUrl(book.youtube_playlist || ''))
  const chapterMeta = book.duration && book.num_chapters
    ? message('chapterDuration', book.num_chapters, book.duration)
    : book.num_chapters
      ? message('chapterCount', book.num_chapters)
      : book.duration
        ? book.duration
        : undefined

  return (
    <article className="editorial-shell mx-auto px-6 py-10 xl:py-14 2xl:py-16">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: serializeJsonLd({
            '@context': 'https://schema.org',
            '@type': 'Book',
            name: title,
            url: absoluteUrl(bookPath(book.documentId)),
            author: authorNames(book).map((name) => ({ '@type': 'Person', name })),
          }),
        }}
      />
      <Breadcrumbs
        items={[
          { href: '/', label: message('home') },
          { href: '/resources/', label: message('resources') },
          { label: title },
        ]}
      />

      <header
        className={
          hasDescription
            ? 'grid gap-8 sm:grid-cols-[minmax(180px,240px)_minmax(0,1fr)] sm:gap-10 xl:grid-cols-[240px_minmax(280px,360px)_minmax(0,1fr)] xl:gap-10 2xl:gap-12'
            : 'grid gap-8 sm:grid-cols-[minmax(180px,240px)_minmax(0,1fr)] sm:gap-10'
        }
      >
        <CoverColumn book={book} />
        <MetaColumn book={book} />
        {hasDescription ? (
          <div className="xl:col-span-1">
            <DescriptionColumn book={book} />
          </div>
        ) : null}
      </header>

      {hasChapters ? (
        <section className="mt-20" aria-labelledby="book-chapters-section">
          <SectionDivider
            id="book-chapters-section"
            title={message('audio')}
            meta={chapterMeta}
          />
          <div className="mt-8">
            <ChapterList
              book={{ coverUrl, documentId: book.documentId, title }}
              chapters={chapters}
            />
          </div>
        </section>
      ) : null}

      {hasPlaylist ? (
        <section className="mt-20" aria-labelledby="book-video-section">
          <SectionDivider
            id="book-video-section"
            title={message('video')}
          />
          <div className="mt-8">
            <BookPlaylistEmbed playlist={book.youtube_playlist} title={title} />
          </div>
        </section>
      ) : null}

      <BookTags book={book} />

      <div className="pb-24">
        <BookViewBeacon documentId={book.documentId} />
      </div>
    </article>
  )
}
