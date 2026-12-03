'use client'

import { message } from '@/i18n'

import { Copy, Share2 } from 'lucide-react'
import { useState } from 'react'

import { cn, formatNumber } from '@/lib/utils'

function FacebookLogo({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      className={className}
      fill="currentColor"
      aria-hidden
    >
      <path d="M24 12.073C24 5.405 18.627 0 12 0S0 5.405 0 12.073C0 18.1 4.388 23.094 10.125 24v-8.437H7.078v-3.49h3.047V9.412c0-3.024 1.792-4.694 4.533-4.694 1.312 0 2.686.235 2.686.235v2.969h-1.514c-1.491 0-1.956.93-1.956 1.886v2.265h3.328l-.532 3.49h-2.796V24C19.612 23.094 24 18.1 24 12.073Z" />
    </svg>
  )
}

function XLogo({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      className={className}
      fill="currentColor"
      aria-hidden
    >
      <path d="M18.244 2H21l-6.52 7.45L22.5 22h-6.84l-5.36-7.02L4.2 22H1.44l6.97-7.97L1.5 2h7l4.84 6.4L18.244 2Zm-1.2 18.4h1.86L7.04 3.5H5.06l11.984 16.9Z" />
    </svg>
  )
}

type ShareButtonsProps = {
  initialShares?: number
  postId: string
  title: string
  url: string
}

type ShareTarget = 'copy' | 'facebook' | 'x'

function popup(url: string) {
  window.open(url, '_blank', 'noopener,noreferrer,width=640,height=520')
}

export function ShareButtons({
  initialShares = 0,
  postId,
  title,
  url,
}: ShareButtonsProps) {
  const [shares, setShares] = useState(initialShares)
  const [pending, setPending] = useState<ShareTarget | null>(null)
  const [feedback, setMessage] = useState('')

  async function recordShare() {
    const response = await fetch('/api/counters/share', {
      body: JSON.stringify({ postId }),
      headers: { 'Content-Type': 'application/json' },
      method: 'POST',
    })

    if (!response.ok) {
      throw new Error('Failed to record share')
    }

    setShares((current) => current + 1)
  }

  function flash(value: string) {
    setMessage(value)
    window.setTimeout(() => setMessage(''), 2000)
  }

  async function countInBackground() {
    try {
      await recordShare()
    } catch {
      // Sharing should still work if the lightweight counter write fails.
    }
  }

  function shareFacebook() {
    popup(`https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(url)}`)
    void countInBackground()
  }

  function shareX() {
    const params = new URLSearchParams({ text: title, url })
    popup(`https://twitter.com/intent/tweet?${params.toString()}`)
    void countInBackground()
  }

  async function copyLink() {
    setPending('copy')
    setMessage('')

    try {
      await navigator.clipboard.writeText(url)
      await recordShare()
      flash(message('linkCopied'))
    } catch {
      flash(message('copyFailed'))
    } finally {
      setPending(null)
    }
  }

  return (
    <section
      className="share-bar stagger-in stagger-in-delay-2"
      aria-label={message('shareArticle')}
    >
      <div className="share-bar__count">
        <Share2 className="share-bar__count-icon" aria-hidden />
        <span className="share-bar__count-prefix">{message('share')}</span>
        <span className="share-bar__count-line">
          <span className="share-bar__count-num tabular">{formatNumber(shares)}</span>
          <span className="share-bar__count-label">{message('times')}</span>
        </span>
      </div>

      <div className="share-bar__buttons">
        <button
          type="button"
          onClick={shareFacebook}
          className="share-btn share-btn--facebook"
          aria-label={message('shareFacebook')}
        >
          <span className="share-btn__label share-btn__label--khmer">{message('share')}</span>
          <FacebookLogo className="share-btn__icon" />
          <span className="share-btn__label">Facebook</span>
        </button>
        <button
          type="button"
          onClick={shareX}
          className="share-btn share-btn--x"
          aria-label={message('shareX')}
        >
          <span className="share-btn__label share-btn__label--khmer">{message('share')}</span>
          <XLogo className="share-btn__icon share-btn__icon--x" />
        </button>
        <button
          type="button"
          disabled={pending === 'copy'}
          onClick={() => void copyLink()}
          className={cn(
            'share-btn share-btn--ghost',
            pending === 'copy' && 'text-primary',
          )}
          aria-label={message('copyLink')}
          title={message('copyLink')}
        >
          <Copy className="size-[1.15rem]" aria-hidden />
        </button>
      </div>

      <p
        className="basis-full text-xs text-muted-foreground"
        aria-live="polite"
      >
        {feedback}
      </p>
    </section>
  )
}
