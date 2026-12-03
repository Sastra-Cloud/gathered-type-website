import { sql } from '@payloadcms/db-postgres'
import type { PayloadRequest, TaskConfig } from 'payload'

import { SOCIAL_PUBLISH_TASK, SOCIAL_QUEUE } from '../share-image/constants'
import { ensureShareImage } from '../share-image/ensure'
import { buildCaption, linkUrl, type SocialResults } from '../social'
import {
  isMakeTelegramEnabled,
  isMakeWebhookConfigured,
  publishToMakeWebhook,
  type MakeSocialPlatform,
} from '../social/makeWebhook'

export { SOCIAL_PUBLISH_TASK, SOCIAL_QUEUE }

export type SocialPublishInput = { docId: number }

const SHARE_WINDOW_MS = 24 * 60 * 60 * 1000

function isRecent(date: string | null | undefined, now: number): boolean {
  if (!date) return false
  const age = now - Date.parse(date)
  return age >= 0 && age < SHARE_WINDOW_MS
}

type SocialPublishTask = {
  input: SocialPublishInput
  output: Record<string, never>
}

// Enqueue helper shared by the immediate-publish hook (Posts.afterChange) and
// the scheduled-publish task. Fire-and-forget friendly.
export async function queueSocialPublish({
  docId,
  req,
}: {
  docId: number
  req: PayloadRequest
}): Promise<void> {
  await req.payload.jobs.queue({
    task: SOCIAL_PUBLISH_TASK,
    queue: SOCIAL_QUEUE,
    input: { docId },
  })
}

// Posts a published post to Make. The old direct FB/X/IG modules remain in the
// codebase for historical data, but this task no longer routes to them; Make
// owns outbound publishing for both Facebook and Telegram.
export const socialPublishTask: TaskConfig<SocialPublishTask> = {
  slug: SOCIAL_PUBLISH_TASK,
  label: 'Publish post to social media',
  inputSchema: [{ name: 'docId', type: 'number', required: true }],
  outputSchema: [],
  concurrency: {
    key: ({ input }) => `social:${input.docId}`,
    supersedes: true,
  },
  retries: { attempts: 3, backoff: { type: 'exponential', delay: 30000 } },
  handler: async ({ input, job, req }) => {
    const { payload } = req
    const logger = payload.logger

    let post
    try {
      post = await payload.findByID({
        id: input.docId,
        collection: 'posts',
        depth: 1,
        overrideAccess: true,
      })
    } catch {
      logger.warn(`[social] post ${input.docId} not found — skipping`)
      return { output: {} }
    }

    if (post._status !== 'published' || post.deletedAt) return { output: {} }

    // Old jobs can remain in the queue after an outage or an edit. An
    // announcement must still be timely when the worker is about to send it.
    const now = Date.now()
    if (!isRecent(post.publishedAt, now) || !isRecent(job.createdAt, now)) {
      logger.info(`[social] skipped expired publication announcement for post ${input.docId}`)
      return { output: {} }
    }

    const social = (post.social ?? {}) as Record<string, unknown>
    const results: SocialResults = { ...((social.results as SocialResults) ?? {}) }
    const nowIso = new Date().toISOString()
    const makeConfigured = isMakeWebhookConfigured()
    const makeTelegramEnabled = isMakeTelegramEnabled()

    const makePlatforms: MakeSocialPlatform[] = []
    if (results.facebook?.status !== 'posted') {
      makePlatforms.push('facebook')
    }
    if (makeTelegramEnabled && results.telegram?.status !== 'posted') {
      makePlatforms.push('telegram')
    }

    if (makePlatforms.length === 0) {
      return { output: {} }
    }

    if (!makeConfigured) {
      for (const platform of makePlatforms) {
        results[platform] = { status: 'disabled', postedAt: nowIso }
      }
      await writeResults(req, input.docId, results)
      logger.warn('[social] MAKE_SOCIAL_WEBHOOK_URL not set — skipping Make social post')
      return { output: {} }
    }

    const ensured = await ensureShareImage(payload, post as Parameters<typeof ensureShareImage>[1])
    if (ensured?.url && !(await claimAnnouncement(req, input.docId, job.createdAt))) {
      return { output: {} }
    }
    const outcome = await publishToMakeWebhook({
      caption: buildCaption(post),
      dedupeKey: `post-published:${post.id}`,
      event: 'post.published',
      imageUrl: ensured?.url,
      link: linkUrl(post),
      logger,
      platforms: makePlatforms,
      post,
    })
    Object.assign(results, outcome.results)

    await writeResults(req, input.docId, results)

    // Make can accept a request before our timeout or before results are saved.
    // The reservation survives either failure, so we never send it twice.
    if (outcome.hasTransientFailure) {
      logger.warn(
        `[social] delivery for post ${input.docId} could not be confirmed; review Make history`,
      )
    }

    return { output: {} }
  },
}

// Payload's existing KV table has a unique key and stays outside article
// versions. Commit the reservation before calling Make, even if the job later
// fails or an editor restores a version that predates the share results.
async function claimAnnouncement(
  req: PayloadRequest,
  docId: number,
  queuedAt: string,
): Promise<boolean> {
  const now = Date.now()
  if (!isRecent(queuedAt, now)) return false
  const key = `social:post-published:${docId}`
  const result = await req.payload.db.drizzle.execute(sql`
    INSERT INTO payload_kv (key, data)
    SELECT ${key}, jsonb_build_object('reservedAt', now())
    FROM posts
    WHERE id = ${docId} AND _status = 'published' AND deleted_at IS NULL
      AND published_at > ${new Date(now - SHARE_WINDOW_MS).toISOString()}::timestamptz
      AND published_at <= ${new Date(now).toISOString()}::timestamptz
    ON CONFLICT (key) DO NOTHING
    RETURNING key
  `)
  return result.rows.length > 0
}

// Persist results without clobbering the share image the ensure step just
// linked: re-read the current social group, merge results, write it back with
// the recursion-guard context.
async function writeResults(req: PayloadRequest, docId: number, results: SocialResults) {
  const fresh = await req.payload.findByID({
    id: docId,
    collection: 'posts',
    depth: 0,
    overrideAccess: true,
  })
  const social = (fresh.social ?? {}) as Record<string, unknown>
  await req.payload.update({
    collection: 'posts',
    id: docId,
    data: { social: { ...social, results } } as Record<string, unknown>,
    context: { fromSocialPublish: true, skipRevalidate: true },
    overrideAccess: true,
    depth: 0,
  })
}
