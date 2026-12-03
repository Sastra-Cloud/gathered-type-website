import type { CollectionConfig } from 'payload'

import { anyone } from '../access/anyone'
import { editorsAndAdmins } from '../access/roles'
import { legacyField } from '../fields/legacy'
import { slugField } from '../fields/slug'
import { revalidateTagPaths } from '../lib/revalidate'

export const Tags: CollectionConfig = {
  slug: 'tags',
  admin: {
    useAsTitle: 'name',
    defaultColumns: ['name', 'slug'],
    description: 'Editorial tags used for topical discovery and tag archive pages.',
  },
  defaultSort: 'name',
  defaultPopulate: {
    name: true,
    slug: true,
  },
  access: {
    read: anyone,
    create: editorsAndAdmins,
    update: editorsAndAdmins,
    delete: editorsAndAdmins,
  },
  hooks: {
    afterChange: [
      ({ context, doc }) => {
        if (context.skipRevalidate || context.fromMigration) return
        revalidateTagPaths(doc)
      },
    ],
    afterDelete: [
      ({ context, doc }) => {
        if (context.skipRevalidate || context.fromMigration) return
        revalidateTagPaths(doc)
      },
    ],
  },
  fields: [
    { name: 'name', type: 'text', required: true },
    slugField('name'),
    { name: 'description', type: 'textarea' },
    { name: 'image', type: 'upload', relationTo: 'media' },
    {
      name: 'featuredPosts',
      type: 'relationship',
      relationTo: 'posts',
      hasMany: true,
      maxDepth: 0,
      admin: { isSortable: true },
    },
    {
      name: 'layout',
      type: 'select',
      options: [
        { label: 'Default', value: 'default' },
        { label: 'Grid', value: 'grid' },
        { label: 'List', value: 'list' },
        { label: 'Sidebar', value: 'sidebar' },
      ],
    },
    legacyField,
  ],
}
