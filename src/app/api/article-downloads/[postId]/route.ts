import { listArticleDownloads, startArticleDownload } from '@/lib/article-downloads'

type Context = { params: Promise<{ postId: string }> }

const cacheHeaders = { 'Cache-Control': 'private, no-store' }

function parseId(value: string | null): number | null {
  if (!value || !/^[1-9]\d{0,9}$/.test(value)) return null
  const id = Number(value)
  return id <= 2_147_483_647 ? id : null
}

function missingDownload() {
  return new Response('រកមិនឃើញឯកសារ។', { status: 404, headers: cacheHeaders })
}

export async function GET(_request: Request, { params }: Context) {
  const postId = parseId((await params).postId)
  if (!postId) return missingDownload()

  return Response.json(await listArticleDownloads(postId), { headers: cacheHeaders })
}

export async function POST(request: Request, { params }: Context) {
  const fetchSite = request.headers.get('sec-fetch-site')
  if (fetchSite === 'cross-site' || fetchSite === 'same-site') {
    return new Response(null, { status: 403, headers: cacheHeaders })
  }

  const postId = parseId((await params).postId)
  const downloadId = parseId(new URL(request.url).searchParams.get('file'))
  if (!postId || !downloadId) return missingDownload()

  const download = await startArticleDownload(postId, downloadId, request.signal)
  if (!download) return missingDownload()

  const filename = encodeURIComponent(download.filename).replace(
    /['()*]/g,
    (char) => `%${char.charCodeAt(0).toString(16).toUpperCase()}`,
  )
  return new Response(download.body, {
    headers: {
      ...cacheHeaders,
      'Content-Type': 'application/octet-stream',
      'Content-Disposition': `attachment; filename*=UTF-8''${filename}`,
      'X-Content-Type-Options': 'nosniff',
    },
  })
}
