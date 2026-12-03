export const siteUrl = (process.env.NEXT_PUBLIC_SERVER_URL || 'http://localhost:3051').replace(
  /\/+$/,
  '',
)

export function withTrailingSlash(path: string): string {
  if (path === '/') return path
  return path.endsWith('/') ? path : `${path}/`
}

export function absoluteUrl(path: string): string {
  if (/^https?:\/\//i.test(path)) return path
  const normalizedPath = path.startsWith('/') ? path : `/${path}`
  return `${siteUrl}${normalizedPath}`
}

// Next can pass an encoded dynamic segment during on-demand prerendering,
// while route handlers and metadata may receive the decoded param.
export function decodeRouteSlug(segment: string): string {
  const hasPathDelimiter = /[\\/?#]/
  if (hasPathDelimiter.test(segment)) return encodeURIComponent(segment)

  try {
    const decoded = decodeURIComponent(segment)
    return hasPathDelimiter.test(decoded) ? segment : decoded
  } catch {
    return segment
  }
}

export function postPath(slug: string): string {
  return withTrailingSlash(`/${slug}`)
}

export function pagePath(slug: string): string {
  return withTrailingSlash(`/${slug}`)
}

export function categoryPath(slug: string): string {
  return withTrailingSlash(`/category/${slug}`)
}

export function tagPath(slug: string): string {
  return withTrailingSlash(`/tag/${slug}`)
}

export function authorPath(slug: string): string {
  return withTrailingSlash(`/author/${slug}`)
}

export function archivePagePath(basePath: string, page: number): string {
  if (page <= 1) return withTrailingSlash(basePath)
  return withTrailingSlash(`${basePath.replace(/\/+$/, '')}/page/${page}`)
}
