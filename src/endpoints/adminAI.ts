import type { Endpoint, PayloadRequest } from 'payload'

import { hasRole } from '../access/roles'
import { generateEnglishSlugFromTitle, generateKhmerSeoAndGeo } from '../lib/admin-ai/openrouter'
import { excerptFromContent } from '../lib/excerpt'
import { createRateLimiter } from '../lib/rate-limit'

const rateLimit = createRateLimiter()
const SLUG_RATE_LIMIT = 20
const SEO_GEO_RATE_LIMIT = 10
const KHMER_RE = /[\u1780-\u17ff]/

type SlugBody = {
  title?: unknown
}

type SeoGeoBody = {
  doc?: unknown
}

function docField(doc: unknown, key: string) {
  if (!doc || typeof doc !== 'object') return undefined
  return (doc as Record<string, unknown>)[key]
}

async function handleGenerateSlug(req: PayloadRequest): Promise<Response> {
  if (!hasRole(req.user, ['admin', 'editor'])) {
    return Response.json({ error: 'unauthorized' }, { status: 401 })
  }

  if (rateLimit(req, { max: SLUG_RATE_LIMIT, scope: 'admin-ai-slug' })) {
    return Response.json({ error: 'rate_limited' }, { status: 429 })
  }

  const body = (await (req as Request).json().catch(() => ({}))) as SlugBody
  const title = typeof body.title === 'string' ? body.title.trim() : ''

  if (title.length < 2) {
    return Response.json({ slug: '' })
  }

  try {
    const slug = await generateEnglishSlugFromTitle(title)
    if (!slug) {
      return Response.json(
        { error: 'openrouter_unavailable', message: 'AI slug generation is not configured.' },
        { status: 503 },
      )
    }

    return Response.json({ slug })
  } catch (error) {
    req.payload.logger.error(
      `[admin-ai] slug generation failed: ${error instanceof Error ? error.message : String(error)}`,
    )
    return Response.json(
      {
        error: 'generation_failed',
        message:
          error instanceof Error && error.message
            ? error.message
            : 'Could not generate the slug.',
      },
      { status: 502 },
    )
  }
}

async function handleGenerateSeoGeo(req: PayloadRequest): Promise<Response> {
  if (!hasRole(req.user, ['admin', 'editor'])) {
    return Response.json({ error: 'unauthorized' }, { status: 401 })
  }

  if (rateLimit(req, { max: SEO_GEO_RATE_LIMIT, scope: 'admin-ai-seo-geo' })) {
    return Response.json({ error: 'rate_limited' }, { status: 429 })
  }

  const body = (await (req as Request).json().catch(() => ({}))) as SeoGeoBody
  const doc = body.doc
  const title = docField(doc, 'title')
  const excerpt = docField(doc, 'excerpt')
  const content = docField(doc, 'content')
  const bodyText = excerptFromContent(content, 240)

  if (!bodyText) {
    return Response.json(
      {
        error: 'missing_content',
        message: 'Write the article body before generating SEO and GEO text.',
      },
      { status: 400 },
    )
  }

  if (!KHMER_RE.test(bodyText)) {
    return Response.json(
      {
        error: 'missing_khmer_content',
        message: 'The article body needs Khmer text before generating SEO and GEO text.',
      },
      { status: 400 },
    )
  }

  try {
    const result = await generateKhmerSeoAndGeo({ content, excerpt, title })
    if (!result.description && !result.geoDescription) {
      return Response.json(
        {
          error: 'non_khmer_output',
          message: 'The AI did not return Khmer text. Try again after checking the article body.',
        },
        { status: 502 },
      )
    }

    return Response.json(result)
  } catch (error) {
    req.payload.logger.error(
      `[admin-ai] SEO/GEO generation failed: ${
        error instanceof Error ? error.message : String(error)
      }`,
    )
    return Response.json(
      {
        error: 'generation_failed',
        message:
          error instanceof Error && error.message
            ? error.message
            : 'Could not generate SEO and GEO text.',
      },
      { status: 502 },
    )
  }
}

export const adminAIEndpoints: Endpoint[] = [
  {
    path: '/admin-ai/slug',
    method: 'post',
    handler: handleGenerateSlug,
  },
  {
    path: '/admin-ai/seo-geo',
    method: 'post',
    handler: handleGenerateSeoGeo,
  },
]
