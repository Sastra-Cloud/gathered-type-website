import type { Endpoint, PayloadRequest } from 'payload'

import { getPostIDFromRelationship, resolvePublishedPostID } from '../lib/counters'
import { createRateLimiter } from '../lib/rate-limit'

const COMMENT_RATE_LIMIT = 10
const rateLimit = createRateLimiter()

const TURNSTILE_VERIFY_URL = 'https://challenges.cloudflare.com/turnstile/v0/siteverify'

// Cloudflare's "always passes" dummy secret is safe only for local development.

function clientIPFromRequest(req: PayloadRequest): string | null {
  const headers = req.headers
  if (!headers) return null
  const cfIp = headers.get('cf-connecting-ip')
  if (cfIp) return cfIp
  const forwardedFor = headers.get('x-forwarded-for')
  if (forwardedFor) return forwardedFor.split(',')[0].trim()
  const realIp = headers.get('x-real-ip')
  return realIp || null
}

async function verifyTurnstile(token: string, ip: null | string): Promise<boolean> {
  const secret = process.env.TURNSTILE_SECRET_KEY
  if (!secret) return false

  const formData = new FormData()
  formData.append('secret', secret)
  formData.append('response', token)
  if (ip) formData.append('remoteip', ip)

  try {
    const response = await fetch(TURNSTILE_VERIFY_URL, { body: formData, method: 'POST' })
    if (!response.ok) return false
    const result = (await response.json()) as { success?: boolean }
    return result.success === true
  } catch {
    return false
  }
}

function json(data: unknown, init?: ResponseInit) {
  return Response.json(data, init)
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

function textField(value: unknown, maxLength: number) {
  return typeof value === 'string' ? value.trim().slice(0, maxLength) : ''
}

function optionalHTTPUrl(value: unknown) {
  const raw = textField(value, 300)
  if (!raw) return ''

  try {
    const url = new URL(raw)
    if (url.protocol !== 'http:' && url.protocol !== 'https:') return ''
    return url.href
  } catch {
    return ''
  }
}

async function handleSubmitComment(req: PayloadRequest) {
  if (rateLimit(req, { max: COMMENT_RATE_LIMIT, scope: 'comment-submit' })) {
    return json({ error: 'rate_limited' }, { status: 429 })
  }

  const body = await readBody(req)

  if (textField(body.company, 120)) {
    return json({ status: 'pending' }, { status: 202 })
  }

  const turnstileToken = textField(body.turnstileToken, 2048)

  if (!turnstileToken) {
    return json({ error: 'missing_turnstile' }, { status: 400 })
  }

  if (!process.env.TURNSTILE_SECRET_KEY) {
    req.payload.logger.error(
      '[comments] TURNSTILE_SECRET_KEY is missing; comment submissions are disabled',
    )
    return json({ error: 'turnstile_unconfigured' }, { status: 503 })
  }

  const turnstileOk = await verifyTurnstile(turnstileToken, clientIPFromRequest(req))

  if (!turnstileOk) {
    return json({ error: 'turnstile_failed' }, { status: 401 })
  }

  const postId = await resolvePublishedPostID(req, body)
  const authorName = textField(body.authorName, 120)
  const authorEmail = textField(body.authorEmail, 254)
  const authorUrl = optionalHTTPUrl(body.authorUrl)
  const content = textField(body.content, 4000)

  if (!postId) {
    return json({ error: 'post_not_found' }, { status: 404 })
  }

  const postRelationId = postId

  if (!authorName || !authorEmail || !content) {
    return json({ error: 'missing_fields' }, { status: 400 })
  }

  if (!authorEmail.includes('@')) {
    return json({ error: 'invalid_email' }, { status: 400 })
  }

  // Optional threaded reply: the parent must exist, be approved, and belong to
  // THIS post — blocks cross-post replies and replies to unapproved/ghost parents.
  let parentId: number | undefined
  const parentRaw = textField(body.parent, 32)
  if (parentRaw) {
    const candidate = Number(parentRaw)
    if (!Number.isFinite(candidate)) {
      return json({ error: 'invalid_parent' }, { status: 400 })
    }
    const parent = await req.payload
      .findByID({
        collection: 'comments',
        id: candidate,
        depth: 0,
        select: { approved: true, post: true },
        req,
        overrideAccess: true,
      })
      .catch(() => null)
    const parentPostId = parent ? getPostIDFromRelationship(parent.post) : null
    if (!parent || parent.approved !== true || parentPostId !== postRelationId) {
      return json({ error: 'invalid_parent' }, { status: 400 })
    }
    parentId = candidate
  }

  await req.payload.create({
    collection: 'comments',
    data: {
      authorEmail,
      authorName,
      authorUrl,
      content,
      post: postRelationId,
      ...(parentId ? { parent: parentId } : {}),
    },
    // The public collection create route is closed. This narrowly scoped write
    // is allowed only after the checks above; collection hooks still run and
    // force anonymous submissions to approved=false.
    overrideAccess: true,
    req,
  })

  return json({ status: 'pending' }, { status: 202 })
}

export const commentEndpoints: Endpoint[] = [
  {
    path: '/comment-submissions',
    method: 'post',
    handler: handleSubmitComment,
  },
]
