import type { TaskConfig } from 'payload'

import { ensureShareImage } from '../share-image/ensure'
import { GENERATE_SHARE_IMAGE_TASK, SOCIAL_QUEUE } from '../share-image/constants'

export { GENERATE_SHARE_IMAGE_TASK, SOCIAL_QUEUE }

export type GenerateShareImageInput = { docId: number }

type GenerateShareImageTask = {
  input: GenerateShareImageInput
  output: Record<string, never>
}

// Builds/refreshes a post's share image and links it on the post. Used for
// edit-refreshes, scheduled-post previews, and the admin "Regenerate" button.
// (Publish-time generation runs inside socialPublish via the same ensure helper,
// so the FB/X/IG posts never race a missing image.) Idempotent: ensureShareImage
// skips regeneration when the inputs are unchanged.
export const generateShareImageTask: TaskConfig<GenerateShareImageTask> = {
  slug: GENERATE_SHARE_IMAGE_TASK,
  label: 'Generate share image',
  inputSchema: [{ name: 'docId', type: 'number', required: true }],
  outputSchema: [],
  concurrency: {
    key: ({ input }) => `share-image:${input.docId}`,
    supersedes: true,
  },
  handler: async ({ input, req }) => {
    let post
    try {
      post = await req.payload.findByID({
        id: input.docId,
        collection: 'posts',
        depth: 1,
        draft: true,
        overrideAccess: true,
      })
    } catch {
      req.payload.logger.warn(`[share-image] post ${input.docId} not found — skipping`)
      return { output: {} }
    }

    try {
      await ensureShareImage(req.payload, post as Parameters<typeof ensureShareImage>[1])
    } catch (error) {
      req.payload.logger.warn(
        `[share-image] generation failed for post ${input.docId}: ${
          error instanceof Error ? error.message : String(error)
        }`,
      )
    }
    return { output: {} }
  },
}
