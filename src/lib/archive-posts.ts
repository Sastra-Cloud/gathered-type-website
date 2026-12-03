import config from '@payload-config'
import { getPayload, type Where } from 'payload'
import { cache } from 'react'

import type { ArchiveSort } from '@/components/archive-sort-controls'
import type { PostCardPost } from '@/components/post-card'

export const postCardSelect = {
  categories: true,
  excerpt: true,
  featuredImage: true,
  flags: true,
  postFormat: true,
  publishedAt: true,
  slug: true,
  title: true,
} as const

type CounterDoc = {
  commentsTotal?: null | number
  post?: null | number | string | { id?: number | string }
  viewsTotal?: null | number
}

const getPayloadClient = cache(async function getPayloadClient() {
  return getPayload({ config })
})

function publishedWhere(extraWhere: Where): Where {
  return {
    and: [
      extraWhere,
      { _status: { equals: 'published' } },
      { publishedAt: { less_than_equal: new Date().toISOString() } },
    ],
  }
}

function postIDFromCounter(counter: CounterDoc) {
  if (typeof counter.post === 'number' || typeof counter.post === 'string') {
    return String(counter.post)
  }
  if (counter.post?.id) return String(counter.post.id)
  return ''
}

const findCounterSortedArchivePosts = cache(async function findCounterSortedArchivePosts({
  extraWhere,
  limit,
  page,
  sort,
}: {
  extraWhere: Where
  limit: number
  page: number
  sort: Extract<ArchiveSort, 'comments' | 'views'>
}) {
  const payload = await getPayloadClient()
  const counterSort = sort === 'comments' ? '-commentsTotal' : '-viewsTotal'
  const counters = await payload.find({
    collection: 'post-counters',
    sort: counterSort,
    limit: 500,
    depth: 0,
    pagination: false,
    overrideAccess: true,
    select: {
      commentsTotal: true,
      post: true,
      viewsTotal: true,
    },
  })
  const rankedIDs = (counters.docs as CounterDoc[])
    .map(postIDFromCounter)
    .filter((id) => Boolean(id))

  if (rankedIDs.length === 0) {
    return findDateSortedArchivePosts({ extraWhere, limit, page, sort: 'newest' })
  }

  const posts = await payload.find({
    collection: 'posts',
    where: {
      and: [
        publishedWhere(extraWhere),
        {
          id: {
            in: rankedIDs.join(','),
          },
        },
      ],
    },
    limit: rankedIDs.length,
    depth: 1,
    pagination: false,
    select: postCardSelect,
  })
  const byID = new Map((posts.docs as PostCardPost[]).map((post) => [String(post.id), post]))
  const rankedPosts = rankedIDs
    .map((id) => byID.get(id))
    .filter((post): post is PostCardPost => Boolean(post))
  const pageStart = (page - 1) * limit

  return {
    docs: rankedPosts.slice(pageStart, pageStart + limit),
    totalPages: Math.max(1, Math.ceil(rankedPosts.length / limit)),
  }
})

const findDateSortedArchivePosts = cache(async function findDateSortedArchivePosts({
  extraWhere,
  limit,
  page,
  sort,
}: {
  extraWhere: Where
  limit: number
  page: number
  sort: Extract<ArchiveSort, 'newest' | 'oldest'>
}) {
  const payload = await getPayloadClient()
  const posts = await payload.find({
    collection: 'posts',
    where: publishedWhere(extraWhere),
    sort: sort === 'oldest' ? 'publishedAt' : '-publishedAt',
    limit,
    page,
    depth: 1,
    select: postCardSelect,
  })

  return {
    docs: posts.docs as PostCardPost[],
    totalPages: posts.totalPages || 1,
  }
})

export const findArchivePosts = cache(async function findArchivePosts({
  extraWhere,
  limit,
  page,
  sort,
}: {
  extraWhere: Where
  limit: number
  page: number
  sort: ArchiveSort
}) {
  if (sort === 'comments' || sort === 'views') {
    return findCounterSortedArchivePosts({
      extraWhere,
      limit,
      page,
      sort,
    })
  }

  return findDateSortedArchivePosts({
    extraWhere,
    limit,
    page,
    sort,
  })
})
