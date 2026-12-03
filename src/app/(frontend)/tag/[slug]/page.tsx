import { message, siteLocale } from '@/i18n'
import { getSiteIdentity } from '@/lib/get-site-identity'
import config from '@payload-config'
import type { Metadata } from 'next'
import { CdnImage as Image } from '@/components/cdn-image'
import Link from 'next/link'
import { notFound, permanentRedirect } from 'next/navigation'
import { getPayload } from 'payload'
import { cache } from 'react'

import {
  archiveHref,
  type ArchiveSort,
  ArchiveSortControls,
  normalizeArchiveSort,
} from '@/components/archive-sort-controls'
import { Breadcrumbs } from '@/components/breadcrumbs'
import { PostCard, type PostCardPost } from '@/components/post-card'
import { findArchiveSettings, type ArchiveLayout } from '@/lib/archive-settings'
import { findArchivePosts, postCardSelect } from '@/lib/archive-posts'
import { mediaAlt, mediaUrl } from '@/lib/content'
import { attachPostCardCounters } from '@/lib/post-card-counters'
import { breadcrumbJsonLd, serializeJsonLd } from '@/lib/jsonld'
import { defaultOgImage, seoTitle } from '@/lib/seo'
import { TAG_MIN_INDEXABLE_POSTS, countTagPublishedPosts } from '@/lib/tags'
import { decodeRouteSlug, absoluteUrl, tagPath } from '@/lib/urls'

type Props = {
  params: Promise<{ slug: string }>
  searchParams?: Promise<{ page?: string; sort?: string }>
}

const findTag = cache(async function findTag(slug: string) {
  const payload = await getPayload({ config })
  const { docs } = await payload.find({
    collection: 'tags',
    where: { slug: { equals: slug } },
    limit: 1,
  })

  return docs[0] || null
})

function relationshipIDs(value: unknown) {
  if (!Array.isArray(value)) return []

  return value
    .map((item) => {
      if (typeof item === 'number' || typeof item === 'string') return item
      if (item && typeof item === 'object' && 'id' in item) {
        const id = item.id
        return typeof id === 'number' || typeof id === 'string' ? id : null
      }
      return null
    })
    .filter((id): id is number | string => id !== null)
}

async function findFeaturedPosts(value: unknown) {
  const ids = relationshipIDs(value).slice(0, 3)
  if (ids.length === 0) return []

  const payload = await getPayload({ config })
  const posts = await Promise.all(
    ids.map(async (id) => {
      const { docs } = await payload.find({
        collection: 'posts',
        where: {
          and: [
            { id: { equals: id } },
            { _status: { equals: 'published' } },
            { publishedAt: { less_than_equal: new Date().toISOString() } },
          ],
        },
        limit: 1,
        depth: 1,
        select: postCardSelect,
      })

      return (docs[0] as PostCardPost | undefined) || null
    }),
  )

  return posts.filter((post): post is PostCardPost => Boolean(post))
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const brand = await getSiteIdentity()
  const { slug: segment } = await params
  const slug = decodeRouteSlug(segment)
  const tag = await findTag(slug)
  if (!tag) return {}

  const basePath = tagPath(tag.slug)
  const description = message('tagDescription', tag.name, brand.localName)
  const fallbackOg = defaultOgImage(brand)
  // Most WordPress-imported tags carry only one or two posts. Keep those thin
  // archives crawlable for humans but out of Google's index (and the sitemap)
  // so they don't dilute crawl budget. The same threshold drives sitemap.ts.
  const postCount = await countTagPublishedPosts(tag.id)
  const isThin = postCount < TAG_MIN_INDEXABLE_POSTS

  return {
    title: seoTitle(tag.name, brand.name),
    description,
    alternates: { canonical: basePath },
    ...(isThin ? { robots: { index: false, follow: true } } : {}),
    openGraph: {
      locale: siteLocale.openGraph,
      title: tag.name,
      description,
      url: basePath,
      siteName: brand.name,

      images: fallbackOg ? [fallbackOg] : [],
    },
    twitter: {
      card: 'summary_large_image',
      title: tag.name,
      description,
      images: fallbackOg ? [fallbackOg.url] : [],
    },
  }
}

export default async function TagArchive({ params, searchParams }: Props) {
  const { slug: segment } = await params
  const slug = decodeRouteSlug(segment)
  const query = await searchParams
  const queryPage = Number(query?.page || 1) || 1
  const sort = normalizeArchiveSort(query?.sort)

  if (query?.page) {
    const basePath = tagPath(slug)
    permanentRedirect(archiveHref({ basePath, page: queryPage, sort }))
  }

  return TagArchiveView({ page: 1, slug, sort })
}

