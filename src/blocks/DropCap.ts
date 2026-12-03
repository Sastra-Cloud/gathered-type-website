import type { Block } from 'payload'

// Lexical block representing the WordPress [dropcap]X[/dropcap] shortcode.
// Used both by the rich-text editor and by the WP migration importer to
// preserve the legacy stylised "first letter" treatment of older articles.
export const DropCap: Block = {
  slug: 'dropCap',
  labels: { singular: 'Drop Cap', plural: 'Drop Caps' },
  fields: [
    {
      name: 'character',
      type: 'text',
      required: true,
      // Loosened from 6 to 32 chars to fit Khmer drop-caps: a single Khmer
      // "letter" can take 3-4 codepoints (consonant + subscript + vowel),
      // and migrated WordPress posts also used [dropcap]…[/dropcap] on short
      // words (e.g. "ខ្មែរយើង"), not just single letters.
      maxLength: 32,
      admin: {
        description: 'One letter, numeral, or short word — rendered large at the start of a section.',
      },
    },
  ],
}
