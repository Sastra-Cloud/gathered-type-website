import type { GlobalConfig } from 'payload'

import { anyone } from '../access/anyone'
import { editorsAndAdmins } from '../access/roles'
import { revalidateArchivePaths } from '../lib/revalidate'

export const ArchiveSettings: GlobalConfig = {
  slug: 'archiveSettings',
  label: 'Archive Settings',
  admin: {
    description: 'Default archive layout, pagination, sidebar modules, and discovery archive behavior.',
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
        revalidateArchivePaths()
      },
    ],
  },
  versions: {
    max: 20,
  },
  fields: [
    {
      name: 'defaultLayout',
      type: 'select',
      defaultValue: 'grid',
      required: true,
      admin: {
        description: 'Default layout for category, tag, author, and discovery archives.',
      },
      options: [
        { label: 'Grid', value: 'grid' },
        { label: 'List', value: 'list' },
      ],
    },
    {
      name: 'postsPerPage',
      type: 'number',
      defaultValue: 12,
      min: 3,
      max: 24,
      required: true,
    },
    {
      name: 'paginationMode',
      type: 'select',
      defaultValue: 'pagination',
      required: true,
      options: [
        { label: 'Pagination', value: 'pagination' },
        { label: 'Load More', value: 'loadMore' },
      ],
    },
    {
      name: 'showFeaturedStrip',
      type: 'checkbox',
      defaultValue: true,
    },
    {
      name: 'showSortFilters',
      type: 'checkbox',
      defaultValue: true,
    },
    {
      name: 'showSidebar',
      type: 'checkbox',
      defaultValue: true,
    },
    {
      name: 'sidebarModules',
      type: 'select',
      hasMany: true,
      defaultValue: ['recent', 'popular'],
      options: [
        { label: 'Recent Posts', value: 'recent' },
        { label: 'Popular Posts', value: 'popular' },
        { label: 'Trending Posts', value: 'trending' },
        { label: 'Recent Comments', value: 'comments' },
      ],
    },
  ],
}
