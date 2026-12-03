import { message, siteLocale } from '@/i18n'
import { getSiteIdentity } from '@/lib/get-site-identity'
import config from '@payload-config'
import type { Metadata } from 'next'
import { CdnImage as Image } from '@/components/cdn-image'
import Link from 'next/link'
import { getPayload } from 'payload'

import { PostCard, type PostCardPost } from '@/components/post-card'
import { SharesIcon, ViewsIcon } from '@/components/editorial-icons'
import { mediaAlt, mediaUrl } from '@/lib/content'
import { withKhmerQuotes } from '@/lib/khmer'
import { attachPostCardCounters } from '@/lib/post-card-counters'
import { defaultOgImage } from '@/lib/seo'
import { absoluteUrl } from '@/lib/urls'
import { formatDate, formatNumber } from '@/lib/utils'
import { postPath } from '@/lib/urls'

// Homepage-specific metadata. Differs from the layout default in tone:
// emphasises discovery ("ស្វែងយល់") so the SERP snippet reads like an entry
// point to the catalogue, not just a brand statement.
export async function generateMetadata(): Promise<Metadata> {
  const brand = await getSiteIdentity()
  const image = defaultOgImage(brand)
  return {
    title: brand.name,
    description: brand.description,
    alternates: { canonical: '/' },
    openGraph: {
      locale: siteLocale.openGraph,
      type: 'website',
      title: brand.name,
      description: brand.description,
      url: absoluteUrl('/'),
      siteName: brand.name,

      images: image ? [image] : [],
    },
    twitter: {
      card: 'summary_large_image',
      title: brand.name,
      description: brand.description,
      images: image ? [image.url] : [],
    },
  }
}

type HomepageSettings = {
  description?: null | string
  eyebrow?: null | string
  featuredPosts?: unknown[] | null
  headline?: null | string
  postsPerPage?: null | number
}

type HomePost = PostCardPost

async function getHomepageSettings(): Promise<HomepageSettings> {
  const payload = await getPayload({ config })

  try {
    return (await payload.findGlobal({
      slug: 'homepageSettings',
      depth: 0,
    } as never)) as unknown as HomepageSettings
  } catch {
    return {}
  }
}

