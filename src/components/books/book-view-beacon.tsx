'use client'

import { useEffect, useRef } from 'react'

const viewStoragePrefix = 'gathered-type:bookview'
const viewDelayMs = 2000
const viewRetentionDays = 7

function todayKey() {
  return new Date().toISOString().slice(0, 10)
}

function pruneOldViewKeys() {
  try {
    const cutoff = new Date()
    cutoff.setDate(cutoff.getDate() - viewRetentionDays)
    const cutoffKey = cutoff.toISOString().slice(0, 10)

    for (let index = window.localStorage.length - 1; index >= 0; index -= 1) {
      const key = window.localStorage.key(index)
      if (!key?.startsWith(`${viewStoragePrefix}:`)) continue

      const dateKey = key.split(':').at(-1)
      if (dateKey && dateKey < cutoffKey) window.localStorage.removeItem(key)
    }
  } catch {
    // Storage may be blocked; the server rate limit remains the fallback.
  }
}

function hasCountedView(storageKey: string) {
  try {
    return Boolean(window.localStorage.getItem(storageKey))
  } catch {
    return false
  }
}

function markCountedView(storageKey: string) {
  try {
    window.localStorage.setItem(storageKey, '1')
  } catch {
    // Best effort only.
  }
}

function sendView(documentId: string) {
  const body = JSON.stringify({ documentId })
  const url = '/api/books/track/view/'

  if (navigator.sendBeacon) {
    const blob = new Blob([body], { type: 'application/json' })
    if (navigator.sendBeacon(url, blob)) return
  }

  void fetch(url, {
    body,
    headers: { 'Content-Type': 'application/json' },
    keepalive: true,
    method: 'POST',
  })
}

export function BookViewBeacon({ documentId }: { documentId: string }) {
  const markerRef = useRef<HTMLSpanElement>(null)

  useEffect(() => {
    if (!documentId) return

    const storageKey = `${viewStoragePrefix}:${documentId}:${todayKey()}`
    let observer: IntersectionObserver | null = null
    let sent = false
    let timeoutId: number | null = null

    function clearViewTimer() {
      if (timeoutId === null) return
      window.clearTimeout(timeoutId)
      timeoutId = null
    }

    function countView() {
      if (sent || hasCountedView(storageKey)) return

      sent = true
      pruneOldViewKeys()
      markCountedView(storageKey)
      sendView(documentId)
    }

    function scheduleView() {
      if (timeoutId !== null || sent || hasCountedView(storageKey)) return
      timeoutId = window.setTimeout(countView, viewDelayMs)
    }

    if (hasCountedView(storageKey)) return

    if ('IntersectionObserver' in window && markerRef.current) {
      observer = new IntersectionObserver(
        ([entry]) => {
          if (entry?.isIntersecting) scheduleView()
          else clearViewTimer()
        },
        { threshold: 0 },
      )
      observer.observe(markerRef.current)
    } else {
      scheduleView()
    }

    return () => {
      clearViewTimer()
      observer?.disconnect()
    }
  }, [documentId])

  return <span ref={markerRef} aria-hidden className="block h-px w-px overflow-hidden opacity-0" />
}
