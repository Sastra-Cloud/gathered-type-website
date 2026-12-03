import { formatNumber } from '@/lib/utils'
import { message, siteLocale } from '@/i18n'
import { getSiteIdentity } from '@/lib/get-site-identity'
import config from '@payload-config'
import { sql } from '@payloadcms/db-postgres'
import type { Metadata } from 'next'
import Link from 'next/link'
import { getPayload, type Where } from 'payload'
import { cache } from 'react'

import { Breadcrumbs } from '@/components/breadcrumbs'
import { PostCard, type PostCardPost } from '@/components/post-card'
import { searchResultsPageJsonLd, serializeJsonLd } from '@/lib/jsonld'
import { attachPostCardCounters } from '@/lib/post-card-counters'
import { seoTitle } from '@/lib/seo'
import { categoryPath } from '@/lib/urls'
import { HighlightedText } from '@/components/highlighted-text'
import {
  buildHighlightSnippet,
  khmerSearch,
  normalizeKhmer,
  orderByIds,
  KHMER_QUERY_MAX_LEN,
} from '@/utilities/khmerSearch'

type Props = {
  searchParams?: Promise<{
    page?: string
    q?: string
    sort?: string
  }>
}

type SearchCategory = {
  id: number | string
  name?: null | string
  slug?: null | string
}

const getPayloadClient = cache(async function getPayloadClient() {
  return getPayload({ config })
})

export async function generateMetadata(): Promise<Metadata> {
  const brand = await getSiteIdentity()
  return {
    title: seoTitle(message('search'), brand.name),
    alternates: { canonical: '/search/' },
    openGraph: {
      locale: siteLocale.openGraph,
      title: message('search'),
      url: '/search/',
      siteName: brand.name,
    },
  }
}

function normalizeQuery(value: string | undefined) {
  return normalizeKhmer(value).trim().slice(0, KHMER_QUERY_MAX_LEN)
}

function normalizeSort(value: string | undefined) {
  return value === 'oldest' ? 'oldest' : 'newest'
}

function searchHref({ page, q, sort }: { page?: number; q: string; sort: string }) {
  const params = new URLSearchParams()

  if (q) params.set('q', q)
  if (sort === 'oldest') params.set('sort', sort)
  if (page && page > 1) params.set('page', String(page))

  const query = params.toString()
  return query ? `/search/?${query}` : '/search/'
}

const POSTS_PER_PAGE = 10

const POST_CARD_SELECT = {
  categories: true,
  excerpt: true,
  featuredImage: true,
  flags: true,
  postFormat: true,
  publishedAt: true,
  slug: true,
  title: true,
} as const

const findPosts = cache(async function findPosts({
  page,
  q,
  sort,
}: {
  page: number
  q: string
  sort: string
}) {
  const payload = await getPayloadClient()
  const now = new Date().toISOString()
  const published: Where[] = [
    { _status: { equals: 'published' } },
    { publishedAt: { less_than_equal: now } },
  ]

  if (!q) {
    const result = await payload.find({
      collection: 'posts',
      where: { and: published },
      sort: sort === 'oldest' ? 'publishedAt' : '-publishedAt',
      limit: POSTS_PER_PAGE,
      page,
      depth: 1,
      select: POST_CARD_SELECT,
    })
    return {
      docs: result.docs,
      totalDocs: result.totalDocs,
      totalPages: result.totalPages || 1,
      tokens: [] as string[],
    }
  }

  // With a query, run the Khmer-aware cascade for IDs and let Payload hydrate
  // (so access control + relations + lifecycle hooks behave normally).
  const baseWhere = sql`"_status" = 'published' AND "published_at" <= ${now}::timestamptz`
  const order =
    sort === 'oldest'
      ? sql`published_at ASC NULLS LAST, id ASC`
      : sql`published_at DESC NULLS LAST, id DESC`

  const { ids, total, tokens } = await khmerSearch(payload, q, {
    baseWhere,
    limit: POSTS_PER_PAGE,
    offset: (page - 1) * POSTS_PER_PAGE,
    orderBy: order,
  })

  if (ids.length === 0) {
    return { docs: [], totalDocs: 0, totalPages: 1, tokens }
  }

  const hydrated = await payload.find({
    collection: 'posts',
    where: { id: { in: ids } },
    limit: ids.length,
    depth: 1,
    select: POST_CARD_SELECT,
  })

  const ordered = orderByIds(hydrated.docs, ids)
  return {
    docs: ordered,
    totalDocs: total,
    totalPages: Math.max(1, Math.ceil(total / POSTS_PER_PAGE)),
    tokens,
  }
})

