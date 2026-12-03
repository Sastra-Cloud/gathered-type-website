import type { Payload, Where } from 'payload'

// Normalize a relationship value (id or populated object) to its numeric id.
function relId(value: unknown): number | null {
  if (value && typeof value === 'object' && 'id' in value) {
    const id = (value as { id?: unknown }).id
    return typeof id === 'number' ? id : null
  }
  return typeof value === 'number' ? value : null
}

export type EvergreenCampaignLike = {
  id: number
  categories?: unknown
  minAgeDays?: number | null
  currentCycle?: number | null
  lastPostId?: unknown
}

export type Selection = { postId: number; cycle: number; poolSize: number }

export type EligibleOpts = { categories?: number[]; minAgeDays?: number | null }

// Normalize a campaign's categories field (depth 0 ids OR populated docs) to ids.
export function campaignCategoryIds(categories: unknown): number[] {
  return (Array.isArray(categories) ? categories : [])
    .map(relId)
    .filter((v): v is number => v != null)
}

// The eligible-pool query, shared by selection AND the admin eligible-count
// endpoint so the two never drift. Both filters are OPTIONAL:
//   - no categories → every category is eligible (all published posts)
//   - no/zero min age → articles of any age are eligible
// Always requires: published, has a featured image (the share card needs it),
// and not individually opted out. A post in several of the selected categories
// matches once — `categories: { in: [...] }` returns DISTINCT posts (verified),
// so it's neither double-counted here nor double-posted (the per-cycle log guard
// excludes by post id regardless of how many categories it sits in).
export function eligiblePoolWhere(opts: EligibleOpts): Where {
  const and: Where[] = [
    { _status: { equals: 'published' } },
    { featuredImage: { exists: true } },
    { 'social.excludeFromEvergreen': { not_equals: true } },
  ]
  if (typeof opts.minAgeDays === 'number' && opts.minAgeDays > 0) {
    const cutoff = new Date(Date.now() - opts.minAgeDays * 86_400_000).toISOString()
    and.push({ publishedAt: { less_than_equal: cutoff } })
  }
  const categoryIds = (opts.categories ?? []).filter((v): v is number => typeof v === 'number')
  if (categoryIds.length > 0) {
    and.push({ categories: { in: categoryIds } })
  }
  return { and }
}

function poolWhere(campaign: EvergreenCampaignLike): Where {
  return eligiblePoolWhere({
    categories: campaignCategoryIds(campaign.categories),
    minAgeDays: campaign.minAgeDays,
  })
}

async function countPosts(payload: Payload, where: Where): Promise<number> {
  const { totalDocs } = await payload.count({ collection: 'posts', where, overrideAccess: true })
  return totalDocs
}

// Count the eligible pool for a (categories, minAge) selection — used by the
// admin form's live "N eligible articles" indicator.
export async function countEligiblePool(payload: Payload, opts: EligibleOpts): Promise<number> {
  return countPosts(payload, eligiblePoolWhere(opts))
}

// Pick the next article for a campaign: random, once-per-cycle. When every
// eligible article has been posted this cycle, bump the cycle (reshuffle) and
// keep going. Avoids back-to-back repeats. Returns null when the pool is empty.
export async function selectNextEvergreenPost(
  payload: Payload,
  campaign: EvergreenCampaignLike,
): Promise<Selection | null> {
  const where = poolWhere(campaign)
  const poolSize = await countPosts(payload, where)
  if (poolSize === 0) return null

  let cycle = campaign.currentCycle ?? 1
  const lastId = relId(campaign.lastPostId)

  for (let attempt = 0; attempt < 2; attempt++) {
    const postedRows = await payload.find({
      collection: 'evergreen-log',
      where: { and: [{ campaign: { equals: campaign.id } }, { cycle: { equals: cycle } }] },
      pagination: false,
      depth: 0,
      select: { post: true },
      overrideAccess: true,
    })
    const postedIds = postedRows.docs.map((d) => relId((d as { post?: unknown }).post)).filter((v): v is number => v != null)

    if (postedIds.length >= poolSize) {
      cycle += 1 // cycle exhausted → reshuffle
      continue
    }

    // Exclude already-posted ids (+ the last post, to avoid back-to-back, when the pool allows).
    const exclude = [...postedIds]
    if (poolSize > 1 && lastId != null && !postedIds.includes(lastId)) exclude.push(lastId)

    let pickWhere: Where = exclude.length ? { and: [where, { id: { not_in: exclude } }] } : where
    let remaining = await countPosts(payload, pickWhere)
    if (remaining === 0 && postedIds.length) {
      // Only lastPostId was left (pool shrank) — allow it this once.
      pickWhere = { and: [where, { id: { not_in: postedIds } }] }
      remaining = await countPosts(payload, pickWhere)
    }
    if (remaining === 0) {
      cycle += 1
      continue
    }

    // Random pick via count + random page offset (no full id fetch).
    const offset = Math.floor(Math.random() * remaining)
    const page = await payload.find({
      collection: 'posts',
      where: pickWhere,
      limit: 1,
      page: offset + 1,
      sort: 'id',
      depth: 0,
      select: { slug: true }, // id is always returned; pick one tiny field
      overrideAccess: true,
    })
    const chosen = page.docs[0]
    if (!chosen) continue // race: pool changed between count and find — retry
    return { postId: chosen.id as number, cycle, poolSize }
  }

  return null
}
