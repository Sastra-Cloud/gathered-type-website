import { getSiteIdentity } from '@/lib/get-site-identity'
import {
  type DefaultNodeTypes,
  type SerializedBlockNode,
  type SerializedInlineBlockNode,
} from '@payloadcms/richtext-lexical'
import { type JSXConvertersFunction, RichText } from '@payloadcms/richtext-lexical/react'
import type { ReactNode } from 'react'

import { mediaSrcSet } from '@/lib/content'
import { splitForNewsletter } from '@/lib/newsletter-placement'
import { GhostNewsletter } from '@/components/ghost-newsletter'

// Responsive ladder for in-article body images. These are the proportional
// (uncropped) width-only variants defined in src/collections/Media.ts — ascending
// widths sharing each image's native aspect ratio, so width/height stays correct
// (no CLS). mediaSrcSet() emits only the rungs that exist for a given image and
// falls back to the original when none do (small images / un-backfilled media).
const BODY_IMAGE_RUNGS = [
  { size: 'bodySm', width: 480 },
  { size: 'bodyMd', width: 800 },
  { size: 'bodyLg', width: 1200 },
]
// Body images sit in the same content shell as the hero figure, so this mirrors
// the hero's `sizes` (see src/app/(frontend)/[slug]/page.tsx).
const BODY_IMAGE_SIZES =
  '(min-width: 1920px) 940px, (min-width: 1536px) 880px, (min-width: 1280px) 800px, (min-width: 1024px) 760px, calc(100vw - 24px)'

// Lexical text-format bitmask values from `lexical/LexicalConstants`.
const IS_BOLD = 1
const IS_ITALIC = 1 << 1
const IS_STRIKETHROUGH = 1 << 2
const IS_UNDERLINE = 1 << 3
const IS_CODE = 1 << 4
const IS_SUBSCRIPT = 1 << 5
const IS_SUPERSCRIPT = 1 << 6

function renderTextWithKhmerQuotes(text: string): ReactNode {
  if (!text.includes('«') && !text.includes('»')) return text
  const parts = text.split(/([«»])/g)
  return parts.map((part, i) =>
    part === '«' || part === '»' ? (
      <span key={i} className="khmer-quote">
        {part}
      </span>
    ) : (
      part
    ),
  )
}

function applyTextFormat(node: ReactNode, format: number): ReactNode {
  if (format & IS_CODE) node = <code>{node}</code>
  if (format & IS_BOLD) node = <strong>{node}</strong>
  if (format & IS_ITALIC) node = <em>{node}</em>
  if (format & IS_STRIKETHROUGH) node = <s>{node}</s>
  if (format & IS_UNDERLINE) node = <u>{node}</u>
  if (format & IS_SUBSCRIPT) node = <sub>{node}</sub>
  if (format & IS_SUPERSCRIPT) node = <sup>{node}</sup>
  return node
}

type DropCapBlockFields = { blockType: 'dropCap'; character: string }
type VideoEmbedBlockFields = {
  blockType: 'videoEmbed'
  provider: 'youtube' | 'vimeo' | 'facebook' | 'other'
  url: string
  videoId?: string
  caption?: string
}
type BibleVerseBlockFields = {
  blockType: 'bibleVerse'
  reference: string
  passage?: string
}
type AnyBlockNode = SerializedBlockNode<DropCapBlockFields | VideoEmbedBlockFields>
type AnyInlineBlockNode = SerializedInlineBlockNode<BibleVerseBlockFields>
type ContentNode = DefaultNodeTypes | AnyBlockNode | AnyInlineBlockNode

function bibleGatewayHref(passage: string): string {
  return `https://www.biblegateway.com/passage/?search=${encodeURIComponent(passage)}&version=KHOV`
}

// Resolve an upload node's `value` (a populated media doc or a bare id) to its id.
function uploadValueId(value: unknown): number | string | null {
  if (typeof value === 'number' || typeof value === 'string') return value
  if (value && typeof value === 'object' && 'id' in value) {
    const id = (value as { id?: unknown }).id
    if (typeof id === 'number' || typeof id === 'string') return id
  }
  return null
}

// First upload (image) node in document order — used to lift it out of lazy
// loading when it's the page's likely LCP (a post with no hero media).
function findFirstUploadId(node: unknown): number | string | null {
  if (!node || typeof node !== 'object') return null
  const n = node as { type?: string; value?: unknown; children?: unknown[] }
  if (n.type === 'upload') {
    const id = uploadValueId(n.value)
    if (id != null) return id
  }
  if (Array.isArray(n.children)) {
    for (const child of n.children) {
      const found = findFirstUploadId(child)
      if (found != null) return found
    }
  }
  return null
}

