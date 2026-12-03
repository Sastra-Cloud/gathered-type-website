import type { AdminViewServerProps } from 'payload'
import type { ReactNode } from 'react'

import { Gutter, SetStepNav } from '@payloadcms/ui'
import { ArrowRight, FilePlus2, Images, MessageSquare, PenLine, Plus, Repeat2 } from 'lucide-react'
import Link from 'next/link'

import { hasRole } from '@/access/roles'

import { NewPostLink } from './NewPostLink'
import { MonthBars, ViewsArea } from './dashboard/charts'
import { getDashboardData } from './dashboard/data'
import {
  fmtDateTime,
  formatCompact,
  formatFull,
  relativeTime,
  scheduleCountdown,
} from './dashboard/format'
import './dashboard/dashboard.scss'

const LONG_DATE = new Intl.DateTimeFormat('en-US', {
  weekday: 'long',
  month: 'long',
  day: 'numeric',
  timeZone: 'Asia/Phnom_Penh',
})

const POSTS = '/admin/collections/posts'
const DRAFTS = `${POSTS}?where[or][0][and][0][_status][equals]=draft`
const SCHEDULED = '/admin/scheduled'
const EVERGREEN = '/admin/evergreen'
const MODERATION = '/admin/moderation'
const COMMENT_SEGMENTER = new Intl.Segmenter('km', { granularity: 'grapheme' })

function greeting(now: number): string {
  const ppHour = (new Date(now).getUTCHours() + 7) % 24 // Phnom Penh = UTC+7, no DST
  if (ppHour >= 5 && ppHour < 12) return 'Good morning'
  if (ppHour >= 12 && ppHour < 18) return 'Good afternoon'
  return 'Good evening'
}

function firstName(user: unknown): string {
  const u = (user ?? {}) as { name?: string; email?: string }
  const fromName = (u.name ?? '').trim().split(/\s+/)[0]
  if (fromName) return fromName
  if (u.email) return u.email.split('@')[0]
  return 'there'
}

const POST_STATUS_PILL: Record<string, string> = {
  posted: 'posted',
  partial: 'pending',
  pending: 'pending',
  failed: 'failed',
}

function commentExcerpt(content: string): string {
  const text = content.trim().replace(/\s+/g, ' ')
  let count = 0
  for (const { index } of COMMENT_SEGMENTER.segment(text)) {
    if (count++ === 110) return `${text.slice(0, index).trimEnd()}…`
  }
  return text
}

function Panel({
  title,
  action,
  children,
}: {
  title: string
  action?: { href: string; label: string }
  children: ReactNode
}) {
  return (
    <div className="editorial-dashboard__card">
      <div className="editorial-dashboard__card-head">
        <h3>{title}</h3>
        {action && (
          <Link className="editorial-dashboard__card-action" href={action.href}>
            {action.label} <ArrowRight aria-hidden="true" size={14} />
          </Link>
        )}
      </div>
      {children}
    </div>
  )
}

function PostRow({
  id,
  title,
  rank,
  children,
}: {
  id: number
  title: string
  rank?: number
  children: ReactNode
}) {
  return (
    <li>
      <Link className="editorial-dashboard__row" href={`${POSTS}/${id}`}>
        {rank && (
          <span className="editorial-dashboard__rank" aria-hidden="true">
            {rank}
          </span>
        )}
        <span className="editorial-dashboard__row-main">
          <span className="editorial-dashboard__post-title" dir="auto">
            {title}
          </span>
          <span className="editorial-dashboard__row-meta">{children}</span>
        </span>
        <ArrowRight className="editorial-dashboard__row-arrow" aria-hidden="true" size={16} />
      </Link>
    </li>
  )
}

function Empty({ children }: { children: ReactNode }) {
  return <p className="editorial-dashboard__empty">{children}</p>
}

