import { revalidatePath, revalidateTag } from 'next/cache'

import { purgeCloudflarePaths } from './cloudflare-purge'
import { authorPath, categoryPath, pagePath, postPath, tagPath } from './urls'

const REVALIDATE_PROFILE = 'max'

export const cacheTags = {
  archive: 'archive',
  author: (slug: string) => `author:${slug}`,
  category: (slug: string) => `category:${slug}`,
  counters: 'counters',
  home: 'home',
  layout: 'layout',
  post: (slug: string) => `post:${slug}`,
  tag: (slug: string) => `tag:${slug}`,
}

// revalidatePath / revalidateTag need Next.js's static generation store, which
// only exists inside a request context. If a caller is outside one (e.g. the
// `payload jobs:run` CLI), swallow the invariant rather than crashing the job.
function isMissingStoreError(error: unknown) {
  return error instanceof Error && error.message.includes('static generation store missing')
}

function safeRevalidatePath(path: string, type?: 'layout' | 'page') {
  try {
    if (type) {
      revalidatePath(path, type)
    } else {
      revalidatePath(path)
    }
  } catch (error) {
    if (isMissingStoreError(error)) {
      console.warn(`[revalidate] skipped revalidatePath(${path}): no Next.js request context`)
      return
    }
    throw error
  }
}

function safeRevalidateTag(tag: string) {
  try {
    revalidateTag(tag, REVALIDATE_PROFILE)
  } catch (error) {
    if (isMissingStoreError(error)) {
      console.warn(`[revalidate] skipped revalidateTag(${tag}): no Next.js request context`)
      return
    }
    throw error
  }
}

function revalidateTags(tags: string[]) {
  for (const tag of tags) {
    safeRevalidateTag(tag)
  }
}

function revalidateSitemapPath(purgePaths: string[]) {
  safeRevalidatePath('/sitemap.xml')
  purgePaths.push('/sitemap.xml')
}

export function revalidateLayoutPaths() {
  revalidateTags([cacheTags.layout])
  safeRevalidatePath('/', 'layout')
  // A layout change touches every page, which we can't enumerate by URL; purge
  // the home page (the highest-traffic one) and let the rest expire via
  // s-maxage. Bump the s-maxage down or "purge everything" manually if a
  // layout edit must propagate sitewide instantly.
  purgeCloudflarePaths(['/'])
}

export function revalidateHomePaths() {
  revalidateTags([cacheTags.home])
  safeRevalidatePath('/')
  purgeCloudflarePaths(['/'])
}

export function revalidateArchivePaths() {
  revalidateTags([cacheTags.archive])
  safeRevalidatePath('/')
  safeRevalidatePath('/latest')
  safeRevalidatePath('/popular')
  safeRevalidatePath('/hot')
  safeRevalidatePath('/trending')
  safeRevalidatePath('/category/[slug]', 'page')
  safeRevalidatePath('/category/[slug]/page/[page]', 'page')
  safeRevalidatePath('/tag/[slug]', 'page')
  safeRevalidatePath('/tag/[slug]/page/[page]', 'page')
  safeRevalidatePath('/author/[slug]', 'page')
  safeRevalidatePath('/author/[slug]/page/[page]', 'page')
  // Only the concrete archive URLs can be edge-purged; the `[slug]`/`[page]`
  // route patterns aren't real URLs and rely on the five-minute edge TTL.
  purgeCloudflarePaths(['/', '/latest', '/popular', '/hot', '/trending'])
}

export function revalidatePostLayoutPaths() {
  revalidateTags([cacheTags.archive])
  safeRevalidatePath('/[slug]', 'page')
}

export function revalidateArticleDownloadPost(slug: string) {
  const path = postPath(slug)
  revalidateTags([cacheTags.post(slug)])
  safeRevalidatePath(path)
  purgeCloudflarePaths([path])
}

