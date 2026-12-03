import type { GlobalConfig } from 'payload'

import { anyone } from '../access/anyone'
import { editorsAndAdmins } from '../access/roles'
import { revalidatePostLayoutPaths } from '../lib/revalidate'

export const PostSettings: GlobalConfig = {
  slug: 'postSettings',
  label: 'Post Settings',
  admin: {
    description: 'Single-post section toggles for sharing, reactions, voting, related posts, and comments.',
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
        revalidatePostLayoutPaths()
      },
    ],
  },
  versions: {
    max: 20,
  },
  fields: [
    {
      name: 'showShareButtons',
      type: 'checkbox',
      defaultValue: true,
      admin: {
        description: 'Show first-party share buttons on single posts.',
      },
    },
    {
      name: 'showReactions',
      type: 'checkbox',
      defaultValue: true,
    },
    {
      name: 'showVoting',
      type: 'checkbox',
      defaultValue: true,
      admin: {
        description: 'Show the up/down voting box on single posts.',
      },
    },
    {
      name: 'showPreviousNext',
      type: 'checkbox',
      defaultValue: true,
    },
    {
      name: 'showRelatedPosts',
      type: 'checkbox',
      defaultValue: true,
    },
    {
      name: 'showMoreFromCategory',
      type: 'checkbox',
      defaultValue: true,
    },
    {
      name: 'showDontMiss',
      type: 'checkbox',
      defaultValue: true,
    },
    {
      name: 'commentsEnabled',
      type: 'checkbox',
      defaultValue: true,
    },
    {
      name: 'sharePlacement',
      type: 'select',
      defaultValue: 'top',
      required: true,
      options: [
        { label: 'Top', value: 'top' },
        { label: 'Bottom', value: 'bottom' },
        { label: 'Top and Bottom', value: 'both' },
      ],
    },
  ],
}
