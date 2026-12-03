import type { GlobalConfig } from 'payload'

import { anyone } from '../access/anyone'
import { editorsAndAdmins } from '../access/roles'
import { revalidateHomePaths } from '../lib/revalidate'

export const HomepageSettings: GlobalConfig = {
  slug: 'homepageSettings',
  label: 'Homepage Settings',
  admin: {
    description: 'Homepage hero, feed defaults, and curated featured posts.',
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
        revalidateHomePaths()
      },
    ],
  },
  fields: [
    {
      name: 'eyebrow',
      type: 'text',
      defaultValue: 'Latest stories',
    },
    {
      name: 'headline',
      type: 'text',
      defaultValue: 'Gathered Type',
    },
    {
      name: 'description',
      type: 'textarea',
      maxLength: 500,
    },
    {
      name: 'featuredPosts',
      type: 'relationship',
      relationTo: 'posts',
      hasMany: true,
      maxRows: 6,
      maxDepth: 0,
      admin: {
        isSortable: true,
        description: 'Optional curated top strip. Falls back to recent posts.',
      },
    },
    {
      name: 'postsPerPage',
      type: 'number',
      defaultValue: 12,
      min: 3,
      max: 24,
    },
  ],
}
