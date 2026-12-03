import type { CollectionBeforeChangeHook, PayloadRequest, RequestContext } from 'payload'

export async function hasPublishedPost(
  req: PayloadRequest,
  docId: number | string,
): Promise<boolean> {
  const livePost = await req.payload.findByID({
    collection: 'posts',
    id: docId,
    draft: false,
    depth: 0,
    select: { _status: true },
    overrideAccess: true,
    req,
  })
  if (livePost._status === 'published') return true

  // An unpublished article can retain published versions. Publishing one of
  // those articles again must not queue another announcement.
  const { docs } = await req.payload.findVersions({
    collection: 'posts',
    where: { parent: { equals: docId }, 'version._status': { equals: 'published' } },
    depth: 0,
    limit: 1,
    select: { id: true },
    overrideAccess: true,
    req,
  })
  return docs.length > 0
}

// With draft=true, Payload's previousDoc can be an autosaved draft of an
// article that is still published on the site. Read the live document before
// saving so publishing those edits isn't mistaken for a new publication.
export const captureSocialPublishState: CollectionBeforeChangeHook = async ({
  context,
  data,
  operation,
  originalDoc,
  req,
}) => {
  delete context.socialAlreadyPublishedPostId

  if (
    operation !== 'update' ||
    data._status !== 'published' ||
    originalDoc?._status === 'published' ||
    context.fromMigration ||
    context.fromScheduler ||
    context.fromShareImage ||
    context.fromSocialPublish
  ) {
    return data
  }

  if (await hasPublishedPost(req, originalDoc.id)) {
    context.socialAlreadyPublishedPostId = originalDoc.id
  }

  return data
}

export function wasPublishedBeforeSave({
  context,
  docId,
  previousDoc,
}: {
  context: RequestContext
  docId: number | string
  previousDoc?: { _status?: string | null } | null
}): boolean {
  return previousDoc?._status === 'published' || context.socialAlreadyPublishedPostId === docId
}
