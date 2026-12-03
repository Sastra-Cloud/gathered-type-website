import type { Endpoint, Payload, PayloadRequest } from 'payload'

import { hasRole } from '../access/roles'
import {
  COLLECT_ENGAGEMENT_TASK,
  DEFAULT_WINDOW_END_HOUR,
  DEFAULT_WINDOW_START_HOUR,
  EVERGREEN_PUBLISH_TASK,
  EVERGREEN_QUEUE,
} from '../lib/evergreen/constants'
import {
  countEligiblePool,
  selectNextEvergreenPost,
  type EvergreenCampaignLike,
} from '../lib/evergreen/select'
import {
  buildSlotModel,
  computeNextEligibleAt,
  withinDaytimeWindow,
  type SlotModel,
} from '../lib/evergreen/scheduler'
import { isJobsRunAuthorized } from '../lib/jobsRunAuth'

type CampaignDoc = EvergreenCampaignLike & {
  postsPerDay?: number | null
  windowStartHour?: number | null
  windowEndHour?: number | null
  adaptiveTiming?: boolean | null
}

// Build the per-campaign engagement slot model from collected log rows. Empty
// until `collectEngagement` has scored some posts → the picker cold-starts to
// random-in-window, so timing still varies; learning is just dormant.
async function loadSlotModel(
  payload: Payload,
  campaignId: number,
  win: { windowStartHour: number; windowEndHour: number },
): Promise<SlotModel> {
  const logs = await payload.find({
    collection: 'evergreen-log',
    where: {
      and: [
        { campaign: { equals: campaignId } },
        { engagementCollectedAt: { exists: true } },
        { slotHour: { exists: true } },
      ],
    },
    limit: 500,
    depth: 0,
    sort: '-postedAt',
    select: { slotHour: true, engagementScore: true },
    overrideAccess: true,
  })
  return buildSlotModel(
    logs.docs.map((d) => ({
      slotHour: (d as { slotHour?: number | null }).slotHour,
      engagementScore: (d as { engagementScore?: number | null }).engagementScore,
    })),
    win,
  )
}

// GET /api/evergreen/run — the evergreen "tick". Token-gated, fast: select +
// enqueue only (the heavy posting drains on the `evergreen` queue afterwards).
// For each enabled campaign that's due AND within its Cambodia daytime window:
// pick the next article, enqueue an evergreenPublish job, and schedule the next
// tick (learned hour when adaptive, else random-in-window). Also kicks off one
// engagement-collection sweep (self-dedupes).
async function handleRun(req: PayloadRequest): Promise<Response> {
  if (!isJobsRunAuthorized(req)) {
    return Response.json({ error: 'unauthorized' }, { status: 401 })
  }

  const { payload } = req
  const now = Date.now()
  const nowIso = new Date(now).toISOString()

  // Kick a single engagement sweep (concurrency key self-dedupes; runs when the
  // `evergreen` queue drains). Non-fatal if it can't enqueue.
  try {
    await payload.jobs.queue({ task: COLLECT_ENGAGEMENT_TASK, queue: EVERGREEN_QUEUE, input: {} })
  } catch (err) {
    payload.logger.warn(
      `[evergreen] could not enqueue collectEngagement: ${err instanceof Error ? err.message : String(err)}`,
    )
  }

  const campaigns = await payload.find({
    collection: 'evergreen-campaigns',
    where: {
      and: [
        { enabled: { equals: true } },
        {
          or: [
            { nextEligibleAt: { exists: false } },
            { nextEligibleAt: { less_than_equal: nowIso } },
          ],
        },
      ],
    },
    limit: 100,
    depth: 0,
    overrideAccess: true,
  })

  let enqueued = 0
  let skippedOvernight = 0
  let emptyPool = 0

  for (const doc of campaigns.docs) {
    const campaign = doc as CampaignDoc
    const winStart = campaign.windowStartHour ?? DEFAULT_WINDOW_START_HOUR
    const winEnd = campaign.windowEndHour ?? DEFAULT_WINDOW_END_HOUR

    // Daytime gate: never fire overnight even if overdue — leave nextEligibleAt
    // due so it fires as soon as the window opens.
    if (!withinDaytimeWindow(now, winStart, winEnd)) {
      skippedOvernight += 1
      continue
    }

    const adaptiveTiming = campaign.adaptiveTiming !== false
    const model = adaptiveTiming
      ? await loadSlotModel(payload, campaign.id, { windowStartHour: winStart, windowEndHour: winEnd })
      : {}
    const nextEligibleAt = computeNextEligibleAt({
      now,
      postsPerDay: campaign.postsPerDay ?? 2,
      windowStartHour: winStart,
      windowEndHour: winEnd,
      adaptiveTiming,
      model,
    }).toISOString()

    const selection = await selectNextEvergreenPost(payload, campaign)

    if (!selection) {
      // Empty pool: record it + push the next check forward (nothing to post).
      emptyPool += 1
      await payload.update({
        collection: 'evergreen-campaigns',
        id: campaign.id,
        data: { poolSize: 0, nextEligibleAt },
        overrideAccess: true,
      })
      continue
    }

    await payload.jobs.queue({
      task: EVERGREEN_PUBLISH_TASK,
      queue: EVERGREEN_QUEUE,
      input: { campaignId: campaign.id, postId: selection.postId, cycle: selection.cycle },
    })

    await payload.update({
      collection: 'evergreen-campaigns',
      id: campaign.id,
      data: {
        poolSize: selection.poolSize,
        currentCycle: selection.cycle,
        nextEligibleAt,
      },
      overrideAccess: true,
    })
    enqueued += 1
  }

  return Response.json({
    enqueued,
    due: campaigns.docs.length,
    skippedOvernight,
    emptyPool,
  })
}

// GET /api/evergreen/eligible-count?categories=1,2&minAgeDays=30 — admin-only
// helper for the campaign form's live "N eligible articles" indicator. Uses the
// exact same pool query as selection so the number the editor sees is the number
// that actually rotates. Both params optional (blank → no filter).
async function handleEligibleCount(req: PayloadRequest): Promise<Response> {
  if (!hasRole(req.user, ['admin', 'editor'])) {
    return Response.json({ error: 'unauthorized' }, { status: 401 })
  }

  const q = (req.query ?? {}) as Record<string, unknown>
  const catStr = Array.isArray(q.categories) ? q.categories.join(',') : String(q.categories ?? '')
  const categories = catStr
    .split(',')
    .map((s) => Number(s.trim()))
    .filter((n) => Number.isInteger(n) && n > 0)

  const minAgeRaw = q.minAgeDays
  const minAgeNum = minAgeRaw == null || minAgeRaw === '' ? NaN : Number(minAgeRaw)
  const minAgeDays = Number.isFinite(minAgeNum) ? minAgeNum : null

  const count = await countEligiblePool(req.payload, { categories, minAgeDays })
  return Response.json({ count })
}

export const evergreenEndpoints: Endpoint[] = [
  {
    path: '/evergreen/run',
    method: 'get',
    handler: handleRun,
  },
  {
    path: '/evergreen/eligible-count',
    method: 'get',
    handler: handleEligibleCount,
  },
]
