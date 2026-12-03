import config from '@payload-config'
import { draftMode } from 'next/headers'
import { redirect } from 'next/navigation'
import { getPayload, type PayloadRequest } from 'payload'

import { previewSecret } from '@/lib/preview'

function isSafePreviewPath(path: string) {
  return path.startsWith('/') && !path.startsWith('//') && !/^\/admin(?:\/|$)/.test(path)
}

export async function GET(req: Request): Promise<Response> {
  const payload = await getPayload({ config })
  const { searchParams } = new URL(req.url)
  const path = searchParams.get('path')
  const secret = searchParams.get('previewSecret')
  const draft = await draftMode()

  if (!path || !isSafePreviewPath(path)) {
    draft.disable()
    return new Response('Invalid preview path', { status: 400 })
  }

  if (!previewSecret() || secret !== previewSecret()) {
    draft.disable()
    return new Response('Preview is not allowed', { status: 403 })
  }

  try {
    const result = await payload.auth({
      headers: req.headers,
      req: req as unknown as PayloadRequest,
    })

    if (!result.user) {
      draft.disable()
      return new Response('Preview is not allowed', { status: 403 })
    }
  } catch {
    draft.disable()
    return new Response('Preview is not allowed', { status: 403 })
  }

  draft.enable()
  redirect(path)
}
