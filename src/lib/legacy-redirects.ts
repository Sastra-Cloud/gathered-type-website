import { withTrailingSlash } from './urls'

export type LegacyRedirectDocument = {
  from: string
  to?: {
    reference?: {
      relationTo?: 'pages' | 'posts'
      value?: number | string | { slug?: null | string }
    } | null
    type?: 'custom' | 'reference' | null
    url?: null | string
  } | null
}

export type LegacyRedirect = {
  destination: string
  matchedSource: string
}

function lowercasePercentEscapes(value: string): string {
  return value.replace(/%[0-9A-F]{2}/g, (escape) => escape.toLowerCase())
}

function withoutTrailingSlash(value: string): string {
  if (value === '/') return value
  return value.replace(/\/+$/, '')
}

function addPathVariants(candidates: Set<string>, pathname: string, search: string): void {
  const normalized = lowercasePercentEscapes(pathname.startsWith('/') ? pathname : `/${pathname}`)
  const withoutSlash = withoutTrailingSlash(normalized)
  const withSlash = withTrailingSlash(withoutSlash)

  // Prefer an exact path+query redirect (for example `/?p=123`) before the
  // path-only fallback. Payload's `from` field stores both kinds.
  if (search) {
    candidates.add(`${withoutSlash}${search}`)
    candidates.add(`${withSlash}${search}`)
  }

  candidates.add(withoutSlash)
  candidates.add(withSlash)
}

export function legacyRedirectSourceCandidates(url: URL): string[] {
  const candidates = new Set<string>()
  const { pathname, search } = url

  addPathVariants(candidates, pathname, search)

  try {
    const decoded = decodeURIComponent(pathname)
    addPathVariants(candidates, decoded, search)
    addPathVariants(candidates, encodeURI(decoded), search)
  } catch {
    // A malformed escape sequence cannot match a valid migrated WordPress URL.
  }

  return Array.from(candidates)
}

function destinationFromDocument(doc: LegacyRedirectDocument): string | null {
  if (doc.to?.type === 'custom') {
    const destination = doc.to.url?.trim()
    return destination || null
  }

  const value = doc.to?.reference?.value
  const slug =
    value && typeof value === 'object' && typeof value.slug === 'string' ? value.slug : null

  return slug ? withTrailingSlash(`/${slug}`) : null
}

export function findLegacyRedirect(
  url: URL,
  docs: LegacyRedirectDocument[],
): LegacyRedirect | null {
  const candidates = legacyRedirectSourceCandidates(url)
  const docsBySource = new Map(docs.map((doc) => [doc.from, doc]))
  const matchedSource = candidates.find((candidate) => docsBySource.has(candidate))
  if (!matchedSource) return null

  const destination = destinationFromDocument(docsBySource.get(matchedSource)!)
  return destination ? { destination, matchedSource } : null
}
