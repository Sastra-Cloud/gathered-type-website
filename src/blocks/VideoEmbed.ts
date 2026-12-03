import type { Block } from 'payload'

// Lexical block for embedded videos (YouTube / Vimeo / Facebook). Used both
// by the rich-text editor and by the WP migration importer to convert bare
// oEmbed URLs into structured embed nodes.
export const VideoEmbed: Block = {
  slug: 'videoEmbed',
  labels: {
    singular: 'Video Embed',
    plural: 'Video Embeds',
  },
  fields: [
    {
      name: 'url',
      type: 'text',
      required: true,
      admin: {
        description: 'Paste a YouTube or Vimeo URL — provider and ID are detected automatically.',
      },
      hooks: {
        beforeValidate: [
          ({ value, siblingData }) => {
            if (typeof value !== 'string' || !value) return value
            const parsed = parseVideoUrl(value)
            if (parsed && siblingData) {
              const sibs = siblingData as Record<string, unknown>
              sibs.provider = parsed.provider
              sibs.videoId = parsed.videoId
            }
            return value
          },
        ],
      },
    },
    {
      name: 'caption',
      type: 'text',
      admin: { description: 'Optional caption shown beneath the video.' },
    },
    // Hidden auto-derived fields. Populated by the beforeChange hook below.
    {
      name: 'provider',
      type: 'select',
      defaultValue: 'youtube',
      options: [
        { label: 'YouTube', value: 'youtube' },
        { label: 'Vimeo', value: 'vimeo' },
        { label: 'Facebook', value: 'facebook' },
        { label: 'Other', value: 'other' },
      ],
      admin: { hidden: true, readOnly: true },
    },
    {
      name: 'videoId',
      type: 'text',
      admin: { hidden: true, readOnly: true },
    },
  ],
}

// Helpers shared by the editor and the migration importer.

const YOUTUBE_RE = /(?:youtube\.com\/(?:watch\?v=|embed\/|shorts\/)|youtu\.be\/)([A-Za-z0-9_-]{6,})/
const VIMEO_RE = /vimeo\.com\/(?:video\/)?(\d+)/

export type VideoProvider = 'youtube' | 'vimeo' | 'facebook' | 'other'

export interface ParsedEmbed {
  provider: VideoProvider
  url: string
  videoId: string
}

export function parseVideoUrl(url: string): ParsedEmbed | null {
  if (!url) return null
  const yt = YOUTUBE_RE.exec(url)
  if (yt) return { provider: 'youtube', url, videoId: yt[1] }
  const vimeo = VIMEO_RE.exec(url)
  if (vimeo) return { provider: 'vimeo', url, videoId: vimeo[1] }
  if (/facebook\.com/.test(url)) return { provider: 'facebook', url, videoId: '' }
  return null
}
