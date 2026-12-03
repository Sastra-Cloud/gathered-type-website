import { decodeRouteSlug } from '@/lib/urls'
import { resolveSiteIdentity } from '@/lib/site-identity'
import config from '@payload-config'
import { getPayload, type PayloadRequest } from 'payload'

import { buildShareImageBuffer } from '@/lib/share-image/build'
import { fetchFeaturedImageBuffer } from '@/lib/share-image/source'

export const dynamic = 'force-dynamic'

// On-the-fly render of a post's share card — for live preview (admin), quick
// testing, AND download (with ?download=1, which adds a Content-Disposition
// attachment header). Folding download into this one route — rather than a
// separate nested handler — keeps it on the path that's known to resolve in
// production. Renders from the current title + featured image (no DB writes).
export async function GET(
  req: Request,
  { params }: { params: Promise<{ slug: string }> },
): Promise<Response> {
  const { slug: segment } = await params
  const slug = decodeRouteSlug(segment)
  const isDownload = new URL(req.url).searchParams.has('download')
  const payload = await getPayload({ config })

  const { docs } = await payload.find({
    collection: 'posts',
    where: { slug: { equals: slug } },
    depth: 1,
    limit: 1,
    draft: true,
    overrideAccess: true,
  })
  const post = docs[0]
  if (!post) return new Response('Not found', { status: 404 })

  // Drafts are only previewable by an authenticated admin; published posts are
  // public (so the card URL can be shared/tested).
  if (post._status !== 'published') {
    try {
      const auth = await payload.auth({ headers: req.headers, req: req as unknown as PayloadRequest })
      if (!auth.user) return new Response('Not found', { status: 404 })
    } catch {
      return new Response('Not found', { status: 404 })
    }
  }

  const settings = await payload.findGlobal({ slug: 'siteSettings', depth: 1 })
  const brand = resolveSiteIdentity(settings)
  const [backgroundSource, logoSource] = await Promise.all([
    fetchFeaturedImageBuffer(post, payload.logger),
    fetchFeaturedImageBuffer({ featuredImage: settings.logo }, payload.logger),
  ])
  const buffer = await buildShareImageBuffer(
    { title: post.title ?? '', brand, backgroundSource, logoSource },
    payload.logger,
  )
  if (!buffer) return new Response('Failed to render share image', { status: 500 })

  const headers: Record<string, string> = { 'Content-Type': 'image/jpeg' }
  if (isDownload) {
    const prefix = 'share'
    headers['Content-Disposition'] = `attachment; filename="${prefix}-${encodeURIComponent(slug)}.jpg"`
    headers['Cache-Control'] = 'public, max-age=3600'
  } else {
    headers['Cache-Control'] = 'public, s-maxage=300, stale-while-revalidate=86400'
  }

  return new Response(new Uint8Array(buffer), { headers })
}
