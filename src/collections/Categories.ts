import type { CollectionConfig } from 'payload'

import { anyone } from '../access/anyone'
import { editorsAndAdmins } from '../access/roles'
import { legacyField } from '../fields/legacy'
import { slugField } from '../fields/slug'
import { revalidateCategoryPaths } from '../lib/revalidate'

export const Categories: CollectionConfig = {
  slug: 'categories',
  admin: {
    useAsTitle: 'name',
    defaultColumns: ['name', 'slug'],
    description: 'Primary editorial categories used for navigation and archive pages.',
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
        revalidateCategoryPaths(doc)
      },
    ],
    afterDelete: [
      ({ context, doc }) => {
        if (context.skipRevalidate || context.fromMigration) return
        revalidateCategoryPaths(doc)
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
      name: 'featuredTags',
      type: 'relationship',
      relationTo: 'tags',
      hasMany: true,
      maxDepth: 0,
      admin: {
        isSortable: true,
        description:
          'Topical chips shown on the category archive. Order here controls render order. Tags with zero posts in this category are hidden.',
      },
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
    {
      name: 'showInPrimaryNav',
      type: 'checkbox',
      defaultValue: false,
      index: true,
    },
    {
      name: 'navOrder',
      type: 'number',
      index: true,
    },
    legacyField,
  ],
}
