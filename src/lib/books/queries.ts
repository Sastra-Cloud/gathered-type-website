import { bookFilter, fetchStrapi } from './client'
import { searchBookCatalog } from './search'
import type { Book, BookCategory, BookList, StrapiList, StrapiSingle } from './types'

const DEFAULT_PAGE_SIZE = 10

function pageNumber(value: number | string | undefined) {
  const parsed = Number(value || 1)
  return Number.isFinite(parsed) && parsed > 0 ? Math.floor(parsed) : 1
}

function pathWithQuery(path: string, parts: string[]) {
  return `${path}?${parts.filter(Boolean).join('&')}`
}

function encoded(value: string | number) {
  return encodeURIComponent(String(value))
}

export function normalizeBooksPage(value: number | string | undefined) {
  return pageNumber(value)
}

export async function getFeaturedBooks() {
  const response = await fetchStrapi<StrapiList<Book>>(
    pathWithQuery('/books', [
      bookFilter,
      'filters[is_featured][$eq]=true',
      'sort[0]=publishedAt:desc',
      'pagination[limit]=5',
    ]),
    { tags: ['books', 'books:featured'] },
  )
  return response.data
}

export async function getNewArrivals({
  page = 1,
  pageSize = DEFAULT_PAGE_SIZE,
}: {
  page?: number
  pageSize?: number
} = {}) {
  return fetchStrapi<BookList>(
    pathWithQuery('/books', [
      bookFilter,
      'filters[is_new_arrival][$eq]=true',
      'sort[0]=publishedAt:desc',
      `pagination[page]=${pageNumber(page)}`,
      `pagination[pageSize]=${pageSize}`,
    ]),
    { tags: ['books', 'books:new'] },
  )
}

export async function getBooks({
  page = 1,
  pageSize = DEFAULT_PAGE_SIZE,
}: {
  page?: number
  pageSize?: number
} = {}) {
  return fetchStrapi<BookList>(
    pathWithQuery('/books', [
      bookFilter,
      'sort[0]=publishedAt:desc',
      `pagination[page]=${pageNumber(page)}`,
      `pagination[pageSize]=${pageSize}`,
    ]),
    { tags: ['books', 'books:list'] },
  )
}

export async function getBooksByCategory({
  id,
  page = 1,
  pageSize = DEFAULT_PAGE_SIZE,
}: {
  id: string
  page?: number
  pageSize?: number
}) {
  return fetchStrapi<BookList>(
    pathWithQuery('/books', [
      bookFilter,
      `filters[categories][id][$eq]=${encoded(id)}`,
      'sort[0]=publishedAt:desc',
      `pagination[page]=${pageNumber(page)}`,
      `pagination[pageSize]=${pageSize}`,
    ]),
    { tags: ['books', `books:category:${id}`] },
  )
}

export async function getBooksByAuthor(name: string) {
  return fetchStrapi<BookList>(
    pathWithQuery('/books', [
      bookFilter,
      `filters[authors][name][$eq]=${encoded(name)}`,
      'sort[0]=publishedAt:desc',
      'pagination[pageSize]=100',
    ]),
    { tags: ['books', `books:author:${name}`] },
  )
}

export async function getBooksByTag(documentId: string) {
  return fetchStrapi<BookList>(
    pathWithQuery('/books', [
      bookFilter,
      `filters[tags][documentId][$eq]=${encoded(documentId)}`,
      'sort[0]=publishedAt:desc',
      'pagination[pageSize]=100',
    ]),
    { tags: ['books', `books:tag:${documentId}`] },
  )
}

export async function searchBooks({
  page = 1,
  pageSize = DEFAULT_PAGE_SIZE,
  query,
}: {
  page?: number
  pageSize?: number
  query: string
}) {
  const q = query.trim()
  if (!q) {
    return {
      data: [],
      meta: { pagination: { page: 1, pageCount: 1, pageSize, total: 0 } },
    } satisfies BookList
  }

  return searchBookCatalog({ page: pageNumber(page), pageSize, query: q })
}

export async function getBookDetail(documentId: string) {
  const response = await fetchStrapi<StrapiSingle<Book>>(
    `/books/${encoded(documentId)}?${bookFilter}`,
    { tags: ['books', `book:${documentId}`] },
  )
  return response.data
}

export async function getCategories() {
  return fetchStrapi<StrapiList<BookCategory>>('/categories?sort[0]=publishedAt:desc', {
    revalidate: 60 * 60 * 24 * 7,
    tags: ['books', 'books:categories'],
  })
}

export async function getSitemapBooks() {
  const response = await fetchStrapi<StrapiList<Book>>(
    pathWithQuery('/books', [
      'fields[0]=documentId',
      'fields[1]=updatedAt',
      'fields[2]=publishedAt',
      'sort[0]=publishedAt:desc',
      'pagination[pageSize]=1000',
    ]),
    { tags: ['books', 'books:sitemap'] },
  )

  return response.data
}
