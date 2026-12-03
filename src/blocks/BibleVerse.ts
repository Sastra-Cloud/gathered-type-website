import type { Block } from 'payload'

// Inline-block representing a Bible verse reference. Authors insert it via
// the slash menu (or `+`) inside a paragraph; the WP migration produces the
// same shape from legacy `[biblegateway passage="X" display="Y"]` shortcodes.
//
// Stored as a Lexical *inline block* so it sits inside flowing prose without
// breaking the paragraph (unlike full Lexical blocks which become their own
// line).
export const BibleVerse: Block = {
  slug: 'bibleVerse',
  labels: { singular: 'Bible Verse', plural: 'Bible Verses' },
  fields: [
    {
      name: 'reference',
      type: 'text',
      required: true,
      admin: {
        description: 'Display text shown to readers, e.g. "យ៉ូហាន ៣:១៦".',
      },
    },
    {
      name: 'passage',
      type: 'text',
      admin: {
        description:
          'Canonical English passage used when linking out (e.g. "John 3:16"). Leave blank to reuse Reference.',
      },
    },
  ],
}
