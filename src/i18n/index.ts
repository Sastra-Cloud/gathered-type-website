import { ar } from './ar'
import { en } from './en'
import { es } from './es'
import { km } from './km'
import { siteLocale } from './locale'
import type { MessageCatalog, MessageKey } from './types'

export { siteLocale } from './locale'

// Use a language key across regions, or register a regional override by its full tag.
const catalogs: Record<string, Partial<MessageCatalog>> = { ar, en, es, km }

export function messageFor(
  locale: Pick<typeof siteLocale, 'tag' | 'language'>,
  key: MessageKey,
  ...values: Array<string | number>
): string {
  const text = catalogs[locale.tag]?.[key] ?? catalogs[locale.language]?.[key] ?? en[key]
  return text.replace(/\{(\d+)\}/g, (placeholder, index: string) =>
    String(values[Number(index)] ?? placeholder),
  )
}

export function message(key: MessageKey, ...values: Array<string | number>): string {
  return messageFor(siteLocale, key, ...values)
}

export function withSiteName(text: string, siteName: string): string {
  return text.replace('{site}', () => siteName)
}
