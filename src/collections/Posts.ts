import { contentLocale } from '../i18n/locale'
import { createServerFeature, FixedToolbarFeature, lexicalEditor } from '@payloadcms/richtext-lexical'
import type { CollectionConfig, PayloadRequest } from 'payload'

import { authenticatedOrPublished } from '../access/authenticatedOrPublished'
import { editorAdminFieldAccess, editorsAndAdmins } from '../access/roles'
import { legacyField } from '../fields/legacy'
import { excerptFromContent } from '../lib/excerpt'
import { SCHEDULE_INTERVAL_MINUTES, snapToHalfHour } from '../lib/post-schedule'
import { previewPath } from '../lib/preview'
import { revalidatePostPaths } from '../lib/revalidate'
import {
  PUBLISH_SCHEDULED_POST_TASK,
  SCHEDULED_POST_QUEUE,
  type PublishScheduledPostInput,
} from '../lib/tasks/publishScheduledPost'
import { GENERATE_SHARE_IMAGE_TASK, SOCIAL_QUEUE } from '../lib/share-image/constants'
import { queueSocialPublish } from '../lib/tasks/socialPublish'
import { captureSocialPublishState, wasPublishedBeforeSave } from '../lib/social/publicationState'
import { postSearchField } from '../fields/postSearch'
import { postEditorSections, postEditorTabsClass } from '../lib/post-editor-sections'
import { slugField } from '../fields/slug'
import { generateKhmerGeoDescription } from '../lib/admin-ai/openrouter'

function normalizeDate(value: unknown) {
  if (typeof value !== 'string' && !(value instanceof Date)) return null
  const time = new Date(value).getTime()
  return Number.isFinite(time) ? new Date(time).toISOString() : null
}

function defaultPublishedAt() {
  return new Date().toISOString()
}

// Normalize a relationship value (populated object or raw id) to its id.
function relId(value: unknown): number | string | null {
  if (value && typeof value === 'object' && 'id' in value) {
    return (value as { id?: number | string }).id ?? null
  }
  return (value as number | string | null | undefined) ?? null
}

function isFutureDate(value: unknown) {
  const normalized = normalizeDate(value)
  return Boolean(normalized && new Date(normalized).getTime() > Date.now())
}

function isScheduledPost(
  doc: { _status?: unknown; scheduledPublishAt?: unknown } | null | undefined,
) {
  return doc?._status === 'draft' && isFutureDate(doc.scheduledPublishAt)
}

function scheduledPostConcurrencyKey(id: number | string) {
  return `post:${id}`
}

async function queueScheduledPost({
  doc,
  req,
}: {
  doc: { id: number | string; scheduledPublishAt?: unknown }
  req: PayloadRequest
}) {
  const publishedAt = normalizeDate(doc.scheduledPublishAt)
  const docId = typeof doc.id === 'number' ? doc.id : Number(doc.id)

  if (!publishedAt || !Number.isFinite(docId)) return

  const queue = req.payload.jobs.queue as (args: {
    input: PublishScheduledPostInput
    queue: string
    task: typeof PUBLISH_SCHEDULED_POST_TASK
    waitUntil: Date
  }) => Promise<unknown>

  await queue({
    input: {
      docId,
      expectedPublishedAt: publishedAt,
    },
    queue: SCHEDULED_POST_QUEUE,
    task: PUBLISH_SCHEDULED_POST_TASK,
    waitUntil: new Date(publishedAt),
  })
}

async function cancelScheduledPostJobs({
  doc,
  req,
}: {
  doc: { id: number | string }
  req: PayloadRequest
}) {
  await req.payload.jobs.cancel({
    queue: SCHEDULED_POST_QUEUE,
    where: {
      and: [
        { taskSlug: { equals: PUBLISH_SCHEDULED_POST_TASK } },
        { concurrencyKey: { equals: scheduledPostConcurrencyKey(doc.id) } },
      ],
    },
  })
}

