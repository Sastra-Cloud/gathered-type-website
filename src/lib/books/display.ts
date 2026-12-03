import { message, siteLocale } from '../../i18n'
import type { Book, BookAsset, BookChapter } from './types'

export function bookPath(documentId: string) {
  return `/resources/${encodeURIComponent(documentId)}/`
}

export function bookCategoryPath(id: number | string) {
  return `/resources/category/${encodeURIComponent(String(id))}/`
}

export function bookAuthorPath(name: string) {
  return `/resources/author/${encodeURIComponent(name)}/`
}

export function bookTagPath(documentId: string) {
  return `/resources/tag/${encodeURIComponent(documentId)}/`
}

export function assetUrl(asset: null | BookAsset | undefined, preferred: keyof NonNullable<BookAsset['formats']> = 'medium') {
  return asset?.formats?.[preferred]?.url || asset?.url || null
}

export function bookTitle(book: Book) {
  return book.title?.trim() || message('book')
}

export function authorNames(book: Book) {
  return (book.authors || []).map((author) => author.name).filter((name): name is string => Boolean(name))
}

export function chapterAudioUrl(chapter: BookChapter) {
  return chapter.audio_file?.url || chapter.audio_url || null
}

export function compactBookCount(value: null | number | string | undefined) {
  const number = typeof value === 'number' ? value : Number(value || 0)
  if (!Number.isFinite(number) || number <= 0) return '0'
  if (number < 1000) return number.toLocaleString(siteLocale.language === 'km' ? 'en' : siteLocale.tag)
  return Intl.NumberFormat(siteLocale.language === 'km' ? 'en' : siteLocale.tag, {
    maximumFractionDigits: number < 10_000 ? 1 : 0,
    notation: 'compact',
  }).format(number)
}
