'use client'

import { useSyncExternalStore } from 'react'

export type PlayerChapter = {
  documentId: string
  duration?: null | string
  title: string
  url: string
}

export type PlayerBook = {
  coverUrl?: null | string
  documentId: string
  title: string
}

type PlayerState = {
  book: null | PlayerBook
  chapter: null | PlayerChapter
  isPlaying: boolean
  queue: PlayerChapter[]
}

const initialState: PlayerState = {
  book: null,
  chapter: null,
  isPlaying: false,
  queue: [],
}

let state = initialState
const listeners = new Set<() => void>()

function emit() {
  for (const listener of listeners) listener()
}

function setState(next: Partial<PlayerState>) {
  state = { ...state, ...next }
  emit()
}

function trackAudioPlayOnce(documentId: string) {
  try {
    const key = `gathered-type:book-audio-play:${documentId}`
    if (window.sessionStorage.getItem(key)) return
    window.sessionStorage.setItem(key, '1')
  } catch {
    // Best effort only; the server rate limit remains the fallback.
  }

  void fetch('/api/books/track/audio-play/', {
    body: JSON.stringify({ documentId }),
    headers: { 'Content-Type': 'application/json' },
    keepalive: true,
    method: 'POST',
  })
}

export const playerStore = {
  subscribe(listener: () => void) {
    listeners.add(listener)
    return () => listeners.delete(listener)
  },
  getSnapshot() {
    return state
  },
  getServerSnapshot() {
    return initialState
  },
  play(book: PlayerBook, chapter: PlayerChapter, queue: PlayerChapter[]) {
    trackAudioPlayOnce(book.documentId)
    setState({ book, chapter, isPlaying: true, queue })
  },
  pause() {
    setState({ isPlaying: false })
  },
  resume() {
    if (state.book) trackAudioPlayOnce(state.book.documentId)
    setState({ isPlaying: true })
  },
  close() {
    setState(initialState)
  },
  next() {
    if (!state.chapter || state.queue.length === 0) return
    const index = state.queue.findIndex((chapter) => chapter.documentId === state.chapter?.documentId)
    const nextChapter = state.queue[index + 1]
    if (nextChapter) {
      if (state.book) trackAudioPlayOnce(state.book.documentId)
      setState({ chapter: nextChapter, isPlaying: true })
    } else {
      setState({ isPlaying: false })
    }
  },
  previous() {
    if (!state.chapter || state.queue.length === 0) return
    const index = state.queue.findIndex((chapter) => chapter.documentId === state.chapter?.documentId)
    const previousChapter = state.queue[index - 1]
    if (previousChapter) setState({ chapter: previousChapter, isPlaying: true })
  },
}

export function usePlayerState() {
  return useSyncExternalStore(
    playerStore.subscribe,
    playerStore.getSnapshot,
    playerStore.getServerSnapshot,
  )
}
