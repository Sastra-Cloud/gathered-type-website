import config from '@payload-config'
import { getPayload } from 'payload'

import {
  findLegacyRedirect,
  legacyRedirectSourceCandidates,
  type LegacyRedirectDocument,
} from '@/lib/legacy-redirects'

export const dynamic = 'force-dynamic'
export const runtime = 'nodejs'

const responseHeaders = {
  'Cache-Control': 'private, no-store, max-age=0',
}

export async function GET(request: Request) {
  const source = new URL(request.url).searchParams.get('source')
  if (!source || !source.startsWith('/') || source.startsWith('//') || source.length > 2048) {
    return Response.json({ error: 'Invalid redirect source' }, { status: 400, headers: responseHeaders })
  }

  const sourceURL = new URL(source, 'https://redirect-lookup.invalid')
  const candidates = legacyRedirectSourceCandidates(sourceURL)
  const payload = await getPayload({ config })
  const result = await payload.find({
    collection: 'redirects',
    depth: 1,
    limit: candidates.length,
    overrideAccess: true,
    pagination: false,
    select: {
      from: true,
      to: true,
    },
    where: {
      or: candidates.map((candidate) => ({
        from: {
          equals: candidate,
        },
      })),
    },
  })

  const redirect = findLegacyRedirect(sourceURL, result.docs as LegacyRedirectDocument[])
  if (!redirect) {
    return Response.json({ redirect: null }, { status: 404, headers: responseHeaders })
  }

  return Response.json(redirect, { headers: responseHeaders })
}
