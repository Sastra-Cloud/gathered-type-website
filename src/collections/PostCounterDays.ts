import type { CollectionConfig } from 'payload'

import { admins, editorsAndAdmins } from '../access/roles'
import { reactionCountGroup } from '../lib/counterFields'

const countField = (name: string, label?: string) => ({
  name,
  type: 'number' as const,
  label,
  defaultValue: 0,
  min: 0,
  index: true,
})

export const PostCounterDays: CollectionConfig = {
  slug: 'post-counter-days',
  labels: {
    singular: 'Post Counter Day',
    plural: 'Post Counter Days',
  },
  admin: {
    // Machine-managed daily aggregates — hidden from the editor nav.
    hidden: true,
    group: 'Analytics',
    useAsTitle: 'dateKey',
    defaultColumns: ['post', 'dateKey', 'views', 'comments', 'shares', 'updatedAt'],
    description: 'Daily aggregate rows used for trending windows.',
  },
  defaultSort: '-dateKey',
  access: {
    read: editorsAndAdmins,
    create: admins,
    update: admins,
    delete: admins,
  },
  indexes: [
    { fields: ['post', 'dateKey'], unique: true },
    { fields: ['dateKey', 'views'] },
    { fields: ['dateKey', 'comments'] },
    { fields: ['dateKey', 'shares'] },
  ],
  fields: [
    {
      name: 'post',
      type: 'relationship',
      relationTo: 'posts',
      required: true,
      index: true,
      maxDepth: 0,
    },
    {
      name: 'dateKey',
      type: 'text',
      required: true,
      index: true,
      admin: {
        description: 'UTC day in YYYY-MM-DD format.',
      },
    },
    countField('views'),
    countField('shares'),
    countField('comments'),
    reactionCountGroup('reactions', 'Reactions'),
  ],
}
