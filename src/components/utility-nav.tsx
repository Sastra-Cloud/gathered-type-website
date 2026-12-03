'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'

import {
  HotIcon,
  LatestIcon,
  PopularIcon,
  SearchIcon,
  TrendingIcon,
} from '@/components/editorial-icons'

export type UtilityNavLink = {
  href: string
  icon?: 'hot' | 'latest' | 'popular' | 'search' | 'trending'
  label: string
  newTab?: boolean
}

function UtilityIcon({ icon, className }: { className?: string; icon?: UtilityNavLink['icon'] }) {
  switch (icon) {
    case 'latest':
      return <LatestIcon className={className} />
    case 'popular':
      return <PopularIcon className={className} />
    case 'hot':
      return <HotIcon className={className} />
    case 'trending':
      return <TrendingIcon className={className} />
    case 'search':
      return <SearchIcon className={className} />
    default:
      return null
  }
}

function isLinkActive(pathname: string, href: string) {
  if (!href || href === '/') return false
  const normalized = href.replace(/\/$/, '')
  return pathname === normalized || pathname.startsWith(normalized + '/')
}

export function UtilityNav({ links }: { links: UtilityNavLink[] }) {
  const pathname = usePathname() || '/'

  return (
    <nav className="flex items-end gap-[clamp(0.375rem,2vw,0.75rem)] font-label sm:gap-3 xl:gap-4 2xl:gap-5">
      {links.map((item) => {
        const active = isLinkActive(pathname, item.href)
        return (
          <Link
            key={`${item.href}:${item.label}`}
            href={item.href}
            target={item.newTab ? '_blank' : undefined}
            rel={item.newTab ? 'noopener noreferrer' : undefined}
            aria-current={active ? 'page' : undefined}
            className="group grid min-w-0 justify-items-center gap-1 sm:min-w-12 sm:gap-1.5"
          >
            <span
              className={
                active
                  ? 'inline-flex size-[clamp(2.25rem,11vw,3rem)] items-center justify-center rounded-full bg-primary text-primary-foreground transition-colors sm:size-12 xl:size-11'
                  : 'inline-flex size-[clamp(2.25rem,11vw,3rem)] items-center justify-center text-foreground/35 transition-colors group-hover:text-primary sm:size-12 xl:size-11'
              }
            >
              <UtilityIcon
                icon={item.icon}
                className="size-[clamp(1.125rem,5.5vw,1.625rem)] sm:size-[26px] xl:size-6"
              />
            </span>
            <span
              className={
                active
                  ? 'whitespace-nowrap text-[clamp(11px,3vw,14px)] font-semibold leading-tight text-foreground sm:text-[14px] xl:text-sm'
                  : 'whitespace-nowrap text-[clamp(11px,3vw,14px)] font-semibold leading-tight text-foreground/45 transition-colors group-hover:text-primary sm:text-[14px] xl:text-sm'
              }
            >
              {item.label}
            </span>
          </Link>
        )
      })}
    </nav>
  )
}
