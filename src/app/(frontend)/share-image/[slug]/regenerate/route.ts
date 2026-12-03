import { decodeRouteSlug } from '@/lib/urls'
import config from '@payload-config'
import { after } from 'next/server'
import { getPayload, type PayloadRequest } from 'payload'

import { GENERATE_SHARE_IMAGE_TASK, SOCIAL_QUEUE } from '@/lib/share-image/constants'

export const dynamic = 'force-dynamic'

// Admin-only: enqueue (and immediately run) a share-image regeneration for a
// post. Backs the "Regenerate" button in the admin Social tab.
export async function POST(
  req: Request,
  { params }: { params: Promise<{ slug: string }> },
): Promise<Response> {
  const { slug: segment } = await params
  const slug = decodeRouteSlug(segment)
  const payload = await getPayload({ config })

  try {
    const auth = await payload.auth({ headers: req.headers, req: req as unknown as PayloadRequest })
    if (!auth.user) return new Response('Unauthorized', { status: 401 })
  } catch {
    return new Response('Unauthorized', { status: 401 })
  }

  const { docs } = await payload.find({
    collection: 'posts',
    where: { slug: { equals: slug } },
    depth: 0,
    limit: 1,
    draft: true,
    overrideAccess: true,
  })
  const post = docs[0]
  if (!post) return new Response('Not found', { status: 404 })

  await payload.jobs.queue({
    task: GENERATE_SHARE_IMAGE_TASK,
    queue: SOCIAL_QUEUE,
    input: { docId: post.id },
  })
  // Run promptly so the preview refreshes without waiting for the cron tick.
  // after() runs it post-response, so it isn't cut off when we return.
  after(() => payload.jobs.run({ queue: SOCIAL_QUEUE, limit: 5 }).catch(() => {}))

  return Response.json({ ok: true })
}
