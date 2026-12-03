import type { CollectionConfig } from 'payload'

import { admins } from '../access/roles'
import { anyone } from '../access/anyone'
import { reactionCountGroup } from '../lib/counterFields'

const countField = (name: string, label?: string) => ({
  name,
  type: 'number' as const,
  label,
  defaultValue: 0,
  min: 0,
  index: name.endsWith('Total'),
})

export const PostCounters: CollectionConfig = {
  slug: 'post-counters',
  labels: {
    singular: 'Post Counter',
    plural: 'Post Counters',
  },
  admin: {
    // Machine-managed (counter endpoints + jobs write these) — hidden from the
    // editor nav. Still fully usable via the API / direct URL.
    hidden: true,
    group: 'Analytics',
    useAsTitle: 'post',
    defaultColumns: ['post', 'viewsTotal', 'commentsTotal', 'sharesTotal', 'updatedAt'],
    description: 'Imported and live engagement totals. Public writes go through counter endpoints.',
  },
  defaultSort: '-updatedAt',
  access: {
    read: anyone,
    create: admins,
    update: admins,
    delete: admins,
  },
  indexes: [
    { fields: ['post'], unique: true },
    { fields: ['viewsTotal'] },
    { fields: ['commentsTotal'] },
    { fields: ['sharesTotal'] },
    { fields: ['votesScoreTotal'] },
  ],
  fields: [
    {
      name: 'post',
      type: 'relationship',
      relationTo: 'posts',
      required: true,
      unique: true,
      index: true,
      maxDepth: 0,
    },
    {
      type: 'tabs',
      tabs: [
        {
          label: 'Views',
          fields: [
            countField('viewsImported', 'Imported'),
            countField('viewsLive', 'Live'),
            countField('viewsTotal', 'Total'),
          ],
        },
        {
          label: 'Shares',
          fields: [
            countField('sharesImported', 'Imported'),
            countField('sharesLive', 'Live'),
            countField('sharesTotal', 'Total'),
          ],
        },
        {
          label: 'Comments',
          fields: [
            countField('commentsImported', 'Imported'),
            countField('commentsLive', 'Live'),
            countField('commentsTotal', 'Total'),
          ],
        },
        {
          label: 'Reactions',
          fields: [
            reactionCountGroup('reactionsImported', 'Imported'),
            reactionCountGroup('reactionsLive', 'Live'),
            reactionCountGroup('reactionsTotal', 'Total'),
          ],
        },
        {
          label: 'Votes',
          fields: [
            countField('votesUpImported', 'Up Imported'),
            countField('votesUpLive', 'Up Live'),
            countField('votesUpTotal', 'Up Total'),
            countField('votesDownImported', 'Down Imported'),
            countField('votesDownLive', 'Down Live'),
            countField('votesDownTotal', 'Down Total'),
            // Score can go negative when downvotes outweigh upvotes, so we
            // intentionally don't reuse `countField` here (which sets min: 0).
            { name: 'votesScoreImported', type: 'number', label: 'Score Imported', defaultValue: 0 },
            { name: 'votesScoreLive', type: 'number', label: 'Score Live', defaultValue: 0 },
            { name: 'votesScoreTotal', type: 'number', label: 'Score Total', defaultValue: 0, index: true },
          ],
        },
      ],
    },
  ],
}
