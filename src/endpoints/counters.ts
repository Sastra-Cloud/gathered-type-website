import { after } from 'next/server'
import type { Endpoint, PayloadRequest } from 'payload'

import {
  hashVisitorToken,
  incrementDailyCounters,
  incrementCounters,
  recordReaction,
  resolvePublishedPostID,
} from '../lib/counters'
import { isReactionType } from '../lib/counterFields'
import { createRateLimiter } from '../lib/rate-limit'

const VIEW_RATE_LIMIT = 120
const REACTION_RATE_LIMIT = 30
const SHARE_RATE_LIMIT = 60
const VOTE_RATE_LIMIT = 40
const rateLimit = createRateLimiter()

function json(data: unknown, init?: ResponseInit) {
  return Response.json(data, init)
}

function deferDailyCounter(req: PayloadRequest, postId: number, delta: Parameters<typeof incrementDailyCounters>[2]) {
  after(() => {
    void incrementDailyCounters(req, postId, delta).catch((error) => {
      req.payload.logger.error({ err: error }, 'Failed to update daily counter bucket')
    })
  })
}

async function readBody(req: PayloadRequest) {
  try {
    if (!req.json) {
      return {}
    }

    return (await req.json()) as Record<string, unknown>
  } catch {
    return {}
  }
}

async function handleView(req: PayloadRequest) {
  if (rateLimit(req, { max: VIEW_RATE_LIMIT, scope: 'counter-view' })) {
    return json({ error: 'rate_limited' }, { status: 429 })
  }

  const body = await readBody(req)
  const postId = await resolvePublishedPostID(req, body)

  if (!postId) {
    return json({ error: 'post_not_found' }, { status: 404 })
  }

  await incrementCounters(req, postId, { views: 1 }, { daily: false })
  deferDailyCounter(req, postId, { views: 1 })

  return new Response(null, { status: 204 })
}

async function handleReaction(req: PayloadRequest) {
  if (rateLimit(req, { max: REACTION_RATE_LIMIT, scope: 'counter-reaction' })) {
    return json({ error: 'rate_limited' }, { status: 429 })
  }

  const body = await readBody(req)
  const postId = await resolvePublishedPostID(req, body)
  const visitorId = typeof body.visitorId === 'string' ? body.visitorId : ''
  const reactionType = body.reactionType

  if (!postId) {
    return json({ error: 'post_not_found' }, { status: 404 })
  }

  if (!visitorId || visitorId.length < 16) {
    return json({ error: 'visitor_id_required' }, { status: 400 })
  }

  if (!isReactionType(reactionType)) {
    return json({ error: 'invalid_reaction_type' }, { status: 400 })
  }

  const saved = await recordReaction(req, postId, reactionType, hashVisitorToken(visitorId), {
    daily: false,
  })

  if (!saved) {
    return json({ status: 'duplicate' }, { status: 200 })
  }

  deferDailyCounter(req, postId, { reactionType })

  return json({ status: 'saved' }, { status: 201 })
}

async function handleShare(req: PayloadRequest) {
  if (rateLimit(req, { max: SHARE_RATE_LIMIT, scope: 'counter-share' })) {
    return json({ error: 'rate_limited' }, { status: 429 })
  }

  const body = await readBody(req)
  const postId = await resolvePublishedPostID(req, body)

  if (!postId) {
    return json({ error: 'post_not_found' }, { status: 404 })
  }

  await incrementCounters(req, postId, { shares: 1 }, { daily: false })
  deferDailyCounter(req, postId, { shares: 1 })

  return new Response(null, { status: 204 })
}

async function handleVote(req: PayloadRequest) {
  if (rateLimit(req, { max: VOTE_RATE_LIMIT, scope: 'counter-vote' })) {
    return json({ error: 'rate_limited' }, { status: 429 })
  }

  const body = await readBody(req)
  const postId = await resolvePublishedPostID(req, body)
  const vote = body.vote

  if (!postId) {
    return json({ error: 'post_not_found' }, { status: 404 })
  }

  if (vote !== 'up' && vote !== 'down') {
    return json({ error: 'invalid_vote' }, { status: 400 })
  }

  await incrementCounters(req, postId, { vote }, { daily: false })

  return json({ status: 'saved' }, { status: 201 })
}

export const counterEndpoints: Endpoint[] = [
  {
    path: '/counters/view',
    method: 'post',
    handler: handleView,
  },
  {
    path: '/counters/react',
    method: 'post',
    handler: handleReaction,
  },
  {
    path: '/counters/share',
    method: 'post',
    handler: handleShare,
  },
  {
    path: '/counters/vote',
    method: 'post',
    handler: handleVote,
  },
]
