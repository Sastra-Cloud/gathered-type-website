'use client'

import { message } from '@/i18n'

import { ThumbsDown, ThumbsUp } from 'lucide-react'
import { useState } from 'react'

import { cn, formatNumber } from '@/lib/utils'

type VoteDirection = 'down' | 'up'

type VoteBoxProps = {
  initialScore?: number
  postId: string
}

const voteStoragePrefix = 'gathered-type:vote'
const voteDedupeMs = 12 * 60 * 60 * 1000

function numeric(value: unknown) {
  return typeof value === 'number' && Number.isFinite(value) ? value : 0
}

function voteStorageKey(postId: string) {
  return `${voteStoragePrefix}:${postId}`
}

function hasFreshLocalVote(postId: string) {
  try {
    const value = window.localStorage.getItem(voteStorageKey(postId))
    if (!value) return false

    const data = JSON.parse(value) as { expiresAt?: unknown }
    return typeof data.expiresAt === 'number' && data.expiresAt > Date.now()
  } catch {
    return false
  }
}

function markLocalVote(postId: string, vote: VoteDirection) {
  try {
    window.localStorage.setItem(
      voteStorageKey(postId),
      JSON.stringify({ expiresAt: Date.now() + voteDedupeMs, vote }),
    )
  } catch {
    // Server rate limiting remains the fallback when storage is unavailable.
  }
}

export function VoteBox({
  initialScore = 0,
  postId,
}: VoteBoxProps) {
  const [score, setScore] = useState(initialScore)
  const [pending, setPending] = useState<VoteDirection | null>(null)
  const [feedback, setMessage] = useState('')

  function flash(value: string) {
    setMessage(value)
    window.setTimeout(() => setMessage(''), 2000)
  }

  async function submitVote(vote: VoteDirection) {
    if (pending) return

    if (hasFreshLocalVote(postId)) {
      flash(message('alreadyVoted'))
      return
    }

    setPending(vote)
    setMessage('')

    try {
      const response = await fetch('/api/counters/vote', {
        body: JSON.stringify({ postId, vote }),
        headers: { 'Content-Type': 'application/json' },
        method: 'POST',
      })

      if (!response.ok) {
        throw new Error('Failed to save vote')
      }

      markLocalVote(postId, vote)
      setScore((current) => current + (vote === 'up' ? 1 : -1))

      flash(message('voteSaved'))
    } catch {
      flash(message('voteError'))
    } finally {
      setPending(null)
    }
  }

  const displayScore = numeric(score)

  return (
    <section className="vote-box mt-10" aria-labelledby="vote-heading">
      <h2 id="vote-heading" className="vote-box__heading">
        {message('votePrompt')}
      </h2>
      <div className="vote-box__row">
        <button
          type="button"
          disabled={Boolean(pending)}
          onClick={() => void submitVote('up')}
          className={cn('vote-thumb', pending === 'up' && 'vote-thumb--active')}
          aria-label={message('like')}
        >
          <ThumbsUp className="vote-thumb__icon" aria-hidden strokeWidth={1.6} />
        </button>
        <div className="vote-box__score">
          <span className="vote-box__score-num tabular">
            {formatNumber(displayScore)}
          </span>
          <span className="vote-box__score-label">{message('score')}</span>
        </div>
        <button
          type="button"
          disabled={Boolean(pending)}
          onClick={() => void submitVote('down')}
          className={cn('vote-thumb', pending === 'down' && 'vote-thumb--active')}
          aria-label={message('dislike')}
        >
          <ThumbsDown className="vote-thumb__icon" aria-hidden strokeWidth={1.6} />
        </button>
      </div>
      <p className="vote-box__status" aria-live="polite">
        {feedback}
      </p>
    </section>
  )
}
