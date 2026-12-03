import type { CollectionConfig } from 'payload'

import { authenticatedOrPublished } from '../access/authenticatedOrPublished'
import { editorsAndAdmins } from '../access/roles'
import { legacyField } from '../fields/legacy'
import { previewPath } from '../lib/preview'
import { revalidatePagePaths } from '../lib/revalidate'
import { slugField } from '../fields/slug'

export const Pages: CollectionConfig = {
  slug: 'pages',
  admin: {
    useAsTitle: 'title',
    defaultColumns: ['title', 'slug', '_status'],
    description: 'Standalone pages (About, Contact, etc.) — evergreen content outside the article feed.',
    preview: (doc) => previewPath(doc, 'pages'),
  },
  defaultPopulate: {
    slug: true,
    title: true,
  },
  access: {
    read: authenticatedOrPublished,
    create: editorsAndAdmins,
    update: editorsAndAdmins,
    delete: editorsAndAdmins,
  },
  versions: {
    drafts: {
      autosave: { interval: 800 },
    },
    maxPerDoc: 25,
  },
  trash: true,
  fields: [
    { name: 'title', type: 'text', required: true },
    slugField('title'),
    { name: 'content', type: 'richText' },
    legacyField,
  ],
  hooks: {
    afterChange: [
      ({ context, doc, previousDoc }) => {
        if (context.skipRevalidate || context.fromMigration) return
        const touchesPublic = doc?._status === 'published' || previousDoc?._status === 'published'
        if (!touchesPublic) return
        revalidatePagePaths(doc)
      },
    ],
    afterDelete: [
      ({ context, doc }) => {
        if (context.skipRevalidate || context.fromMigration) return
        revalidatePagePaths(doc)
      },
    ],
  },
}
