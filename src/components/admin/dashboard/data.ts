import type { Payload, PayloadRequest } from 'payload'

import type { Post } from '@/payload-types'

// All dashboard reads in one place. Counts/lists go through the Local API; the
// aggregations + the two title joins Payload can't express (its `post`
// relationships are `maxDepth: 0`, so they never populate) use guarded raw SQL
// against the postgres pool. Everything degrades to empty/zero so a missing
// pool or a fresh DB never breaks the dashboard.

export type DayPoint = { date: string; views: number }
export type MonthPoint = { month: string; count: number }
export type DraftRow = { id: number; title: string; updatedAt: string }
export type ScheduledRow = { id: number; title: string; scheduledPublishAt: string | null }
export type TopPostRow = { id: number; title: string; views: number }
export type EvergreenRow = { id: number; title: string; status: string; postedAt: string }

export type DashboardData = {
  publishedCount: number
  draftCount: number
  scheduledCount: number
  pendingComments: number
  pendingReview: { id: number; authorName: string; content: string; createdAt: string }[]
  activeCampaigns: number
  totalViews: number
  viewsLast30: DayPoint[]
  viewsThisWeek: number
  viewsPrevWeek: number
  publishingByMonth: MonthPoint[]
  recentDrafts: DraftRow[]
  upcomingScheduled: ScheduledRow[]
  topPosts: TopPostRow[]
  recentEvergreen: EvergreenRow[]
}

function utcDayKey(d: Date): string {
  return d.toISOString().slice(0, 10)
}
function addDays(d: Date, n: number): Date {
  return new Date(d.getTime() + n * 86_400_000)
}
function toIso(value: unknown): string {
  if (!value) return ''
  const t = value instanceof Date ? value.getTime() : new Date(value as string).getTime()
  return Number.isFinite(t) ? new Date(t).toISOString() : ''
}

async function rawRows(
  payload: Payload,
  text: string,
  params: unknown[] = [],
): Promise<Record<string, unknown>[]> {
  const db = payload.db as unknown as {
    pool?: {
      query: (text: string, params?: unknown[]) => Promise<{ rows: Record<string, unknown>[] }>
    }
  }
  if (!db.pool) return []
  try {
    const res = await db.pool.query(text, params)
    return res.rows ?? []
  } catch (err) {
    payload.logger.warn(
      `[dashboard] raw query failed: ${err instanceof Error ? err.message : String(err)}`,
    )
    return []
  }
}

