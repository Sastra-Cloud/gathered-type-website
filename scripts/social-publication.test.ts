import { resolveSiteIdentity } from '../src/lib/site-identity'
import assert from 'node:assert/strict'
import { test } from 'node:test'
import type { CollectionAfterChangeHook, CollectionBeforeChangeHook, RequestContext } from 'payload'

import { Posts } from '../src/collections/Posts'
import { shareImageHash } from '../src/lib/share-image/ensure'
import { publishScheduledPostTask } from '../src/lib/tasks/publishScheduledPost'
import { socialPublishTask } from '../src/lib/tasks/socialPublish'

async function savePost(options: {
  previousStatus?: 'draft' | 'published'
  liveStatus?: 'draft' | 'published'
  hasPublishedVersion?: boolean
  status?: 'draft' | 'published'
  context?: RequestContext
  publishedAt?: string
  readError?: Error
} = {}) {
  const queued: { task: string; queue: string; input: { docId: number } }[] = []
  const reads: Record<string, unknown>[] = []
  const context: RequestContext = { skipRevalidate: true, ...options.context }
  const previousDoc = options.previousStatus ? {
    id: 4849,
    _status: options.previousStatus,
    title: 'Original title',
    social: { shareImage: 123 },
    // Migrated posts can be live without any social.results.
    publishedAt: '2024-10-20T23:00:00.000Z',
  } : undefined
  const operation = previousDoc ? 'update' : 'create'
  const req = {
    context,
    payload: {
      findByID: async (args: Record<string, unknown>) => {
        reads.push(args)
        if (options.readError) throw options.readError
        return { id: 4849, _status: options.liveStatus ?? 'draft' }
      },
      findVersions: async () => ({ docs: options.hasPublishedVersion ? [{}] : [] }),
      jobs: { queue: async (job: typeof queued[number]) => { queued.push(job) } },
    },
  }
  let data = {
    _status: options.status ?? 'published',
    title: 'Updated title',
    geoDescription: 'Existing summary',
    publishedAt: options.publishedAt ?? '2024-10-20T23:00:00.000Z',
  }
  for (const hook of Posts.hooks?.beforeChange ?? []) {
    data = await hook({
      context, data, operation, originalDoc: previousDoc, req,
    } as unknown as Parameters<CollectionBeforeChangeHook>[0]) ?? data
  }
  const doc = { ...previousDoc, ...data, id: 4849 }
  for (const hook of Posts.hooks?.afterChange ?? []) {
    await hook({
      context, doc, operation, previousDoc, req,
    } as unknown as Parameters<CollectionAfterChangeHook>[0])
  }
  return { queued, reads, context, req }
}

test('publishing autosaved edits of a live migrated article only refreshes its image', async () => {
  const { queued, reads, req } = await savePost({ previousStatus: 'draft', liveStatus: 'published' })
  assert.deepEqual(queued, [{ task: 'generateShareImage', queue: 'social', input: { docId: 4849 } }])
  assert.equal(reads.length, 1)
  assert.equal(reads[0].draft, false)
  assert.equal(reads[0].id, 4849)
  assert.equal(reads[0].req, req)
  assert.deepEqual(reads[0].select, { _status: true })
})

test('first publication of an existing draft still queues social posting', async () => {
  const { queued } = await savePost({ previousStatus: 'draft', liveStatus: 'draft' })
  assert.deepEqual(queued, [{ task: 'socialPublish', queue: 'social', input: { docId: 4849 } }])
})

test('republishing an unpublished article with a published version only refreshes its image', async () => {
  const { queued } = await savePost({ previousStatus: 'draft', hasPublishedVersion: true })
  assert.deepEqual(queued, [{ task: 'generateShareImage', queue: 'social', input: { docId: 4849 } }])
})

test('creating a published article still queues social posting without a live lookup', async () => {
  const { queued, reads } = await savePost()
  assert.equal(queued[0].task, 'socialPublish')
  assert.equal(reads.length, 0)
})

test('ordinary published edits refresh the image without an extra lookup', async () => {
  const { queued, reads } = await savePost({ previousStatus: 'published' })
  assert.equal(queued[0].task, 'generateShareImage')
  assert.equal(reads.length, 0)
})

test('autosaving a draft queues no social work and does not look up the live post', async () => {
  const { queued, reads } = await savePost({ previousStatus: 'published', status: 'draft' })
  assert.deepEqual(queued, [])
  assert.deepEqual(reads, [])
})

test('scheduling a future draft still queues only the scheduled publication', async () => {
  const { queued, reads } = await savePost({
    previousStatus: 'draft',
    publishedAt: new Date(Date.now() + 86_400_000).toISOString(),
  })
  assert.equal(queued.length, 1)
  assert.equal(queued[0].task, 'publishScheduledPost')
  assert.deepEqual(reads, [])
})

