import 'server-only'

import { buildIndex, search, type SearchIndex } from '@/lib/search/khmer-search'

import { bookFilter, fetchStrapi } from './client'
import type { Book, BookList, StrapiList } from './types'

/** What book search reads: the text fields, author names and tag names, without covers or chapters. */
type SearchableBook = Pick<Book, 'description' | 'description_en' | 'documentId' | 'subtitle' | 'title'> & {
  authors?: Array<{ name?: null | string }> | null
  tags?: Array<{ name?: null | string }> | null
}

const INDEX_FIELDS = [
  'fields[0]=title',
  'fields[1]=subtitle',
  'fields[2]=description',
  'fields[3]=description_en',
  'populate[authors][fields][0]=name',
  'populate[tags][fields][0]=name',
  'sort[0]=publishedAt:desc',
  'pagination[pageSize]=100',
].join('&')

const INDEX_TTL_MS = 10 * 60 * 1000
let cached: { at: number; index: Promise<SearchIndex<SearchableBook>> } | null = null

async function loadIndex() {
  const books: SearchableBook[] = []
  for (let page = 1; ; page++) {
    const response = await fetchStrapi<StrapiList<SearchableBook>>(`/books?${INDEX_FIELDS}&pagination[page]=${page}`, {
      tags: ['books', 'books:search-index'],
    })
    books.push(...response.data)
    if (page >= (response.meta?.pagination?.pageCount ?? 1)) break
  }
  return buildIndex(books, (book) => [
    { weight: 4, text: [book.title, book.subtitle].filter(Boolean).join(' ') },
    { weight: 2, text: [...(book.authors ?? []), ...(book.tags ?? [])].map((entry) => entry.name).filter(Boolean).join(' ') },
    { weight: 1, text: [book.description, book.description_en].filter(Boolean).join(' ') },
  ])
}

/** The published catalog's search index, rebuilt at most every ten minutes. */
function bookIndex() {
  if (!cached || Date.now() - cached.at > INDEX_TTL_MS) {
    const index = loadIndex()
    cached = { at: Date.now(), index }
    index.catch(() => {
      if (cached?.index === index) cached = null
    })
  }
  return cached.index
}

/**
 * Khmer-aware book search (see `lib/search/khmer-search.ts`): ranks the whole catalog in memory,
 * then loads full details only for the books on the requested page, in ranked order.
 */
export async function searchBookCatalog({ page, pageSize, query }: { page: number; pageSize: number; query: string }): Promise<BookList> {
  const ranked = search(await bookIndex(), query)
  const total = ranked.length
  const pageCount = Math.max(1, Math.ceil(total / pageSize))
  const ids = ranked.slice((page - 1) * pageSize, page * pageSize).map((book) => book.documentId)
  const meta = { pagination: { page, pageCount, pageSize, total } }
  if (!ids.length) return { data: [], meta }

  const filters = ids.map((id, index) => `filters[documentId][$in][${index}]=${encodeURIComponent(id)}`).join('&')
  const response = await fetchStrapi<BookList>(`/books?${bookFilter}&${filters}&pagination[pageSize]=${ids.length}`, {
    tags: ['books', 'books:search'],
  })
  const byId = new Map(response.data.map((book) => [book.documentId, book]))
  return { data: ids.map((id) => byId.get(id)).filter((book): book is Book => Boolean(book)), meta }
}
