import type { PayloadRequest, TaskConfig } from 'payload'

import { ensureShareImage } from '../share-image/ensure'
import { buildCaption } from '../social/caption'
import { linkUrl } from '../social'
import {
  isMakeTelegramEnabled,
  isMakeWebhookConfigured,
  publishToMakeWebhook,
  type MakeSocialPlatform,
} from '../social/makeWebhook'
import type { SocialResults } from '../social/types'
import { EVERGREEN_PUBLISH_TASK, EVERGREEN_QUEUE, PHNOM_PENH_OFFSET_HOURS } from '../evergreen/constants'

export { EVERGREEN_PUBLISH_TASK, EVERGREEN_QUEUE }

export type EvergreenPublishInput = { campaignId: number; postId: number; cycle: number }

type EvergreenPublishTask = {
  input: EvergreenPublishInput
  output: Record<string, never>
}

function ppParts(ms: number): { hour: number; weekday: number } {
  const d = new Date(ms + PHNOM_PENH_OFFSET_HOURS * 3_600_000)
  return { hour: d.getUTCHours(), weekday: d.getUTCDay() }
}

// Re-shares one older article through Make, writing an EvergreenLog row. NOT
// tied to the post's own social toggles or social.results. Idempotent per
// (campaign, post, cycle) via the unique index on evergreen-log and Make
// receives the same dedupe key.
export const evergreenPublishTask: TaskConfig<EvergreenPublishTask> = {
  slug: EVERGREEN_PUBLISH_TASK,
  label: 'Evergreen re-share',
  inputSchema: [
    { name: 'campaignId', type: 'number', required: true },
    { name: 'postId', type: 'number', required: true },
    { name: 'cycle', type: 'number', required: true },
  ],
  outputSchema: [],
  concurrency: {
    key: ({ input }) => `evergreen:${input.campaignId}:${input.postId}:${input.cycle}`,
    supersedes: true,
  },
  retries: { attempts: 3, backoff: { type: 'exponential', delay: 30000 } },
  handler: async ({ input, req }) => {
    const { payload } = req
    const logger = payload.logger
    const { campaignId, postId, cycle } = input

    // Existing log row for this (campaign, post, cycle)?
    const existing = (
      await payload.find({
        collection: 'evergreen-log',
        where: {
          and: [
            { campaign: { equals: campaignId } },
            { post: { equals: postId } },
            { cycle: { equals: cycle } },
          ],
        },
        limit: 1,
        depth: 0,
        overrideAccess: true,
      })
    ).docs[0] as { id: number; status?: string; results?: SocialResults } | undefined

    if (existing && (existing.status === 'posted' || existing.status === 'partial')) {
      return { output: {} } // already done (duplicate tick / completed retry)
    }

    // Fetch the article + campaign.
    let post
    try {
      post = await payload.findByID({ id: postId, collection: 'posts', depth: 1, overrideAccess: true })
    } catch {
      logger.warn(`[evergreen] post ${postId} not found — skipping`)
      return { output: {} }
    }
    const campaign = await payload
      .findByID({ id: campaignId, collection: 'evergreen-campaigns', depth: 0, overrideAccess: true })
      .catch(() => null)
    if (!campaign || (campaign as { enabled?: boolean }).enabled === false) return { output: {} }

    const now = new Date()
    const slot = ppParts(now.getTime())
    const social = (post.social ?? {}) as Record<string, unknown>

    // Re-validate eligibility at fire time. If no longer eligible, consume the
    // rotation slot (log + advance) so a since-unpublished article doesn't wedge it.
    const eligible =
      (post as { _status?: string })._status === 'published' &&
      !(post as { deletedAt?: string }).deletedAt &&
      Boolean((post as { featuredImage?: unknown }).featuredImage) &&
      social.excludeFromEvergreen !== true

    const ensureRow = async (data: Record<string, unknown>) => {
      if (existing?.id) {
        await payload.update({ collection: 'evergreen-log', id: existing.id, data, overrideAccess: true })
        return existing.id
      }
      try {
        const created = await payload.create({
          collection: 'evergreen-log',
          data: { campaign: campaignId, post: postId, cycle, postedAt: now.toISOString(), slotHour: slot.hour, slotWeekday: slot.weekday, ...data },
          overrideAccess: true,
        })
        return created.id as number
      } catch {
        // Unique (campaign,post,cycle) violation → a concurrent tick won; treat as done.
        return null
      }
    }

    const advanceCampaign = async (extra: Record<string, unknown> = {}) => {
      const postedThisCycle = (
        await payload.count({
          collection: 'evergreen-log',
          where: { and: [{ campaign: { equals: campaignId } }, { cycle: { equals: cycle } }] },
          overrideAccess: true,
        })
      ).totalDocs
      await payload.update({
        collection: 'evergreen-campaigns',
        id: campaignId,
        data: { currentCycle: cycle, postedThisCycle, lastPostedAt: now.toISOString(), lastPostId: postId, ...extra },
        context: { fromEvergreen: true, skipRevalidate: true },
        overrideAccess: true,
      })
    }

    if (!eligible) {
      const id = await ensureRow({ status: 'failed', results: {}, captionUsed: '' })
      if (id == null) return { output: {} }
      await advanceCampaign()
      return { output: {} }
    }

    const prefix = ((campaign as { captionPrefix?: string }).captionPrefix ?? '').trim()
    const base = buildCaption(post as Parameters<typeof buildCaption>[0])
    const caption = prefix ? `${prefix}\n\n${base}` : base

    // Reserve the slot (unique index = duplicate-tick guard).
    const rowId = await ensureRow({ status: 'pending', captionUsed: caption })
    if (rowId == null) return { output: {} }

    // Retry-safe: only post to platforms not already 'posted' in the prior row.
    const prior: SocialResults = existing?.results ?? {}
    const makePlatforms: MakeSocialPlatform[] = []
    if (prior.facebook?.status !== 'posted') makePlatforms.push('facebook')
    if (isMakeTelegramEnabled() && prior.telegram?.status !== 'posted') makePlatforms.push('telegram')

    const outcome =
      makePlatforms.length > 0 && isMakeWebhookConfigured()
        ? await publishToMakeWebhook({
            caption,
            dedupeKey: `evergreen:${campaignId}:${postId}:${cycle}`,
            event: 'post.evergreen',
            evergreen: {
              campaignId,
              campaignName: (campaign as { name?: string | null }).name,
              cycle,
            },
            imageUrl: (await ensureShareImage(payload, post as Parameters<typeof ensureShareImage>[1]))?.url,
            link: linkUrl(post as Parameters<typeof linkUrl>[0]),
            logger,
            platforms: makePlatforms,
            post,
          })
        : {
            results: Object.fromEntries(
              makePlatforms.map((platform) => [
                platform,
                { status: 'disabled' as const, postedAt: now.toISOString() },
              ]),
            ) as SocialResults,
            hasTransientFailure: false,
          }

    const merged: SocialResults = { ...prior, ...outcome.results }
    const statusKeys: Array<keyof SocialResults> = ['facebook', 'telegram']
    const statuses = statusKeys.map((k) => merged[k]?.status)
    const postedCount = statuses.filter((s) => s === 'posted').length
    const failedCount = statuses.filter((s) => s === 'failed').length
    const status =
      postedCount > 0 && failedCount === 0 ? 'posted' : postedCount > 0 ? 'partial' : 'failed'

    await payload.update({
      collection: 'evergreen-log',
      id: rowId,
      data: { status, results: merged, captionUsed: caption, postedAt: now.toISOString() },
      overrideAccess: true,
    })
    await advanceCampaign()

    if (outcome.hasTransientFailure) {
      throw new Error('evergreen: one or more platforms failed transiently; retrying')
    }
    return { output: {} }
  },
}