async function findPublishedPosts(limit: number) {
  const payload = await getPayload({ config })

  const { docs } = await payload.find({
    collection: 'posts',
    where: {
      and: [
        { _status: { equals: 'published' } },
        { publishedAt: { less_than_equal: new Date().toISOString() } },
      ],
    },
    sort: '-publishedAt',
    limit,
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

  return docs as HomePost[]
}

async function findPublishedPostById(id: string | number) {
  const payload = await getPayload({ config })
  const { docs } = await payload.find({
    collection: 'posts',
    where: {
      and: [
        {
          id: {
            equals: id,
          },
        },
        { _status: { equals: 'published' } },
        { publishedAt: { less_than_equal: new Date().toISOString() } },
      ],
    },
    limit: 1,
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

  return (docs[0] as HomePost | undefined) || null
}

function relationshipID(value: unknown) {
  if (typeof value === 'string' || typeof value === 'number') return value
  if (value && typeof value === 'object' && 'id' in value) return value.id as string | number
  return null
}

function localizedHomepageText(value: null | string | undefined, englishDefault: string, localizedDefault: string) {
  const trimmed = value?.trim()
  if (!trimmed || trimmed.toLowerCase() === englishDefault.toLowerCase()) return localizedDefault
  return trimmed
}

function tileMetrics(post: HomePost) {
  const sharesTotal = post.counters?.sharesTotal
  const viewsTotal = post.counters?.viewsTotal
  return {
    shares: sharesTotal && sharesTotal > 0 ? sharesTotal : null,
    views: viewsTotal && viewsTotal > 0 ? viewsTotal : null,
  }
}

async function findFeaturedPosts(settings: HomepageSettings, fallbackPosts: HomePost[]) {
  const ids = Array.isArray(settings.featuredPosts)
    ? settings.featuredPosts.map(relationshipID).filter((id): id is number | string => Boolean(id))
    : []

  if (ids.length === 0) return fallbackPosts.slice(0, 6)

  const posts = await Promise.all(ids.slice(0, 6).map((id) => findPublishedPostById(id)))
  const published = posts.filter((post): post is HomePost => Boolean(post))

  return published.length > 0 ? published : fallbackPosts.slice(0, 6)
}

function FeaturedTile({
  post,
  priority = false,
  size = 'small',
}: {
  post: HomePost
  priority?: boolean
  size?: 'large' | 'small'
}) {
  if (!post.slug) return null

  const image = mediaUrl(post.featuredImage, 'wideCard') || mediaUrl(post.featuredImage, 'card')
  const metrics = tileMetrics(post)

  return (
    <Link href={postPath(post.slug)} className="group block h-full">
      {/* aspect-ratio governs height on mobile so the big Khmer overlay
          titles have room to breathe — without it the article collapses
          to min-h-52 (~208px) and the title eats the whole image. Lead
          tile gets a taller 4:3 frame to match its larger font; secondary
          tiles use 3:2 so two stacked don't feel exhausting to scroll.
          At sm+ the tiles fill their grid cell instead (h-full). */}
      <article
        className={
          size === 'large'
            ? 'relative aspect-[4/3] overflow-hidden bg-foreground text-background sm:aspect-auto sm:h-full sm:min-h-52'
            : 'relative aspect-[3/2] overflow-hidden bg-foreground text-background sm:aspect-auto sm:h-full sm:min-h-52'
        }
      >
        {image && (
          <Image
            src={image}
            alt={mediaAlt(post.featuredImage)}
            fill
            preload={priority}
            fetchPriority={priority ? 'high' : undefined}
            sizes={
              size === 'large'
                ? '(min-width: 1920px) 1040px, (min-width: 1536px) 920px, (min-width: 1280px) 826px, (min-width: 1024px) 788px, 100vw'
                : '(min-width: 1920px) 520px, (min-width: 1536px) 460px, (min-width: 1280px) 413px, (min-width: 1024px) 394px, 100vw'
            }
            className="object-cover opacity-85 transition-transform duration-300 group-hover:scale-[1.03]"
          />
        )}
        <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/15 to-transparent" />
        <div className={size === 'large' ? 'absolute inset-x-0 bottom-0 p-6' : 'absolute inset-x-0 bottom-0 p-5'}>
          {(metrics.shares !== null || metrics.views !== null || post.publishedAt) && (
            <div className="mb-2 inline-flex flex-wrap items-center gap-x-3 gap-y-1 font-label text-[13px] font-bold text-white/85 tabular-nums">
              {metrics.shares !== null && (
                <span
                  className="inline-flex items-center gap-1.5"
                  aria-label={message('shareCount', formatNumber(metrics.shares))}
                >
                  <SharesIcon className="size-4 shrink-0" aria-hidden />
                  <span className="leading-none">{formatNumber(metrics.shares, { useGrouping: true })}</span>
                </span>
              )}
              {metrics.views !== null && (
                <span
                  className="inline-flex items-center gap-1.5"
                  aria-label={message('viewCount', formatNumber(metrics.views))}
                >
                  <ViewsIcon className="size-4 shrink-0" aria-hidden />
                  <span className="leading-none">{formatNumber(metrics.views, { useGrouping: true })}</span>
                </span>
              )}
              {post.publishedAt && (
                <time className="font-normal leading-none text-white/70" dateTime={post.publishedAt}>
                  {formatDate(post.publishedAt)}
                </time>
              )}
            </div>
          )}
          {/* Lead matches the secondary title on mobile so neither feels
              oversized on a narrow phone; from sm+ the lead steps up
              progressively because it gains real horizontal room
              (full-width sm/md → 2/3 of the section at lg+). */}
          <h2
            className={
              size === 'large'
                ? 'max-w-3xl text-[1.85rem] font-normal leading-[1.5] text-white sm:text-[2.55rem] xl:text-[3.45rem] 2xl:text-[3.9rem] 3xl:text-[4.35rem]'
                : 'text-[1.85rem] font-normal leading-[1.5] text-white xl:text-[2.1rem] 2xl:text-[2.35rem]'
            }
          >
            {withKhmerQuotes(post.title)}
          </h2>
        </div>
      </article>
    </Link>
  )
}

export default async function HomePage() {
  const [settings, brand] = await Promise.all([getHomepageSettings(), getSiteIdentity()])
  const eyebrow = localizedHomepageText(settings.eyebrow, 'Latest stories', message('latestArticles'))
  const headline = localizedHomepageText(settings.headline, 'Gathered Type', brand.localName)
  const postsPerPage = Math.min(24, Math.max(18, settings.postsPerPage || 18))
  const rawPosts = await findPublishedPosts(postsPerPage)
  const posts = await attachPostCardCounters(rawPosts)
  const featuredPosts = await attachPostCardCounters(await findFeaturedPosts(settings, rawPosts))
  const [lead, ...secondary] = featuredPosts
  const featuredIds = new Set(featuredPosts.map((post) => String(post.id)))
  const feedPosts = posts.filter((post) => !featuredIds.has(String(post.id)))

  return (
    <div className="editorial-shell mx-auto pb-10 pt-0 sm:pt-10 xl:py-14 2xl:py-16">
      <h1 className="sr-only">{headline}</h1>

      {posts.length === 0 ? (
        <p className="mt-12 font-sans text-sm text-muted-foreground stagger-in stagger-in-delay-1">
          {message('noArticles')}{' '}
          <Link href="/admin" className="text-primary underline underline-offset-4">
            {message('openAdmin')}
          </Link>{' '}
          {message('createFirstArticle')}
        </p>
      ) : (
        <>
          {lead && (
            <section
              className="editorial-bleed-mobile relative grid min-h-[430px] overflow-hidden stagger-in stagger-in-delay-1 lg:grid-cols-[2fr_1fr] xl:min-h-[500px] 2xl:min-h-[560px] 3xl:min-h-[620px]"
              aria-labelledby="home-featured-heading"
            >
              <div className="absolute left-5 top-0 z-10 bg-background px-5 py-4 shadow-sm">
                <p className="font-display text-2xl font-normal uppercase leading-none text-foreground">
                  {eyebrow}
                </p>
              </div>
              <h2 id="home-featured-heading" className="sr-only">
                {eyebrow}
              </h2>
              <FeaturedTile post={lead} priority size="large" />
              {secondary.length > 0 && (
                <div className="grid sm:grid-cols-2 lg:grid-cols-1">
                  {secondary.slice(0, 2).map((post) => (
                    <FeaturedTile key={post.id} post={post} />
                  ))}
                </div>
              )}
            </section>
          )}

          {featuredPosts.length > 3 && (
            <section className="mt-10 grid gap-4 sm:grid-cols-3 xl:gap-6 2xl:gap-7 stagger-in stagger-in-delay-2">
              {featuredPosts.slice(3, 6).map((post) => (
                <PostCard key={post.id} post={post} />
              ))}
            </section>
          )}

          <section className="mt-10 xl:mt-12 stagger-in stagger-in-delay-2">
            <div className="flex items-center gap-3">
              <h2 className="editorial-section-title">{message('moreArticles')}</h2>
              <div className="h-1 flex-1 bg-primary" />
            </div>
            <div className="mt-6 grid gap-x-7 gap-y-10 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 xl:gap-x-8 xl:gap-y-12 3xl:gap-x-10">
              {(feedPosts.length > 0 ? feedPosts : posts).map((post) => (
                <PostCard key={post.id} post={post} />
              ))}
            </div>
            <div className="mt-12 border-t border-border pt-8">
              <Link
                href="/latest/"
                className="flex h-14 w-full items-center justify-center rounded-[var(--radius)] bg-primary px-6 font-label text-base font-bold uppercase text-primary-foreground transition-[background-color,transform] duration-200 hover:bg-[var(--editorial-accent-dark)] active:scale-[0.96]"
              >
                {message('viewMoreArticles')}
              </Link>
            </div>
          </section>
        </>
      )}
    </div>
  )
}
