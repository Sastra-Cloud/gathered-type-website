import path from 'node:path'
import type { CollectionConfig } from 'payload'

import { anyone } from '../access/anyone'
import { editorsAndAdmins } from '../access/roles'
import { legacyField } from '../fields/legacy'
import { revalidateMediaUsage } from '../lib/revalidate'

function altFromFilename(filename: unknown) {
  if (typeof filename !== 'string') return ''

  const basename = filename.split(/[\\/]/).pop() ?? ''
  const withoutExtension = basename.replace(/\.[^.]+$/, '')
  const withoutCopySuffix = withoutExtension
    .replace(/\s*\(\d+\)(?:-\d+)?$/u, '')
    .replace(/\s+copy(?:\s+\d+)?$/iu, '')
  const normalized = withoutCopySuffix.replace(/[-_]+/g, ' ').replace(/\s+/g, ' ').trim()

  if (!normalized) return ''

  return normalized.charAt(0).toLocaleUpperCase() + normalized.slice(1)
}

export const Media: CollectionConfig = {
  slug: 'media',
  admin: {
    useAsTitle: 'filename',
    defaultColumns: ['filename', 'alt', 'mimeType', 'updatedAt'],
    description:
      'Images, video, audio, and documents. Alt text is auto-filled from the filename and can be edited when needed.',
  },
  folders: true,
  defaultPopulate: {
    alt: true,
    filename: true,
    height: true,
    mimeType: true,
    // Required by the s3Storage plugin's afterRead hook so it knows which
    // R2 prefix to inject when generating public URLs for relationship
    // populates. Without this, URLs come back missing the `/media/` segment.
    prefix: true,
    sizes: true,
    url: true,
    width: true,
  },
  access: {
    read: anyone,
    create: editorsAndAdmins,
    update: editorsAndAdmins,
    delete: editorsAndAdmins,
  },
  upload: {
    ...(process.env.MEDIA_STORAGE === 'local'
      ? { staticDir: path.resolve(process.cwd(), '.local/media') }
      : {}),
    // Reject image decompression bombs before Sharp allocates enough memory to
    // destabilize the container. 40 MP still comfortably accepts normal 8K
    // editorial photography.
    constructorOptions: {
      limitInputPixels: 40_000_000,
    },
    mimeTypes: [
      'image/*',
      'video/*',
      'audio/*',
      'application/pdf',
      'application/zip',
      'application/x-zip-compressed',
      'application/epub+zip',
    ],
    // Every entry here is a full decode+resize+encode pass over the original on
    // upload, so the count directly drives per-upload memory and time (too many
    // sizes was OOM-ing the container mid-upload → 502s). This set is trimmed to
    // exactly the variants real consumers reference; adding a size is not free.
    imageSizes: [
      // Cropped 16:9 family. thumbnail = adminThumbnail + small UI; card = post
      // cards + smallest hero rung; heroLg = mid hero rung; feature = the DEFAULT
      // size for mediaUrl()/mediaDimensions() (OG image, generic renders), the
      // largest hero rung, and the share-card background fallback.
      { name: 'thumbnail', width: 160, height: 120, position: 'centre' },
      { name: 'card', width: 640, height: 360, position: 'centre' },
      { name: 'heroLg', width: 1280, height: 720, position: 'centre' },
      { name: 'feature', width: 1920, height: 1080, position: 'centre' },
      // 21:9 crop for the wide archive hero strips (home / category / tag).
      { name: 'wideCard', width: 960, height: 411, position: 'centre' },
      // Proportional (width-only, height omitted → sharp scales to preserve the
      // image's native aspect ratio) variants for in-article body images. Unlike
      // the cropped 16:9 sizes above (built for the hero/cards), body images are
      // arbitrary aspect ratios, so we must NOT crop them — only downscale. These
      // form a responsive ladder consumed by mediaSrcSet() in the rich-text upload
      // converter. `withoutEnlargement` so a small original is never upscaled (the
      // variant is simply not generated, and mediaSrcSet falls back to the original).
      { name: 'bodySm', width: 480, withoutEnlargement: true },
      { name: 'bodyMd', width: 800, withoutEnlargement: true },
      { name: 'bodyLg', width: 1200, withoutEnlargement: true },
    ],
    adminThumbnail: 'thumbnail',
    formatOptions: {
      format: 'webp',
      options: { quality: 85 },
    },
  },
  fields: [
    {
      name: 'alt',
      type: 'text',
      admin: {
        description:
          "Auto-filled from the filename if left blank. Edit it when the filename doesn't describe the image well.",
      },
    },
    { name: 'caption', type: 'textarea' },
    { name: 'credit', type: 'text' },
    legacyField,
  ],
  hooks: {
    beforeValidate: [
      ({ data, originalDoc, req }) => {
        if (typeof data?.alt === 'string' && data.alt.trim()) return data

        const uploadFilename = (req as { file?: { name?: string } }).file?.name
        const fallback = altFromFilename(uploadFilename ?? data?.filename ?? originalDoc?.filename)

        if (fallback) {
          return {
            ...data,
            alt: fallback,
          }
        }

        return data
      },
    ],
    afterChange: [
      async ({ doc, previousDoc, req, operation, context }) => {
        if (operation !== 'update') return
        if (context?.fromMigration) return
        // Only bust caches when the underlying file actually changed —
        // alt/caption tweaks don't affect the rendered HTML on listing
        // pages, so they don't need a sweep across every referencing post.
        if (doc?.filename === previousDoc?.filename) return

        const affected = await req.payload.find({
          collection: 'posts',
          where: {
            or: [
              { featuredImage: { equals: doc.id } },
              { gallery: { equals: doc.id } },
              { 'featuredVideo.posterImage': { equals: doc.id } },
            ],
          },
          depth: 0,
          limit: 100,
          select: { slug: true },
        })

        const slugs = affected.docs
          .map((post) => post.slug)
          .filter((slug): slug is string => typeof slug === 'string')

        revalidateMediaUsage(slugs)
      },
    ],
  },
}
