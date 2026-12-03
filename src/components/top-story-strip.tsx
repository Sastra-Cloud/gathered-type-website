'use client'

import { message } from '@/i18n'

import Image from 'next/image'
import Link from 'next/link'
import { usePathname } from 'next/navigation'

import { mediaUrl } from '@/lib/content'
import { cn } from '@/lib/utils'
import { postPath } from '@/lib/urls'

export type TopStoryStripPost = {
  featuredImage?: unknown
  id: number | string
  slug?: null | string
  title?: null | string
}

export function TopStoryStrip({ posts }: { posts: TopStoryStripPost[] }) {
  const pathname = usePathname()
  const visiblePosts = posts.filter((post) => post.slug).slice(0, 6)

  if (visiblePosts.length === 0) return null

  // Show on every viewport for the homepage; hide on mobile elsewhere so
  // article/category screens don't lose vertical space to a strip readers
  // already scrolled past on the home feed. md+ always renders the strip.
  const isHome = pathname === '/' || pathname === ''

  return (
    <nav
      className={cn(
        'border-b border-border/60 bg-background',
        !isHome && 'hidden md:block',
      )}
      aria-label={message('trendingArticles')}
    >
      {/* Top stories strip — ONE row, never two:
          - Below md: swipeable carousel of fixed-width tiles (150px).
          - md+: 6-col grid spanning the shell width, single row.
          The strip never wraps; if 6 tiles can't fit, the user scrolls. */}
      <div className="editorial-strip-shell grid auto-cols-[150px] grid-flow-col items-start gap-x-0 gap-y-3 overflow-x-auto overscroll-x-contain scroll-px-0 pb-1 snap-x snap-mandatory [-ms-overflow-style:none] [scrollbar-width:none] md:auto-cols-auto md:grid-flow-row md:grid-cols-6 md:overflow-x-visible md:overscroll-x-auto md:snap-none md:pb-3 [&::-webkit-scrollbar]:hidden">
        {visiblePosts.map((post) => {
          const image =
            mediaUrl(post.featuredImage, 'card') ||
            mediaUrl(post.featuredImage, 'thumbnail')

          return (
            <Link
              key={post.id}
              href={postPath(post.slug || '')}
              className="group flex min-w-0 snap-start flex-col gap-0"
            >
              <div className="relative aspect-[16/9] w-full shrink-0 overflow-hidden bg-muted">
                {image && (
                  <Image
                    src={image}
                    alt=""
                    fill
                    sizes="(min-width: 1920px) 228px, (min-width: 1536px) 198px, (min-width: 1280px) 178px, (min-width: 1024px) 172px, (min-width: 768px) 110px, (min-width: 640px) 33vw, 148px"
                    className="object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                  />
                )}
              </div>
              {/* Khmer has marks above the cap line (ំ ៉ ៊ ៎ ័) as well as
                  coengs below it, so the line-clamp box needs padding on
                  BOTH sides — pt-1 keeps ascending marks intact, pb-0.5
                  keeps subscripts intact, leading-[1.6] keeps interior
                  lines from colliding with each other. */}
              <span className="line-clamp-3 px-3 pt-1 pb-0.5 font-label text-[13px] font-normal leading-[1.6] text-pretty transition-colors group-hover:text-primary md:pl-3 md:pr-2 md:text-[13px] xl:text-[15px]">
                {post.title}
              </span>
            </Link>
          )
        })}
      </div>
    </nav>
  )
}
