// Generate a clean plain-text excerpt from a Lexical rich-text document.
//
// The existing `richTextToPlainText` in collections/Posts.ts walks every
// JSON value (good enough for word-count / reading-time estimates) but
// leaks block names, URLs, classNames, and other non-prose strings into
// the output. Meta descriptions and OG share cards need actual prose, so
// this helper only pulls text from `type: "text"` nodes that sit inside
// paragraph / heading / list-item containers — block nodes (videoEmbed,
// dropCap, etc.) are skipped entirely.

const MAX_EXCERPT_LENGTH = 155
// Containers whose descendants we want to read. Anything else (block
// nodes, link wrappers around non-prose content, etc.) is recursed into
// only when it has a `children` array — text leaves are the source of
// truth.
const PROSE_CONTAINERS = new Set([
  'paragraph',
  'heading',
  'listitem',
  'list',
  'quote',
])

type LexicalNode = {
  children?: LexicalNode[]
  text?: string
  type?: string
}

function collectText(node: LexicalNode | null | undefined, out: string[]): void {
  if (!node || typeof node !== 'object') return

  if (node.type === 'text' && typeof node.text === 'string') {
    out.push(node.text)
    return
  }

  // Skip block nodes entirely — their fields (URLs, captions, etc.) aren't
  // prose. PROSE_CONTAINERS get walked normally; any other node we walk
  // only if it carries a children array (covers inline link wrappers that
  // contain real text leaves).
  if (node.type && !PROSE_CONTAINERS.has(node.type) && node.type !== 'root') {
    if (!Array.isArray(node.children)) return
  }

  if (Array.isArray(node.children)) {
    for (const child of node.children) {
      collectText(child, out)
    }
  }
}

export function excerptFromContent(content: unknown, maxLength = MAX_EXCERPT_LENGTH): string {
  if (!content || typeof content !== 'object') return ''

  const root = (content as { root?: LexicalNode }).root
  if (!root) return ''

  const parts: string[] = []
  collectText(root, parts)

  // Join with a single space; the source has paragraph breaks that produce
  // empty strings between leaves, which we collapse here. Khmer text is
  // largely word-space-free so the join behaves identically to other
  // scripts — the collapse is mostly relevant for inline Latin runs.
  const text = parts
    .join(' ')
    .replace(/\s+/g, ' ')
    .trim()

  if (text.length <= maxLength) return text

  // Truncate at the last space/comma/period inside the limit so we don't
  // chop a Khmer cluster mid-grapheme — falling back to a hard slice if no
  // sensible breakpoint exists in the first maxLength chars.
  const candidate = text.slice(0, maxLength)
  const lastBreak = Math.max(
    candidate.lastIndexOf(' '),
    candidate.lastIndexOf('។'),
    candidate.lastIndexOf('៖'),
    candidate.lastIndexOf('?'),
    candidate.lastIndexOf('!'),
    candidate.lastIndexOf('.'),
  )

  const truncated = lastBreak > maxLength * 0.6 ? candidate.slice(0, lastBreak) : candidate
  return `${truncated.trim()}…`
}
