import type { CollectionConfig } from 'payload'

import { editorsAndAdmins } from '../access/roles'

// Editor-facing collection: each campaign is a set-and-forget rotation that
// re-shares older published articles from chosen categories to social media.
// The scheduler (src/endpoints/evergreen.ts) + evergreenPublish task drive the
// read-only status fields; editors only touch the config fields.
//
export const EvergreenCampaigns: CollectionConfig = {
  slug: 'evergreen-campaigns',
  labels: { singular: 'Evergreen Campaign', plural: 'Evergreen Campaigns' },
  admin: {
    group: 'Evergreen',
    useAsTitle: 'name',
    defaultColumns: ['name', 'enabled', 'postedThisCycle', 'nextEligibleAt', 'lastPostedAt'],
    description: 'Set-and-forget rotations that send older published articles to Make.',
  },
  access: {
    read: editorsAndAdmins,
    create: editorsAndAdmins,
    update: editorsAndAdmins,
    delete: editorsAndAdmins,
  },
  indexes: [{ fields: ['enabled', 'nextEligibleAt'] }],
  fields: [
    { name: 'name', type: 'text', required: true, index: true },
    {
      name: 'enabled',
      type: 'checkbox',
      defaultValue: false,
      index: true,
      label: 'Campaign is running',
      admin: {
        position: 'sidebar',
        description: 'Uncheck to pause. No posts go out while paused.',
      },
    },
    {
      name: 'categories',
      type: 'relationship',
      relationTo: 'categories',
      hasMany: true,
      maxDepth: 0,
      index: true,
      admin: {
        components: {
          // The field's description renders the help text PLUS a live
          // "N eligible articles" count, so the count sits inside the
          // Categories field (grouped with it, clearly separated from the next
          // field) rather than floating as its own block.
          Description: '/components/admin/EligibleCount#EligibleCount',
        },
      },
    },
    {
      name: 'platforms',
      type: 'select',
      hasMany: true,
      required: true,
      defaultValue: ['facebook', 'twitter', 'instagram'],
      options: [
        { label: 'Facebook', value: 'facebook' },
        { label: 'X (Twitter)', value: 'twitter' },
        { label: 'Instagram', value: 'instagram' },
      ],
      admin: {
        hidden: true,
        description:
          'Legacy internal-social field retained for stored documents. Evergreen publishing now goes through Make.',
      },
    },
    {
      name: 'captionPrefix',
      type: 'textarea',
      admin: {
        description:
          "Optional text added before each article's title + excerpt, e.g. 'From the archives:'. The article link is added automatically.",
      },
    },
    {
      name: 'postsPerDay',
      type: 'number',
      required: true,
      min: 1,
      max: 6,
      defaultValue: 2,
      admin: { description: 'How many archive articles to re-share per day, spread across the day.' },
    },
    {
      name: 'minAgeDays',
      type: 'number',
      min: 0,
      defaultValue: 30,
      admin: {
        description:
          'Only re-share articles older than this many days (by published date). Leave blank (or 0) to include articles of any age.',
      },
    },
    {
      type: 'collapsible',
      label: 'Timing (advanced)',
      admin: { initCollapsed: true },
      fields: [
        {
          name: 'adaptiveTiming',
          type: 'checkbox',
          defaultValue: true,
          label: 'Learn the best times automatically',
          admin: {
            description:
              'Vary posting times within the window and lean toward the hours that get the most engagement. Off = spread evenly.',
          },
        },
        {
          name: 'windowStartHour',
          type: 'number',
          min: 0,
          max: 23,
          defaultValue: 8,
          admin: { description: 'Earliest hour to post (Cambodia time, 0–23).' },
        },
        {
          name: 'windowEndHour',
          type: 'number',
          min: 1,
          max: 24,
          defaultValue: 20,
          admin: { description: 'Latest hour to post (Cambodia time, 1–24).' },
        },
      ],
    },
    // --- Read-only rotation status (machine-managed) ---
    {
      name: 'currentCycle',
      type: 'number',
      defaultValue: 1,
      admin: { position: 'sidebar', readOnly: true, description: 'Which shuffle pass through the pool.' },
    },
    {
      name: 'postedThisCycle',
      type: 'number',
      defaultValue: 0,
      admin: { position: 'sidebar', readOnly: true, description: 'Articles posted so far this cycle.' },
    },
    {
      name: 'poolSize',
      type: 'number',
      defaultValue: 0,
      admin: { position: 'sidebar', readOnly: true, description: 'Eligible articles at the last check.' },
    },
    {
      name: 'lastPostedAt',
      type: 'date',
      admin: {
        position: 'sidebar',
        readOnly: true,
        date: { pickerAppearance: 'dayAndTime' },
      },
    },
    {
      name: 'nextEligibleAt',
      type: 'date',
      index: true,
      admin: {
        position: 'sidebar',
        readOnly: true,
        date: { pickerAppearance: 'dayAndTime' },
        description: 'When the next post is due.',
      },
    },
    {
      name: 'lastPostId',
      type: 'relationship',
      relationTo: 'posts',
      maxDepth: 0,
      admin: { position: 'sidebar', readOnly: true, description: 'Most recent article posted.' },
    },
  ],
}