export async function getDashboardData(
  payload: Payload,
  req: PayloadRequest,
): Promise<DashboardData> {
  const now = new Date()
  const nowIso = now.toISOString()
  const opts = { overrideAccess: false, req } as const

  // Drafts split into "in progress" (no future schedule) vs "scheduled".
  const draftBase = { _status: { equals: 'draft' } }
  const scheduledWhere = { and: [draftBase, { scheduledPublishAt: { greater_than: nowIso } }] }
  const inProgressWhere = {
    and: [
      draftBase,
      {
        or: [
          { scheduledPublishAt: { exists: false } },
          { scheduledPublishAt: { less_than_equal: nowIso } },
        ],
      },
    ],
  }

  const [
    publishedCount,
    draftCount,
    pendingComments,
    activeCampaigns,
    recentDraftsRes,
    upcomingRes,
    totalRows,
    dayRows,
    monthRows,
    topRows,
    egRows,
  ] = await Promise.all([
    payload.count({ collection: 'posts', where: { _status: { equals: 'published' } }, ...opts }),
    // Match the admin list, which includes the latest autosaved version.
    payload.find({
      collection: 'posts',
      where: draftBase,
      draft: true,
      limit: 1,
      depth: 0,
      select: { updatedAt: true },
      ...opts,
    }),
    payload.find({
      collection: 'comments',
      where: { approved: { equals: false } },
      sort: ['-createdAt', '-id'],
      limit: 3,
      depth: 0,
      select: { authorName: true, content: true, createdAt: true },
      ...opts,
    }),
    payload.count({
      collection: 'evergreen-campaigns',
      where: { enabled: { equals: true } },
      ...opts,
    }),
    payload.find({
      collection: 'posts',
      where: inProgressWhere,
      draft: true,
      sort: '-updatedAt',
      limit: 5,
      depth: 0,
      select: { title: true, updatedAt: true },
      ...opts,
    }),
    payload.find({
      collection: 'posts',
      where: scheduledWhere,
      sort: 'scheduledPublishAt',
      limit: 5,
      depth: 0,
      select: { title: true, scheduledPublishAt: true },
      ...opts,
    }),
    rawRows(payload, `SELECT COALESCE(SUM(views_total), 0)::bigint AS t FROM post_counters`),
    rawRows(
      payload,
      `SELECT date_key, SUM(views)::bigint AS v FROM post_counter_days WHERE date_key >= $1 GROUP BY date_key`,
      [utcDayKey(addDays(now, -29))],
    ),
    rawRows(
      payload,
      `SELECT to_char(date_trunc('month', published_at), 'YYYY-MM') AS m, count(*)::int AS c
       FROM posts
       WHERE _status = 'published' AND published_at IS NOT NULL AND deleted_at IS NULL
         AND published_at >= date_trunc('month', now()) - interval '11 months'
       GROUP BY 1`,
    ),
    // `post` relationships are maxDepth:0, so join titles in SQL.
    rawRows(
      payload,
      `SELECT pc.post_id AS id, COALESCE(pc.views_total, 0)::bigint AS views, p.title AS title
       FROM post_counters pc JOIN posts p ON p.id = pc.post_id
       WHERE p.deleted_at IS NULL AND p._status = 'published'
       ORDER BY pc.views_total DESC NULLS LAST
       LIMIT 5`,
    ),
    rawRows(
      payload,
      `SELECT el.post_id AS post_id, el.status AS status, el.posted_at AS posted_at, p.title AS title
       FROM evergreen_log el JOIN posts p ON p.id = el.post_id
       ORDER BY el.posted_at DESC
       LIMIT 5`,
    ),
  ])

  // 30-day daily views, gap-filled.
  const dayMap = new Map(dayRows.map((r) => [String(r.date_key), Number(r.v ?? 0)]))
  const start = addDays(now, -29)
  const viewsLast30: DayPoint[] = []
  for (let i = 0; i < 30; i++) {
    const key = utcDayKey(addDays(start, i))
    viewsLast30.push({ date: key, views: dayMap.get(key) ?? 0 })
  }
  const sumRange = (from: number, to: number) =>
    viewsLast30.slice(from, to).reduce((acc, d) => acc + d.views, 0)
  const viewsThisWeek = sumRange(23, 30)
  const viewsPrevWeek = sumRange(16, 23)

  // 12-month publishing cadence, gap-filled.
  const monthMap = new Map(monthRows.map((r) => [String(r.m), Number(r.c ?? 0)]))
  const publishingByMonth: MonthPoint[] = []
  for (let i = 11; i >= 0; i--) {
    const d = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - i, 1))
    const key = `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}`
    publishingByMonth.push({ month: key, count: monthMap.get(key) ?? 0 })
  }

  const recentDrafts: DraftRow[] = recentDraftsRes.docs.map((p) => ({
    id: (p as Post).id,
    title: (p as Post).title || `Untitled post #${p.id}`,
    updatedAt: (p as Post).updatedAt,
  }))
  const upcomingScheduled: ScheduledRow[] = upcomingRes.docs.map((p) => ({
    id: (p as Post).id,
    title: (p as Post).title || `Untitled post #${p.id}`,
    scheduledPublishAt: (p as Post).scheduledPublishAt ?? null,
  }))
  const topPosts: TopPostRow[] = topRows.map((r) => ({
    id: Number(r.id),
    title: (r.title as string) || `#${r.id}`,
    views: Number(r.views ?? 0),
  }))
  const recentEvergreen: EvergreenRow[] = egRows.map((r) => ({
    id: Number(r.post_id),
    title: (r.title as string) || `#${r.post_id}`,
    status: String(r.status ?? 'pending'),
    postedAt: toIso(r.posted_at),
  }))

  return {
    publishedCount: publishedCount.totalDocs,
    draftCount: draftCount.totalDocs,
    scheduledCount: upcomingRes.totalDocs,
    pendingComments: pendingComments.totalDocs,
    pendingReview: pendingComments.docs,
    activeCampaigns: activeCampaigns.totalDocs,
    totalViews: Number(totalRows[0]?.t ?? 0),
    viewsLast30,
    viewsThisWeek,
    viewsPrevWeek,
    publishingByMonth,
    recentDrafts,
    upcomingScheduled,
    topPosts,
    recentEvergreen,
  }
}
