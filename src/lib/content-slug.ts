import { contentLocale } from '../i18n/locale'

export function contentSlug(value: string, language = contentLocale.language): string {
  const source = value.trim().toLowerCase()
  if (language === 'km') {
    return source
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 96)
  }

  const normalized = source.normalize('NFC').replace(/[^\p{L}\p{N}\p{M}]+/gu, '-')
  const characters = Array.from(normalized.replace(/^[\p{M}-]+|[-]+$/gu, ''))
  return characters.slice(0, 96).join('').replace(/-+$/, '')
}
