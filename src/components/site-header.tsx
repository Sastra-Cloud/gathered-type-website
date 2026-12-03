import { message } from '@/i18n'
import config from '@payload-config'
import Link from 'next/link'
import Image from 'next/image'
import { getPayload } from 'payload'
import { cache } from 'react'

import { DesktopPrimaryNav } from '@/components/desktop-primary-nav'
import { MobileNav, type MobileNavLink } from '@/components/mobile-nav'
import { TopStoryStrip } from '@/components/top-story-strip'
import { UtilityNav } from '@/components/utility-nav'
import { getSiteIdentity } from '@/lib/get-site-identity'
import { categoryPath, pagePath, postPath, tagPath } from '@/lib/urls'

type NavLink = {
  children?: NavLink[]
  href: string
  icon?: 'hot' | 'latest' | 'popular' | 'search' | 'trending'
  label: string
  newTab?: boolean
}

type NavItem = {
  category?: null | { slug?: null | string }
  label?: null | string
  linkType?: null | string
  openInNewTab?: boolean | null
  page?: null | { slug?: null | string }
  post?: null | { slug?: null | string }
  tag?: null | { slug?: null | string }
  url?: null | string
}

type MainNavigation = {
  primaryItems?: NavItem[] | null
  utilityItems?: NavItem[] | null
}

type HeaderData = {
  primaryLinks: NavLink[]
  topStories: HeaderPost[]
  utilityLinks: NavLink[]
}

type HeaderPost = {
  featuredImage?: unknown
  id: number | string
  slug?: null | string
  title?: null | string
}

function isHeaderPost(value: unknown): value is HeaderPost {
  return Boolean(
    value &&
      typeof value === 'object' &&
      'id' in value &&
      'slug' in value &&
      typeof (value as { slug?: unknown }).slug === 'string',
  )
}

function navHref(item: NavItem) {
  switch (item.linkType) {
    case 'page':
      return item.page?.slug ? pagePath(item.page.slug) : ''
    case 'category':
      return item.category?.slug ? categoryPath(item.category.slug) : ''
    case 'tag':
      return item.tag?.slug ? tagPath(item.tag.slug) : ''
    case 'post':
      return item.post?.slug ? postPath(item.post.slug) : ''
    default:
      return item.url || ''
  }
}

function normalizeLinks(items: NavItem[] | null | undefined): NavLink[] {
  if (!Array.isArray(items)) return []

  return items
    .map((item) => ({
      href: navHref(item),
      label: item.label || '',
      newTab: item.openInNewTab === true,
    }))
    .filter((item) => item.href && item.label)
}

function hasConfiguredPrimaryLinks(links: NavLink[]) {
  return links.some((link) => link.href !== '/' && link.href !== '')
}

function relationId(value: unknown) {
  if (typeof value === 'number' || typeof value === 'string') return value
  if (value && typeof value === 'object' && 'id' in value) {
    const id = (value as { id?: unknown }).id
    return typeof id === 'number' || typeof id === 'string' ? id : null
  }
  return null
}

async function findPostsByIds(
  payload: Awaited<ReturnType<typeof getPayload>>,
  ids: Array<number | string>,
) {
  if (ids.length === 0) return []

  const { docs } = await payload.find({
    collection: 'posts',
    where: {
      and: [
        {
          id: {
            in: ids.join(','),
          },
        },
        { _status: { equals: 'published' } },
        { publishedAt: { less_than_equal: new Date().toISOString() } },
      ],
    },
    limit: ids.length,
    depth: 1,
    select: {
      featuredImage: true,
      slug: true,
      title: true,
    },
  })

  const byId = new Map((docs as HeaderPost[]).map((post) => [String(post.id), post]))
  return ids.map((id) => byId.get(String(id))).filter((post): post is HeaderPost => Boolean(post))
}

async function findMostViewedStories(payload: Awaited<ReturnType<typeof getPayload>>) {
  const fields = ['viewsTotal', 'viewsImported', 'viewsLive'] as const

  for (const field of fields) {
    const { docs } = await payload.find({
      collection: 'post-counters',
      where: {
        [field]: {
          greater_than: 0,
        },
      },
      sort: `-${field}`,
      limit: 8,
      depth: 0,
      select: {
        post: true,
      },
    })

    const ids = docs.map((counter) => relationId(counter.post)).filter((id): id is number | string => id !== null)
    const posts = await findPostsByIds(payload, ids)
    if (posts.length > 0) return posts.slice(0, 6)
  }

  return []
}

async function findTopStories(payload: Awaited<ReturnType<typeof getPayload>>) {
  const popularPosts = await findMostViewedStories(payload)
  if (popularPosts.length > 0) {
    return popularPosts.slice(0, 6)
  }

  const { docs } = await payload.find({
    collection: 'posts',
    where: {
      and: [
        { _status: { equals: 'published' } },
        { publishedAt: { less_than_equal: new Date().toISOString() } },
      ],
    },
    sort: '-publishedAt',
    limit: 6,
    depth: 1,
    select: {
      featuredImage: true,
      slug: true,
      title: true,
    },
  })

  return docs as HeaderPost[]
}

