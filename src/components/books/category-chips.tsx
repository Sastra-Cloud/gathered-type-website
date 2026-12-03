import { message } from '@/i18n'
import Link from 'next/link'

import { bookCategoryPath } from '@/lib/books/display'
import type { BookCategory } from '@/lib/books/types'

export function CategoryChips({ categories }: { categories: BookCategory[] }) {
  if (categories.length === 0) return null

  return (
    <nav
      className="flex flex-wrap gap-2 sm:gap-3"
      aria-label={message('bookCategories')}
    >
      {categories.map((category) => (
        <Link
          key={category.id}
          href={bookCategoryPath(category.id)}
          className="inline-flex min-h-[44px] items-center border border-foreground/15 bg-background px-4 py-2 font-label text-[0.9rem] text-foreground transition-colors hover:border-foreground hover:bg-foreground hover:text-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2"
        >
          {category.name || category.name_en || `Category ${category.id}`}
        </Link>
      ))}
    </nav>
  )
}
