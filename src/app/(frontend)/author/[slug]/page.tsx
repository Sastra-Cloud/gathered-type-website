import { message, siteLocale } from '@/i18n'
import { getSiteIdentity } from '@/lib/get-site-identity'
import config from '@payload-config'
import type { Metadata } from 'next'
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
import { findArchivePosts } from '@/lib/archive-posts'
import { breadcrumbJsonLd, serializeJsonLd } from '@/lib/jsonld'
import { attachPostCardCounters } from '@/lib/post-card-counters'
import { defaultOgImage, seoTitle } from '@/lib/seo'
import { decodeRouteSlug, absoluteUrl, authorPath } from '@/lib/urls'

type Props = {
  params: Promise<{ slug: string }>
  searchParams?: Promise<{ page?: string; sort?: string }>
}

type PublicAuthor = {
  bio?: null | string
  id: number | string
  name?: null | string
  slug?: null | string
  updatedAt?: null | string
  website?: null | string
}

const findAuthor = cache(async function findAuthor(slug: string): Promise<PublicAuthor | null> {
  const payload = await getPayload({ config })
  const { docs } = await payload.find({
    collection: 'users',
    where: {
      slug: {
        equals: slug,
      },
    },
    limit: 1,
    depth: 0,
    overrideAccess: true,
    select: {
      bio: true,
      id: true,
      name: true,
      slug: true,
      updatedAt: true,
      website: true,
    },
  })

  const author = docs[0] as Partial<PublicAuthor> | undefined
  if (!author?.id) return null

  return {
    bio: author.bio,
    id: author.id,
    name: author.name,
    slug: author.slug,
    updatedAt: author.updatedAt,
    website: author.website,
  }
})

async function findAuthorPosts(
  authorId: string | number,
  page: number,
  sort: ArchiveSort,
  limit: number,
) {
  return findArchivePosts({
    extraWhere: {
      authors: {
        contains: authorId,
      },
    },
    limit,
    page,
    sort,
  })
}

function safeUrl(value: null | string | undefined) {
  if (!value) return ''

  try {
    const url = new URL(value)
    if (url.protocol !== 'http:' && url.protocol !== 'https:') return ''
    return url.href
  } catch {
    return ''
  }
}

function authorName(author: PublicAuthor) {
  return author.name || message('author')
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const brand = await getSiteIdentity()
  const { slug: segment } = await params
  const slug = decodeRouteSlug(segment)
  const author = await findAuthor(slug)
  if (!author || !author.slug) return {}

  const name = authorName(author)
  // Use the author's bio when set; otherwise generate a Khmer template so
  // the SERP doesn't surface the layout placeholder.
  const description =
    author.bio || message('authorDescription', name, brand.localName)
  const fallbackOg = defaultOgImage(brand)

  return {
    title: seoTitle(name, brand.name),
    description,
    alternates: { canonical: authorPath(author.slug) },
    openGraph: {
      locale: siteLocale.openGraph,
      type: 'profile',
      title: name,
      description,
      url: authorPath(author.slug),
      siteName: brand.name,

      images: fallbackOg ? [fallbackOg] : [],
    },
    twitter: {
      card: 'summary_large_image',
      title: name,
      description,
      images: fallbackOg ? [fallbackOg.url] : [],
    },
  }
}

function ArchiveList({
  authorName,
  posts,
  variant,
}: {
  authorName: string
  posts: PostCardPost[]
  variant: ArchiveLayout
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
        <p className="font-sans text-sm text-muted-foreground">
          {authorName} {message('authorEmpty')}
        </p>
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

export default async function AuthorArchive({ params, searchParams }: Props) {
  const { slug: segment } = await params
  const slug = decodeRouteSlug(segment)
  const query = await searchParams
  const queryPage = Number(query?.page || 1) || 1
  const sort = normalizeArchiveSort(query?.sort)

  if (query?.page) {
    const basePath = authorPath(slug)
    permanentRedirect(archiveHref({ basePath, page: queryPage, sort }))
  }

  return AuthorArchiveView({ page: 1, slug, sort })
}

export async function AuthorArchiveView({
  page,
  slug,
  sort,
}: {
  page: number
  slug: string
  sort: ArchiveSort
}) {
  const [author, archiveSettings] = await Promise.all([findAuthor(slug), findArchiveSettings()])
  if (!author || !author.slug) notFound()

  const basePath = authorPath(author.slug)
  const posts = await findAuthorPosts(author.id, page, sort, archiveSettings.postsPerPage)
  const postsWithCounters = await attachPostCardCounters(posts.docs as PostCardPost[])
  const name = authorName(author)
  const website = safeUrl(author.website)

  return (
    <div className="editorial-shell mx-auto px-6 py-16">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: serializeJsonLd(
            breadcrumbJsonLd([
              { name: message('home'), url: absoluteUrl('/') },
              { name, url: absoluteUrl(authorPath(author.slug)) },
            ]),
          ),
        }}
      />
      <Breadcrumbs items={[{ href: '/', label: message('home') }, { label: name }]} />
      <header className="stagger-in">
        <p className="font-label text-xs tracking-normal text-primary">
          {message('author')}
        </p>
        <h1 className="mt-3 text-[2.15rem] font-normal leading-[1.16] sm:text-[2.65rem]">
          {name}
        </h1>
        {author.bio && (
          <p className="mt-4 max-w-2xl text-lg leading-relaxed text-muted-foreground">
            {author.bio}
          </p>
        )}
        {website && (
          <Link
            href={website}
            rel="nofollow me"
            className="mt-4 inline-block font-sans text-sm text-primary underline underline-offset-4"
          >
            {message('website')}
          </Link>
        )}
        {archiveSettings.showSortFilters && (
          <ArchiveSortControls basePath={basePath} sort={sort} />
        )}
      </header>

      <ArchiveList
        authorName={name}
        posts={postsWithCounters}
        variant={archiveSettings.defaultLayout}
      />
      <Pagination basePath={basePath} page={page} sort={sort} totalPages={posts.totalPages || 1} />
    </div>
  )
}
