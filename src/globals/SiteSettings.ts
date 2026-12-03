import type { GlobalConfig } from 'payload'

import { anyone } from '../access/anyone'
import { editorsAndAdmins } from '../access/roles'
import { revalidateLayoutPaths } from '../lib/revalidate'

export const SiteSettings: GlobalConfig = {
  slug: 'siteSettings',
  label: 'Site Settings',
  admin: {
    description: 'Site-wide identity, logo, accent color, and public shell defaults.',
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
      name: 'siteName',
      type: 'text',
      defaultValue: 'Gathered Type',
      required: true,
    },
    {
      name: 'tagline',
      type: 'text',
    },
    {
      name: 'logo',
      type: 'upload',
      relationTo: 'media',
      admin: {
        description: 'Masthead, browser icon, and preview image. Sites using a custom name can leave this empty for a text masthead.',
      },
    },
    {
      name: 'accentColor',
      type: 'text',
      defaultValue: '#3c624c',
      admin: {
        description: 'Six-digit hex color for public navigation and accents.',
      },
    },
  ],
}
