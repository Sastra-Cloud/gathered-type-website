import type { Field } from 'payload'

export const reactionTypes = ['win', 'omg', 'cry', 'wtf', 'lol', 'cute', 'geeky', 'love', 'angry'] as const

export type ReactionType = (typeof reactionTypes)[number]

export const reactionSelectOptions = reactionTypes.map((reaction) => ({
  label: reaction.toUpperCase(),
  value: reaction,
}))

export function reactionCountGroup(name: string, label: string): Field {
  return {
    name,
    type: 'group',
    label,
    fields: reactionTypes.map((reaction) => ({
      name: reaction,
      type: 'number',
      defaultValue: 0,
      min: 0,
    })),
  }
}

export function emptyReactionCounts(): Record<ReactionType, number> {
  return reactionTypes.reduce(
    (counts, reaction) => {
      counts[reaction] = 0
      return counts
    },
    {} as Record<ReactionType, number>,
  )
}

export function isReactionType(value: unknown): value is ReactionType {
  return typeof value === 'string' && reactionTypes.includes(value as ReactionType)
}