export function revalidatePostPaths(doc: Record<string, unknown> | null | undefined) {
  const tags = [cacheTags.home, cacheTags.archive]
  const purgePaths = ['/']

  safeRevalidatePath('/')

  if (typeof doc?.slug === 'string') {
    tags.push(cacheTags.post(doc.slug))
    const path = postPath(doc.slug)
    safeRevalidatePath(path)
    purgePaths.push(path)
  }

  for (const category of Array.isArray(doc?.categories) ? doc.categories : []) {
    if (
      category &&
      typeof category === 'object' &&
      'slug' in category &&
      typeof category.slug === 'string'
    ) {
      tags.push(cacheTags.category(category.slug))
      const path = categoryPath(category.slug)
      safeRevalidatePath(path)
      purgePaths.push(path)
    }
  }

  for (const tag of Array.isArray(doc?.tags) ? doc.tags : []) {
    if (tag && typeof tag === 'object' && 'slug' in tag && typeof tag.slug === 'string') {
      tags.push(cacheTags.tag(tag.slug))
      const path = tagPath(tag.slug)
      safeRevalidatePath(path)
      purgePaths.push(path)
    }
  }

  for (const author of Array.isArray(doc?.authors) ? doc.authors : []) {
    if (
      author &&
      typeof author === 'object' &&
      'slug' in author &&
      typeof author.slug === 'string'
    ) {
      tags.push(cacheTags.author(author.slug))
      const path = authorPath(author.slug)
      safeRevalidatePath(path)
      purgePaths.push(path)
    }
  }

  revalidateSitemapPath(purgePaths)
  revalidateTags(tags)
  purgeCloudflarePaths(purgePaths)
}

// Revalidate just a single post's page — used when a comment is approved or
// deleted so the moderated comment thread appears on the now-ISR-cached post
// without waiting for the time-based revalidate window.
export function revalidatePostBySlug(slug: string) {
  const path = postPath(slug)
  safeRevalidatePath(path)
  safeRevalidateTag(cacheTags.post(slug))
  purgeCloudflarePaths([path])
}

export function revalidateCategoryPaths(doc: Record<string, unknown> | null | undefined) {
  const tags = [cacheTags.home, cacheTags.archive, cacheTags.layout]
  const purgePaths = ['/']

  safeRevalidatePath('/')
  safeRevalidatePath('/[slug]', 'page')

  if (typeof doc?.slug === 'string') {
    tags.push(cacheTags.category(doc.slug))
    safeRevalidatePath(categoryPath(doc.slug))
    safeRevalidatePath(`/category/${doc.slug}/page/[page]`, 'page')
    purgePaths.push(categoryPath(doc.slug))
  }

  revalidateSitemapPath(purgePaths)
  revalidateTags(tags)
  purgeCloudflarePaths(purgePaths)
}

export function revalidateTagPaths(doc: Record<string, unknown> | null | undefined) {
  const tags = [cacheTags.home, cacheTags.archive]
  const purgePaths = ['/']

  if (typeof doc?.slug === 'string') {
    tags.push(cacheTags.tag(doc.slug))
    safeRevalidatePath(tagPath(doc.slug))
    safeRevalidatePath(`/tag/${doc.slug}/page/[page]`, 'page')
    purgePaths.push(tagPath(doc.slug))
  }

  revalidateSitemapPath(purgePaths)
  revalidateTags(tags)
  purgeCloudflarePaths(purgePaths)
}

export function revalidateMediaUsage(postSlugs: string[]) {
  const tags = [cacheTags.home, cacheTags.archive]
  const purgePaths = ['/']

  safeRevalidatePath('/')

  for (const slug of postSlugs) {
    tags.push(cacheTags.post(slug))
    safeRevalidatePath(postPath(slug))
    purgePaths.push(postPath(slug))
  }

  revalidateTags(tags)
  purgeCloudflarePaths(purgePaths)
}

export function revalidatePagePaths(doc: Record<string, unknown> | null | undefined) {
  revalidateTags([cacheTags.layout])
  safeRevalidatePath('/')
  const purgePaths = ['/']

  if (typeof doc?.slug === 'string') {
    safeRevalidatePath(pagePath(doc.slug))
    safeRevalidatePath(`/pages/${doc.slug}`)
    // purgeCloudflarePaths normalizes the trailing slash to match the edge key.
    purgePaths.push(pagePath(doc.slug), `/pages/${doc.slug}`)
  }

  revalidateSitemapPath(purgePaths)
  purgeCloudflarePaths(purgePaths)
}

export function revalidateAuthorPaths(doc: Record<string, unknown> | null | undefined) {
  const purgePaths = ['/sitemap.xml']
  safeRevalidatePath('/sitemap.xml')

  if (typeof doc?.slug === 'string') {
    safeRevalidateTag(cacheTags.author(doc.slug))
    const path = authorPath(doc.slug)
    safeRevalidatePath(path)
    safeRevalidatePath(`/author/${doc.slug}/page/[page]`, 'page')
    purgePaths.push(path)
  }

  purgeCloudflarePaths(purgePaths)
}
