import type { Payload } from 'payload'

type RelationKind = 'author' | 'category' | 'tag'
type CountRow = { count: number | string; id: number | string; kind: RelationKind }

export type SitemapRelationCounts = Record<RelationKind, Map<string, number>>

export async function getSitemapRelationCounts(
  payload: Payload,
  publishedBefore: Date,
): Promise<SitemapRelationCounts> {
  const db = payload.db as unknown as {
    pool?: { query: (text: string, params: unknown[]) => Promise<{ rows: CountRow[] }> }
  }

  const counts: SitemapRelationCounts = {
    author: new Map(),
    category: new Map(),
    tag: new Map(),
  }
  if (!db.pool) return counts

  const result = await db.pool.query(
    `SELECT 'tag' AS kind, relation.tags_id AS id, COUNT(DISTINCT relation.parent_id)::int AS count
       FROM posts_rels relation
       JOIN posts post ON post.id = relation.parent_id
      WHERE relation.path = 'tags'
        AND relation.tags_id IS NOT NULL
        AND post._status = 'published'
        AND post.published_at <= $1
        AND post.deleted_at IS NULL
      GROUP BY relation.tags_id
     UNION ALL
     SELECT 'category' AS kind, relation.categories_id AS id, COUNT(DISTINCT relation.parent_id)::int AS count
       FROM posts_rels relation
       JOIN posts post ON post.id = relation.parent_id
      WHERE relation.path = 'categories'
        AND relation.categories_id IS NOT NULL
        AND post._status = 'published'
        AND post.published_at <= $1
        AND post.deleted_at IS NULL
      GROUP BY relation.categories_id
     UNION ALL
     SELECT 'author' AS kind, relation.users_id AS id, COUNT(DISTINCT relation.parent_id)::int AS count
       FROM posts_rels relation
       JOIN posts post ON post.id = relation.parent_id
      WHERE relation.path = 'authors'
        AND relation.users_id IS NOT NULL
        AND post._status = 'published'
        AND post.published_at <= $1
        AND post.deleted_at IS NULL
      GROUP BY relation.users_id`,
    [publishedBefore.toISOString()],
  )

  for (const row of result.rows) {
    if (!(row.kind in counts)) continue
    counts[row.kind].set(String(row.id), Number(row.count))
  }
  return counts
}
