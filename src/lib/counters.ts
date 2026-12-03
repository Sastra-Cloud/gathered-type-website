import crypto from 'crypto'

import type { PayloadRequest, Where } from 'payload'

import { emptyReactionCounts, type ReactionType } from './counterFields'

type CounterDelta = {
  comments?: number
  reactionType?: ReactionType
  shares?: number
  vote?: VoteDirection
  views?: number
}

type CounterOptions = {
  daily?: boolean
}

type CounterDoc = Record<string, any>
type PostID = number
type VoteDirection = 'down' | 'up'

export const VIEW_DEDUPE_STORAGE_PREFIX = 'gathered-type:view'
export const REACTION_DEDUPE_HOURS = 12

export function todayKey(date = new Date()) {
  return date.toISOString().slice(0, 10)
}

export function hashVisitorToken(token: string) {
  return crypto
    .createHmac('sha256', process.env.PAYLOAD_SECRET || 'gathered-type-website')
    .update(token)
    .digest('hex')
}

function numeric(value: unknown) {
  return typeof value === 'number' && Number.isFinite(value) ? value : 0
}

function isVoteDirection(value: unknown): value is VoteDirection {
  return value === 'up' || value === 'down'
}

function normalizePostID(value: unknown): PostID | null {
  if (typeof value === 'number') {
    return Number.isSafeInteger(value) && value > 0 ? value : null
  }

  if (typeof value === 'string') {
    const trimmed = value.trim()
    if (!/^\d+$/.test(trimmed)) return null

    const id = Number(trimmed)
    return Number.isSafeInteger(id) && id > 0 ? id : null
  }

  return null
}

function relationshipID(value: unknown) {
  if (typeof value === 'string' || typeof value === 'number') {
    return normalizePostID(value)
  }

  if (value && typeof value === 'object' && 'id' in value) {
    return normalizePostID(value.id)
  }

  return null
}

async function findCounter(req: PayloadRequest, postId: PostID) {
  const result = await req.payload.find({
    collection: 'post-counters' as any,
    depth: 0,
    limit: 1,
    overrideAccess: true,
    req,
    where: {
      post: {
        equals: postId,
      },
    },
  })

  return result.docs[0] as CounterDoc | undefined
}

async function createCounter(req: PayloadRequest, postId: PostID) {
  return (await req.payload.create({
    collection: 'post-counters' as any,
    data: {
      post: postId,
    },
    overrideAccess: true,
    req,
  })) as CounterDoc
}

async function ensureCounter(req: PayloadRequest, postId: PostID) {
  const existing = await findCounter(req, postId)
  if (existing) return existing

  try {
    return await createCounter(req, postId)
  } catch (error) {
    const counter = await findCounter(req, postId)
    if (counter) return counter
    throw error
  }
}

async function findDailyCounter(req: PayloadRequest, postId: PostID, dateKey: string) {
  const result = await req.payload.find({
    collection: 'post-counter-days' as any,
    depth: 0,
    limit: 1,
    overrideAccess: true,
    req,
    where: {
      and: [
        {
          post: {
            equals: postId,
          },
        },
        {
          dateKey: {
            equals: dateKey,
          },
        },
      ],
    },
  })

  return result.docs[0] as CounterDoc | undefined
}

async function createDailyCounter(req: PayloadRequest, postId: PostID, dateKey: string) {
  return (await req.payload.create({
    collection: 'post-counter-days' as any,
    data: {
      dateKey,
      post: postId,
    },
    overrideAccess: true,
    req,
  })) as CounterDoc
}

async function ensureDailyCounter(req: PayloadRequest, postId: PostID, dateKey: string) {
  const existing = await findDailyCounter(req, postId, dateKey)
  if (existing) return existing

  try {
    return await createDailyCounter(req, postId, dateKey)
  } catch (error) {
    const daily = await findDailyCounter(req, postId, dateKey)
    if (daily) return daily
    throw error
  }
}

async function findPublishedPostID(req: PayloadRequest, where: Where) {
  const result = await req.payload.find({
    collection: 'posts',
    depth: 0,
    limit: 1,
    overrideAccess: false,
    req,
    select: {
      id: true,
      slug: true,
    },
    where,
  })

  return normalizePostID(result.docs[0]?.id)
}

export async function resolvePublishedPostID(req: PayloadRequest, input: unknown) {
  const data = input && typeof input === 'object' ? (input as Record<string, unknown>) : {}
  const postId = normalizePostID(data.postId)
  const slug = typeof data.slug === 'string' ? data.slug.trim() : ''

  if (!postId && !slug) {
    return null
  }

  if (postId) {
    const byId = await findPublishedPostID(req, {
      id: {
        equals: postId,
      },
    })

    if (byId) return byId

    const byLegacyId = await findPublishedPostID(req, {
      'legacy.wpId': {
        equals: postId,
      },
    })

    if (byLegacyId) return byLegacyId
  }

  if (slug) {
    return findPublishedPostID(req, {
      slug: {
        equals: slug,
      },
    })
  }

  return null
}

