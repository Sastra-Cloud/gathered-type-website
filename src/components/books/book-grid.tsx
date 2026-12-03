import { message } from '@/i18n'
import { BookCard } from './book-card'
import type { Book, StrapiPagination } from '@/lib/books/types'

const emptyState = (
  <div className="border-y border-border/70 py-12 text-center font-sans text-sm text-muted-foreground">
    {message('noBooks')}
  </div>
)

export function BookGrid({
  books,
  priorityCount = 0,
}: {
  books: Book[]
  pagination?: StrapiPagination
  priorityCount?: number
}) {
  if (books.length === 0) return emptyState

  return (
    <div className="grid grid-cols-2 gap-x-6 gap-y-12 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 xl:gap-x-8 2xl:gap-x-10">
      {books.map((book, index) => (
        <BookCard
          key={book.documentId}
          book={book}
          priority={index < priorityCount}
        />
      ))}
    </div>
  )
}
