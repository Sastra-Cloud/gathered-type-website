import { BookCard } from './book-card'
import type { Book } from '@/lib/books/types'

export function BookShelf({
  books,
  priorityCount = 0,
}: {
  books: Book[]
  priorityCount?: number
}) {
  if (books.length === 0) return null

  return (
    <div className="grid grid-cols-2 gap-x-6 gap-y-12 sm:grid-cols-3 lg:grid-cols-4 xl:gap-x-9 2xl:gap-x-12">
      {books.map((book, index) => (
        <BookCard
          key={book.documentId}
          book={book}
          priority={index < priorityCount}
          size="large"
        />
      ))}
    </div>
  )
}