function richTextToPlainText(value: unknown): string {
  if (!value) return ''

  if (typeof value === 'string') return value

  if (Array.isArray(value)) {
    return value.map(richTextToPlainText).join(' ')
  }

  if (typeof value === 'object') {
    return Object.values(value)
      .map(richTextToPlainText)
      .join(' ')
  }

  return ''
}

function estimateReadingTime(content: unknown) {
  const text = richTextToPlainText(content).replace(/\s+/g, ' ').trim()
  if (!text) return undefined

  if (contentLocale.language !== 'km') {
    const segmenter = new Intl.Segmenter(contentLocale.tag, { granularity: 'word' })
    const words = [...segmenter.segment(text)].filter((segment) => segment.isWordLike).length
    return Math.max(1, Math.ceil(words / 220))
  }

  // Khmer text is not always space-delimited, so blend word and character heuristics.
  const wordCount = text.split(/\s+/).filter(Boolean).length
  const characterEstimate = Math.ceil(text.length / 850)
  const wordEstimate = Math.ceil(wordCount / 220)

  return Math.max(1, Math.max(characterEstimate, wordEstimate))
}

const ArticleEditorLabels = createServerFeature({
  key: 'articleEditorLabels',
  feature: { ClientFeature: '/components/admin/ArticleEditorLabels#ArticleEditorLabelsFeature' },
})

