import type { CollectionConfig } from 'payload'

import { admins, editorsAndAdmins } from '../access/roles'
import { reactionSelectOptions } from '../lib/counterFields'

export const Reactions: CollectionConfig = {
  slug: 'reactions',
  labels: {
    singular: 'Reaction',
    plural: 'Reactions',
  },
  admin: {
    // Anonymous dedupe records — pure machinery, hidden from the editor nav.
    hidden: true,
    group: 'Analytics',
    useAsTitle: 'reactionType',
    defaultColumns: ['post', 'reactionType', 'expiresAt', 'updatedAt'],
    description: 'Anonymous reaction dedupe records. Counts live in Post Counters.',
  },
  defaultSort: '-expiresAt',
  access: {
    read: editorsAndAdmins,
    create: admins,
    update: admins,
    delete: admins,
  },
  indexes: [
    { fields: ['post', 'reactionType', 'visitorHash'], unique: true },
    { fields: ['expiresAt'] },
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
      name: 'reactionType',
      type: 'select',
      required: true,
      index: true,
      options: reactionSelectOptions,
    },
    {
      name: 'visitorHash',
      type: 'text',
      required: true,
      index: true,
      admin: {
        readOnly: true,
        description: 'Hashed anonymous browser token; raw token is never stored.',
      },
    },
    {
      name: 'expiresAt',
      type: 'date',
      required: true,
      index: true,
      admin: {
        date: { pickerAppearance: 'dayAndTime' },
      },
    },
  ],
}
