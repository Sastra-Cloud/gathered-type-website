import type { NextRequest } from 'next/server'
import { NextResponse } from 'next/server'

import type { LegacyRedirect } from './lib/legacy-redirects'

const INTERNAL_ORIGIN = `http://127.0.0.1:${process.env.PORT || '3051'}`

const CURRENT_ROOT_ROUTES = new Set([
  'admin',
  'api',
  'author',
  'category',
  'healthz',
  'hot',
  'latest',
  'page',
  'pages',
  'popular',
  'readyz',
  'resources',
  'search',
  'share-image',
  'tag',
  'trending',
])

function shouldLookUpRedirect(request: NextRequest): boolean {
  if (request.method !== 'GET' && request.method !== 'HEAD') return false

  const pathname = request.nextUrl.pathname
  if (pathname === '/') return request.nextUrl.search.length > 0

  const rootSegment = pathname.replace(/^\/+|\/+$/g, '')
  if (!rootSegment || rootSegment.includes('/') || rootSegment.includes('.')) return false

  return !CURRENT_ROOT_ROUTES.has(rootSegment.toLowerCase())
}

function isRedirectLoop(request: NextRequest, destination: URL): boolean {
  const current = new URL(request.url)
  return (
    current.origin === destination.origin &&
    current.pathname === destination.pathname &&
    current.search === destination.search
  )
}

export async function proxy(request: NextRequest) {
  if (!shouldLookUpRedirect(request)) return NextResponse.next()

  try {
    const lookupURL = new URL('/api/legacy-redirect', INTERNAL_ORIGIN)
    lookupURL.searchParams.set(
      'source',
      `${request.nextUrl.pathname}${request.nextUrl.search}`,
    )
    const lookupResponse = await fetch(lookupURL, {
      cache: 'no-store',
      signal: AbortSignal.timeout(3000),
    })
    if (!lookupResponse.ok) return NextResponse.next()

    const redirect = (await lookupResponse.json()) as LegacyRedirect
    const destination = new URL(redirect.destination, request.url)

    // Preserve tracking/query parameters when the matched `from` entry was
    // path-only. Exact query redirects such as `/?p=123` keep their configured
    // destination untouched.
    if (!redirect.matchedSource.includes('?') && !destination.search && request.nextUrl.search) {
      destination.search = request.nextUrl.search
    }

    if (isRedirectLoop(request, destination)) return NextResponse.next()

    return NextResponse.redirect(destination, 308)
  } catch (error) {
    // Redirect lookup must fail open: a transient database interruption should
    // not take down otherwise cacheable public content.
    console.warn(
      `[legacy-redirect] lookup failed: ${error instanceof Error ? error.message : String(error)}`,
    )
    return NextResponse.next()
  }
}

export const config = {
  // Migrated WordPress pretty links and `?p=123` short links are root-level.
  // Scoping Proxy here avoids a database lookup for APIs, assets and archives.
  matcher: ['/', '/:slug'],
}
