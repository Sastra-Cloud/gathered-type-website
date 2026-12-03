'use client'

import { useEffect, useRef } from 'react'

import { AudioPlayerBar } from './audio-player-bar'
import { playerStore, usePlayerState } from './player-store'

export function AudioPlayerProvider({ children }: { children: React.ReactNode }) {
  const audioRef = useRef<HTMLAudioElement>(null)
  const { chapter, isPlaying } = usePlayerState()

  useEffect(() => {
    const audio = audioRef.current
    if (!audio || !chapter) return

    if (audio.src !== chapter.url) {
      audio.src = chapter.url
      audio.load()
    }

    if (isPlaying) {
      void audio.play().catch(() => playerStore.pause())
    } else {
      audio.pause()
    }
  }, [chapter, isPlaying])

  useEffect(() => {
    const audio = audioRef.current
    if (!audio) return

    function onEnded() {
      playerStore.next()
    }

    audio.addEventListener('ended', onEnded)
    return () => audio.removeEventListener('ended', onEnded)
  }, [])

  return (
    <>
      {children}
      <audio ref={audioRef} preload="metadata" />
      <AudioPlayerBar audioRef={audioRef} />
    </>
  )
}
