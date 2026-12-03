import type { CollectionConfig, PayloadRequest } from 'payload'

import { editorsAndAdmins } from '../access/roles'
import { revalidateArticleDownloadPost } from '../lib/revalidate'

async function revalidateDownloadPosts(req: PayloadRequest, postIds: unknown[]) {
  for (const id of new Set(postIds)) {
    if (typeof id !== 'number') continue
    const post = await req.payload.findByID({
      collection: 'posts',
      id,
      depth: 0,
      select: { slug: true },
      req,
      disableErrors: true,
    })
    if (post?.slug) revalidateArticleDownloadPost(post.slug)
  }
}

export const PostDownloads: CollectionConfig = {
  slug: 'post-downloads',
  labels: { singular: 'Post Download', plural: 'Post Downloads' },
  admin: {
    group: 'Content',
    useAsTitle: 'label',
    defaultColumns: ['label', 'post', 'file', 'downloadsImported', 'downloadsLive'],
  },
  access: {
    read: editorsAndAdmins,
    create: editorsAndAdmins,
    update: editorsAndAdmins,
    delete: editorsAndAdmins,
  },
  indexes: [{ fields: ['post', 'file'], unique: true }],
  fields: [
    { name: 'post', type: 'relationship', relationTo: 'posts', required: true, maxDepth: 0 },
    { name: 'file', type: 'upload', relationTo: 'media', required: true, maxDepth: 0 },
    {
      name: 'label',
      type: 'text',
      required: true,
      admin: { description: 'File title to display on the article download button.' },
    },
    ...['downloadsImported', 'downloadsLive'].map((name) => ({
      name,
      type: 'number' as const,
      min: 0,
      defaultValue: 0,
      admin: { readOnly: true, position: 'sidebar' as const },
      access: { create: () => false, update: () => false },
    })),
  ],
  hooks: {
    afterChange: [
      ({ doc, previousDoc, req }) => revalidateDownloadPosts(req, [doc.post, previousDoc?.post]),
    ],
    afterDelete: [({ doc, req }) => revalidateDownloadPosts(req, [doc.post])],
  },
}