// Payload wraps the default dashboard override in its admin template.
export async function AdminDashboardView({ initPageResult }: AdminViewServerProps) {
  const { req } = initPageResult
  const { payload, user } = req
  if (!hasRole(user, ['admin', 'editor'])) {
    return (
      <Gutter>
        <p>This dashboard is available to editors and administrators.</p>
      </Gutter>
    )
  }

  const data = await getDashboardData(payload, req)
  const now = Date.now()
  const { viewsThisWeek, viewsPrevWeek } = data
  const trend =
    viewsPrevWeek > 0 ? Math.round(((viewsThisWeek - viewsPrevWeek) / viewsPrevWeek) * 100) : null
  const has30dViews = data.viewsLast30.some((day) => day.views > 0)
  const hasPublishing = data.publishingByMonth.some((month) => month.count > 0)

  return (
    <Gutter>
      <SetStepNav nav={[]} />
      <div className="editorial-dashboard">
        <header className="editorial-dashboard__header">
          <div className="editorial-dashboard__heading">
            <p>
              {greeting(now)}, <bdi>{firstName(user)}</bdi>
            </p>
            <h1>Editorial workspace</h1>
          </div>
          <time dateTime={new Date(now).toISOString()}>{LONG_DATE.format(now)}</time>
        </header>

        <div className="editorial-dashboard__priority">
          <section className="editorial-dashboard__composer" aria-labelledby="editorial-write">
            <div className="editorial-dashboard__feature-head">
              <PenLine aria-hidden="true" size={19} />
              <h2 id="editorial-write">Write a post</h2>
            </div>
            <div className="editorial-dashboard__actions">
              <NewPostLink
                guided={true}
                className="editorial-dashboard__button editorial-dashboard__button--primary"
              >
                <span>
                  <strong>Start guided draft</strong>
                  <small>Follow the steps from idea to publish</small>
                </span>
                <ArrowRight aria-hidden="true" size={17} />
              </NewPostLink>
              <NewPostLink guided={false} className="editorial-dashboard__button">
                <span>
                  <strong>Open regular editor</strong>
                  <small>Start a blank draft and work in any order</small>
                </span>
                <Plus aria-hidden="true" size={17} />
              </NewPostLink>
            </div>
          </section>

          <section
            className="editorial-dashboard__card editorial-dashboard__moderation"
            aria-labelledby="editorial-moderation"
          >
            <div className="editorial-dashboard__feature-head">
              <MessageSquare aria-hidden="true" size={19} />
              <h2 id="editorial-moderation">Comment moderation</h2>
              <span
                className="editorial-dashboard__pending"
                data-has-pending={data.pendingComments > 0}
              >
                {formatFull(data.pendingComments)} pending
              </span>
            </div>
            {data.pendingReview.length > 0 ? (
              <ul className="editorial-dashboard__list" role="list">
                {data.pendingReview.map((comment) => (
                  <li key={comment.id}>
                    {/* Native fragment navigation focuses the comment for keyboard review. */}
                    <a
                      className="editorial-dashboard__row"
                      href={`${MODERATION}/#comment-${comment.id}`}
                    >
                      <span className="editorial-dashboard__row-main">
                        <span className="editorial-dashboard__comment-byline">
                          <bdi>{comment.authorName || 'Anonymous'}</bdi>
                          <time dateTime={comment.createdAt} title={fmtDateTime(comment.createdAt)}>
                            {relativeTime(comment.createdAt, now)}
                          </time>
                        </span>
                        <span className="editorial-dashboard__comment-excerpt" dir="auto">
                          {commentExcerpt(comment.content)}
                        </span>
                      </span>
                      <ArrowRight
                        className="editorial-dashboard__row-arrow"
                        aria-hidden="true"
                        size={16}
                      />
                    </a>
                  </li>
                ))}
              </ul>
            ) : (
              <Empty>
                {data.pendingComments > 0
                  ? 'Open the queue to see comments awaiting review.'
                  : 'All caught up. New comments awaiting review will appear here.'}
              </Empty>
            )}
            <Link className="editorial-dashboard__card-action" href={MODERATION}>
              Open moderation queue <ArrowRight aria-hidden="true" size={14} />
            </Link>
          </section>

          <nav className="editorial-dashboard__tools" aria-label="Editorial tools">
            <Link href="/admin/collections/pages/create" prefetch={false}>
              <FilePlus2 aria-hidden="true" size={17} /> New page
            </Link>
            <Link href="/admin/collections/media">
              <Images aria-hidden="true" size={17} /> Media library
            </Link>
            <Link href={EVERGREEN}>
              <Repeat2 aria-hidden="true" size={17} /> Evergreen campaigns
              <span>{formatFull(data.activeCampaigns)} active</span>
            </Link>
          </nav>
        </div>

        <section aria-labelledby="editorial-workflow">
          <h2 id="editorial-workflow">Drafts &amp; schedule</h2>
          <div className="editorial-dashboard__grid">
            <Panel
              title="Continue writing"
              action={{ href: DRAFTS, label: `All drafts (${formatFull(data.draftCount)})` }}
            >
              {data.recentDrafts.length > 0 ? (
                <ul className="editorial-dashboard__list" role="list">
                  {data.recentDrafts.map((draft) => (
                    <PostRow key={draft.id} id={draft.id} title={draft.title}>
                      <time dateTime={draft.updatedAt} title={fmtDateTime(draft.updatedAt)}>
                        Edited {relativeTime(draft.updatedAt, now)}
                      </time>
                    </PostRow>
                  ))}
                </ul>
              ) : (
                <Empty>Draft posts appear here as you write.</Empty>
              )}
            </Panel>
            <Panel
              title="Up next"
              action={{ href: SCHEDULED, label: `Schedule (${formatFull(data.scheduledCount)})` }}
            >
              {data.upcomingScheduled.length > 0 ? (
                <ul className="editorial-dashboard__list" role="list">
                  {data.upcomingScheduled.map((post) => (
                    <PostRow key={post.id} id={post.id} title={post.title}>
                      <time dateTime={post.scheduledPublishAt ?? undefined}>
                        {fmtDateTime(post.scheduledPublishAt)} ICT
                        {scheduleCountdown(post.scheduledPublishAt, now)}
                      </time>
                    </PostRow>
                  ))}
                </ul>
              ) : (
                <Empty>
                  Nothing scheduled. Set a future publish date on a draft to add it here.
                </Empty>
              )}
            </Panel>
          </div>
        </section>

        <section aria-labelledby="editorial-performance">
          <h2 id="editorial-performance">Publishing &amp; readership</h2>
          <div className="editorial-dashboard__grid">
            <Panel title="Views">
              <div className="editorial-dashboard__metrics">
                <div>
                  <strong>{formatFull(viewsThisWeek)}</strong>
                  <span>Last 7 days</span>
                </div>
                <div>
                  <strong title={formatFull(data.totalViews)}>
                    {formatCompact(data.totalViews)}
                  </strong>
                  <span>All time</span>
                </div>
              </div>
              {trend !== null && (
                <p className="editorial-dashboard__trend">
                  {trend > 0 && '+'}
                  {formatFull(trend)}% vs. previous 7 days
                </p>
              )}
              {has30dViews ? (
                <ViewsArea points={data.viewsLast30} />
              ) : (
                <Empty>No recorded views in the last 30 days.</Empty>
              )}
            </Panel>
            <Panel title="Publishing" action={{ href: POSTS, label: 'All posts' }}>
              <div className="editorial-dashboard__metrics">
                <div>
                  <strong>{formatFull(data.publishedCount)}</strong>
                  <span>Published posts</span>
                </div>
              </div>
              {hasPublishing ? (
                <MonthBars points={data.publishingByMonth} />
              ) : (
                <Empty>No posts published in the last 12 months.</Empty>
              )}
            </Panel>
            <Panel title="Top posts by all-time views">
              {data.topPosts.length > 0 ? (
                <ol className="editorial-dashboard__list" role="list">
                  {data.topPosts.map((post, index) => (
                    <PostRow key={post.id} id={post.id} title={post.title} rank={index + 1}>
                      {formatFull(post.views)} views
                    </PostRow>
                  ))}
                </ol>
              ) : (
                <Empty>No all-time view data yet.</Empty>
              )}
            </Panel>
            <Panel title="Evergreen activity">
              {data.recentEvergreen.length > 0 ? (
                <ul className="editorial-dashboard__list" role="list">
                  {data.recentEvergreen.map((post) => (
                    <PostRow key={`${post.id}-${post.postedAt}`} id={post.id} title={post.title}>
                      <span
                        className={`status-pill status-pill--${POST_STATUS_PILL[post.status] ?? 'neutral'}`}
                      >
                        <span className="status-pill__dot" aria-hidden="true" />
                        {post.status}
                      </span>
                      {post.postedAt && (
                        <time dateTime={post.postedAt}>{relativeTime(post.postedAt, now)}</time>
                      )}
                    </PostRow>
                  ))}
                </ul>
              ) : (
                <Empty>
                  {data.activeCampaigns > 0
                    ? 'Recent re-shares appear here after campaigns post.'
                    : 'No active campaigns. Open Evergreen campaigns to schedule re-shares.'}
                </Empty>
              )}
            </Panel>
          </div>
        </section>
      </div>
    </Gutter>
  )
}
