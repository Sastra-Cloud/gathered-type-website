import { message } from '@/i18n'
import { getSiteIdentity } from '@/lib/get-site-identity'
import config from '@payload-config'
import Link from 'next/link'
import { getPayload, type Where } from 'payload'
import { cache } from 'react'

import { Breadcrumbs } from '@/components/breadcrumbs'
import { PostCard, type PostCardPost } from '@/components/post-card'
import { findArchiveSettings, type ArchiveLayout } from '@/lib/archive-settings'
import { breadcrumbJsonLd, serializeJsonLd } from '@/lib/jsonld'
import { attachPostCardCounters } from '@/lib/post-card-counters'
import { absoluteUrl } from '@/lib/urls'

export type DiscoveryMode = 'hot' | 'latest' | 'popular' | 'trending'

type DiscoveryConfig = {
  description: string
  eyebrow: string
  title: string
}

const discoveryConfig: Record<DiscoveryMode, DiscoveryConfig> = {
  hot: {
    description: message('hotDescription'),
    eyebrow: message('hot'),
    title: message('hotArticles'),
  },
  latest: {
    description: message('latestDescription'),
    eyebrow: message('latest'),
    title: message('latestArticles'),
  },
  popular: {
    description: message('popularDescription'),
    eyebrow: message('popular'),
    title: message('popularArticles'),
  },
  trending: {
    description: message('trendingDescription'),
    eyebrow: message('trending'),
    title: message('trendingArticles'),
  },
}

type PostCounterDoc = {
  post?: number | string | { id?: number | string } | null
}

type PostCounterDayDoc = PostCounterDoc & {
  comments?: null | number
  reactions?: Record<string, null | number | undefined> | null
  shares?: null | number
  views?: null | number
}

const postCardSelect = {
  categories: true,
  excerpt: true,
  featuredImage: true,
  flags: true,
  postFormat: true,
  publishedAt: true,
  slug: true,
  title: true,
} as const

const getPayloadClient = cache(async function getPayloadClient() {
  return getPayload({ config })
})

function numeric(value: unknown) {
  return typeof value === 'number' && Number.isFinite(value) ? value : 0
}

function publishedWhere(extra?: Where): Where {
  const clauses: Where[] = [
    { _status: { equals: 'published' } },
    { publishedAt: { less_than_equal: new Date().toISOString() } },
  ]

  if (extra) clauses.push(extra)

  return { and: clauses }
}

function postIDFromCounter(counter: PostCounterDoc) {
  if (typeof counter.post === 'number' || typeof counter.post === 'string') return counter.post
  return counter.post?.id || null
}

function discoveryPath(mode: DiscoveryMode) {
  return `/${mode}/`
}

function discoveryHref({ mode, page }: { mode: DiscoveryMode; page?: number }) {
  if (!page || page <= 1) return discoveryPath(mode)
  return `${discoveryPath(mode)}?page=${page}`
}

const findPublishedPostByID = cache(async function findPublishedPostByID(id: number | string) {
  const payload = await getPayloadClient()
  const { docs } = await payload.find({
    collection: 'posts',
    where: publishedWhere({ id: { equals: id } }),
    limit: 1,
    depth: 1,
    select: postCardSelect,
  })

  return (docs[0] as PostCardPost | undefined) || null
})

const findFlaggedPosts = cache(async function findFlaggedPosts(
  mode: DiscoveryMode,
  page: number,
  limit: number,
) {
  const payload = await getPayloadClient()
  const flag =
    mode === 'hot'
      ? 'flags.isHot'
      : mode === 'popular'
        ? 'flags.isPopular'
        : mode === 'trending'
          ? 'flags.isTrending'
          : null

  return payload.find({
    collection: 'posts',
    where: publishedWhere(flag ? { [flag]: { equals: true } } : undefined),
    sort: '-publishedAt',
    limit,
    page,
    depth: 1,
    select: postCardSelect,
  })
})

const findPopularPosts = cache(async function findPopularPosts(page: number, limit: number) {
  const payload = await getPayloadClient()
  const counters = await payload.find({
    collection: 'post-counters',
    sort: '-viewsTotal',
    limit,
    page,
    depth: 0,
    select: {
      post: true,
    },
  })

  const ids = (counters.docs as PostCounterDoc[])
    .map(postIDFromCounter)
    .filter((id): id is number | string => typeof id === 'number' || typeof id === 'string')

  const posts = (await Promise.all(ids.map((id) => findPublishedPostByID(id)))).filter(
    (post): post is PostCardPost => Boolean(post),
  )

  if (posts.length > 0) {
    return {
      docs: posts,
      totalPages: counters.totalPages || 1,
    }
  }

  const fallback = await findFlaggedPosts('popular', page, limit)
  return {
    docs: fallback.docs as PostCardPost[],
    totalPages: fallback.totalPages || 1,
  }
})

function dateKeyDaysAgo(daysAgo: number) {
  const date = new Date()
  date.setUTCHours(0, 0, 0, 0)
  date.setUTCDate(date.getUTCDate() - daysAgo)
  return date.toISOString().slice(0, 10)
}

function reactionScore(reactions: PostCounterDayDoc['reactions']): number {
  if (!reactions) return 0

  return Object.values(reactions).reduce<number>((sum, value) => sum + numeric(value), 0)
}

