import type { GlobalConfig } from 'payload'

import { anyone } from '../access/anyone'
import { editorsAndAdmins } from '../access/roles'
import { revalidateLayoutPaths } from '../lib/revalidate'

export const FooterSettings: GlobalConfig = {
  slug: 'footerSettings',
  label: 'Footer Settings',
  admin: {
    description: 'Footer columns, social/support links, prefooter callout, and back-to-top behavior.',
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
      name: 'prefooterEnabled',
      type: 'checkbox',
      defaultValue: false,
      admin: {
        description: 'Show a compact callout above the footer.',
      },
    },
    {
      name: 'prefooterTitle',
      type: 'text',
      admin: {
        description: 'Optional prefooter callout headline.',
      },
    },
    {
      name: 'prefooterDescription',
      type: 'textarea',
      maxLength: 300,
    },
    {
      name: 'prefooterLinkLabel',
      type: 'text',
      admin: {
        description: 'Button label for the prefooter callout.',
      },
    },
    {
      name: 'prefooterLinkUrl',
      type: 'text',
      admin: {
        description: 'Internal path or external URL for the prefooter button.',
      },
    },
    {
      name: 'patreonUrl',
      type: 'text',
      admin: {
        description: 'Optional support link. Leave blank to hide.',
      },
    },
    {
      name: 'description',
      type: 'textarea',
      maxLength: 500,
      admin: {
        description: 'Optional short footer blurb.',
      },
    },
    {
      name: 'copyrightText',
      type: 'text',
      defaultValue: '© {year} {siteName}',
      admin: {
        description: 'Use {year} for the current year and {siteName} for the site name.',
      },
    },
    {
      name: 'columns',
      type: 'array',
      maxRows: 4,
      fields: [
        {
          name: 'title',
          type: 'text',
          required: true,
        },
        {
          name: 'links',
          type: 'array',
          maxRows: 8,
          fields: [
            {
              name: 'label',
              type: 'text',
              required: true,
            },
            {
              name: 'url',
              type: 'text',
              required: true,
            },
            {
              name: 'openInNewTab',
              type: 'checkbox',
              defaultValue: false,
            },
          ],
        },
      ],
    },
    {
      name: 'socialLinks',
      type: 'array',
      maxRows: 8,
      fields: [
        {
          name: 'label',
          type: 'text',
          required: true,
        },
        {
          name: 'url',
          type: 'text',
          required: true,
        },
      ],
    },
    {
      name: 'backToTopEnabled',
      type: 'checkbox',
      defaultValue: true,
    },
  ],
}
