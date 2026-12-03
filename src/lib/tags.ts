import config from '@payload-config'
import { getPayload } from 'payload'
import { cache } from 'react'

// Tags with fewer than this many published posts are thin archives. The
// WordPress import left ~7,600 tags, the bulk of them with only one or two
// posts. We keep those reachable for humans but exclude them from the sitemap
// and mark the pages `noindex` — otherwise thousands of near-empty archive
// URLs bury the real articles, dilute crawl budget, and bloat the index.
export const TAG_MIN_INDEXABLE_POSTS = 3

// Count the published, already-live posts carrying a tag. Mirrors the
// published/future-date gating used everywhere else so the threshold matches
// what a visitor actually sees on the archive.
export const countTagPublishedPosts = cache(async function countTagPublishedPosts(
  tagId: number | string,
): Promise<number> {
  const payload = await getPayload({ config })
  const { totalDocs } = await payload.count({
    collection: 'posts',
    where: {
      and: [
        { tags: { contains: tagId } },
        { _status: { equals: 'published' } },
        { publishedAt: { less_than_equal: new Date().toISOString() } },
      ],
    },
  })

  return totalDocs
})
