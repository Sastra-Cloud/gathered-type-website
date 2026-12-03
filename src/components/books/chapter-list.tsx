'use client'

import { message } from '@/i18n'

import { Download, Pause, Play } from 'lucide-react'
import { useMemo, useState } from 'react'

import { useDownloadGate } from './download-gate'
import { playerStore, usePlayerState, type PlayerBook, type PlayerChapter } from './player-store'

function trackDownloadOnce(documentId: string) {
  try {
    const key = `gathered-type:book-download:${documentId}`
    if (window.sessionStorage.getItem(key)) return
    window.sessionStorage.setItem(key, '1')
  } catch {
    // Best effort only.
  }

  void fetch('/api/books/track/download/', {
    body: JSON.stringify({ documentId }),
    headers: { 'Content-Type': 'application/json' },
    keepalive: true,
    method: 'POST',
  })
}

export function ChapterList({ book, chapters }: { book: PlayerBook; chapters: PlayerChapter[] }) {
  const [showDownloads, setShowDownloads] = useState(false)
  const gate = useDownloadGate()
  const player = usePlayerState()
  const playableChapters = useMemo(() => chapters.filter((chapter) => chapter.url), [chapters])

  if (playableChapters.length === 0) return null

  const activeId = player.book?.documentId === book.documentId ? player.chapter?.documentId : null

  return (
    <div>
      <div className="flex justify-end">
        <button
          type="button"
          onClick={() => {
            if (showDownloads) return setShowDownloads(false)
            gate(() => {
              trackDownloadOnce(book.documentId)
              setShowDownloads(true)
            })
          }}
          className="inline-flex items-center gap-2 font-sans text-[0.9rem] text-muted-foreground transition-colors hover:text-primary"
        >
          <Download aria-hidden size={14} />
          {message('downloadAllAudio')}
        </button>
      </div>

      <ul className="mt-2 divide-y divide-foreground/10 border-t border-foreground/10">
        {playableChapters.map((chapter) => {
          const isActive = chapter.documentId === activeId
          const isPlayingThis = isActive && player.isPlaying

          return (
            <li key={chapter.documentId} className="relative">
              {isActive ? (
                <span aria-hidden className="absolute inset-y-2 left-0 w-[3px] bg-primary" />
              ) : null}
              <button
                type="button"
                onClick={() => {
                  if (isActive) {
                    if (player.isPlaying) playerStore.pause()
                    else playerStore.resume()
                  } else {
                    playerStore.play(book, chapter, playableChapters)
                  }
                }}
                className="group flex w-full items-center gap-4 py-3.5 pl-4 pr-2 text-left transition-colors"
              >
                <span className="min-w-0 flex-1">
                  <span
                    className={`block font-display text-[1.05rem] leading-[1.4] transition-transform duration-200 ease-out group-hover:translate-x-[2px] ${
                      isActive ? 'text-primary' : 'group-hover:text-primary'
                    }`}
                  >
                    {chapter.title}
                  </span>
                  {chapter.duration ? (
                    <span className="mt-0.5 block font-sans text-[0.78rem] text-muted-foreground/70 tabular tracking-[0.02em]">
                      {chapter.duration}
                    </span>
                  ) : null}
                </span>
                <span
                  aria-hidden
                  className={`inline-flex size-9 shrink-0 items-center justify-center border transition-colors ${
                    isActive
                      ? 'border-primary bg-primary text-primary-foreground'
                      : 'border-foreground/15 text-foreground group-hover:border-primary group-hover:text-primary'
                  }`}
                >
                  {isPlayingThis ? <Pause size={14} /> : <Play size={14} />}
                </span>
              </button>
            </li>
          )
        })}
      </ul>

      {showDownloads ? (
        <div className="mt-5 grid gap-2 font-sans text-sm sm:grid-cols-2">
          {playableChapters.map((chapter) => (
            <a
              key={chapter.documentId}
              href={chapter.url}
              download
              className="flex items-center gap-3 border border-foreground/15 px-3 py-2 transition-colors hover:border-primary hover:text-primary"
            >
              <span className="line-clamp-1 min-w-0 flex-1">{chapter.title}</span>
              <Download aria-hidden size={14} className="shrink-0 text-muted-foreground/70" />
            </a>
          ))}
        </div>
      ) : null}
    </div>
  )
}
