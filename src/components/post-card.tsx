import { message, siteLocale } from '@/i18n'
import { CdnImage as Image } from '@/components/cdn-image'
import Link from 'next/link'
import type { ReactNode } from 'react'

import { SharesIcon, ViewsIcon } from '@/components/editorial-icons'
import { mediaAlt, mediaUrl, relationDocs } from '@/lib/content'
import { withKhmerQuotes } from '@/lib/khmer'
import type { PostCardCounters } from '@/lib/post-card-counters'
import { formatDate, formatNumber } from '@/lib/utils'
import { categoryPath, postPath } from '@/lib/urls'

export type PostCardPost = {
  categories?: unknown
  counters?: PostCardCounters
  excerpt?: null | string
  featuredImage?: unknown
  flags?: {
    isFeatured?: boolean | null
    isHot?: boolean | null
    isPopular?: boolean | null
    isTrending?: boolean | null
  } | null
  id: number | string
  postFormat?: null | string
  publishedAt?: null | string
  slug?: null | string
  title?: null | string
}

type PostCardVariant = 'grid' | 'list'

function compactCount(value: number) {
  if (siteLocale.language !== 'km') {
    return formatNumber(value, { notation: 'compact', maximumFractionDigits: 1 })
  }
  if (value < 1000) return value.toLocaleString()
  return Intl.NumberFormat('en', {
    maximumFractionDigits: value < 10_000 ? 1 : 0,
    notation: 'compact',
  }).format(value)
}

function PostCardMeta({ post }: { post: PostCardPost }) {
  const counters = post.counters
  const meta = counters
    ? [
        counters.viewsTotal > 0 ? message('viewCount', formatNumber(compactCount(counters.viewsTotal))) : '',
        counters.sharesTotal > 0
          ? message('shareCount', formatNumber(compactCount(counters.sharesTotal)))
          : '',
        counters.commentsTotal > 0
          ? message('commentCount', formatNumber(compactCount(counters.commentsTotal)))
          : '',
      ].filter(Boolean)
    : []

  if (!post.publishedAt && meta.length === 0) return null

  return (
    <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1 font-sans text-[13px] text-muted-foreground">
      {post.publishedAt && <time dateTime={post.publishedAt}>{formatDate(post.publishedAt)}</time>}
      {meta.map((item) => (
        <span key={item}>{item}</span>
      ))}
    </div>
  )
}

function PostCardImageMetrics({ post }: { post: PostCardPost }) {
  const counters = post.counters
  const shares = counters && counters.sharesTotal > 0 ? counters.sharesTotal : null
  const views = counters && counters.viewsTotal > 0 ? counters.viewsTotal : null

  if (!shares && !views) return null

  // leading-none on the numeral spans collapses the line-box to font-size so
  // items-center actually centers the Khmer numerals against the icons —
  // otherwise the inherited line-height adds slack above/below the glyph and
  // the icons drift relative to the numbers.
  return (
    <div className="absolute left-3 top-2.5 inline-flex max-w-[55%] items-center gap-3 font-label text-[13px] font-bold text-white/90 tabular-nums">
      {shares !== null && (
        <span
          className="inline-flex items-center gap-1.5"
          aria-label={message('shareCount', formatNumber(shares))}
        >
          <SharesIcon className="size-4 shrink-0" aria-hidden />
          <span className="leading-none">{formatNumber(compactCount(shares))}</span>
        </span>
      )}
      {views !== null && (
        <span
          className="inline-flex items-center gap-1.5"
          aria-label={message('viewCount', formatNumber(views))}
        >
          <ViewsIcon className="size-4 shrink-0" aria-hidden />
          <span className="leading-none">{formatNumber(compactCount(views))}</span>
        </span>
      )}
    </div>
  )
}