// Factory so the upload converter knows which image to load eagerly. `eagerId`
// is null unless the caller (the post page) determined there's no hero above the
// body — in which case the first body image is the LCP candidate.
const makeConverters =
  (eagerId: number | string | null): JSXConvertersFunction<ContentNode> =>
  ({ defaultConverters }) => ({
    ...defaultConverters,
    text: ({ node }) => {
      const text = typeof node.text === 'string' ? node.text : ''
      return applyTextFormat(renderTextWithKhmerQuotes(text), node.format ?? 0)
    },
    // Render inline uploads at their native size — the default converter emits
    // a <picture> with a <source media="(max-width: 1920px)"> pointing at the
    // 1920×1080 cropped variant, which means most viewports get a cropped
    // image. For body images we want the full uncropped original.
    // Authors can attach a `caption` per upload via the rich-text upload modal;
    // when present we render a <figure> with a <figcaption> below the image.
    upload: ({ node }) => {
      type UploadDoc = {
        url?: string
        filename?: string
        mimeType?: string
        width?: number
        height?: number
        alt?: string
        // Populated via Media `defaultPopulate` (sizes: true) at depth 2 — the
        // pre-generated R2 variants mediaSrcSet() reads to build the srcset.
        sizes?: Record<string, { url?: string | null; width?: number | null; height?: number | null }>
      }
      const value = (node as { value?: UploadDoc | number | string }).value
      if (!value || typeof value !== 'object') return null
      const doc = value as UploadDoc
      const url = doc.url
      if (!url) return null
      const fields = (node as { fields?: { alt?: string; caption?: string } }).fields
      const alt = fields?.alt || doc.alt || ''
      const caption = fields?.caption || ''

      if (doc.mimeType && !doc.mimeType.startsWith('image')) {
        return (
          <a href={url} rel="noopener noreferrer">
            {doc.filename || url}
          </a>
        )
      }

      const isEager = eagerId != null && uploadValueId(value) === eagerId
      // Serve a responsive ladder from the R2 variants instead of the full-res
      // original (often 600KB+). Falls back to the original src/dims when no
      // proportional variant exists (small image, or media not yet backfilled).
      const responsive = mediaSrcSet(doc, BODY_IMAGE_RUNGS)
      const img = (
        <img
          src={responsive?.src ?? url}
          srcSet={responsive?.srcSet}
          sizes={responsive?.srcSet ? BODY_IMAGE_SIZES : undefined}
          alt={alt}
          width={responsive?.width ?? doc.width}
          height={responsive?.height ?? doc.height}
          loading={isEager ? 'eager' : 'lazy'}
          fetchPriority={isEager ? 'high' : undefined}
          decoding="async"
          style={{ maxWidth: '100%', height: 'auto' }}
        />
      )

      if (caption) {
        return (
          <figure className="image-with-caption">
            {img}
            <figcaption>{caption}</figcaption>
          </figure>
        )
      }
      return img
    },
    blocks: {
      dropCap: ({ node }) => {
        const fields = node.fields as DropCapBlockFields
        return <span className="dropcap">{fields.character}</span>
      },
      videoEmbed: ({ node }) => {
        const fields = node.fields as VideoEmbedBlockFields
        let src: string | null = null
        if (fields.provider === 'youtube' && fields.videoId) {
          src = `https://www.youtube.com/embed/${fields.videoId}`
        } else if (fields.provider === 'vimeo' && fields.videoId) {
          src = `https://player.vimeo.com/video/${fields.videoId}`
        }
        if (!src) {
          return (
            <p>
              <a href={fields.url} target="_blank" rel="noopener noreferrer">
                {fields.url}
              </a>
            </p>
          )
        }
        return (
          <figure className="video-embed">
            <div
              style={{
                position: 'relative',
                paddingBottom: '56.25%',
                height: 0,
                overflow: 'hidden',
              }}
            >
              <iframe
                src={src}
                title="Embedded video"
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                allowFullScreen
                style={{
                  position: 'absolute',
                  top: 0,
                  left: 0,
                  width: '100%',
                  height: '100%',
                  border: 0,
                }}
              />
            </div>
            {fields.caption ? <figcaption>{fields.caption}</figcaption> : null}
          </figure>
        )
      },
    },
    inlineBlocks: {
      bibleVerse: ({ node }) => {
        const fields = node.fields as BibleVerseBlockFields
        const target = fields.passage || fields.reference
        return (
          <a
            className="bible-ref"
            href={bibleGatewayHref(target)}
            target="_blank"
            rel="noopener noreferrer"
          >
            {fields.reference}
          </a>
        )
      },
    },
  })

export async function PostContent({
  data,
  eagerFirstImage = false,
  withNewsletter = false,
}: {
  data: unknown
  eagerFirstImage?: boolean
  withNewsletter?: boolean
}) {
  const eagerId = eagerFirstImage
    ? findFirstUploadId((data as { root?: unknown } | null)?.root)
    : null
  const brand = withNewsletter ? await getSiteIdentity() : null
  const split = brand?.showNewsletter ? splitForNewsletter(data) : null
  if (split && brand) return (
    <>
      <RichText data={split.before as never} converters={makeConverters(eagerId)} />
      <GhostNewsletter variant="inline" siteName={brand.localName} />
      <RichText
        className="payload-richtext article-continuation"
        data={split.after as never}
        converters={makeConverters(eagerId)}
      />
    </>
  )
  return <RichText data={data as never} converters={makeConverters(eagerId)} />
}