async function findPrimaryCategoryLinks(payload: Awaited<ReturnType<typeof getPayload>>) {
  const select = {
    name: true,
    slug: true,
  } as const

  const featuredCategories = await payload.find({
    collection: 'categories',
    where: {
      showInPrimaryNav: {
        equals: true,
      },
    },
    sort: 'navOrder',
    limit: 8,
    depth: 0,
    select,
  })

  const categories =
    featuredCategories.docs.length > 0
      ? featuredCategories
      : await payload.find({
          collection: 'categories',
          sort: 'navOrder',
          limit: 8,
          depth: 0,
          select,
        })

  return categories.docs
    .filter((category) => category.slug)
    .map((category) => ({
      href: categoryPath(category.slug),
      label: category.name || '',
    }))
    .filter((item) => item.label)
}

const getHeaderData = cache(async function getHeaderData(): Promise<HeaderData> {
  const payload = await getPayload({ config })

  const [mainNavigation, topStories] = await Promise.all([
    payload.findGlobal({ slug: 'mainNavigation', depth: 1 }).catch(() => null),
    findTopStories(payload),
  ])
  const nav = mainNavigation as MainNavigation | null
  const primaryLinks = normalizeLinks(nav?.primaryItems)
  return {
    primaryLinks: hasConfiguredPrimaryLinks(primaryLinks)
      ? primaryLinks
      : await findPrimaryCategoryLinks(payload),
    utilityLinks: normalizeLinks(nav?.utilityItems),
    topStories,
  }
})

export async function SiteHeader() {
  const [{ primaryLinks, topStories, utilityLinks }, brand] = await Promise.all([
    getHeaderData(), getSiteIdentity(),
  ])
  const logo = brand.logo || (brand.bundledBrand ? '/gathered-type-logo-horizontal.svg' : undefined)
  const title = brand.name
  // Search is intentionally absent here — the primary nav (lg+)
  // surfaces its own search input via HeaderSearch, and the mobile menu
  // appends a search link at the bottom of the hamburger panel below.
  // Including it again would render two search affordances on the same
  // screen at lg+.
  const defaultUtilityLinks: NavLink[] = [
    { href: '/latest/', icon: 'latest', label: message('latest') },
    { href: '/popular/', icon: 'popular', label: message('popular') },
    { href: '/hot/', icon: 'hot', label: message('hot') },
    { href: '/trending/', icon: 'trending', label: message('trending') },
  ]
  const utility: NavLink[] =
    utilityLinks.length > 0
      ? utilityLinks
      : defaultUtilityLinks
  // Mobile nav keeps the primary tree intact so items with children render as
  // collapsible accordions in MobileNav. Flat utility links (Latest, Popular,
  // etc.) and Search join as siblings at the bottom of the primary list.
  const seenKeys = new Set<string>()
  const dedupe = <T extends { href: string; label: string }>(item: T) => {
    const key = `${item.href}:${item.label}`
    if (seenKeys.has(key)) return false
    seenKeys.add(key)
    return true
  }
  const mobileLinks: MobileNavLink[] = [
    { href: '/', label: message('home') },
    ...primaryLinks.map<MobileNavLink>((item) => ({
      children: item.children?.map((child) => ({
        href: child.href,
        label: child.label,
        newTab: child.newTab,
      })),
      href: item.href,
      label: item.label,
      newTab: item.newTab,
    })),
    ...utility.filter((item) => item.href !== '/'),
    { href: '/search/', label: message('search') },
  ].filter(dedupe)

  return (
    <header id="top" className="border-b border-border/60 bg-background">
      <div className="editorial-shell mx-auto flex min-h-28 items-center justify-between gap-3 py-4 sm:gap-6 xl:min-h-32 xl:py-5 2xl:min-h-36 2xl:py-6">
        <Link
          href="/"
          className="flex shrink-0 items-center gap-3 font-display text-3xl font-normal text-foreground transition-colors hover:text-primary"
        >
          {logo ? (
            // Load the above-the-fold masthead with high priority.
            <Image
              src={logo}
              alt={brand.logoAlt}
              width={400}
              height={226}
              loading="eager"
              fetchPriority="high"
              className="h-[clamp(2.75rem,14vw,4.625rem)] w-auto object-contain outline-none sm:h-[74px] xl:h-[82px] 2xl:h-[90px]"
            />
          ) : (
            title
          )}
        </Link>

        <UtilityNav links={utility} />
      </div>

      <DesktopPrimaryNav
        links={primaryLinks}
        mobileTrigger={<MobileNav links={mobileLinks} />}
      />
      <TopStoryStrip posts={topStories} />
    </header>
  )
}
