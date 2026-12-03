import { getSiteIdentity } from '@/lib/get-site-identity'
import type { Comment } from '@/payload-types'
import type { AdminViewServerProps } from 'payload'

import { DefaultTemplate } from '@payloadcms/next/templates'
import { Gutter, SetStepNav } from '@payloadcms/ui'
import Link from 'next/link'
import React from 'react'

import { hasRole } from '@/access/roles'

import './editorial-queues.scss'

import { CommentModerationActions } from './CommentModerationActions'

const TIME_FMT = new Intl.DateTimeFormat('en-US', {
  month: 'short',
  day: 'numeric',
  year: 'numeric',
  hour: 'numeric',
  minute: '2-digit',
  timeZone: 'Asia/Phnom_Penh',
})

function fmtWhen(iso?: string | null): string {
  if (!iso) return ''
  const t = new Date(iso).getTime()
  return Number.isFinite(t) ? TIME_FMT.format(t) : ''
}

function postOf(comment: Comment): { id: number | null; title: string } {
  const p = comment.post
  if (p && typeof p === 'object') return { id: p.id, title: p.title || `Post ${p.id}` }
  return {
    id: typeof p === 'number' ? p : null,
    title: typeof p === 'number' ? `Post ${p}` : 'Unknown post',
  }
}

function parentOf(comment: Comment): { author: string; snippet: string } | null {
  const p = comment.parent
  if (p && typeof p === 'object') {
    const content = p.content || ''
    const snippet = content.length > 140 ? `${content.slice(0, 140)}…` : content
    return { author: p.authorName || 'someone', snippet }
  }
  return null
}

function CommentCard({ comment, staffName, staffEmail }: { comment: Comment; staffName: string; staffEmail: string }) {
  const post = postOf(comment)
  const parent = parentOf(comment)
  const when = fmtWhen(comment.createdAt)

  return (
    <li
      className="editorial-queue__card"
      id={`comment-${comment.id}`}
      tabIndex={-1}
      data-moderation-comment={comment.id}
    >
      <div className="editorial-queue__byline">
        <strong>{comment.authorName}</strong>
        {comment.byStaff ? <span className="editorial-queue__label">Staff</span> : null}
        {comment.authorEmail ? (
          <a href={`mailto:${comment.authorEmail}`}>{comment.authorEmail}</a>
        ) : null}
      </div>

      <div className="editorial-queue__metadata">
        <span>
          On{' '}
          {post.id != null ? (
            <Link href={`/admin/collections/posts/${post.id}`}>{post.title}</Link>
          ) : (
            post.title
          )}
        </span>
        {when ? <time dateTime={comment.createdAt}>{when}</time> : null}
      </div>

      {parent ? (
        <div className="editorial-queue__quote">
          <p>In reply to {parent.author}</p>
          <blockquote>{parent.snippet}</blockquote>
        </div>
      ) : null}

      <p className="editorial-queue__comment">{comment.content}</p>

      <CommentModerationActions
        commentId={String(comment.id)}
        postId={post.id != null ? String(post.id) : ''}
        approved={comment.approved === true}
        staffName={staffName}
        staffEmail={staffEmail}
      />
    </li>
  )
}

export async function ModerationView({
  initPageResult,
  params,
  searchParams,
}: AdminViewServerProps) {
  const brand = await getSiteIdentity()
  const replyEmail = process.env.STAFF_REPLY_EMAIL || 'staff@example.invalid'
  const {
    req,
    req: { payload, user },
  } = initPageResult

  const canModerate = hasRole(user, ['admin', 'editor'])
  const [pending, recent] = canModerate
    ? await Promise.all([
        payload.find({
          collection: 'comments',
          where: { approved: { equals: false } },
          sort: ['-createdAt', '-id'],
          limit: 100,
          depth: 1,
          overrideAccess: false,
          req,
        }),
        payload.find({
          collection: 'comments',
          where: { approved: { equals: true } },
          sort: ['-createdAt', '-id'],
          limit: 20,
          depth: 1,
          overrideAccess: false,
          req,
        }),
      ])
    : [null, null]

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
        <SetStepNav nav={[{ label: 'Comment moderation' }]} />
        <div className="editorial-queue" id="comment-moderation">
          <header className="editorial-queue__header">
            <h1>Comment moderation</h1>
            <p>
              Comments wait for approval before they appear on the site. Times are shown in Phnom
              Penh time.
            </p>
          </header>

          {!user ? (
            <p className="editorial-queue__empty">Sign in to moderate comments.</p>
          ) : !canModerate ? (
            <p className="editorial-queue__empty">
              Only editors and administrators can moderate comments.
            </p>
          ) : (
            <>
              <section className="editorial-queue__section" aria-labelledby="pending-comments">
                <h2 id="pending-comments" tabIndex={-1}>
                  Pending review
                  <span className="editorial-queue__count">{pending?.totalDocs ?? 0}</span>
                </h2>
                {pending?.hasNextPage ? (
                  <p className="editorial-queue__note">
                    Showing the newest {pending.docs.length} pending comments.
                  </p>
                ) : null}
                {pending?.docs.length ? (
                  <ul className="editorial-queue__list" role="list">
                    {pending.docs.map((comment) => (
                      <CommentCard staffName={brand.adminName} staffEmail={replyEmail} key={comment.id} comment={comment} />
                    ))}
                  </ul>
                ) : (
                  <p className="editorial-queue__empty">No comments are waiting for review.</p>
                )}
              </section>

              <section className="editorial-queue__section" aria-labelledby="approved-comments">
                <h2 id="approved-comments" tabIndex={-1}>
                  Recently approved
                </h2>
                {recent?.docs.length ? (
                  <ul className="editorial-queue__list" role="list">
                    {recent.docs.map((comment) => (
                      <CommentCard staffName={brand.adminName} staffEmail={replyEmail} key={comment.id} comment={comment} />
                    ))}
                  </ul>
                ) : (
                  <p className="editorial-queue__empty">No approved comments yet.</p>
                )}
              </section>
            </>
          )}
        </div>
      </Gutter>
    </DefaultTemplate>
  )
}
