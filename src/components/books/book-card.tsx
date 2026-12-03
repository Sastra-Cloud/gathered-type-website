import { message } from '@/i18n'
import Image from 'next/image'
import Link from 'next/link'

import {
  assetUrl,
  authorNames,
  bookPath,
  bookTitle,
  compactBookCount,
} from '@/lib/books/display'
import type { Book } from '@/lib/books/types'

type BookCardSize = 'compact' | 'default' | 'large'

const COVER_CLASSES: Record<BookCardSize, string> = {
  compact:
    'shadow-[0_8px_18px_-12px_rgba(0,0,0,0.45)] group-hover:shadow-[0_18px_28px_-16px_rgba(0,0,0,0.55)]',
  default:
    'shadow-[0_10px_22px_-14px_rgba(0,0,0,0.48)] group-hover:shadow-[0_22px_32px_-18px_rgba(0,0,0,0.6)]',
  large:
    'shadow-[0_14px_28px_-16px_rgba(0,0,0,0.5)] group-hover:shadow-[0_28px_40px_-20px_rgba(0,0,0,0.65)]',
}

const TITLE_CLASSES: Record<BookCardSize, string> = {
  compact: 'text-[1.05rem]',
  default: 'text-[1.25rem]',
  large: 'text-[1.45rem]',
}

const SIZES_BY_VARIANT: Record<BookCardSize, string> = {
  compact: '(min-width: 1280px) 180px, (min-width: 768px) 22vw, 42vw',
  default: '(min-width: 1920px) 240px, (min-width: 1280px) 220px, (min-width: 768px) 28vw, 46vw',
  large: '(min-width: 1920px) 280px, (min-width: 1280px) 260px, (min-width: 768px) 32vw, 60vw',
}

export function BookCard({
  book,
  priority = false,
  size = 'default',
}: {
  book: Book
  priority?: boolean
  size?: BookCardSize
}) {
  const title = bookTitle(book)
  const cover = assetUrl(book.cover, 'small')
  const authors = authorNames(book)

  return (
    <article className="group">
      <Link href={bookPath(book.documentId)} className="block">
        <div
          className={`relative aspect-[2/3] overflow-hidden bg-muted transition-[transform,box-shadow] duration-300 ease-out will-change-transform group-hover:-translate-y-1 ${COVER_CLASSES[size]}`}
        >
          {cover ? (
            <Image
              src={cover}
              alt={title}
              fill
              preload={priority}
              sizes={SIZES_BY_VARIANT[size]}
              className="object-cover transition-transform duration-500 ease-out group-hover:scale-[1.04]"
            />
          ) : (
            <div className="flex size-full items-center justify-center bg-foreground px-4 text-center font-display text-2xl font-normal leading-tight text-background">
              {title}
            </div>
          )}
        </div>
        {/* leading 1.4 clips Khmer subscripts at the line-clamp box edge;
            1.65 + pb-1 keeps coengs intact on subscript-heavy book titles. */}
        <h3
          className={`mt-4 line-clamp-2 pb-1 font-normal leading-[1.65] transition-colors group-hover:text-primary ${TITLE_CLASSES[size]}`}
        >
          {title}
        </h3>
        {book.subtitle ? (
          <p className="mt-1 line-clamp-1 font-sans text-[0.8rem] text-muted-foreground/85">
            {book.subtitle}
          </p>
        ) : null}
        {authors.length > 0 ? (
          <p className="mt-2 line-clamp-1 font-sans text-xs text-muted-foreground">
            {authors.join(' · ')}
          </p>
        ) : null}
        {book.duration || book.num_chapters || book.views ? (
          <p className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-1 font-sans text-[0.75rem] text-muted-foreground/75 tabular">
            {book.duration ? <span>{book.duration}</span> : null}
            {book.num_chapters ? (
              <>
                {book.duration ? <span aria-hidden className="text-muted-foreground/40">·</span> : null}
                <span>{book.num_chapters} {message('chapters')}</span>
              </>
            ) : null}
            {book.views ? (
              <>
                {(book.duration || book.num_chapters) ? (
                  <span aria-hidden className="text-muted-foreground/40">·</span>
                ) : null}
                <span>{compactBookCount(book.views)} {message('views')}</span>
              </>
            ) : null}
          </p>
        ) : null}
      </Link>
    </article>
  )
}
