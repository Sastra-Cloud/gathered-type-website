import type { Post } from '@/payload-types'
import type { TaskConfig } from 'payload'

import { revalidatePostPaths } from '../revalidate'
import { hasPublishedPost } from '../social/publicationState'
import { queueSocialPublish } from './socialPublish'

export const SCHEDULED_POST_QUEUE = 'scheduled-posts'
export const PUBLISH_SCHEDULED_POST_TASK = 'publishScheduledPost'

export type PublishScheduledPostInput = {
  docId: number
  expectedPublishedAt: string
}

type PublishScheduledPostTask = {
  input: PublishScheduledPostInput
  output: Record<string, never>
}

type ScheduledPost = Post & {
  scheduledPublishAt?: null | string
}

function normalizeDate(value: null | string | undefined) {
  if (!value) return null
  const time = new Date(value).getTime()
  return Number.isFinite(time) ? new Date(time).toISOString() : null
}

function omitSystemFields(doc: Post) {
  const {
    id: _id,
    createdAt: _createdAt,
    deletedAt: _deletedAt,
    updatedAt: _updatedAt,
    sizes: _sizes,
    filename: _filename,
    filesize: _filesize,
    focalX: _focalX,
    focalY: _focalY,
    height: _height,
    mimeType: _mimeType,
    thumbnailURL: _thumbnailURL,
    url: _url,
    width: _width,
    ...data
  } = doc as Post & {
    filename?: string
    filesize?: number
    focalX?: number
    focalY?: number
    height?: number
    mimeType?: string
    sizes?: unknown
    thumbnailURL?: string
    url?: string
    width?: number
  }

  return data
}

export const publishScheduledPostTask: TaskConfig<PublishScheduledPostTask> = {
  slug: PUBLISH_SCHEDULED_POST_TASK,
  label: 'Publish scheduled post',
  inputSchema: [
    { name: 'docId', type: 'number', required: true },
    { name: 'expectedPublishedAt', type: 'date', required: true },
  ],
  outputSchema: [],
  concurrency: {
    key: ({ input }) => `post:${input.docId}`,
    supersedes: true,
  },
  handler: async ({ input, req }) => {
    const expectedPublishedAt = normalizeDate(input.expectedPublishedAt)
    if (!expectedPublishedAt) {
      return { output: {} }
    }

    let post: Post | null = null

    try {
      post = await req.payload.findByID({
        id: input.docId,
        collection: 'posts',
        depth: 0,
        draft: true,
        overrideAccess: true,
      })
    } catch (error) {
      req.payload.logger.warn(
        { docId: input.docId, error },
        'scheduled publish skipped: post was not found',
      )
      return { output: {} }
    }

  if (post._status === 'published') {
    return { output: {} }
  }

  if (post.deletedAt) {
    return { output: {} }
  }

    const scheduledPost = post as ScheduledPost
    const currentPublishedAt = normalizeDate(scheduledPost.publishedAt)
    const currentScheduledPublishAt = normalizeDate(scheduledPost.scheduledPublishAt)

    if (currentScheduledPublishAt !== expectedPublishedAt || currentPublishedAt !== expectedPublishedAt) {
      req.payload.logger.info(
        {
          currentPublishedAt,
          currentScheduledPublishAt,
          docId: input.docId,
          expectedPublishedAt,
        },
        'scheduled publish skipped: post was rescheduled or cancelled',
      )
      return { output: {} }
    }

    if (new Date(expectedPublishedAt).getTime() > Date.now()) {
      return { output: {} }
    }

    const wasPublished = await hasPublishedPost(req, input.docId)
    const updated = await req.payload.update({
      id: input.docId,
      collection: 'posts',
      context: { fromScheduler: true },
      data: {
        ...omitSystemFields(post),
        _status: 'published',
        publishedAt: expectedPublishedAt,
        scheduledPublishAt: null,
      } as Partial<ScheduledPost>,
      depth: 1,
      overrideAccess: true,
    })

    revalidatePostPaths(updated as unknown as Record<string, unknown>)

    // The afterChange hook skips social work on `fromScheduler`. Announce the
    // article here when it goes live for the first time.
    if (!wasPublished) await queueSocialPublish({ docId: input.docId, req })

    return { output: {} }
  },
}