const findTrendingPosts = cache(async function findTrendingPosts(page: number, limit: number) {
  const payload = await getPayloadClient()
  const counters = await payload.find({
    collection: 'post-counter-days',
    where: {
      dateKey: {
        greater_than_equal: dateKeyDaysAgo(6),
      },
    },
    sort: '-dateKey',
    limit: 250,
    depth: 0,
    pagination: false,
    overrideAccess: true,
    select: {
      comments: true,
      post: true,
      reactions: true,
      shares: true,
      views: true,
    },
  })

  const scores = new Map<string, { id: number | string; score: number }>()

  ;(counters.docs as PostCounterDayDoc[]).forEach((counter) => {
    const id = postIDFromCounter(counter)
    if (!id) return

    const key = String(id)
    const score =
      numeric(counter.views) +
      numeric(counter.shares) * 3 +
      numeric(counter.comments) * 4 +
      reactionScore(counter.reactions) * 2
    const current = scores.get(key)

    scores.set(key, {
      id,
      score: (current?.score || 0) + score,
    })
  })

  const ranked = Array.from(scores.values())
    .filter((item) => item.score > 0)
    .sort((a, b) => b.score - a.score)

  if (ranked.length === 0) {
    const fallback = await findFlaggedPosts('trending', page, limit)
    return {
      docs: fallback.docs as PostCardPost[],
      totalPages: fallback.totalPages || 1,
    }
  }

  const pageStart = (page - 1) * limit
  const pageItems = ranked.slice(pageStart, pageStart + limit)
  const posts = (await Promise.all(pageItems.map((item) => findPublishedPostByID(item.id)))).filter(
    (post): post is PostCardPost => Boolean(post),
  )

  return {
    docs: posts,
    totalPages: Math.max(1, Math.ceil(ranked.length / limit)),
  }
})

const findDiscoveryPosts = cache(async function findDiscoveryPosts(
  mode: DiscoveryMode,
  page: number,
  limit: number,
) {
  if (mode === 'popular') return findPopularPosts(page, limit)
  if (mode === 'trending') return findTrendingPosts(page, limit)

  const posts = await findFlaggedPosts(mode, page, limit)
  return {
    docs: posts.docs as PostCardPost[],
    totalPages: posts.totalPages || 1,
  }
})

function Pagination({
  mode,
  page,
  totalPages,
}: {
  mode: DiscoveryMode
  page: number
  totalPages: number
}) {
  if (totalPages <= 1) return null

  return (
    <nav className="mt-10 flex items-center justify-between font-sans text-sm">
      {page > 1 ? (
        <Link
          href={discoveryHref({ mode, page: page - 1 })}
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
          href={discoveryHref({ mode, page: page + 1 })}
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

export function discoveryTitle(mode: DiscoveryMode) {
  return discoveryConfig[mode].title
}

export function discoveryDescription(mode: DiscoveryMode, siteName: string) {
  return discoveryConfig[mode].description.replace('{site}', () => siteName)
}

export async function DiscoveryArchive({ mode, page }: { mode: DiscoveryMode; page: number }) {
  const [archiveSettings, brand] = await Promise.all([findArchiveSettings(), getSiteIdentity()])
  const config = discoveryConfig[mode]
  const posts = await findDiscoveryPosts(mode, page, archiveSettings.postsPerPage)
  const postsWithCounters = await attachPostCardCounters(posts.docs)
  const cardVariant: ArchiveLayout = archiveSettings.defaultLayout

  return (
    <main className="editorial-shell mx-auto px-6 py-16 xl:py-20 2xl:py-24">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: serializeJsonLd(
            breadcrumbJsonLd([
              { name: message('home'), url: absoluteUrl('/') },
              { name: config.title, url: absoluteUrl(discoveryPath(mode)) },
            ]),
          ),
        }}
      />
      <Breadcrumbs items={[{ href: '/', label: message('home') }, { label: config.title }]} />
      <header className="stagger-in">
        <p className="font-label text-xs font-semibold tracking-normal text-primary">
          {config.eyebrow}
        </p>
        <h1 className="mt-3 text-[2.15rem] font-normal leading-[1.16] sm:text-[2.65rem] xl:text-[3rem] 2xl:text-[3.4rem]">
          {config.title}
        </h1>
        <p className="mt-4 max-w-2xl text-lg leading-relaxed text-muted-foreground xl:max-w-3xl xl:text-xl">
          {discoveryDescription(mode, brand.localName)}
        </p>
      </header>

      <section
        className={
          cardVariant === 'list'
            ? 'mt-12 grid gap-8 xl:gap-10 stagger-in stagger-in-delay-1'
            : 'mt-12 grid gap-x-7 gap-y-10 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 xl:gap-x-8 xl:gap-y-12 3xl:gap-x-10 stagger-in stagger-in-delay-1'
        }
      >
        {postsWithCounters.map((post) => (
          <PostCard key={post.id} post={post} variant={cardVariant} />
        ))}
        {postsWithCounters.length === 0 && (
          <p className="font-sans text-sm text-muted-foreground">
            {message('archiveEmpty')}
          </p>
        )}
      </section>

      <Pagination mode={mode} page={page} totalPages={posts.totalPages} />
    </main>
  )
}
