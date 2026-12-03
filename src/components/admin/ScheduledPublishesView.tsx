import type { Post } from '@/payload-types'
import type { AdminViewServerProps } from 'payload'

import { DefaultTemplate } from '@payloadcms/next/templates'
import { Gutter, SetStepNav } from '@payloadcms/ui'
import Link from 'next/link'
import React from 'react'

import { hasRole } from '@/access/roles'

import './editorial-queues.scss'

const formatter = new Intl.DateTimeFormat(undefined, {
  dateStyle: 'medium',
  timeStyle: 'short',
  timeZone: 'Asia/Phnom_Penh',
})

function authorLabel(authors: Post['authors']) {
  if (!Array.isArray(authors)) return 'No author'

  return (
    authors
      .map((author) => {
        if (typeof author === 'number') return null
        return author.name || author.email || null
      })
      .filter(Boolean)
      .join(', ') || 'No author'
  )
}

export async function ScheduledPublishesView({
  initPageResult,
  params,
  searchParams,
}: AdminViewServerProps) {
  const {
    req,
    req: { payload, user },
  } = initPageResult

  const canViewSchedule = hasRole(user, ['admin', 'editor'])
  const scheduled = canViewSchedule
    ? await payload.find({
        collection: 'posts',
        depth: 1,
        limit: 100,
        overrideAccess: false,
        req,
        sort: ['scheduledPublishAt', 'id'],
        where: {
          and: [
            { _status: { equals: 'draft' } },
            { scheduledPublishAt: { greater_than: new Date().toISOString() } },
          ],
        },
      })
    : null

  return (
    <DefaultTemplate
      i18n={req.i18n}
      locale={initPageResult.locale}
      params={params}
      payload={payload}
      permissions={initPageResult.permissions}
      searchParams={searchParams}
      user={user || undefined}
      visibleEntities={initPageResult.visibleEntities}
    >
      <Gutter>
        <SetStepNav nav={[{ label: 'Scheduled posts' }]} />
        <div className="editorial-queue">
          <header className="editorial-queue__header">
            <h1>Scheduled posts</h1>
            <p>Drafts are listed in publish order. Times are shown in Phnom Penh time.</p>
          </header>

          {!user ? (
            <p className="editorial-queue__empty">Sign in to view scheduled posts.</p>
          ) : !canViewSchedule ? (
            <p className="editorial-queue__empty">
              Only editors and administrators can view scheduled drafts.
            </p>
          ) : (
            <section className="editorial-queue__section" aria-labelledby="upcoming-posts">
              <h2 id="upcoming-posts">
                Upcoming
                <span className="editorial-queue__count">{scheduled?.totalDocs ?? 0}</span>
              </h2>
              {scheduled?.hasNextPage ? (
                <p className="editorial-queue__note">
                  Showing the next {scheduled.docs.length} scheduled posts.
                </p>
              ) : null}
              {scheduled?.docs.length ? (
                <ol className="editorial-queue__list editorial-queue__list--schedule" role="list">
                  {scheduled.docs.map((post) => (
                    <li
                      className="editorial-queue__card editorial-queue__scheduled-card"
                      key={post.id}
                    >
                      <div>
                        <Link
                          className="editorial-queue__post"
                          href={`/admin/collections/posts/${post.id}`}
                        >
                          {post.title || `Post ${post.id}`}
                        </Link>
                        <p className="editorial-queue__note">{authorLabel(post.authors)}</p>
                      </div>
                      {post.scheduledPublishAt ? (
                        <time dateTime={post.scheduledPublishAt}>
                          {formatter.format(new Date(post.scheduledPublishAt))}
                        </time>
                      ) : null}
                    </li>
                  ))}
                </ol>
              ) : (
                <div className="editorial-queue__empty">
                  <p>No posts are scheduled.</p>
                  <Link href="/admin/collections/posts">Browse posts</Link>
                </div>
              )}
            </section>
          )}
        </div>
      </Gutter>
    </DefaultTemplate>
  )
}
