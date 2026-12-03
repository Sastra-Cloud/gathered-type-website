import { contentLocale } from '../i18n/locale'
import { message, siteLocale } from '../i18n'
import type { SiteIdentity } from './site-identity'
import { absoluteUrl, postPath, siteUrl } from './urls'
import { authorNames, mediaUrl } from './content'

type JsonLd = Record<string, unknown>

export function serializeJsonLd(data: JsonLd): string {
  return JSON.stringify(data).replace(/</g, '\\u003c')
}

export function websiteJsonLd(brand: SiteIdentity): JsonLd {
  return {
    '@context': 'https://schema.org',
    '@type': 'WebSite',
    inLanguage: siteLocale.tag,
    name: brand.name,
    url: siteUrl,
    potentialAction: {
      '@type': 'SearchAction',
      target: `${siteUrl}/search/?q={search_term_string}`,
      'query-input': 'required name=search_term_string',
    },
  }
}

export function searchResultsPageJsonLd(brand: SiteIdentity, query?: string): JsonLd {
  const url = query
    ? absoluteUrl(`/search/?q=${encodeURIComponent(query)}`)
    : absoluteUrl('/search/')

  return {
    '@context': 'https://schema.org',
    '@type': 'SearchResultsPage',
    inLanguage: siteLocale.tag,
    name: query ? message('resultsFor', query) : message('searchSite', brand.adminName),
    url,
    isPartOf: websiteJsonLd(brand),
  }
}

export function breadcrumbJsonLd(items: Array<{ name: string; url: string }>): JsonLd {
  return {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: items.map((item, index) => ({
      '@type': 'ListItem',
      position: index + 1,
      name: item.name,
      item: item.url,
    })),
  }
}

export function blogPostingJsonLd(post: {
  title?: string | null
  excerpt?: string | null
  geoDescription?: string | null
  slug?: string | null
  publishedAt?: string | null
  updatedAt?: string | null
  featuredImage?: unknown
  authors?: unknown
}, brand: SiteIdentity): JsonLd {
  const image = mediaUrl(post.featuredImage)
  const names = authorNames(post.authors)

  return {
    '@context': 'https://schema.org',
    '@type': 'BlogPosting',
    // Google ignores headlines longer than 110 chars; cap defensively.
    headline: typeof post.title === 'string' ? post.title.slice(0, 110) : post.title,
    description: post.geoDescription || post.excerpt || undefined,
    abstract: post.geoDescription || undefined,
    inLanguage: contentLocale.tag,
    image: image ? absoluteUrl(image) : undefined,
    datePublished: post.publishedAt || undefined,
    dateModified: post.updatedAt || post.publishedAt || undefined,
    mainEntityOfPage: post.slug ? absoluteUrl(postPath(post.slug)) : siteUrl,
    author:
      names.length > 0
        ? names.map((name) => ({
            '@type': 'Person',
            name,
          }))
        : {
            '@type': 'Organization',
            name: brand.name,
          },
    publisher: {
      '@type': 'Organization',
      name: brand.name,
      url: siteUrl,
    },
  }
}
