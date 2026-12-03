import { after } from 'next/server'
import type { Endpoint, PayloadRequest } from 'payload'

import { createRateLimiter } from '../lib/rate-limit'

const VIEW_RATE_LIMIT = 120
const INTERACTION_RATE_LIMIT = 60
const rateLimit = createRateLimiter()

const STRAPI_BASE_URL = (process.env.STRAPI_BASE_URL || '').replace(
  /\/+$/,
  '',
)
const STRAPI_BOOKS_TOKEN = process.env.STRAPI_BOOKS_TOKEN || ''

type BookEvent = 'track-audio-play' | 'track-book-open' | 'track-download' | 'track-view'

function json(data: unknown, init?: ResponseInit) {
  return Response.json(data, init)
}

async function readBody(req: PayloadRequest) {
  try {
    if (!req.json) return {}
    return (await req.json()) as Record<string, unknown>
  } catch {
    return {}
  }
}

function documentIdFromBody(body: Record<string, unknown>) {
  return typeof body.documentId === 'string' ? body.documentId.trim() : ''
}

function proxyBookEvent(req: PayloadRequest, documentId: string, event: BookEvent, withAuth: boolean) {
  if (!STRAPI_BASE_URL) return
  after(() => {
    const headers: HeadersInit = {
      Accept: 'application/json',
      'Content-Type': 'application/json',
    }

    if (withAuth && STRAPI_BOOKS_TOKEN) {
      headers.Authorization = `Bearer ${STRAPI_BOOKS_TOKEN}`
    }

    // `source=web` keeps the website's share separate from the app's in Strapi's counters.
    void fetch(`${STRAPI_BASE_URL}/books/${encodeURIComponent(documentId)}/${event}?source=web`, {
      cache: 'no-store',
      headers,
      method: 'POST',
    })
      .then((response) => {
        // A 404 is a book that isn't published; anything else means the event was lost, such as
        // a bot check in front of Strapi.
        if (!response.ok && response.status !== 404) {
          req.payload.logger.warn({ event, status: response.status }, 'Strapi rejected a book analytics event')
        }
      })
      .catch((error) => {
        req.payload.logger.error({ err: error, event }, 'Failed to proxy book analytics event')
      })
  })
}

function makeBookEventHandler({
  event,
  max,
  scope,
  withAuth = false,
}: {
  event: BookEvent
  max: number
  scope: string
  withAuth?: boolean
}) {
  return async function handleBookEvent(req: PayloadRequest) {
    if (rateLimit(req, { max, scope })) {
      return json({ error: 'rate_limited' }, { status: 429 })
    }

    const body = await readBody(req)
    const documentId = documentIdFromBody(body)
    if (!documentId) return json({ error: 'documentId_required' }, { status: 400 })

    proxyBookEvent(req, documentId, event, withAuth)
    return new Response(null, { status: 204 })
  }
}

const MAX_PAGE_SIZE = 30
const LIST_RATE_LIMIT = 90

async function handleBookList(req: PayloadRequest) {
  if (rateLimit(req, { max: LIST_RATE_LIMIT, scope: 'books-list' })) {
    return json({ error: 'rate_limited' }, { status: 429 })
  }

  const url = new URL(req.url || '', 'http://localhost')
  const pageParam = Number(url.searchParams.get('page') || 1)
  const pageSizeParam = Number(url.searchParams.get('pageSize') || 10)

  const page = Number.isFinite(pageParam) && pageParam > 0 ? Math.floor(pageParam) : 1
  const pageSize =
    Number.isFinite(pageSizeParam) && pageSizeParam > 0
      ? Math.min(Math.floor(pageSizeParam), MAX_PAGE_SIZE)
      : 10

  try {
    const { getBooks } = await import('../lib/books/queries')
    const result = await getBooks({ page, pageSize })
    return json(result)
  } catch (error) {
    req.payload.logger.error({ err: error, page, pageSize }, 'Failed to load book list')
    return json({ error: 'upstream_error' }, { status: 502 })
  }
}

export const bookEndpoints: Endpoint[] = [
  {
    path: '/books/list',
    method: 'get',
    handler: handleBookList,
  },
  {
    path: '/books/track/view',
    method: 'post',
    handler: makeBookEventHandler({
      event: 'track-view',
      max: VIEW_RATE_LIMIT,
      scope: 'books-view',
      withAuth: true,
    }),
  },
  {
    path: '/books/track/book-open',
    method: 'post',
    handler: makeBookEventHandler({
      event: 'track-book-open',
      max: INTERACTION_RATE_LIMIT,
      scope: 'books-book-open',
    }),
  },
  {
    path: '/books/track/audio-play',
    method: 'post',
    handler: makeBookEventHandler({
      event: 'track-audio-play',
      max: INTERACTION_RATE_LIMIT,
      scope: 'books-audio-play',
    }),
  },
  {
    path: '/books/track/download',
    method: 'post',
    handler: makeBookEventHandler({
      event: 'track-download',
      max: INTERACTION_RATE_LIMIT,
      scope: 'books-download',
    }),
  },
]
