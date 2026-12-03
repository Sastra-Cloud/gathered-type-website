import config from '@payload-config'
import type { MetadataRoute } from 'next'
import { getPayload } from 'payload'

import {
  absoluteUrl,
  archivePagePath,
  authorPath,
  categoryPath,
  pagePath,
  postPath,
  tagPath,
} from '@/lib/urls'
import { bookPath } from '@/lib/books/display'
import { getSitemapBooks } from '@/lib/books/queries'
import { getSitemapRelationCounts } from '@/lib/sitemap-counts'
import { TAG_MIN_INDEXABLE_POSTS } from '@/lib/tags'

export const revalidate = 3600

const ARCHIVE_PAGE_SIZE = 10

type SitemapArchiveDoc = {
  id: number | string
  slug?: string | null
}

type SitemapRouteDoc = {
  slug?: string | null
  updatedAt?: string | null
}

type SitemapRouteDocWithSlug = SitemapRouteDoc & {
  slug: string
}

function hasSlug(doc: SitemapRouteDoc): doc is SitemapRouteDocWithSlug {
  return typeof doc.slug === 'string' && doc.slug.length > 0
}

function archivePageEntries({
  basePath,
  changeFrequency,
  priority,
  totalDocs,
}: {
  basePath: string
  changeFrequency: MetadataRoute.Sitemap[number]['changeFrequency']
  priority: number
  totalDocs: number
}): MetadataRoute.Sitemap {
  const totalPages = Math.ceil(totalDocs / ARCHIVE_PAGE_SIZE)
  if (totalPages <= 1) return []

  return Array.from({ length: totalPages - 1 }, (_, index) => ({
    url: absoluteUrl(archivePagePath(basePath, index + 2)),
    changeFrequency,
    lastModified: new Date(),
    priority,
  }))
}

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const now = new Date()
  const staticEntries: MetadataRoute.Sitemap = [
    {
      url: absoluteUrl('/'),
      lastModified: now,
      changeFrequency: 'daily',
      priority: 1,
    },
    {
      url: absoluteUrl('/latest/'),
      lastModified: now,
      changeFrequency: 'daily',
      priority: 0.7,
    },
    {
      url: absoluteUrl('/popular/'),
      lastModified: now,
      changeFrequency: 'daily',
      priority: 0.7,
    },
    {
      url: absoluteUrl('/hot/'),
      lastModified: now,
      changeFrequency: 'daily',
      priority: 0.6,
    },
    {
      url: absoluteUrl('/trending/'),
      lastModified: now,
      changeFrequency: 'daily',
      priority: 0.6,
    },
    {
      url: absoluteUrl('/resources/'),
      lastModified: now,
      changeFrequency: 'daily',
      priority: 0.7,
    },
  ]

  try {
    const payload = await getPayload({ config })
    const [posts, pages, categories, tags, authors, relationCounts] = await Promise.all([
      // `pagination: false` returns every matching doc — without it Payload
      // defaults to limit 10 and our hard cap of 1000 was leaving ~1,500
      // older posts (and any future growth beyond that) out of the sitemap
      // entirely, hiding the bulk of the back-catalogue from Google.
      payload.find({
        collection: 'posts',
        where: {
          and: [
            { _status: { equals: 'published' } },
            { publishedAt: { less_than_equal: now.toISOString() } },
          ],
        },
        sort: '-publishedAt',
        pagination: false,
        select: {
          slug: true,
          updatedAt: true,
        },
      }),
      payload.find({
        collection: 'pages',
        where: { _status: { equals: 'published' } },
        sort: '-updatedAt',
        pagination: false,
        select: {
          slug: true,
          updatedAt: true,
        },
      }),
      payload.find({
        collection: 'categories',
        sort: 'name',
        pagination: false,
        select: {
          slug: true,
          updatedAt: true,
        },
      }),
      payload.find({
        collection: 'tags',
        sort: 'name',
        pagination: false,
        select: {
          slug: true,
          updatedAt: true,
        },
      }),
      payload.find({
        collection: 'users',
        where: {
          slug: {
            exists: true,
          },
        },
        sort: 'name',
        pagination: false,
        overrideAccess: true,
        select: {
          slug: true,
          updatedAt: true,
        },
      }),
      getSitemapRelationCounts(payload, now),
    ])

    // Count published posts per tag once, then reuse the totals for both the
    // sitemap threshold and the pagination entries (no extra queries vs. the
    // old per-tag pagination count). The WordPress import left ~7,600 tags,
    // most with only one or two posts — listing those thin archives wastes
    // crawl budget and bloats the index, so only tags at/above
    // TAG_MIN_INDEXABLE_POSTS make it into the sitemap (and stay indexable;
    // tag/[slug] applies the same threshold for `noindex`).
    const tagDocs = (tags.docs as Array<SitemapArchiveDoc & SitemapRouteDoc>).filter(
      (tag): tag is SitemapArchiveDoc & SitemapRouteDocWithSlug => hasSlug(tag),
    )

    const categoryPagination = (categories.docs as SitemapArchiveDoc[])
      .filter((category) => category.slug)
      .map((category) =>
        archivePageEntries({
          basePath: categoryPath(category.slug || ''),
          changeFrequency: 'weekly',
          priority: 0.5,
          totalDocs: relationCounts.category.get(String(category.id)) || 0,
        }),
      )
    const authorPagination = (authors.docs as SitemapArchiveDoc[])
      .filter((author) => author.slug)
      .map((author) =>
        archivePageEntries({
          basePath: authorPath(author.slug || ''),
          changeFrequency: 'weekly',
          priority: 0.4,
          totalDocs: relationCounts.author.get(String(author.id)) || 0,
        }),
      )

    const tagPostCounts = relationCounts.tag
    const indexableTags = tagDocs.filter(
      (tag) => (tagPostCounts.get(String(tag.id)) || 0) >= TAG_MIN_INDEXABLE_POSTS,
    )
    const tagPagination = indexableTags.map((tag) =>
      archivePageEntries({
        basePath: tagPath(tag.slug),
        changeFrequency: 'weekly',
        priority: 0.4,
        totalDocs: tagPostCounts.get(String(tag.id)) || 0,
      }),
    )

    const books = await getSitemapBooks().catch(() => [])

    return [
      ...staticEntries,
      ...books.map((book) => ({
        url: absoluteUrl(bookPath(book.documentId)),
        lastModified:
          book.updatedAt || book.publishedAt
            ? new Date(book.updatedAt || book.publishedAt || '')
            : now,
        changeFrequency: 'weekly' as const,
        priority: 0.6,
      })),
      ...(pages.docs as SitemapRouteDoc[]).filter(hasSlug).map((page) => ({
        url: absoluteUrl(pagePath(page.slug)),
        lastModified: page.updatedAt ? new Date(page.updatedAt) : now,
        changeFrequency: 'monthly' as const,
        priority: 0.7,
      })),
      ...(posts.docs as SitemapRouteDoc[]).filter(hasSlug).map((post) => ({
        url: absoluteUrl(postPath(post.slug)),
        lastModified: post.updatedAt ? new Date(post.updatedAt) : now,
        changeFrequency: 'weekly' as const,
        priority: 0.9,
      })),
      ...(categories.docs as SitemapRouteDoc[]).filter(hasSlug).map((category) => ({
        url: absoluteUrl(categoryPath(category.slug)),
        lastModified: category.updatedAt ? new Date(category.updatedAt) : now,
        changeFrequency: 'weekly' as const,
        priority: 0.6,
      })),
      ...indexableTags.map((tag) => ({
        url: absoluteUrl(tagPath(tag.slug)),
        lastModified: tag.updatedAt ? new Date(tag.updatedAt) : now,
        changeFrequency: 'weekly' as const,
        priority: 0.5,
      })),
      ...(authors.docs as SitemapRouteDoc[]).filter(hasSlug).map((author) => ({
        url: absoluteUrl(authorPath(author.slug)),
        lastModified: author.updatedAt ? new Date(author.updatedAt) : now,
        changeFrequency: 'weekly' as const,
        priority: 0.5,
      })),
      ...categoryPagination.flat(),
      ...tagPagination.flat(),
      ...authorPagination.flat(),
    ]
  } catch {
    return staticEntries
  }
}
