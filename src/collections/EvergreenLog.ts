import type { CollectionConfig } from 'payload'

import { admins, editorsAndAdmins } from '../access/roles'

// Hidden, machine-managed log of every evergreen re-share. The unique
// (campaign, post, cycle) index is the hard guarantee that an article posts at
// most once per cycle, even under duplicate cron ticks. Engagement fields are
// populated later by the collectEngagement task (adaptive-timing layer).
export const EvergreenLog: CollectionConfig = {
  slug: 'evergreen-log',
  labels: { singular: 'Evergreen Log', plural: 'Evergreen Log' },
  admin: {
    hidden: true,
    group: 'Analytics',
    useAsTitle: 'post',
    defaultColumns: ['campaign', 'post', 'cycle', 'status', 'postedAt'],
    description: 'Machine-managed record of every evergreen re-share + its engagement.',
  },
  defaultSort: '-postedAt',
  access: {
    read: editorsAndAdmins,
    create: admins,
    update: admins,
    delete: admins,
  },
  indexes: [
    { fields: ['campaign', 'post', 'cycle'], unique: true },
    { fields: ['campaign', 'postedAt'] },
    { fields: ['campaign', 'cycle'] },
  ],
  fields: [
    { name: 'campaign', type: 'relationship', relationTo: 'evergreen-campaigns', required: true, index: true, maxDepth: 0 },
    { name: 'post', type: 'relationship', relationTo: 'posts', required: true, index: true, maxDepth: 0 },
    { name: 'cycle', type: 'number', required: true, min: 1, index: true },
    { name: 'postedAt', type: 'date', required: true, index: true, admin: { date: { pickerAppearance: 'dayAndTime' } } },
    {
      name: 'status',
      type: 'select',
      defaultValue: 'pending',
      index: true,
      options: [
        { label: 'Pending', value: 'pending' },
        { label: 'Posted', value: 'posted' },
        { label: 'Partial', value: 'partial' },
        { label: 'Failed', value: 'failed' },
      ],
    },
    { name: 'results', type: 'json', admin: { description: 'Per-platform StoredResult map.' } },
    { name: 'captionUsed', type: 'text' },
    // --- Engagement (populated by collectEngagement) ---
    { name: 'engagementScore', type: 'number', defaultValue: 0, index: true },
    { name: 'engagement', type: 'json', admin: { description: 'Raw per-platform engagement breakdown.' } },
    { name: 'engagementCollectedAt', type: 'date', index: true },
    { name: 'engagementPartial', type: 'checkbox', defaultValue: false },
    { name: 'slotHour', type: 'number', index: true, admin: { description: 'Hour-of-day posted (Phnom Penh, 0–23).' } },
    { name: 'slotWeekday', type: 'number', admin: { description: 'Weekday posted (0=Sun … 6=Sat, Phnom Penh).' } },
  ],
}