export function CategoryPills({ post }: { post: PostCardPost }) {
  const categories = relationDocs(post.categories).slice(0, 3)

  if (categories.length === 0) return null

  return (
    <div className="flex flex-wrap gap-2 font-label text-[11px] font-bold uppercase tracking-normal">
      {categories.map((category) =>
        category.slug ? (
          <Link
            key={category.id || category.slug}
            href={categoryPath(category.slug)}
            className="rounded-[var(--radius)] bg-background px-3 py-1 text-foreground ring-1 ring-black/10 transition-colors hover:text-primary"
          >
            {category.name}
          </Link>
        ) : null,
      )}
    </div>
  )
}

export function PostCard({
  post,
  variant = 'grid',
  titleSlot,
  excerptSlot,
}: {
  post: PostCardPost
  variant?: PostCardVariant
  /** Override the default title rendering (e.g. with highlighted matches). */
  titleSlot?: ReactNode
  /** Override the default excerpt rendering (e.g. with a highlighted snippet). */
  excerptSlot?: ReactNode
}) {
  if (!post.slug) return null

  const image = mediaUrl(post.featuredImage, 'card')
  const badges = [
    post.flags?.isHot ? message('hot') : '',
    post.flags?.isPopular ? message('popular') : '',
    post.flags?.isTrending ? message('trending') : '',
    post.flags?.isFeatured ? message('featured') : '',
  ].filter(Boolean)
  const formatLabel =
    post.postFormat && post.postFormat !== 'standard'
      ? post.postFormat.charAt(0).toUpperCase() + post.postFormat.slice(1)
      : ''

  if (variant === 'list') {
    return (
      <article className="group">
        <Link href={postPath(post.slug)} className="grid gap-4 sm:grid-cols-[220px_1fr]">
          <div className="relative aspect-video overflow-hidden bg-muted sm:aspect-[4/3]">
            {image && (
              <Image
                src={image}
                alt={mediaAlt(post.featuredImage)}
                fill
                sizes="(min-width: 1920px) 280px, (min-width: 1536px) 260px, (min-width: 1280px) 240px, (min-width: 1024px) 220px, (min-width: 640px) 35vw, 100vw"
                className="object-cover transition-transform duration-300 group-hover:scale-[1.03]"
              />
            )}
            <div className="absolute bottom-2 left-2">
              <CategoryPills post={post} />
            </div>
          </div>
          <div className="min-w-0 self-center">
            {(badges.length > 0 || formatLabel) && (
              <div className="mb-2 flex flex-wrap gap-1 font-label text-[10px] font-bold uppercase tracking-normal">
                {badges.slice(0, 2).map((badge) => (
                  <span
                    key={badge}
                    className="rounded-[var(--radius)] bg-primary px-2 py-0.5 text-primary-foreground"
                  >
                    {badge}
                  </span>
                ))}
                {formatLabel && (
                  <span className="rounded-[var(--radius)] bg-foreground px-2 py-0.5 text-background">
                    {formatLabel}
                  </span>
                )}
              </div>
            )}
            {/* leading-snug (1.375) clips Khmer coengs on the second line —
                bump to 1.55 so subscripts in titles like ស្ឋ/ប្ប render
                without slicing. */}
            <h2 className="text-2xl font-normal leading-[1.55] transition-colors group-hover:text-primary">
              {titleSlot ?? post.title}
            </h2>
            {excerptSlot ? (
              <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{excerptSlot}</p>
            ) : post.excerpt ? (
              <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{post.excerpt}</p>
            ) : null}
            <PostCardMeta post={post} />
          </div>
        </Link>
      </article>
    )
  }

  const primaryCategory = relationDocs(post.categories)[0]

  return (
    <article className="group">
      <Link href={postPath(post.slug)} className="block">
        <div className="relative aspect-[3/2] overflow-hidden bg-foreground text-background sm:aspect-[4/3]">
          {image && (
            <Image
              src={image}
              alt={mediaAlt(post.featuredImage)}
              fill
              sizes="(min-width: 1920px) 360px, (min-width: 1536px) 320px, (min-width: 1280px) 285px, (min-width: 1024px) 320px, (min-width: 640px) 50vw, 100vw"
              className="object-cover opacity-95 transition-transform duration-300 group-hover:scale-[1.03]"
            />
          )}
          <div className="pointer-events-none absolute inset-x-0 top-0 h-1/3 bg-gradient-to-b from-black/45 via-black/15 to-transparent" />
          <div className="pointer-events-none absolute inset-x-0 bottom-0 h-3/4 bg-gradient-to-t from-black/85 via-black/35 to-transparent" />
          <PostCardImageMetrics post={post} />
          {(badges.length > 0 || formatLabel) && (
            <div className="absolute right-2 top-2 flex max-w-[40%] flex-wrap justify-end gap-1 font-label text-[12px] font-bold uppercase tracking-normal">
              {badges.slice(0, 2).map((badge) => (
                <span
                  key={badge}
                  className="rounded-[var(--radius)] bg-primary px-2 py-0.5 leading-none text-primary-foreground"
                >
                  {badge}
                </span>
              ))}
              {formatLabel && (
                <span className="rounded-[var(--radius)] bg-foreground px-2 py-0.5 leading-none text-background">
                  {formatLabel}
                </span>
              )}
            </div>
          )}
          <div className="absolute inset-x-0 bottom-0 p-3 sm:p-5">
            {(primaryCategory?.name || post.publishedAt) && (
              <div className="mb-2 inline-flex max-w-full items-center gap-x-2 rounded-[var(--radius)] bg-foreground/50 px-2.5 py-1 font-label text-[12px] uppercase tracking-normal backdrop-blur">
                {primaryCategory?.name && (
                  <span className="truncate font-bold text-white">
                    {primaryCategory.name}
                  </span>
                )}
                {post.publishedAt && (
                  <time
                    className="shrink-0 font-normal text-white/70"
                    dateTime={post.publishedAt}
                  >
                    {formatDate(post.publishedAt)}
                  </time>
                )}
              </div>
            )}
            {/* line-clamp-2 + Khmer descenders (coengs) don't mix: webkit's
                line-clamp uses overflow:hidden on a box sized to
                lines × line-height, so Bayon's deep subscripts get sliced
                off the last visible line. Leading 1.7/1.75 plus pb-1 give
                the coengs room to render into the padding box before the
                clip — do not drop below ~1.7 without retesting on
                subscript-heavy titles. */}
            <h2 className="line-clamp-2 pb-1 font-display font-normal text-[2.35rem] leading-[1.7] text-white transition-colors group-hover:text-white/85 sm:text-[1.85rem] sm:leading-[1.7] lg:text-[1.6rem] xl:text-[1.55rem] 2xl:text-[1.7rem]">
              {titleSlot ?? withKhmerQuotes(post.title)}
            </h2>
          </div>
        </div>
        {(post.excerpt || excerptSlot) && (
          <p className="mt-4 line-clamp-2 font-serif text-[17px] leading-[1.75] text-foreground/80 text-pretty sm:text-[18px]">
            {excerptSlot ?? withKhmerQuotes(post.excerpt)}
          </p>
        )}
        {/* Always surface the "Read more" CTA — even posts without an
            excerpt deserve an obvious affordance back to the article, and
            an excerpt-less card with just a title felt orphaned in the
            grid next to its siblings. The top margin doubles when the
            excerpt is missing so the CTA still sits clear of the image. */}
        <div
          className={`flex w-fit items-center gap-3 ${
            post.excerpt || excerptSlot ? 'mt-3' : 'mt-4'
          }`}
        >
          <span aria-hidden className="block h-[18px] w-[3px] shrink-0 bg-primary" />
          <span className="font-label text-[15px] font-bold uppercase tracking-wide text-primary transition-colors group-hover:text-[var(--editorial-accent-dark)] sm:text-[16px]">
            {message('readMore')}
          </span>
          <span
            aria-hidden
            className="text-[20px] leading-none text-primary transition-[color,transform] duration-200 group-hover:translate-x-1.5 group-hover:text-[var(--editorial-accent-dark)]"
          >
            →
          </span>
        </div>
      </Link>
    </article>
  )
}
