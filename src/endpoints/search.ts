import { sql } from '@payloadcms/db-postgres'
import type { Endpoint, PayloadRequest } from 'payload'

import { mediaAlt, mediaUrl, relationDocs } from '../lib/content'
import { createRateLimiter } from '../lib/rate-limit'
import { postPath } from '../lib/urls'
import { khmerSearch, normalizeKhmer, orderByIds, KHMER_QUERY_MAX_LEN } from '../utilities/khmerSearch'

const MIN_QUERY_LENGTH = 2
const MAX_SUGGESTIONS = 6
const SEARCH_SUGGESTION_RATE_LIMIT = 60
const rateLimit = createRateLimiter()

function normalizeQuery(value: string | null) {
  return normalizeKhmer(value).trim().slice(0, KHMER_QUERY_MAX_LEN)
}

async function handleSearchSuggestions(req: PayloadRequest) {
  if (rateLimit(req, { max: SEARCH_SUGGESTION_RATE_LIMIT, scope: 'search-suggestions' })) {
    return Response.json({ error: 'rate_limited', suggestions: [] }, { status: 429 })
  }

  const { searchParams } = new URL(req.url || 'http://payload.local/api/search-suggestions')
  const q = normalizeQuery(searchParams.get('q'))

  if (q.length < MIN_QUERY_LENGTH) {
    return Response.json({ suggestions: [] })
  }

  const now = new Date().toISOString()
  // Match the visibility gate the search page uses, but anchored in raw SQL so
  // the cascade can run as a single query against the indexed normalized columns.
  const baseWhere = sql`"_status" = 'published' AND "published_at" <= ${now}::timestamptz`

  const { ids } = await khmerSearch(req.payload, q, {
    baseWhere,
    limit: MAX_SUGGESTIONS,
    orderBy: sql`published_at DESC NULLS LAST, id DESC`,
  })

  if (ids.length === 0) {
    return Response.json({ suggestions: [] })
  }

  // No `select` here — Payload's `select` returns the relationship value as-is
  // and skips deep population for upload/relationship fields, which means
  // featuredImage came back as a bare ID and mediaUrl() resolved to undefined.
  // Without select + depth: 1, featuredImage and categories arrive as populated docs.
  const { docs } = await req.payload.find({
    collection: 'posts',
    where: { id: { in: ids } },
    limit: ids.length,
    depth: 1,
  })

  const ordered = orderByIds(docs, ids)

  return Response.json({
    suggestions: ordered
      .filter((post) => post.slug && post.title)
      .map((post) => {
        const primaryCategory = relationDocs(post.categories)[0]
        const image = mediaUrl(post.featuredImage, 'thumbnail')
        return {
          href: postPath(post.slug as string),
          title: post.title as string,
          publishedAt: (post.publishedAt as string | null) ?? undefined,
          image,
          imageAlt: image ? mediaAlt(post.featuredImage) : undefined,
          categoryName: primaryCategory?.name ?? undefined,
        }
      }),
  })
}

export const searchEndpoints: Endpoint[] = [
  {
    path: '/search-suggestions',
    method: 'get',
    handler: handleSearchSuggestions,
  },
]
