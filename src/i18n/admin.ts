import { ar } from '@payloadcms/translations/languages/ar'
import { en } from '@payloadcms/translations/languages/en'
import { es } from '@payloadcms/translations/languages/es'
import { fr } from '@payloadcms/translations/languages/fr'
import { pt } from '@payloadcms/translations/languages/pt'
import { th } from '@payloadcms/translations/languages/th'
import { vi } from '@payloadcms/translations/languages/vi'
import { siteLocale } from './locale'

const supportedLanguages = { en, ar, es, fr, pt, th, vi }
type AdminLanguage = keyof typeof supportedLanguages

function isAdminLanguage(value: string): value is AdminLanguage {
  return Object.hasOwn(supportedLanguages, value)
}

const requested = process.env.PAYLOAD_ADMIN_LANGUAGE?.trim() || siteLocale.language

export const adminI18n = {
  supportedLanguages,
  fallbackLanguage: isAdminLanguage(requested) ? requested : ('en' as const),
}
