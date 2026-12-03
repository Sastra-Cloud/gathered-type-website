import { mediaAlt, mediaUrl } from './content'

export const DEFAULT_SITE_NAME = 'Gathered Type'
export const DEFAULT_ACCENT = '#3c624c'

export type SiteIdentity = ReturnType<typeof resolveSiteIdentity>

export function resolveSiteIdentity(settings: {
  siteName?: string | null
  tagline?: string | null
  logo?: unknown
  accentColor?: string | null
}) {
  const name = settings.siteName?.trim() || DEFAULT_SITE_NAME
  const bundledBrand = name === DEFAULT_SITE_NAME
  const logo = mediaUrl(settings.logo, 'original')
  const accent = settings.accentColor?.trim()
  return {
    name,
    bundledBrand,
    localName: name,
    adminName: name,
    description: settings.tagline?.trim() || name,
    logo,
    logoAlt: mediaAlt(settings.logo) || name,
    accent: accent && /^#[\da-f]{6}$/i.test(accent) ? accent : undefined,
  }
}
