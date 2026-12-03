// Auto-size the title to its length. Khmer has no inter-word spaces, so we
// measure by code-point count (`[...title].length`) rather than words — the
// same blended-heuristic spirit as the reading-time estimator. The buckets are
// tuned for the 1080px-wide card with a ~936px text column in Bayon/Lilita One;
// they are the main lever to tweak during visual verification.

export type TitleStyle = {
  fontSize: number
  lineHeight: number
  // Max wrapped lines before truncation.
  maxLines: number
  // Hard cap on characters; longer titles are truncated with an ellipsis so the
  // text box can never overrun the card height or collide with the logo.
  maxChars: number
}

// Bigger type + generous leading. Khmer stacks subscripts (coeng) below the
// baseline, so it needs much more line-height than Latin — mirrors the site's
// `.post-title` (line-height 1.45). Sizes bumped ~15-20% from the first pass.
const BUCKETS: TitleStyle[] = [
  { fontSize: 112, lineHeight: 1.4, maxLines: 3, maxChars: 48 },
  { fontSize: 94, lineHeight: 1.42, maxLines: 3, maxChars: 90 },
  { fontSize: 78, lineHeight: 1.44, maxLines: 4, maxChars: 150 },
  { fontSize: 64, lineHeight: 1.45, maxLines: 5, maxChars: 230 },
  { fontSize: 54, lineHeight: 1.46, maxLines: 6, maxChars: 320 },
]

export function computeTitleStyle(title: string): TitleStyle {
  const len = [...(title ?? '')].length
  if (len <= 24) return BUCKETS[0]
  if (len <= 45) return BUCKETS[1]
  if (len <= 80) return BUCKETS[2]
  if (len <= 140) return BUCKETS[3]
  return BUCKETS[4]
}

export function clampTitle(title: string, maxChars: number): string {
  const chars = [...(title ?? '').trim()]
  if (chars.length <= maxChars) return chars.join('')
  return `${chars.slice(0, Math.max(1, maxChars - 1)).join('').trimEnd()}…`
}
