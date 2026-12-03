'use client'

import { message, siteLocale } from '@/i18n'

import { useMemo, useState } from 'react'

import { cn, formatNumber } from '@/lib/utils'

export type ReactionType = 'win' | 'omg' | 'cry' | 'wtf' | 'lol' | 'cute' | 'geeky' | 'love' | 'angry'

type ReactionCounts = Partial<Record<ReactionType, null | number | undefined>>

type ReactionBarProps = {
  counts?: ReactionCounts | null
  postId: string
}

const reactions: Array<{ emoji: string; label: string; type: ReactionType }> = [
  { type: 'love', label: message('love'), emoji: '😍' },
  { type: 'lol', label: message('funny'), emoji: '😆' },
  { type: 'cry', label: message('sad'), emoji: '😭' },
  { type: 'omg', label: message('wow'), emoji: '😳' },
  { type: 'angry', label: message('dislikeReaction'), emoji: '😠' },
]

function numeric(value: unknown) {
  return typeof value === 'number' && Number.isFinite(value) ? value : 0
}

function getVisitorId() {
  const key = 'gathered-type:visitor-id'

  try {
    const existing = window.localStorage.getItem(key)
    if (existing) return existing

    const value =
      typeof crypto.randomUUID === 'function'
        ? crypto.randomUUID()
        : `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`

    window.localStorage.setItem(key, value)
    return value
  } catch {
    return ''
  }
}

function getReactionStorageKey(postId: string, reactionType: ReactionType) {
  return `gathered-type:reaction:${postId}:${reactionType}`
}

function hasFreshLocalReaction(postId: string, reactionType: ReactionType) {
  try {
    const value = window.localStorage.getItem(getReactionStorageKey(postId, reactionType))
    if (!value) return false
    return Number(value) > Date.now()
  } catch {
    return false
  }
}

function markLocalReaction(postId: string, reactionType: ReactionType) {
  try {
    const expiresAt = Date.now() + 12 * 60 * 60 * 1000
    window.localStorage.setItem(getReactionStorageKey(postId, reactionType), String(expiresAt))
  } catch {
    // Server-side dedupe is authoritative.
  }
}

export function ReactionBar({ counts, postId }: ReactionBarProps) {
  const [localCounts, setLocalCounts] = useState<ReactionCounts>(() => counts || {})
  const [pending, setPending] = useState<ReactionType | null>(null)
  const [feedback, setMessage] = useState('')
  const displayedTotal = useMemo(
    () => reactions.reduce((sum, reaction) => sum + numeric(localCounts[reaction.type]), 0),
    [localCounts],
  )

  async function submitReaction(reactionType: ReactionType) {
    if (pending) return

    if (hasFreshLocalReaction(postId, reactionType)) {
      setMessage(message('alreadyReacted'))
      window.setTimeout(() => setMessage(''), 2000)
      return
    }

    const visitorId = getVisitorId()
    if (!visitorId) {
      setMessage(message('reactionError'))
      return
    }

    setPending(reactionType)
    setMessage('')

    try {
      const response = await fetch('/api/counters/react', {
        body: JSON.stringify({ postId, reactionType, visitorId }),
        headers: { 'Content-Type': 'application/json' },
        method: 'POST',
      })

      if (!response.ok) {
        throw new Error('Failed to save reaction')
      }

      const result = (await response.json()) as { status?: string }

      if (result.status === 'duplicate') {
        markLocalReaction(postId, reactionType)
        setMessage(message('alreadyReacted'))
        window.setTimeout(() => setMessage(''), 2000)
        return
      }

      markLocalReaction(postId, reactionType)
      setLocalCounts((current) => ({
        ...current,
        [reactionType]: numeric(current[reactionType]) + 1,
      }))
      setMessage(message('reactionSaved'))
      window.setTimeout(() => setMessage(''), 2000)
    } catch {
      setMessage(message('reactionError'))
    } finally {
      setPending(null)
    }
  }

  return (
    <section className="mt-12 border-t border-border/60 pt-8" aria-labelledby="reaction-heading">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
        <h2
          id="reaction-heading"
          className="max-w-3xl font-display text-3xl font-normal leading-tight text-foreground sm:text-4xl"
        >
          {message('reactionPrompt')}
        </h2>
        <p
          className="min-h-5 font-sans text-sm text-muted-foreground sm:text-right"
          aria-live="polite"
        >
          {feedback}
        </p>
      </div>

      <div className="reaction-grid mt-8">
        {reactions.map((reaction) => {
          const count = numeric(localCounts[reaction.type])
          const percentage = displayedTotal > 0 ? Math.round((count / displayedTotal) * 100) : 0
          const isPending = pending === reaction.type

          return (
            <button
              key={reaction.type}
              type="button"
              disabled={Boolean(pending)}
              onClick={() => void submitReaction(reaction.type)}
              className={cn(
                'reaction-tile group',
                isPending && 'scale-[0.99]',
              )}
              aria-label={message(
                'reactionCount',
                reaction.label,
                formatNumber(count, { useGrouping: true }),
                new Intl.NumberFormat(siteLocale.tag, { style: 'percent' }).format(percentage / 100),
              )}
            >
              <span className="reaction-tile__emoji" aria-hidden>
                {reaction.emoji}
              </span>
              <span className="reaction-tile__count">
                <span className="tabular">{formatNumber(count, { useGrouping: true })}</span>
              </span>
              <span className="reaction-tile__label">{reaction.label}</span>
            </button>
          )
        })}
      </div>
    </section>
  )
}
