import type { GlobalConfig } from 'payload'

import { anyone } from '../access/anyone'
import { editorsAndAdmins } from '../access/roles'
import { revalidateLayoutPaths } from '../lib/revalidate'

const linkFields: GlobalConfig['fields'] = [
  {
    name: 'label',
    type: 'text',
    required: true,
  },
  {
    name: 'linkType',
    type: 'select',
    defaultValue: 'custom',
    required: true,
    options: [
      { label: 'Custom URL', value: 'custom' },
      { label: 'Page', value: 'page' },
      { label: 'Category', value: 'category' },
      { label: 'Tag', value: 'tag' },
      { label: 'Post', value: 'post' },
    ],
  },
  {
    name: 'url',
    type: 'text',
    admin: {
      description: 'Used for custom URL links.',
    },
  },
  {
    name: 'page',
    type: 'relationship',
    relationTo: 'pages',
    admin: {
      condition: (_, siblingData) => siblingData?.linkType === 'page',
    },
  },
  {
    name: 'category',
    type: 'relationship',
    relationTo: 'categories',
    admin: {
      condition: (_, siblingData) => siblingData?.linkType === 'category',
    },
  },
  {
    name: 'tag',
    type: 'relationship',
    relationTo: 'tags',
    admin: {
      condition: (_, siblingData) => siblingData?.linkType === 'tag',
    },
  },
  {
    name: 'post',
    type: 'relationship',
    relationTo: 'posts',
    admin: {
      condition: (_, siblingData) => siblingData?.linkType === 'post',
    },
  },
  {
    name: 'openInNewTab',
    type: 'checkbox',
    defaultValue: false,
  },
]

export const MainNavigation: GlobalConfig = {
  slug: 'mainNavigation',
  label: 'Main Navigation',
  admin: {
    description: 'Primary and utility links used by the masthead and mobile navigation.',
    group: 'Settings',
  },
  access: {
    read: anyone,
    update: editorsAndAdmins,
  },
  hooks: {
    afterChange: [
      ({ context }) => {
        if (context.skipRevalidate || context.fromMigration) return
        revalidateLayoutPaths()
      },
    ],
  },
  fields: [
    {
      name: 'primaryItems',
      type: 'array',
      maxRows: 12,
      fields: linkFields,
    },
    {
      name: 'utilityItems',
      type: 'array',
      maxRows: 6,
      fields: linkFields,
    },
  ],
}