export const Posts: CollectionConfig = {
  slug: 'posts',
  admin: {
    useAsTitle: 'title',
    defaultColumns: ['title', 'authors', 'publishedAt', '_status'],
    components: {
      edit: {
        PublishButton: '/components/admin/SchedulePublishButton#SchedulePublishButton',
      },
    },
    preview: (doc) => previewPath(doc, 'posts'),
  },
  defaultSort: '-publishedAt',
  access: {
    read: authenticatedOrPublished,
    create: editorsAndAdmins,
    update: editorsAndAdmins,
    delete: editorsAndAdmins,
  },
  versions: {
    drafts: {
      autosave: { interval: 800, showSaveDraftButton: true },
    },
    maxPerDoc: 25,
  },
  trash: true,
  defaultPopulate: {
    authors: true,
    categories: true,
    featuredImage: true,
    publishedAt: true,
    slug: true,
    title: true,
  },
  indexes: [
    { fields: ['_status', 'publishedAt'] },
    { fields: ['_status', 'slug'] },
  ],
  fields: [
    {
      name: 'postEditorGuide',
      type: 'ui',
      admin: { components: { Field: '/components/admin/PostEditorGuide#PostEditorGuide' } },
    },
    slugField('title'),
    {
      type: 'tabs',
      admin: { className: postEditorTabsClass },
      tabs: [
        {
          label: postEditorSections[0].label,
          fields: [
            {
              name: 'title',
              type: 'text',
              required: true,
              index: true,
              admin: { className: 'post-title-field', placeholder: 'Enter the post title' },
            },
            {
              name: 'content',
              type: 'richText',
              label: 'Article',
              required: true,
              editor: lexicalEditor({
                admin: { placeholder: 'Start writing your article…' },
                features: ({ rootFeatures }) => [
                  ...rootFeatures,
                  FixedToolbarFeature(),
                  ArticleEditorLabels(),
                ],
              }),
              admin: {
                className: 'post-body-field',
                description: 'Use the toolbar to format text or add a link, image, or video.',
              },
            },
            {
              name: 'subtitle',
              type: 'text',
              label: 'Subtitle',
              admin: { placeholder: 'Optional', description: 'A line that appears below the title.' },
            },
            {
              name: 'excerpt',
              type: 'textarea',
              label: 'Short summary',
              admin: { description: 'Shown on post cards. Leave blank to use the start of the article.' },
            },
          ],
        },
        {
          label: postEditorSections[1].label,
          fields: [
            {
              name: 'featuredImage',
              label: 'Cover image',
              type: 'upload',
              relationTo: 'media',
              admin: { description: 'This image appears at the top of the post and on post cards.' },
            },
            {
              name: 'imageCredit',
              label: 'Image credit',
              type: 'text',
              admin: { description: 'Name the person or source that provided the cover image.' },
            },
            {
              name: 'downloads',
              label: 'Downloads',
              type: 'join',
              collection: 'post-downloads',
              on: 'post',
              access: { read: editorAdminFieldAccess },
              admin: { description: 'Use Add new to choose a file and enter the text for its download button.' },
            },
            {
              type: 'collapsible',
              label: 'Video, gallery, or link',
              admin: { initCollapsed: true },
              fields: [
                {
                  name: 'postFormat',
                  label: 'Post type',
                  type: 'select',
                  defaultValue: 'standard',
                  index: true,
                  admin: {
                    description:
                      'Choose Article for a regular post. Video, Gallery, and Link show more options.',
                  },
                  options: [
                    { label: 'Article', value: 'standard' },
                    { label: 'Link', value: 'link' },
                    { label: 'Video', value: 'video' },
                    { label: 'Gallery', value: 'gallery' },
                    { label: 'Quote', value: 'quote' },
                    { label: 'Audio', value: 'audio' },
                    { label: 'Image', value: 'image' },
                    { label: 'Aside', value: 'aside' },
                    { label: 'Status', value: 'status' },
                    { label: 'Chat', value: 'chat' },
                  ],
                },
                {
                  name: 'featuredVideo',
                  label: 'Video at the top of the post',
                  type: 'group',
                  admin: {
                    condition: (_data, siblingData) => {
                      const sib = siblingData as {
                        postFormat?: string
                        featuredVideo?: { url?: string }
                      }
                      return sib?.postFormat === 'video' || Boolean(sib?.featuredVideo?.url)
                    },
                  },
                  fields: [
                    {
                      name: 'provider',
                      type: 'select',
                      options: [
                        { label: 'YouTube', value: 'youtube' },
                        { label: 'Vimeo', value: 'vimeo' },
                        { label: 'Facebook', value: 'facebook' },
                        { label: 'Other', value: 'other' },
                      ],
                    },
                    {
                      name: 'url',
                      label: 'Video link',
                      type: 'text',
                      admin: {
                        description:
                          'Paste a YouTube or Vimeo link.',
                      },
                    },
                    { name: 'embedCode', type: 'textarea', admin: { hidden: true } },
                    { name: 'posterImage', type: 'upload', relationTo: 'media', admin: { hidden: true } },
                    { name: 'transcript', type: 'textarea', admin: { hidden: true } },
                  ],
                },
                {
                  name: 'gallery',
                  label: 'Gallery images',
                  type: 'relationship',
                  relationTo: 'media',
                  hasMany: true,
                  maxDepth: 0,
                  admin: {
                    isSortable: true,
                    description: 'Choose images. Drag them to change their order.',
                    condition: (_data, siblingData) => {
                      const sib = siblingData as { postFormat?: string; gallery?: unknown[] }
                      return (
                        sib?.postFormat === 'gallery' ||
                        (Array.isArray(sib?.gallery) && sib.gallery.length > 0)
                      )
                    },
                  },
                },
                {
                  name: 'externalUrl',
                  label: 'Link to another site',
                  type: 'group',
                  admin: {
                    condition: (_data, siblingData) => {
                      const sib = siblingData as {
                        postFormat?: string
                        externalUrl?: { url?: string }
                      }
                      return sib?.postFormat === 'link' || Boolean(sib?.externalUrl?.url)
                    },
                  },
                  fields: [
                    { name: 'url', type: 'text', label: 'Website address' },
                    { name: 'displayDomain', type: 'text' },
                    { name: 'ctaLabel', type: 'text', label: 'Button text' },
                    { name: 'openInNewTab', type: 'checkbox', defaultValue: true },
                    { name: 'nofollow', type: 'checkbox', defaultValue: true },
                  ],
                },
              ],
            },
          ],
        },
        {
          label: postEditorSections[2].label,
          fields: [
            {
              name: 'authors',
              type: 'relationship',
              relationTo: 'users',
              hasMany: true,
              admin: { description: 'Choose the people whose names should appear on the post.' },
            },
            {
              name: 'categories',
              admin: { description: 'Choose the main topics for this post.' },
              type: 'relationship',
              relationTo: 'categories',
              hasMany: true,
              index: true,
            },
            {
              name: 'tags',
              type: 'relationship',
              relationTo: 'tags',
              hasMany: true,
              index: true,
              admin: {
                description: 'Add words that help readers find related posts.',
                components: {
                  Field: '/components/admin/InlineTagsField#InlineTagsField',
                },
              },
            },
            {
              type: 'collapsible',
              label: 'Where this post appears on the site',
              admin: { initCollapsed: true },
              fields: [
                {
                  name: 'flags',
                  type: 'group',
                  fields: [
                    {
                      name: 'isFeatured',
                      type: 'checkbox',
                      defaultValue: false,
                      index: true,
                      label: 'Featured',
                      admin: { description: 'Show this post in the featured area on the home page.' },
                    },
                    {
                      name: 'isHot',
                      type: 'checkbox',
                      defaultValue: false,
                      index: true,
                      label: 'Hot',
                      admin: { description: 'Add this post to Hot posts.' },
                    },
                    {
                      name: 'isPopular',
                      type: 'checkbox',
                      defaultValue: false,
                      index: true,
                      label: 'Popular',
                      admin: { description: 'Add this post to Popular posts.' },
                    },
                    {
                      name: 'isTrending',
                      type: 'checkbox',
                      defaultValue: false,
                      index: true,
                      label: 'Trending',
                      admin: {
                        description:
                          "Add this post to Trending posts and make it eligible for Don’t Miss.",
                      },
                    },
                  ],
                },
              ],
            },
          ],
        },
        {
          label: postEditorSections[3].label,
          fields: [
            postSearchField,
            {
              name: 'social',
              label: 'Social sharing',
              type: 'group',
              admin: {
                description:
                  'The site prepares a share image and sends the post to Facebook and Telegram after publication.',
              },
              fields: [
                {
                  name: 'shareImage',
                  type: 'upload',
                  relationTo: 'media',
                  admin: {
                    readOnly: true,
                    description:
                      'The site makes this image when you publish. Use Regenerate to make it again.',
                    components: {
                      Field: '/components/admin/ShareImagePreview#ShareImagePreview',
                    },
                  },
                },
                {
                  name: 'shareImageHash',
                  type: 'text',
                  admin: { hidden: true },
                },
                {
                  name: 'facebookEnabled',
                  type: 'checkbox',
                  defaultValue: true,
                  label: 'Share to Facebook when published',
                  admin: { hidden: true },
                },
                {
                  name: 'twitterEnabled',
                  type: 'checkbox',
                  defaultValue: true,
                  label: 'Share to X (Twitter) when published',
                  admin: { hidden: true },
                },
                {
                  name: 'instagramEnabled',
                  type: 'checkbox',
                  defaultValue: true,
                  label: 'Share to Instagram when published',
                  admin: { hidden: true },
                },
                {
                  name: 'excludeFromEvergreen',
                  type: 'checkbox',
                  defaultValue: false,
                  index: true,
                  label: 'Skip automatic re-sharing',
                  admin: {
                    description:
                      "Keep this post out of future automatic shares. The first share still goes out.",
                  },
                },
                {
                  name: 'caption',
                  label: 'Social caption',
                  type: 'textarea',
                  admin: {
                    description:
                      'Leave blank to use the title and short summary. The site adds the link.',
                  },
                },
                {
                  name: 'results',
                  type: 'json',
                  admin: {
                    readOnly: true,
                    description: 'See where the post was shared.',
                    components: {
                      Field: '/components/admin/SocialResults#SocialResults',
                    },
                  },
                },
              ],
            },
          ],
        },
        {
          label: postEditorSections[4].label,
          fields: [
            {
              name: 'publishedAt',
              label: 'Publish date and time',
              type: 'date',
              defaultValue: defaultPublishedAt,
              index: true,
              admin: {
                date: {
                  displayFormat: 'MMM d, yyyy h:mm a',
                  pickerAppearance: 'dayAndTime',
                  timeIntervals: SCHEDULE_INTERVAL_MINUTES,
                },
                components: {
                  Description: '/components/admin/PublishedAtDescription#PublishedAtDescription',
                },
              },
            },
            {
              name: 'postPublishReview',
              type: 'ui',
              admin: { components: { Field: '/components/admin/PostEditorGuide#PostPublishReview' } },
            },
          ],
        },
      ],
    },
    {
      name: 'geoDescription',
      label: contentLocale.language === 'km' ? 'AI answer summary' : 'Answer summary',
      type: 'textarea',
      admin: { hidden: contentLocale.language === 'km' },
    },
    {
      name: 'layout',
      type: 'group',
      admin: { hidden: true },
      fields: [
        {
          name: 'layoutVariant',
          type: 'select',
          defaultValue: 'default',
          options: [
            { label: 'Default', value: 'default' },
            { label: 'Classic', value: 'classic' },
            { label: 'Wide', value: 'wide' },
            { label: 'No Sidebar', value: 'no-sidebar' },
          ],
        },
        {
          name: 'featuredMediaStyle',
          type: 'select',
          defaultValue: 'standard',
          options: [
            { label: 'Standard', value: 'standard' },
            { label: 'Wide', value: 'wide' },
            { label: 'Hidden', value: 'hidden' },
          ],
        },
        { name: 'showSidebar', type: 'checkbox', defaultValue: true },
        { name: 'showEngagement', type: 'checkbox', defaultValue: true },
      ],
    },
    {
      name: 'readingTime',
      type: 'number',
      min: 1,
      admin: {
        position: 'sidebar',
        readOnly: true,
        condition: (data) => typeof data?.readingTime === 'number',
        description: 'Estimated minutes to read the article.',
      },
    },
    {
      name: 'scheduledPublishAt',
      type: 'date',
      index: true,
      admin: {
        hidden: true,
      },
    },
    legacyField,
  ],
  hooks: {
    beforeChange: [
      async ({ context, data, operation, originalDoc }) => {
        if (operation === 'create' || operation === 'update') {
          if (data?._status === 'published') {
            const requestedPublishedAt = normalizeDate(data.publishedAt) ?? new Date().toISOString()
            const requestedTime = new Date(requestedPublishedAt).getTime()

            if (requestedTime > Date.now()) {
              const snapped = snapToHalfHour(new Date(requestedPublishedAt))
              data.publishedAt = snapped.toISOString()
              data.scheduledPublishAt = snapped.toISOString()
              context.schedulePublishRequested = true
              data._status = 'draft'
            } else {
              data.publishedAt = requestedPublishedAt
              data.scheduledPublishAt = null
            }
          } else if (isScheduledPost(originalDoc)) {
            const requestedPublishedAt = normalizeDate(data?.publishedAt)

            if (requestedPublishedAt && new Date(requestedPublishedAt).getTime() > Date.now()) {
              const snapped = snapToHalfHour(new Date(requestedPublishedAt))
              data.publishedAt = snapped.toISOString()
              data.scheduledPublishAt = snapped.toISOString()
            } else if ('publishedAt' in (data || {})) {
              data.scheduledPublishAt = null
            }
          }

          const readingTime = estimateReadingTime(data?.content ?? originalDoc?.content)
          if (readingTime) {
            data.readingTime = readingTime
          }

          // Auto-fill the excerpt from the article body when the author
          // left it blank. Excerpts feed the public meta description, the
          // OG share card, and the post-card subtitle in feeds — letting
          // them stay empty means Google scrapes whatever sentence it
          // wants from the body, which is rarely the strongest.
          const incomingExcerpt =
            typeof data?.excerpt === 'string' ? data.excerpt.trim() : ''
          if (!incomingExcerpt) {
            const sourceContent = data?.content ?? originalDoc?.content
            const generated = excerptFromContent(sourceContent)
            if (generated) {
              data.excerpt = generated
            }
          }

          const incomingGeoDescription =
            typeof data?.geoDescription === 'string' ? data.geoDescription.trim() : ''
          if (
            contentLocale.language === 'km' &&
            !incomingGeoDescription &&
            data?._status === 'published' &&
            !context.fromMigration
          ) {
            try {
              const generated = await generateKhmerGeoDescription({
                content: data?.content ?? originalDoc?.content,
                excerpt: data?.excerpt ?? originalDoc?.excerpt,
                title: data?.title ?? originalDoc?.title,
              })
              if (generated) {
                data.geoDescription = generated
              }
            } catch {
              // Publishing should not fail just because an optional AI summary failed.
            }
          }
        }
        return data
      },
      captureSocialPublishState,
    ],
    afterChange: [
      async ({ context, doc, previousDoc, req }) => {
        const touchesPublic = doc?._status === 'published' || previousDoc?._status === 'published'
        if (touchesPublic && !context.skipRevalidate && !context.fromMigration) {
          revalidatePostPaths(doc)
        }

        // Skip on internal writes from our own jobs (share-image link, social
        // results) so they never re-trigger scheduling or re-enqueue posting.
        if (
          context.fromMigration ||
          context.fromScheduler ||
          context.fromShareImage ||
          context.fromSocialPublish
        )
          return

        const isScheduled = isScheduledPost(doc)
        const wasScheduled = isScheduledPost(previousDoc)
        const scheduleChanged =
          normalizeDate(doc.scheduledPublishAt) !== normalizeDate(previousDoc?.scheduledPublishAt)

        if (isScheduled && (context.schedulePublishRequested || (wasScheduled && scheduleChanged))) {
          await queueScheduledPost({ doc, req })
        }

        if (!isScheduled && wasScheduled) {
          await cancelScheduledPostJobs({ doc, req })
        }

        // Share-image generation + social auto-posting.
        const docId = typeof doc?.id === 'number' ? doc.id : Number(doc?.id)
        if (!Number.isFinite(docId)) return

        const isPublished = doc?._status === 'published'
        const wasPublished = wasPublishedBeforeSave({ context, docId, previousDoc })

        if (isPublished && !wasPublished) {
          // Publish transition → send to Make. socialPublish also ensures the
          // share image exists first, so there's no image race.
          await queueSocialPublish({ docId, req })
        } else if (isPublished) {
          // Edit of an already-published post: refresh the share image if the
          // title or featured image changed (or none exists yet). The job's hash
          // check + `supersedes` collapse duplicate/autosave enqueues; no reposting.
          const featuredChanged = relId(doc?.featuredImage) !== relId(previousDoc?.featuredImage)
          const titleChanged = doc?.title !== previousDoc?.title
          const social = (doc?.social ?? {}) as { shareImage?: unknown }
          if (titleChanged || featuredChanged || !social.shareImage) {
            await req.payload.jobs.queue({
              task: GENERATE_SHARE_IMAGE_TASK,
              queue: SOCIAL_QUEUE,
              input: { docId },
            })
          }
        }
      },
    ],
    afterDelete: [
      ({ context, doc }) => {
        if (context.skipRevalidate || context.fromMigration) return
        revalidatePostPaths(doc)
      },
    ],
  },
}
