import type { TaskConfig } from 'payload'

import {
  COLLECT_ENGAGEMENT_DELAY_HOURS,
  COLLECT_ENGAGEMENT_TASK,
  EVERGREEN_QUEUE,
  PHNOM_PENH_OFFSET_HOURS,
} from '../evergreen/constants'
import { getEngagement, type EngagementResult } from '../social/engagement'
import { PLATFORM_KEYS, type SocialResults } from '../social'

export { COLLECT_ENGAGEMENT_TASK, EVERGREEN_QUEUE }

type CollectEngagementTask = {
  input: Record<string, never>
  output: Record<string, never>
}

// Hour-of-day + weekday in Phnom Penh (UTC+7, no DST) from an epoch ms.
function ppParts(ms: number): { hour: number; weekday: number } {
  const d = new Date(ms + PHNOM_PENH_OFFSET_HOURS * 3_600_000)
  return { hour: d.getUTCHours(), weekday: d.getUTCDay() }
}

// Periodic sweep (queue `evergreen`, self-deduped by concurrency key): for every
// evergreen-log row that has aged past the collection delay and hasn't been
// scored yet, fetch each posted platform's engagement and write the combined
// score + raw breakdown back. The score feeds the adaptive-timing slot model.
//
// `engagementScore` is left null when NO platform returned data (e.g. only X
// posted and Free tier blocks reads) so a failed fetch never pollutes the model
// with a fake zero — a genuine zero (we fetched, nobody engaged) DOES count.
// We always stamp `engagementCollectedAt` so a row is only ever collected once.
export const collectEngagementTask: TaskConfig<CollectEngagementTask> = {
  slug: COLLECT_ENGAGEMENT_TASK,
  label: 'Collect evergreen engagement',
  inputSchema: [],
  outputSchema: [],
  concurrency: {
    key: () => 'evergreen:collect',
    supersedes: true,
  },
  retries: { attempts: 2, backoff: { type: 'exponential', delay: 60000 } },
  handler: async ({ req }) => {
    const { payload } = req
    const cutoff = new Date(Date.now() - COLLECT_ENGAGEMENT_DELAY_HOURS * 3_600_000).toISOString()

    const due = await payload.find({
      collection: 'evergreen-log',
      where: {
        and: [
          { postedAt: { less_than: cutoff } },
          { engagementCollectedAt: { exists: false } },
          { status: { in: ['posted', 'partial'] } },
        ],
      },
      limit: 25,
      depth: 0,
      sort: 'postedAt',
      overrideAccess: true,
    })

    for (const row of due.docs) {
      const results = ((row as { results?: SocialResults }).results ?? {}) as SocialResults
      const breakdown: Record<string, EngagementResult> = {}
      let total = 0
      let collected = 0
      let missing = 0

      for (const key of PLATFORM_KEYS) {
        const r = results[key]
        if (r?.status !== 'posted' || !r.id) continue
        const eng = await getEngagement(key, r.id)
        if (eng) {
          breakdown[key] = eng
          total += eng.score
          collected += 1
        } else {
          missing += 1
        }
      }

      const { hour, weekday } = ppParts(new Date(row.postedAt as string).getTime())
      await payload.update({
        collection: 'evergreen-log',
        id: row.id,
        data: {
          // null (not 0) when nothing was fetched, so the model skips this row.
          engagementScore: collected > 0 ? total : null,
          engagement: breakdown,
          engagementCollectedAt: new Date().toISOString(),
          engagementPartial: missing > 0,
          slotHour: hour,
          slotWeekday: weekday,
        },
        overrideAccess: true,
      })
    }

    return { output: {} }
  },
}