export async function incrementDailyCounters(
  req: PayloadRequest,
  postId: PostID,
  delta: CounterDelta,
) {
  const dateKey = todayKey()
  const daily = await ensureDailyCounter(req, postId, dateKey)
  const dailyUpdate: Record<string, unknown> = {}

  if (delta.views) {
    dailyUpdate.views = Math.max(0, numeric(daily.views) + delta.views)
  }

  if (delta.shares) {
    dailyUpdate.shares = Math.max(0, numeric(daily.shares) + delta.shares)
  }

  if (delta.comments) {
    dailyUpdate.comments = Math.max(0, numeric(daily.comments) + delta.comments)
  }

  if (delta.reactionType) {
    const reactions = { ...emptyReactionCounts(), ...(daily.reactions || {}) }
    reactions[delta.reactionType] = Math.max(0, numeric(reactions[delta.reactionType]) + 1)
    dailyUpdate.reactions = reactions
  }

  if (Object.keys(dailyUpdate).length) {
    await req.payload.update({
      collection: 'post-counter-days' as any,
      id: daily.id,
      data: dailyUpdate,
      overrideAccess: true,
      req,
    })
  }
}

export async function incrementCounters(
  req: PayloadRequest,
  postId: PostID,
  delta: CounterDelta,
  options: CounterOptions = {},
) {
  const counter = await ensureCounter(req, postId)

  const counterPatch: Record<string, unknown> = {}

  if (delta.views) {
    counterPatch.viewsLive = Math.max(0, numeric(counter.viewsLive) + delta.views)
    counterPatch.viewsTotal = Math.max(0, numeric(counter.viewsTotal) + delta.views)
  }

  if (delta.shares) {
    counterPatch.sharesLive = Math.max(0, numeric(counter.sharesLive) + delta.shares)
    counterPatch.sharesTotal = Math.max(0, numeric(counter.sharesTotal) + delta.shares)
  }

  if (delta.comments) {
    counterPatch.commentsLive = Math.max(0, numeric(counter.commentsLive) + delta.comments)
    counterPatch.commentsTotal = Math.max(0, numeric(counter.commentsTotal) + delta.comments)
  }

  if (delta.reactionType) {
    const live = { ...emptyReactionCounts(), ...(counter.reactionsLive || {}) }
    const total = { ...emptyReactionCounts(), ...(counter.reactionsTotal || {}) }

    live[delta.reactionType] = Math.max(0, numeric(live[delta.reactionType]) + 1)
    total[delta.reactionType] = Math.max(0, numeric(total[delta.reactionType]) + 1)

    counterPatch.reactionsLive = live
    counterPatch.reactionsTotal = total
  }

  if (isVoteDirection(delta.vote)) {
    const isUp = delta.vote === 'up'
    const countLiveField = isUp ? 'votesUpLive' : 'votesDownLive'
    const countTotalField = isUp ? 'votesUpTotal' : 'votesDownTotal'
    const scoreDelta = isUp ? 1 : -1

    counterPatch[countLiveField] = Math.max(0, numeric(counter[countLiveField]) + 1)
    counterPatch[countTotalField] = Math.max(0, numeric(counter[countTotalField]) + 1)
    counterPatch.votesScoreLive = numeric(counter.votesScoreLive) + scoreDelta
    counterPatch.votesScoreTotal = numeric(counter.votesScoreTotal) + scoreDelta
  }

  if (Object.keys(counterPatch).length) {
    await req.payload.update({
      collection: 'post-counters' as any,
      id: counter.id,
      data: counterPatch,
      overrideAccess: true,
      req,
    })
  }

  if (options.daily !== false) {
    await incrementDailyCounters(req, postId, delta)
  }
}

export async function hasFreshReaction(
  req: PayloadRequest,
  postId: PostID,
  reactionType: ReactionType,
  visitorHash: string,
) {
  const result = await req.payload.find({
    collection: 'reactions' as any,
    depth: 0,
    limit: 1,
    overrideAccess: true,
    req,
    where: {
      and: [
        { post: { equals: postId } },
        { reactionType: { equals: reactionType } },
        { visitorHash: { equals: visitorHash } },
      ],
    },
  })

  const reaction = result.docs[0] as CounterDoc | undefined

  if (!reaction) {
    return { duplicate: false, reaction: null }
  }

  const expiresAt = typeof reaction.expiresAt === 'string' ? new Date(reaction.expiresAt) : null

  return {
    duplicate: Boolean(expiresAt && expiresAt.getTime() > Date.now()),
    reaction,
  }
}

export async function recordReaction(
  req: PayloadRequest,
  postId: PostID,
  reactionType: ReactionType,
  visitorHash: string,
  options: CounterOptions = {},
) {
  const expiresAt = new Date(Date.now() + REACTION_DEDUPE_HOURS * 60 * 60 * 1000).toISOString()
  const existing = await hasFreshReaction(req, postId, reactionType, visitorHash)

  if (existing.duplicate) {
    return false
  }

  if (existing.reaction) {
    await req.payload.update({
      collection: 'reactions' as any,
      id: existing.reaction.id,
      data: { expiresAt },
      overrideAccess: true,
      req,
    })
  } else {
    await req.payload.create({
      collection: 'reactions' as any,
      data: {
        expiresAt,
        post: postId,
        reactionType,
        visitorHash,
      },
      overrideAccess: true,
      req,
    })
  }

  await incrementCounters(req, postId, { reactionType }, options)

  return true
}

export function getPostIDFromRelationship(value: unknown) {
  return relationshipID(value)
}
