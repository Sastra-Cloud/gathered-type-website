'use client'

import { Link, useAuth } from '@payloadcms/ui'
import {
  CalendarClock,
  Folders,
  LayoutDashboard,
  MessagesSquare,
  PenLine,
  Repeat2,
} from 'lucide-react'
import { usePathname } from 'next/navigation'
import React, { useEffect, useState } from 'react'

import { NewPostLink } from './NewPostLink'

const destinations = [
  { href: '/admin', label: 'Dashboard', Icon: LayoutDashboard },
  { href: null, label: 'Create post', Icon: PenLine },
  { href: '/admin/scheduled', label: 'Scheduled posts', Icon: CalendarClock },
  { href: '/admin/moderation', label: 'Moderation', Icon: MessagesSquare },
  { href: '/admin/evergreen', label: 'Evergreen', Icon: Repeat2 },
  { href: '/admin/browse-by-folder', label: 'Browse by folder', Icon: Folders },
]

export function EditorialNav() {
  const pathname = usePathname().replace(/\/+$/, '')
  const { permissions } = useAuth()
  const [pending, setPending] = useState<number | null>(null)

  useEffect(() => {
    let controller: AbortController
    async function refreshCount() {
      controller?.abort()
      controller = new AbortController()
      const { signal } = controller
      try {
        const response = await fetch('/api/comments/count?where[approved][equals]=false', {
          signal,
        })
        if (!response.ok) throw new Error('Count unavailable')
        const { totalDocs } = await response.json()
        if (!signal.aborted) setPending(typeof totalDocs === 'number' ? totalDocs : null)
      } catch {
        if (!signal.aborted) setPending(null)
      }
    }
    void refreshCount()
    window.addEventListener('gathered-type:moderation-changed', refreshCount)
    return () => {
      controller.abort()
      window.removeEventListener('gathered-type:moderation-changed', refreshCount)
    }
  }, [pathname])

  return (
    <div className="editorial-nav" role="group" aria-label="Editorial tools">
      {destinations.map(({ href, label, Icon }) => {
        if (href === null) {
          return permissions?.collections?.posts?.create ? (
            <NewPostLink key={label} guided className="editorial-nav__link">
              <Icon size={16} strokeWidth={1.7} aria-hidden="true" />
              <span>{label}</span>
            </NewPostLink>
          ) : null
        }

        const active = pathname === href || (href !== '/admin' && pathname.startsWith(href + '/'))
        return (
          <Link
            key={href}
            href={href}
            prefetch={false}
            className="editorial-nav__link"
            aria-current={active ? 'page' : undefined}
          >
            <Icon size={16} strokeWidth={1.7} aria-hidden="true" />
            <span>{label}</span>
            {href === '/admin/moderation' && pending !== null && pending > 0 && (
              <span className="editorial-nav__count" aria-label={`${pending} pending comments`}>
                {pending.toLocaleString()}
              </span>
            )}
          </Link>
        )
      })}
    </div>
  )
}
