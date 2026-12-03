'use client'

import { message } from '@/i18n'

import { ChevronDown, Menu, X } from 'lucide-react'
import Link from 'next/link'
import { useEffect, useRef, useState } from 'react'

export type MobileNavLink = {
  children?: MobileNavLink[]
  href: string
  label: string
  newTab?: boolean
}

type MobileNavProps = {
  links: MobileNavLink[]
}

const focusableSelector =
  'a[href], button:not([disabled]), textarea, input, select, [tabindex]:not([tabindex="-1"])'

export function MobileNav({ links }: MobileNavProps) {
  const [open, setOpen] = useState(false)
  const panelRef = useRef<HTMLDivElement>(null)
  const triggerRef = useRef<HTMLButtonElement>(null)
  const wasOpenRef = useRef(false)

  useEffect(() => {
    if (open) {
      wasOpenRef.current = true
      return
    }

    if (wasOpenRef.current) {
      wasOpenRef.current = false
      triggerRef.current?.focus()
    }
  }, [open])

  useEffect(() => {
    if (!open) return

    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'

    const focusables = panelRef.current?.querySelectorAll<HTMLElement>(focusableSelector)
    focusables?.[0]?.focus()

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        setOpen(false)
        return
      }

      if (event.key !== 'Tab') return

      const items = Array.from(
        panelRef.current?.querySelectorAll<HTMLElement>(focusableSelector) || [],
      ).filter((item) => !item.hasAttribute('disabled'))

      if (items.length === 0) return

      const first = items[0]
      const last = items[items.length - 1]

      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault()
        last.focus()
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault()
        first.focus()
      }
    }

    document.addEventListener('keydown', handleKeyDown)

    return () => {
      document.body.style.overflow = previousOverflow
      document.removeEventListener('keydown', handleKeyDown)
    }
  }, [open])

  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        className="group/menu inline-flex shrink-0 flex-col items-center justify-center self-stretch gap-1 px-5 text-primary-foreground transition-colors hover:bg-foreground/15 focus-visible:bg-foreground/15 focus-visible:outline-none lg:hidden"
        aria-expanded={open}
        aria-controls="mobile-navigation"
        aria-label={message('openMenu')}
        onClick={() => setOpen(true)}
      >
        <Menu
          className="size-7 transition-transform duration-200 group-hover/menu:scale-110"
          strokeWidth={2}
          aria-hidden
        />
      </button>

      {open && (
        <div className="fixed inset-0 z-50 lg:hidden" role="dialog" aria-modal="true">
          <button
            type="button"
            className="absolute inset-0 cursor-default bg-black/35"
            aria-label={message('closeMenu')}
            onClick={() => setOpen(false)}
          />
          <div
            ref={panelRef}
            id="mobile-navigation"
            className="absolute start-0 top-0 flex h-dvh w-[min(88vw,360px)] flex-col bg-background shadow-2xl"
          >
            <div className="flex min-h-14 items-center justify-end border-b border-border px-4">
              <button
                type="button"
                className="inline-flex h-10 w-10 items-center justify-center rounded-sm text-foreground transition-colors hover:bg-muted hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                aria-label={message('closeMenu')}
                onClick={() => setOpen(false)}
              >
                <X className="size-5" aria-hidden />
              </button>
            </div>

            <nav className="flex-1 overflow-y-auto px-5 py-5 font-sans" aria-label={message('mobileMenu')}>
              <ul className="space-y-1">
                {links.map((item) => (
                  <MobileNavItem
                    key={`${item.href}:${item.label}`}
                    item={item}
                    onNavigate={() => setOpen(false)}
                  />
                ))}
              </ul>
            </nav>
          </div>
        </div>
      )}
    </>
  )
}

function MobileNavItem({
  item,
  onNavigate,
}: {
  item: MobileNavLink
  onNavigate: () => void
}) {
  const [expanded, setExpanded] = useState(false)
  const hasChildren = Boolean(item.children?.length)

  if (!hasChildren) {
    return (
      <li>
        <Link
          href={item.href}
          target={item.newTab ? '_blank' : undefined}
          rel={item.newTab ? 'noopener noreferrer' : undefined}
          className="block rounded-sm px-3 py-3 text-base font-semibold text-foreground transition-colors hover:bg-muted hover:text-primary"
          onClick={onNavigate}
        >
          {item.label}
        </Link>
      </li>
    )
  }

  return (
    <li>
      <div className="flex items-stretch rounded-sm">
        <Link
          href={item.href}
          target={item.newTab ? '_blank' : undefined}
          rel={item.newTab ? 'noopener noreferrer' : undefined}
          className="flex-1 rounded-l-sm px-3 py-3 text-base font-semibold text-foreground transition-colors hover:bg-muted hover:text-primary"
          onClick={onNavigate}
        >
          {item.label}
        </Link>
        <button
          type="button"
          aria-expanded={expanded}
          aria-label={expanded ? message('collapseMenuItem', item.label) : message('expandMenuItem', item.label)}
          onClick={() => setExpanded((current) => !current)}
          className="inline-flex w-12 shrink-0 items-center justify-center rounded-r-sm border-l border-border/60 text-foreground/70 transition-colors hover:bg-muted hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          <ChevronDown
            className={`size-5 transition-transform duration-200 ${
              expanded ? 'rotate-180' : ''
            }`}
            aria-hidden
          />
        </button>
      </div>
      {expanded && (
        <ul className="mt-1 ms-3 space-y-0.5 border-s border-border/60 ps-3">
          {item.children?.map((child) => (
            <li key={`${child.href}:${child.label}`}>
              <Link
                href={child.href}
                target={child.newTab ? '_blank' : undefined}
                rel={child.newTab ? 'noopener noreferrer' : undefined}
                className="block rounded-sm px-3 py-2 text-sm font-medium text-muted-foreground transition-colors hover:bg-muted hover:text-primary"
                onClick={onNavigate}
              >
                {child.label}
              </Link>
            </li>
          ))}
        </ul>
      )}
    </li>
  )
}