const findSearchFallback = cache(async function findSearchFallback() {
  const payload = await getPayloadClient()
  const now = new Date().toISOString()
  const recentPostsPromise = payload.find({
    collection: 'posts',
    where: {
      and: [{ _status: { equals: 'published' } }, { publishedAt: { less_than_equal: now } }],
    },
    sort: '-publishedAt',
    limit: 6,
    depth: 1,
    select: {
      categories: true,
      excerpt: true,
      featuredImage: true,
      flags: true,
      postFormat: true,
      publishedAt: true,
      slug: true,
      title: true,
    },
  })
  const primaryCategoriesPromise = payload.find({
    collection: 'categories',
    where: {
      showInPrimaryNav: {
        equals: true,
      },
    },
    sort: 'navOrder',
    limit: 6,
    depth: 0,
    select: {
      id: true,
      name: true,
      slug: true,
    },
  })

  const [recentPosts, primaryCategories] = await Promise.all([
    recentPostsPromise,
    primaryCategoriesPromise,
  ])

  if (primaryCategories.docs.length > 0) {
    return {
      categories: primaryCategories.docs as SearchCategory[],
      recentPosts: recentPosts.docs,
    }
  }

  const categories = await payload.find({
    collection: 'categories',
    sort: 'name',
    limit: 6,
    depth: 0,
    select: {
      id: true,
      name: true,
      slug: true,
    },
  })

  return {
    categories: categories.docs as SearchCategory[],
    recentPosts: recentPosts.docs,
  }
})

function SearchForm({ q, sort }: { q: string; sort: string }) {
  return (
    <form action="/search/" className="mt-8 grid gap-3 font-sans sm:grid-cols-[1fr_auto_auto]">
      <label className="sr-only" htmlFor="search-q">
        {message('search')}
      </label>
      <input
        id="search-q"
        name="q"
        defaultValue={q}
        className="h-11 rounded-sm border border-border bg-background px-3 text-base text-foreground outline-none transition-colors focus:border-primary focus:ring-2 focus:ring-ring/25"
        placeholder={message('searchArticles')}
        maxLength={120}
      />
      <label className="sr-only" htmlFor="search-sort">
        {message('sort')}
      </label>
      <select
        id="search-sort"
        name="sort"
        defaultValue={sort}
        className="h-11 rounded-sm border border-border bg-background px-3 text-sm text-foreground outline-none transition-colors focus:border-primary focus:ring-2 focus:ring-ring/25"
      >
        <option value="newest">{message('newest')}</option>
        <option value="oldest">{message('oldest')}</option>
      </select>
      <button
        type="submit"
        className="h-11 rounded-sm bg-primary px-4 text-sm font-semibold uppercase tracking-normal text-primary-foreground transition-colors hover:bg-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
      >
        {message('search')}
      </button>
    </form>
  )
}

function ResultsList({ posts, tokens }: { posts: PostCardPost[]; tokens: string[] }) {
  const hasTokens = tokens.length > 0

  return (
    <div className="mt-8 grid gap-x-7 gap-y-10 sm:grid-cols-2 lg:grid-cols-3">
      {posts.map((post) => {
        if (!hasTokens) return <PostCard key={post.id} post={post} />

        const titleParts = buildHighlightSnippet(post.title, tokens, { maxLen: 200, lead: 0 })
        // Prefer the excerpt for the snippet — it's longer and the term is
        // more likely to land mid-text, which is when a context window helps.
        // If the excerpt has no match (or no excerpt), fall back to the title
        // (already highlighted up top) so we don't render a misleading preview.
        const excerptSource = post.excerpt && post.excerpt.length > 0 ? post.excerpt : null
        const snippetParts = excerptSource
          ? buildHighlightSnippet(excerptSource, tokens, { maxLen: 180, lead: 32 })
          : []
        const snippetHasMatch = snippetParts.some((p) => p.match)

        return (
          <PostCard
            key={post.id}
            post={post}
            titleSlot={
              titleParts.length > 0 ? <HighlightedText parts={titleParts} /> : undefined
            }
            excerptSlot={
              snippetHasMatch ? (
                <HighlightedText parts={snippetParts} />
              ) : excerptSource ? (
                <span className="text-muted-foreground">{excerptSource}</span>
              ) : undefined
            }
          />
        )
      })}
    </div>
  )
}