test('internal job and migration writes do not enqueue or look up the live post', async () => {
  for (const flag of ['fromMigration', 'fromScheduler', 'fromShareImage', 'fromSocialPublish']) {
    const { queued, reads } = await savePost({ previousStatus: 'draft', context: { [flag]: true } })
    assert.deepEqual(queued, [], flag)
    assert.deepEqual(reads, [], flag)
  }
})

test('a reused request context cannot suppress a later first publication', async () => {
  const { queued } = await savePost({
    previousStatus: 'draft', liveStatus: 'draft',
    context: { socialAlreadyPublishedPostId: 4849 },
  })
  assert.equal(queued[0].task, 'socialPublish')
})

test('a failed live lookup stops the save instead of risking an unintended social post', async () => {
  await assert.rejects(savePost({ previousStatus: 'draft', readError: new Error('lookup failed') }), /lookup failed/)
})

test('a scheduled update can go live without sharing an already published article', async () => {
  const handler = publishScheduledPostTask.handler
  assert(typeof handler === 'function')
  const publishedAt = new Date(Date.now() - 60_000).toISOString()
  let published = false
  let queued = false
  const req = {
    payload: {
      findByID: async ({ draft }: { draft: boolean }) =>
        draft ? { id: 5036, _status: 'draft', publishedAt, scheduledPublishAt: publishedAt }
          : { id: 5036, _status: 'published' },
      update: async () => {
        published = true
        return {}
      },
      jobs: { queue: async () => { queued = true } },
    },
  }
  await handler({ input: { docId: 5036, expectedPublishedAt: publishedAt }, req } as unknown as Parameters<typeof handler>[0])
  assert.equal(published, true)
  assert.equal(queued, false)
})

test('the social worker skips old jobs and old articles before contacting Make', async (t) => {
  const handler = socialPublishTask.handler
  assert(typeof handler === 'function')
  const fetch = t.mock.method(globalThis, 'fetch', async () => new Response('accepted'))
  const recent = new Date(Date.now() - 60_000).toISOString()
  const old = new Date(Date.now() - 172_800_000).toISOString()
  for (const [publishedAt, createdAt] of [[old, recent], [recent, old]]) {
    const execute = t.mock.fn()
    const req = {
      payload: {
        findByID: async () => ({ id: 5036, _status: 'published', publishedAt }),
        logger: { info: t.mock.fn() },
        db: { drizzle: { execute } },
      },
    }
    await handler({ input: { docId: 5036 }, job: { createdAt }, req } as unknown as Parameters<typeof handler>[0])
    assert.equal(execute.mock.callCount(), 0)
  }
  assert.equal(fetch.mock.callCount(), 0)
})

test('an uncertain Make response and a later edit cannot cause a second send', async (t) => {
  const handler = socialPublishTask.handler
  assert(typeof handler === 'function')
  const priorUrl = process.env.MAKE_SOCIAL_WEBHOOK_URL
  process.env.MAKE_SOCIAL_WEBHOOK_URL = 'https://example.test/make'
  t.after(() => {
    if (priorUrl === undefined) delete process.env.MAKE_SOCIAL_WEBHOOK_URL
    else process.env.MAKE_SOCIAL_WEBHOOK_URL = priorUrl
  })
  const send = t.mock.method(globalThis, 'fetch', async () => {
    throw new Error('response lost')
  })
  const timestamp = new Date(Date.now() - 60_000).toISOString()
  const post = { id: 5036, _status: 'published', publishedAt: timestamp, title: 'A post', slug: 'a-post' }
  const shareImage = { id: 42, url: 'https://example.test/image.jpg' }
  let hasReservation = false
  const reserve = t.mock.fn(async () => {
    if (hasReservation) return { rows: [] }
    hasReservation = true
    return { rows: [{ key: 'social:post-published:5036' }] }
  })
  const req = {
    payload: {
      findGlobal: async () => ({}),
      // Simulate an edit restoring the earlier version that has no results.
      findByID: async () => ({ ...post, social: { shareImage, shareImageHash: shareImageHash(post, resolveSiteIdentity({})) } }),
      update: t.mock.fn(),
      logger: { info: t.mock.fn(), warn: t.mock.fn() },
      db: { drizzle: { execute: reserve } },
    },
  }
  const args = { input: { docId: 5036 }, job: { createdAt: timestamp }, req } as unknown as Parameters<typeof handler>[0]
  await Promise.all([handler(args), handler(args)])
  await handler(args)
  assert.equal(reserve.mock.callCount(), 3)
  assert.equal(send.mock.callCount(), 1)
})