export async function TagArchiveView({
  page,
  slug,
  sort,
}: {
  page: number
  slug: string
  sort: ArchiveSort
}) {
  const [tag, archiveSettings] = await Promise.all([findTag(slug), findArchiveSettings()])
  if (!tag) notFound()

  const basePath = tagPath(tag.slug)
  const [posts, featuredPosts] = await Promise.all([
    findArchivePosts({
      extraWhere: { tags: { contains: tag.id } },
      limit: archiveSettings.postsPerPage,
      page,
      sort,
    }),
    archiveSettings.showFeaturedStrip ? findFeaturedPosts(tag.featuredPosts) : Promise.resolve([]),
  ])
  const [postsWithCounters, featuredPostsWithCounters] = await Promise.all([
    attachPostCardCounters(posts.docs as PostCardPost[]),
    attachPostCardCounters(featuredPosts),
  ])
  const archiveImage = mediaUrl(tag.image, 'wideCard') || mediaUrl(tag.image, 'card')
  const featuredIDs = new Set(featuredPosts.map((post) => String(post.id)))
  const archivePosts = postsWithCounters.filter(
    (post) => !featuredIDs.has(String(post.id)),
  )
  const layoutOverride: ArchiveLayout | null =
    tag.layout === 'grid' || tag.layout === 'list' ? tag.layout : null
  const cardVariant = layoutOverride || archiveSettings.defaultLayout

  return (
    <div className="editorial-shell mx-auto px-6 py-16">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: serializeJsonLd(
            breadcrumbJsonLd([
              { name: message('home'), url: absoluteUrl('/') },
              { name: tag.name, url: absoluteUrl(tagPath(tag.slug)) },
            ]),
          ),
        }}
      />
      <Breadcrumbs items={[{ href: '/', label: message('home') }, { label: tag.name }]} />
      <header className="grid gap-6 stagger-in md:grid-cols-[minmax(0,1fr)_320px] md:items-end">
        <div>
          <p className="font-label text-xs tracking-normal text-primary">{message('tag')}</p>
          <h1 className="mt-3 text-[2.15rem] font-normal leading-[1.16] sm:text-[2.65rem]">
            {tag.name}
          </h1>
          {tag.description && (
            <p className="mt-4 max-w-2xl text-lg leading-relaxed text-muted-foreground">
              {tag.description}
            </p>
          )}
          {archiveSettings.showSortFilters && (
            <ArchiveSortControls basePath={basePath} sort={sort} />
          )}
        </div>
        {archiveImage && (
          <div className="relative aspect-[16/9] overflow-hidden rounded-sm bg-muted">
            <Image
              src={archiveImage}
              alt={mediaAlt(tag.image)}
              fill
              preload={page === 1}
              sizes="(min-width: 768px) 320px, calc(100vw - 48px)"
              className="object-cover"
            />
          </div>
        )}
      </header>

      {archiveSettings.showFeaturedStrip && (
        <FeaturedPosts posts={featuredPostsWithCounters} title={message('featuredTagged', tag.name)} />
      )}
      <ArchiveList
        emptyMessage={message('tagEmpty', tag.name)}
        posts={archivePosts.length > 0 ? archivePosts : postsWithCounters}
        variant={cardVariant}
      />
      <Pagination basePath={basePath} page={page} sort={sort} totalPages={posts.totalPages || 1} />
    </div>
  )
}

function FeaturedPosts({ posts, title }: { posts: PostCardPost[]; title: string }) {
  if (posts.length === 0) return null

  return (
    <section className="mt-10 border-y border-border/60 py-6" aria-labelledby="featured-heading">
      <div className="flex items-center gap-3">
        <h2 id="featured-heading" className="editorial-section-title">
          {title}
        </h2>
        <div className="h-1 flex-1 bg-primary" />
      </div>
      <div className="mt-6 grid gap-7 sm:grid-cols-3">
        {posts.map((post) => (
          <PostCard key={post.id} post={post} />
        ))}
      </div>
    </section>
  )
}

function ArchiveList({
  emptyMessage,
  posts,
  variant,
}: {
  emptyMessage: string
  posts: PostCardPost[]
  variant: 'grid' | 'list'
}) {
  return (
    <div
      className={
        variant === 'list'
          ? 'mt-12 grid gap-8 stagger-in stagger-in-delay-1'
          : 'mt-12 grid gap-x-7 gap-y-10 sm:grid-cols-2 lg:grid-cols-3 stagger-in stagger-in-delay-1'
      }
    >
      {posts.map((post) => (
        <PostCard key={post.id} post={post} variant={variant} />
      ))}
      {posts.length === 0 && (
        <p className="font-sans text-sm text-muted-foreground">{emptyMessage}</p>
      )}
    </div>
  )
}

function Pagination({
  basePath,
  page,
  sort,
  totalPages,
}: {
  basePath: string
  page: number
  sort: ArchiveSort
  totalPages: number
}) {
  if (totalPages <= 1) return null

  return (
    <nav className="mt-10 flex items-center justify-between font-sans text-sm">
      {page > 1 ? (
        <Link
          href={archiveHref({ basePath, page: page - 1, sort })}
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
          href={archiveHref({ basePath, page: page + 1, sort })}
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
