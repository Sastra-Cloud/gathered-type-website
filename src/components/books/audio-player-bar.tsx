'use client'

import { message } from '@/i18n'

import Image from 'next/image'
import { Pause, Play, SkipBack, SkipForward, X } from 'lucide-react'
import type { RefObject } from 'react'
import { useEffect, useRef } from 'react'

import { playerStore, usePlayerState } from './player-store'

export function AudioPlayerBar({
  audioRef,
}: {
  audioRef: RefObject<HTMLAudioElement | null>
}) {
  const progressRef = useRef<HTMLDivElement>(null)
  const { book, chapter, isPlaying } = usePlayerState()

  useEffect(() => {
    let frame = 0

    function tick() {
      const audio = audioRef.current
      const progress = progressRef.current
      if (audio && progress) {
        const ratio = audio.duration ? audio.currentTime / audio.duration : 0
        progress.style.transform = `scaleX(${Math.min(1, Math.max(0, ratio))})`
      }
      frame = window.requestAnimationFrame(tick)
    }

    frame = window.requestAnimationFrame(tick)
    return () => window.cancelAnimationFrame(frame)
  }, [audioRef])

  if (!book || !chapter) return null

  return (
    <div className="fixed inset-x-0 bottom-0 z-40 border-t border-border bg-background/95 shadow-[0_-10px_30px_rgba(0,0,0,0.12)] backdrop-blur">
      <div className="h-1 origin-left bg-primary" ref={progressRef} />
      <div className="editorial-shell flex min-h-20 items-center gap-3 py-3">
        {book.coverUrl ? (
          <div className="relative h-14 w-11 shrink-0 overflow-hidden rounded-sm bg-muted">
            <Image src={book.coverUrl} alt="" fill sizes="44px" className="object-cover" />
          </div>
        ) : null}
        <div className="min-w-0 flex-1">
          {/* leading-tight (1.25) clips Bayon descenders even on a single
              line under line-clamp+overflow-hidden; 1.5 gives coengs room. */}
          <p className="line-clamp-1 font-display text-lg font-normal leading-[1.5]">{chapter.title}</p>
          <p className="line-clamp-1 font-sans text-xs text-muted-foreground">{book.title}</p>
        </div>
        <div className="flex shrink-0 items-center gap-1">
          <button
            type="button"
            onClick={() => playerStore.previous()}
            className="inline-flex size-10 items-center justify-center border border-border transition-colors hover:border-primary hover:text-primary"
            aria-label={message('previousChapter')}
          >
            <SkipBack aria-hidden size={18} />
          </button>
          <button
            type="button"
            onClick={() => (isPlaying ? playerStore.pause() : playerStore.resume())}
            className="inline-flex size-11 items-center justify-center bg-primary text-primary-foreground transition-colors hover:bg-[var(--editorial-accent-dark)]"
            aria-label={isPlaying ? message('pause') : message('play')}
          >
            {isPlaying ? <Pause aria-hidden size={20} /> : <Play aria-hidden size={20} />}
          </button>
          <button
            type="button"
            onClick={() => playerStore.next()}
            className="inline-flex size-10 items-center justify-center border border-border transition-colors hover:border-primary hover:text-primary"
            aria-label={message('nextChapter')}
          >
            <SkipForward aria-hidden size={18} />
          </button>
          <button
            type="button"
            onClick={() => playerStore.close()}
            className="inline-flex size-10 items-center justify-center border border-border transition-colors hover:border-primary hover:text-primary"
            aria-label={message('closePlayer')}
          >
            <X aria-hidden size={18} />
          </button>
        </div>
      </div>
    </div>
  )
}