function Pagination({
  page,
  q,
  sort,
  totalPages,
}: {
  page: number
  q: string
  sort: string
  totalPages: number
}) {
  if (totalPages <= 1) return null

  return (
    <nav className="mt-10 flex items-center justify-between font-sans text-sm">
      {page > 1 ? (
        <Link
          href={searchHref({ page: page - 1, q, sort })}
          rel="prev"
          className="text-muted-foreground underline underline-offset-4 transition-colors hover:text-foreground"
        >
          {message('newer')}
        </Link>
      ) : (
        <span />
      )}
      <span className="text-muted-foreground">
        {message('page')} {page} / {totalPages}
      </span>
      {page < totalPages ? (
        <Link
          href={searchHref({ page: page + 1, q, sort })}
          rel="next"
          className="text-muted-foreground underline underline-offset-4 transition-colors hover:text-foreground"
        >
          {message('older')}
        </Link>
      ) : (
        <span />
      )}
    </nav>
  )
}

function SearchEmptyState({
  categories,
  hasQuery,
  q,
  recentPosts,
}: {
  categories: SearchCategory[]
  hasQuery: boolean
  q: string
  recentPosts: PostCardPost[]
}) {
  return (
    <div className="mt-10 border-t border-border/60 pt-8 font-sans">
      <p className="text-sm text-muted-foreground">
        {hasQuery
          ? message('noQueryResults', q)
          : message('noArticles')}
      </p>
      {hasQuery && (
        <Link
          href="/search/"
          className="mt-4 inline-flex rounded-sm border border-border px-3 py-2 text-sm font-semibold text-foreground transition-colors hover:border-primary hover:text-primary"
        >
          {message('clearSearch')}
        </Link>
      )}

      {recentPosts.length > 0 && (
        <section className="mt-8" aria-labelledby="search-recent-posts">
          <h2 id="search-recent-posts" className="font-sans text-lg font-bold">
            {message('latestArticles')}
          </h2>
          <div className="mt-4 grid gap-x-7 gap-y-10 sm:grid-cols-2 lg:grid-cols-3">
            {recentPosts.map((post) => (
              <PostCard key={post.id} post={post} />
            ))}
          </div>
        </section>
      )}

      {categories.length > 0 && (
        <section className="mt-10" aria-labelledby="search-categories">
          <h2 id="search-categories" className="font-sans text-lg font-bold">
            {message('browseCategories')}
          </h2>
          <div className="mt-4 flex flex-wrap gap-2">
            {categories.map((category) =>
              category.slug && category.name ? (
                <Link
                  key={category.id}
                  href={categoryPath(category.slug)}
                  className="rounded-sm border border-border px-3 py-2 text-sm text-foreground transition-colors hover:border-primary hover:text-primary"
                >
                  {category.name}
                </Link>
              ) : null,
            )}
          </div>
        </section>
      )}

      {hasQuery && (
        <p className="mt-8 max-w-xl text-sm leading-relaxed text-muted-foreground">
          {message('searchTips')}
        </p>
      )}
    </div>
  )
}

export default async function SearchPage({ searchParams }: Props) {
  const brand = await getSiteIdentity()
  const query = await searchParams
  const q = normalizeQuery(query?.q)
  const sort = normalizeSort(query?.sort)
  const page = Math.max(1, Number(query?.page || 1) || 1)
  const posts = await findPosts({ page, q, sort })
  const postsWithCounters = await attachPostCardCounters(posts.docs as PostCardPost[])
  const hasQuery = q.length > 0
  const fallback = posts.docs.length === 0 ? await findSearchFallback() : null
  const fallbackRecentPosts = fallback
    ? await attachPostCardCounters(fallback.recentPosts as PostCardPost[])
    : []

  return (
    <main className="editorial-shell mx-auto px-6 py-16">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: serializeJsonLd(searchResultsPageJsonLd(brand, hasQuery ? q : undefined)),
        }}
      />
      <Breadcrumbs items={[{ href: '/', label: message('home') }, { label: message('search') }]} />
      <header className="stagger-in">
        <p className="font-label text-xs tracking-normal text-primary">
          {message('search')}
        </p>
        <h1 className="mt-3 text-[2.15rem] font-normal leading-[1.16] sm:text-[2.65rem]">
          {message('searchSite', brand.localName)}
        </h1>
        <p className="mt-4 max-w-2xl text-lg leading-relaxed text-muted-foreground">
          {hasQuery
            ? message('queryResults', formatNumber(posts.totalDocs, { useGrouping: true }), q)
            : message('searchArchive')}
        </p>
        <SearchForm q={q} sort={sort} />
      </header>

      <section className="stagger-in stagger-in-delay-1" aria-live="polite">
        {posts.docs.length > 0 ? (
          <>
            <ResultsList posts={postsWithCounters} tokens={posts.tokens} />
            <Pagination page={page} q={q} sort={sort} totalPages={posts.totalPages || 1} />
          </>
        ) : (
          <SearchEmptyState
            categories={fallback?.categories || []}
            hasQuery={hasQuery}
            q={q}
            recentPosts={fallbackRecentPosts}
          />
        )}
      </section>
    </main>
  )
}
