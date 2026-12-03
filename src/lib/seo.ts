import type { SiteIdentity } from './site-identity'
import { absoluteUrl } from './urls'

export function seoTitle(title: string | null | undefined, siteName: string): string {
  if (!title) return siteName
  return title.length > 50 ? title : `${title} - ${siteName}`
}

export function defaultOgImage(brand: SiteIdentity) {
  if (brand.logo) return { url: absoluteUrl(brand.logo), alt: brand.logoAlt }
  if (!brand.bundledBrand) return undefined
  return {
    url: absoluteUrl('/default-social.jpg'),
    width: 1200,
    height: 630,
    alt: brand.name,
  }
}
