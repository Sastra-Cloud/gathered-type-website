import config from '@payload-config'
import { getPayload } from 'payload'

export type PostCardCounters = {
  commentsTotal: number
  sharesTotal: number
  viewsTotal: number
}

type PostWithID = {
  id: number | string
}

type CounterDoc = {
  commentsTotal?: null | number
  post?: null | number | string | { id?: number | string }
  sharesTotal?: null | number
  viewsTotal?: null | number
}

function numeric(value: unknown) {
  return typeof value === 'number' && Number.isFinite(value) ? value : 0
}

function relationshipID(value: CounterDoc['post']) {
  if (typeof value === 'number' || typeof value === 'string') return String(value)
  if (value?.id) return String(value.id)
  return ''
}

export async function attachPostCardCounters<T extends PostWithID>(
  posts: T[],
): Promise<Array<T & { counters?: PostCardCounters }>> {
  if (posts.length === 0) return posts

  const ids = [...new Set(posts.map((post) => String(post.id)))]
  const payload = await getPayload({ config })
  const counters = await payload.find({
    collection: 'post-counters',
    where: {
      post: {
        in: ids.join(','),
      },
    },
    limit: ids.length,
    depth: 0,
    pagination: false,
    overrideAccess: true,
    select: {
      commentsTotal: true,
      post: true,
      sharesTotal: true,
      viewsTotal: true,
    },
  })
  const countersByPost = new Map(
    (counters.docs as CounterDoc[]).map((counter) => [
      relationshipID(counter.post),
      {
        commentsTotal: numeric(counter.commentsTotal),
        sharesTotal: numeric(counter.sharesTotal),
        viewsTotal: numeric(counter.viewsTotal),
      },
    ]),
  )

  return posts.map((post) => {
    const counter = countersByPost.get(String(post.id))
    return counter ? { ...post, counters: counter } : post
  })
}

