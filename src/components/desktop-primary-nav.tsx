'use client'

import { message } from '@/i18n'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { useEffect, useRef, useState, type ReactNode } from 'react'

import { HeaderSearch } from '@/components/header-search'
import { cn } from '@/lib/utils'

export type DesktopPrimaryNavLink = {
  children?: DesktopPrimaryNavLink[]
  href: string
  label: string
  newTab?: boolean
}

type DesktopPrimaryNavProps = {
  links: DesktopPrimaryNavLink[]
  /**
   * Slot rendered on the left below lg — the mobile-nav trigger sits
   * here so the orange bar can hold the hamburger on small/medium
   * screens where the full menu won't fit.
   */
  mobileTrigger?: ReactNode
}

export function DesktopPrimaryNav({ links, mobileTrigger }: DesktopPrimaryNavProps) {
  const [openIndex, setOpenIndex] = useState<number | null>(null)
  const pathname = usePathname()
  const navRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    setOpenIndex(null)
  }, [pathname])

  useEffect(() => {
    if (openIndex === null) return

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        setOpenIndex(null)
        ;(document.activeElement as HTMLElement | null)?.blur()
      }
    }

    function handlePointerDown(event: PointerEvent) {
      if (!navRef.current?.contains(event.target as Node)) {
        setOpenIndex(null)
      }
    }

    document.addEventListener('keydown', handleKeyDown)
    document.addEventListener('pointerdown', handlePointerDown)

    return () => {
      document.removeEventListener('keydown', handleKeyDown)
      document.removeEventListener('pointerdown', handlePointerDown)
    }
  }, [openIndex])

  function closeMenu() {
    setOpenIndex(null)
    ;(document.activeElement as HTMLElement | null)?.blur()
  }

  return (
    <nav
      className="relative z-[100] overflow-visible bg-primary text-primary-foreground"
      aria-label={message('primaryMenu')}
    >
      <div
        ref={navRef}
        className="editorial-shell mx-auto flex min-h-[52px] items-stretch gap-1 overflow-visible lg:font-display lg:text-[18px] lg:font-normal lg:tracking-normal xl:gap-2 xl:text-[19px] 2xl:text-[20px]"
      >
        {mobileTrigger && (
          <div className="flex items-stretch lg:hidden">{mobileTrigger}</div>
        )}

        <Link
          href="/"
          className="hidden shrink-0 px-3 py-3 transition-colors hover:bg-foreground/15 focus-visible:bg-foreground/15 focus-visible:outline-none lg:flex lg:items-center"
          onClick={closeMenu}
        >
          {message('home')}
        </Link>

        {links.map((item, index) => {
          const hasChildren = Boolean(item.children?.length)
          const isOpen = openIndex === index

          return (
            <div
              key={`${item.href}:${item.label}`}
              className="relative hidden shrink-0 lg:block"
              onMouseEnter={() => hasChildren && setOpenIndex(index)}
              onMouseLeave={() => hasChildren && setOpenIndex(null)}
            >
              <Link
                href={item.href}
                target={item.newTab ? '_blank' : undefined}
                rel={item.newTab ? 'noopener noreferrer' : undefined}
                aria-expanded={hasChildren ? isOpen : undefined}
                aria-haspopup={hasChildren ? 'menu' : undefined}
                className="flex items-center gap-1 px-3 py-3 transition-colors hover:bg-foreground/15 focus-visible:bg-foreground/15 focus-visible:outline-none"
                onClick={closeMenu}
                onFocus={() => hasChildren && setOpenIndex(index)}
              >
                {item.label}
                {hasChildren && <span className="text-sm leading-none" aria-hidden>⌄</span>}
              </Link>

              {hasChildren && (
                <div
                  role="menu"
                  className={cn(
                    'absolute start-0 top-full z-50 min-w-64 bg-background py-4 text-foreground shadow-lg ring-1 ring-border transition-[opacity,transform,visibility] duration-150',
                    isOpen
                      ? 'visible translate-y-0 opacity-100'
                      : 'invisible pointer-events-none translate-y-1 opacity-0',
                  )}
                >
                  {item.children?.map((child) => (
                    <Link
                      key={`${child.href}:${child.label}`}
                      href={child.href}
                      target={child.newTab ? '_blank' : undefined}
                      rel={child.newTab ? 'noopener noreferrer' : undefined}
                      role="menuitem"
                      className="block px-5 py-1.5 font-label text-sm font-bold leading-6 text-muted-foreground transition-colors hover:text-primary focus-visible:text-primary focus-visible:outline-none"
                      onClick={closeMenu}
                      onFocus={() => setOpenIndex(index)}
                    >
                      {child.label}
                    </Link>
                  ))}
                </div>
              )}
            </div>
          )
        })}

        <div className="ml-auto flex shrink-0 items-stretch">
          <HeaderSearch />
        </div>
      </div>
    </nav>
  )
}
